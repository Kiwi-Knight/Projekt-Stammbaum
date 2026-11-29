import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { erstelleApi } from "@/app/api/_api/api";
import {
  erstellePersonenApi,
  type PersonenApi,
} from "@/app/personen/_ui/personen-api";
import { ordneAn } from "@/app/stammbaum/_ui/anordnung";
import {
  erstelleStammbaumApi,
  type StammbaumApi,
} from "@/app/stammbaum/_ui/stammbaum-api";
import { legeBeispielstammbaumAn } from "@/application/beispielstammbaum";
import type { Person } from "@/domain/person";

import { abrufUeber } from "./api-abruf";
import { erstelleTestdatenbank, type Testdatenbank } from "./testdatenbank";

// Die klassische Stammbaumansicht (ROADMAP P12) über ihren API-Zugriff,
// verbunden mit den echten API-Routen (`erstelleApi`) und PostgreSQL in
// WebAssembly (PGlite) statt mit DATABASE_URL, mit dem erfundenen
// Beispielstammbaum.

let testdatenbank: Testdatenbank;
let personen: PersonenApi;
let stammbaum: StammbaumApi;

beforeAll(async () => {
  testdatenbank = await erstelleTestdatenbank();
  const abruf = abrufUeber(
    erstelleApi({
      repositories: () => testdatenbank.repositories,
      meldungZu: (fehler) => `Unerwartet: ${String(fehler)}`,
    }),
  );
  personen = erstellePersonenApi(abruf);
  stammbaum = erstelleStammbaumApi(abruf);
}, 60_000);

beforeEach(async () => {
  await testdatenbank.leere();
  await legeBeispielstammbaumAn(testdatenbank.repositories);
});

afterAll(async () => {
  await testdatenbank.schliesse();
});

/** Alle Personen des Beispielstammbaums über die API, nach Vornamen. */
async function allePersonen(): Promise<ReadonlyMap<string, Person>> {
  const antwort = await personen.suche("");
  if (!antwort.ok) {
    throw new Error(antwort.fehler.meldung);
  }
  return new Map(antwort.wert.map((person) => [person.vorname ?? "", person]));
}

function gesucht(alle: ReadonlyMap<string, Person>, vorname: string): Person {
  const person = alle.get(vorname);
  if (person === undefined) {
    throw new Error(`${vorname} fehlt im Beispielstammbaum.`);
  }
  return person;
}

describe("Klassische Ansicht mit dem Beispielstammbaum", () => {
  it("zeigt jede Person der Sanduhr in genau einer Box mit ihrem Namen, ohne archivierte Personen", async () => {
    const alle = await allePersonen();

    for (const vorname of ["Karl", "Hans", "Paula", "Tim", "Otto", "Sabine"]) {
      const antwort = await stammbaum.sanduhr(gesucht(alle, vorname).id);
      if (!antwort.ok) {
        throw new Error(antwort.fehler.meldung);
      }
      const boxen = ordneAn(antwort.wert).zeilen.flatMap(
        (zeile) => zeile.boxen,
      );
      const ids = boxen.map((box) => box.person.id);

      expect(new Set(ids).size).toBe(ids.length);
      expect(ids).toHaveLength(antwort.wert.knoten.length);
      expect(boxen.some((box) => box.person.archiviert)).toBe(false);
      expect(boxen.map((box) => box.name)).not.toContain("Erich Mustermann");
    }
  });

  it("zeigt um Hans die Sanduhr des Beispielstammbaums", async () => {
    const alle = await allePersonen();

    const antwort = await stammbaum.sanduhr(gesucht(alle, "Hans").id);

    if (!antwort.ok) {
      throw new Error(antwort.fehler.meldung);
    }
    expect(
      ordneAn(antwort.wert).zeilen.map((zeile) => [
        zeile.bezeichnung,
        zeile.boxen.map((box) => box.name),
      ]),
    ).toStrictEqual([
      ["Eltern", ["Karl Mustermann", "Erika Mustermann, geb. Beispiel"]],
      [
        "Gewählte Person mit Partnern und Geschwistern",
        ["Liese Mustermann", "Hans Mustermann", "Grete Mustermann, geb. Übung"],
      ],
      ["Kinder", ["Jürgen Mustermann", "Paula Mustermann"]],
      ["Enkel", ["Tim Beispiel"]],
    ]);
  });

  it("zeigt dieselben Daten wie die Datenquelle", async () => {
    const alle = await allePersonen();
    const tim = gesucht(alle, "Tim");

    const antwort = await stammbaum.sanduhr(tim.id);

    if (!antwort.ok) {
      throw new Error(antwort.fehler.meldung);
    }
    const sanduhr = antwort.wert;
    // Jede Person genau so, wie die Personenverwaltung sie liefert.
    for (const { person } of sanduhr.knoten) {
      expect(person).toStrictEqual(alle.get(person.vorname ?? ""));
    }
    // Jede Beziehung genau so, wie die Seite der jeweiligen Person sie zeigt.
    for (const { person } of sanduhr.knoten) {
      const beziehungen = await personen.beziehungen(person.id);
      if (!beziehungen.ok) {
        throw new Error(beziehungen.fehler.meldung);
      }
      const ids = new Set(sanduhr.knoten.map((knoten) => knoten.person.id));
      expect(
        sanduhr.elternKindBeziehungen.filter(
          (beziehung) => beziehung.kindId === person.id,
        ),
      ).toStrictEqual(
        beziehungen.wert.eltern.filter((beziehung) =>
          ids.has(beziehung.elternteilId),
        ),
      );
      expect(
        sanduhr.partnerschaften.filter(({ partnerschaft }) =>
          partnerschaft.personIds.includes(person.id),
        ),
      ).toStrictEqual(
        beziehungen.wert.partnerschaften.filter(({ partnerschaft }) =>
          partnerschaft.personIds.every((id) => ids.has(id)),
        ),
      );
    }
  });

  it("meldet eine archivierte, eine nicht erfasste Person und eine ungültige ID verständlich", async () => {
    const alle = await allePersonen();
    const unbekannt = "00000000-0000-4000-8000-000000000099";

    await expect(
      stammbaum.sanduhr(gesucht(alle, "Erich").id),
    ).resolves.toMatchObject({
      ok: false,
      fehler: {
        code: "archiviert",
        meldung: expect.stringContaining(
          "„Erich Mustermann“ ist archiviert und deshalb in den Stammbaumansichten ausgeblendet.",
        ),
      },
    });
    await expect(stammbaum.sanduhr(unbekannt)).resolves.toMatchObject({
      ok: false,
      fehler: { code: "nicht-gefunden" },
    });
    await expect(stammbaum.sanduhr("abc")).resolves.toMatchObject({
      ok: false,
      fehler: { code: "ungueltige-eingabe" },
    });
  });
});
