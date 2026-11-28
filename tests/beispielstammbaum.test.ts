import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  BEISPIELSTAMMBAUM_UMFANG,
  legeBeispielstammbaumAn,
} from "@/application/beispielstammbaum";
import { erstellePersonenverwaltung } from "@/application/personen";
import type { Repositories } from "@/application/repositories";

import { erstelleTestdatenbank, type Testdatenbank } from "./testdatenbank";

// Beispielstammbaum für `npm run db:seed` (ROADMAP P8): nicht real,
// deterministisch, über die Anwendungsfälle angelegt und idempotent.

let testdatenbank: Testdatenbank;
let repositories: Repositories;

beforeAll(async () => {
  testdatenbank = await erstelleTestdatenbank();
  repositories = testdatenbank.repositories;
});

beforeEach(async () => {
  await testdatenbank.leere();
});

afterAll(async () => {
  await testdatenbank.schliesse();
});

/** Der gesamte gespeicherte Bestand, jede Liste in Erfassungsreihenfolge. */
async function bestand(repos: Repositories = repositories) {
  return {
    personen: await repos.personen.alle(),
    elternKindBeziehungen: await repos.elternKindBeziehungen.alle(),
    partnerschaften: await repos.partnerschaften.alle(),
    lebensereignisse: await repos.lebensereignisse.alle(),
  };
}

describe("Beispielstammbaum (npm run db:seed)", { timeout: 30_000 }, () => {
  it("legt in einer leeren Datenbank einen kleinen Beispielstammbaum ohne Warnungen an", async () => {
    const ergebnis = await legeBeispielstammbaumAn(repositories);

    expect(ergebnis).toEqual({
      ok: true,
      wert: {
        ergebnis: "angelegt",
        meldung:
          "Beispielstammbaum angelegt: 12 Personen (davon 1 archiviert), 15 Eltern-Kind-Beziehungen, 5 Partnerschaften und 5 Lebensereignisse.",
        warnungen: [],
      },
    });
    const gespeichert = await bestand();
    expect({
      personen: gespeichert.personen.length,
      archiviertePersonen: gespeichert.personen.filter((p) => p.archiviert)
        .length,
      elternKindBeziehungen: gespeichert.elternKindBeziehungen.length,
      partnerschaften: gespeichert.partnerschaften.length,
      lebensereignisse: gespeichert.lebensereignisse.length,
    }).toEqual(BEISPIELSTAMMBAUM_UMFANG);
    // Feste, als Beispieldaten erkennbare IDs.
    const ids = Object.values(gespeichert).flatMap((liste) =>
      liste.map((eintrag) => eintrag.id),
    );
    expect(ids.every((id) => id.startsWith("5eed0000-"))).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("enthält die Fälle, die die Ansichten darstellen müssen", async () => {
    await legeBeispielstammbaumAn(repositories);
    const {
      personen,
      elternKindBeziehungen,
      partnerschaften,
      lebensereignisse,
    } = await bestand();

    // Alle Präzisionen des Teildatums, alle Lebend-Kennzeichen.
    const praezisionen = new Set(
      [
        ...personen.flatMap((p) => [p.geburtsdatum, p.sterbedatum]),
        ...lebensereignisse.map((e) => e.datum),
      ].map((datum) => datum.praezision),
    );
    expect([...praezisionen].sort()).toEqual([
      "jahr",
      "monat",
      "tag",
      "unbekannt",
    ]);
    expect(new Set(personen.map((p) => p.lebend))).toEqual(
      new Set(["ja", "nein", "unbekannt"]),
    );

    // Alle Arten von Eltern-Kind-Beziehung, Partnerschaft und Ereignis.
    expect(new Set(elternKindBeziehungen.map((b) => b.typ))).toEqual(
      new Set(["biologisch", "adoptiert", "sozial", "unbekannt"]),
    );
    expect(new Set(partnerschaften.map((p) => p.art))).toEqual(
      new Set(["Ehe", "Partnerschaft", "unbekannt"]),
    );
    expect(new Set(partnerschaften.map((p) => p.status))).toEqual(
      new Set(["bestehend", "beendet", "unbekannt"]),
    );
    expect(new Set(lebensereignisse.map((e) => e.typ))).toEqual(
      new Set(["Heirat", "Scheidung", "Trennung"]),
    );

    // Wiederheirat desselben Paares: zwei getrennte Partnerschaften, jede
    // mit eigener Heirat.
    const paare = partnerschaften.map((p) => [...p.personIds].sort().join());
    const wiederheirat = partnerschaften.filter(
      (_, index) => paare.indexOf(paare[index] ?? "") !== index,
    );
    expect(wiederheirat).toHaveLength(1);
    const paar = paare[partnerschaften.indexOf(wiederheirat[0]!)];
    const partnerschaftenDesPaares = partnerschaften.filter(
      (_, index) => paare[index] === paar,
    );
    expect(partnerschaftenDesPaares).toHaveLength(2);
    for (const partnerschaft of partnerschaftenDesPaares) {
      expect(
        lebensereignisse.filter(
          (e) => e.partnerschaftId === partnerschaft.id && e.typ === "Heirat",
        ),
      ).toHaveLength(1);
    }

    // Adoption in der Familie: ein Kind mit drei Elternbeziehungen.
    const elternJeKind = new Map<string, number>();
    for (const beziehung of elternKindBeziehungen) {
      elternJeKind.set(
        beziehung.kindId,
        (elternJeKind.get(beziehung.kindId) ?? 0) + 1,
      );
    }
    expect(Math.max(...elternJeKind.values())).toBe(3);

    // Die archivierte Person hat Beziehungen; der Baum muss sie ausblenden.
    const archiviert = personen.filter((p) => p.archiviert);
    expect(archiviert).toHaveLength(1);
    expect(
      elternKindBeziehungen.some((b) => b.kindId === archiviert[0]!.id),
    ).toBe(true);
  });

  it("ist auffindbar wie andere Daten: „Uebung“ findet „Übung“, archivierte Personen markiert", async () => {
    await legeBeispielstammbaumAn(repositories);
    const personen = erstellePersonenverwaltung({ repositories });

    const uebung = await personen.suche("Uebung");
    const mustermann = await personen.suche("Mustermann");

    expect(
      uebung.ok && uebung.wert.map((p) => `${p.vorname} ${p.nachname}`),
    ).toEqual(["Otto Übung", "Grete Mustermann"]);
    expect(
      mustermann.ok && mustermann.wert.filter((p) => p.archiviert).length,
    ).toBe(1);
  });

  it("ist deterministisch: jeder Lauf in eine leere Datenbank ergibt denselben Bestand", async () => {
    await legeBeispielstammbaumAn(repositories);
    const ersterLauf = await bestand();
    await testdatenbank.leere();

    await legeBeispielstammbaumAn(repositories);

    expect(await bestand()).toEqual(ersterLauf);
  });

  it("ist idempotent: ein weiterer Lauf ändert nichts", async () => {
    await legeBeispielstammbaumAn(repositories);
    const vorher = await bestand();

    const ergebnis = await legeBeispielstammbaumAn(repositories);

    expect(ergebnis).toEqual({
      ok: true,
      wert: {
        ergebnis: "bereits-vorhanden",
        meldung:
          "Der Beispielstammbaum ist bereits vorhanden; es wurde nichts geändert.",
        warnungen: [],
      },
    });
    expect(await bestand()).toEqual(vorher);
  });

  it("schreibt nicht in eine Datenbank mit eigenen Daten", async () => {
    const personen = erstellePersonenverwaltung({
      repositories,
      neueId: () => "0f0f0f0f-0000-4000-8000-000000000001",
    });
    await personen.legeAn({ vorname: "Eigene", nachname: "Angabe" });
    const vorher = await bestand();

    const ergebnis = await legeBeispielstammbaumAn(repositories);

    expect(ergebnis.ok).toBe(false);
    expect(!ergebnis.ok && ergebnis.fehler).toEqual({
      code: "bestand-nicht-leer",
      meldung:
        "Die Datenbank enthält bereits andere Daten. Der Beispielstammbaum wird nur in eine leere Datenbank geschrieben, " +
        "damit sich Beispieldaten nicht mit eigenen Angaben mischen; es wurde nichts geändert.",
    });
    expect(await bestand()).toEqual(vorher);
  });

  it("ergänzt einen nur teilweise vorhandenen Beispielstammbaum nicht", async () => {
    await legeBeispielstammbaumAn(repositories);
    const [letztesEreignis] = (
      await repositories.lebensereignisse.alle()
    ).slice(-1);
    await repositories.lebensereignisse.loesche(letztesEreignis!.id);
    const vorher = await bestand();

    const ergebnis = await legeBeispielstammbaumAn(repositories);

    expect(!ergebnis.ok && ergebnis.fehler.code).toBe("bestand-nicht-leer");
    expect(!ergebnis.ok && ergebnis.fehler.meldung).toContain("nur teilweise");
    expect(await bestand()).toEqual(vorher);
  });

  it("hinterlässt nach einem Fehler beim Anlegen nichts (ganz oder gar nicht)", async () => {
    const fehlerhaft: Repositories = {
      ...repositories,
      transaktion: (arbeit) =>
        repositories.transaktion((transaktion) =>
          arbeit({
            ...transaktion,
            lebensereignisse: {
              ...transaktion.lebensereignisse,
              legeAn: () => Promise.reject(new Error("Simulierter Fehler")),
            },
          }),
        ),
    };

    await expect(legeBeispielstammbaumAn(fehlerhaft)).rejects.toThrow(
      "Simulierter Fehler",
    );

    expect(await bestand()).toEqual({
      personen: [],
      elternKindBeziehungen: [],
      partnerschaften: [],
      lebensereignisse: [],
    });
  });
});
