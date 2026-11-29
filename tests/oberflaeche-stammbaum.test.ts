import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { erstelleApi } from "@/app/api/_api/api";
import {
  erstellePersonenApi,
  type PersonenApi,
} from "@/app/personen/_ui/personen-api";
import { ordneAn } from "@/app/stammbaum/_ui/anordnung";
import { Detailpanel } from "@/app/stammbaum/_ui/detailpanel";
import { InteraktiveAnsicht } from "@/app/stammbaum/_ui/interaktive-ansicht";
import {
  erstelleStammbaumApi,
  type StammbaumApi,
} from "@/app/stammbaum/_ui/stammbaum-api";
import { SanduhrAnsicht } from "@/app/stammbaum/_ui/stammbaum-seite";
import { legeBeispielstammbaumAn } from "@/application/beispielstammbaum";
import type { Person } from "@/domain/person";
import type { Sanduhr } from "@/domain/sanduhr";

import { abrufUeber } from "./api-abruf";
import { erstelleTestdatenbank, type Testdatenbank } from "./testdatenbank";

// Die klassische und die interaktive Stammbaumansicht (ROADMAP P12, P13) über
// ihren API-Zugriff, verbunden mit den echten API-Routen (`erstelleApi`) und
// PostgreSQL in WebAssembly (PGlite) statt mit DATABASE_URL, mit dem
// erfundenen Beispielstammbaum.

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

/** Die Sanduhr um eine Person über die API. */
async function sanduhrUm(person: Person): Promise<Sanduhr> {
  const antwort = await stammbaum.sanduhr(person.id);
  if (!antwort.ok) {
    throw new Error(antwort.fehler.meldung);
  }
  return antwort.wert;
}

/** Die Kennungen der Personen in den Boxen, in der Reihenfolge der Zeichnung. */
function boxen(html: string): string[] {
  return [...html.matchAll(/data-person="([^"]*)"/g)].map(
    (treffer) => treffer[1] ?? "",
  );
}

/** Sichtbarer Text ohne Auszeichnung. */
function text(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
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

describe("Beide Ansichten mit dem Beispielstammbaum", () => {
  it("zeigen um jede nicht archivierte Person dieselben Personen, jede genau einmal, und dieselben Linien", async () => {
    const alle = await allePersonen();

    for (const person of alle.values()) {
      if (person.archiviert) {
        continue;
      }
      const sanduhr = await sanduhrUm(person);
      const klassisch = renderToStaticMarkup(
        createElement(SanduhrAnsicht, { sanduhr }),
      );
      const interaktiv = renderToStaticMarkup(
        createElement(InteraktiveAnsicht, { sanduhr }),
      );

      expect(boxen(interaktiv)).toStrictEqual(boxen(klassisch));
      expect(boxen(interaktiv)).toHaveLength(sanduhr.knoten.length);
      expect(new Set(boxen(interaktiv)).size).toBe(sanduhr.knoten.length);
      expect(
        boxen(interaktiv).some((id) =>
          [...alle.values()].some(
            (kandidat) => kandidat.id === id && kandidat.archiviert,
          ),
        ),
      ).toBe(false);
      const linien = (html: string) =>
        /<svg class="sanduhr-linien".*?<\/svg>/s.exec(html)?.[0];
      expect(linien(interaktiv)).toBeDefined();
      expect(linien(interaktiv)).toBe(linien(klassisch));
    }
  });

  it("zeigen im Detailpanel dieselben Angaben und das Lebend-Kennzeichen aus der Datenquelle", async () => {
    const alle = await allePersonen();
    const gesehen = new Set<string>();

    for (const mitte of alle.values()) {
      if (mitte.archiviert) {
        continue;
      }
      const sanduhr = await sanduhrUm(mitte);
      for (const { person } of sanduhr.knoten) {
        const [klassisch, interaktiv] = (
          ["klassisch", "interaktiv"] as const
        ).map((ansicht) =>
          text(
            renderToStaticMarkup(
              createElement(Detailpanel, {
                sanduhr,
                personId: person.id,
                waehle: () => undefined,
                ansicht,
              }),
            ),
          ),
        );
        const quelle = alle.get(person.vorname ?? "");

        expect(interaktiv).toBe(klassisch);
        expect(interaktiv).toContain(`Lebend-Kennzeichen ${quelle?.lebend}`);
        gesehen.add(quelle?.lebend ?? "");
      }
    }
    expect(gesehen).toStrictEqual(new Set(["ja", "nein", "unbekannt"]));
  });
});
