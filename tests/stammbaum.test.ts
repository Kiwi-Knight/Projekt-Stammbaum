import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { legeBeispielstammbaumAn } from "@/application/beispielstammbaum";
import type { Repositories } from "@/application/repositories";
import { erstelleStammbaumabfragen } from "@/application/stammbaum";
import type { Person } from "@/domain/person";
import type { Sanduhr } from "@/domain/sanduhr";

import { erstelleTestdatenbank, type Testdatenbank } from "./testdatenbank";

// Die Sanduhr für die Stammbaumansichten (ROADMAP P12) gegen PostgreSQL in
// WebAssembly (PGlite), mit den echten Repositories und dem erfundenen
// Beispielstammbaum.

let testdatenbank: Testdatenbank;
let repositories: Repositories;

beforeAll(async () => {
  testdatenbank = await erstelleTestdatenbank();
  repositories = testdatenbank.repositories;
}, 60_000);

beforeEach(async () => {
  await testdatenbank.leere();
});

afterAll(async () => {
  await testdatenbank.schliesse();
});

/** Legt den Beispielstammbaum an und liefert seine Personen nach Vornamen. */
async function beispielstammbaum(): Promise<ReadonlyMap<string, Person>> {
  const ergebnis = await legeBeispielstammbaumAn(repositories);
  expect(ergebnis.ok).toBe(true);
  const personen = await repositories.personen.alle();
  return new Map(personen.map((person) => [person.vorname ?? "", person]));
}

function gesucht(personen: ReadonlyMap<string, Person>, vorname: string) {
  const person = personen.get(vorname);
  if (person === undefined) {
    throw new Error(`${vorname} fehlt im Beispielstammbaum.`);
  }
  return person;
}

/** Die Sanduhr knapp: Knoten mit Rolle, Generation und Weg, Beziehungen mit Vornamen. */
function kurz(sanduhr: Sanduhr, personen: ReadonlyMap<string, Person>) {
  const vorname = new Map(
    [...personen.values()].map((person) => [person.id, person.vorname]),
  );
  return {
    knoten: sanduhr.knoten.map(({ person, rolle, generation, ueber }) => [
      person.vorname,
      rolle,
      generation,
      ueber === null ? null : vorname.get(ueber),
    ]),
    elternKind: sanduhr.elternKindBeziehungen.map(
      ({ elternteilId, kindId, typ }) =>
        `${vorname.get(elternteilId)} → ${vorname.get(kindId)} (${typ})`,
    ),
    partnerschaften: sanduhr.partnerschaften.map(
      ({ partnerschaft, lebensereignisse }) =>
        `${partnerschaft.personIds.map((id) => vorname.get(id)).join(" und ")}: ${lebensereignisse.map((ereignis) => ereignis.typ).join(", ")}`,
    ),
  };
}

describe("Sanduhr um eine Person", () => {
  it("zeigt um Hans Vorfahren, Nachkommen, Partnerin und Geschwister, ohne die archivierte Person", async () => {
    const personen = await beispielstammbaum();
    const hans = gesucht(personen, "Hans");

    const ergebnis = await erstelleStammbaumabfragen({ repositories }).sanduhr(
      hans.id,
    );

    if (!ergebnis.ok) {
      throw new Error(ergebnis.fehler.meldung);
    }
    expect(ergebnis.wert.mitteId).toBe(hans.id);
    expect(kurz(ergebnis.wert, personen)).toStrictEqual({
      knoten: [
        ["Hans", "mitte", 0, null],
        ["Karl", "vorfahr", -1, "Hans"],
        ["Erika", "vorfahr", -1, "Hans"],
        ["Jürgen", "nachkomme", 1, "Hans"],
        ["Paula", "nachkomme", 1, "Hans"],
        ["Tim", "nachkomme", 2, "Jürgen"],
        // Zwei Partnerschaften mit Grete, aber ein Knoten.
        ["Grete", "partner", 0, "Hans"],
        // Erich ist archiviert und fehlt.
        ["Liese", "geschwister", 0, "Karl"],
      ],
      elternKind: [
        "Karl → Hans (biologisch)",
        "Erika → Hans (biologisch)",
        "Karl → Liese (biologisch)",
        "Erika → Liese (biologisch)",
        "Hans → Jürgen (biologisch)",
        "Grete → Jürgen (biologisch)",
        // Paula ist über ihre leibliche Mutter Liese ein zweites Mal erreichbar.
        "Liese → Paula (biologisch)",
        "Hans → Paula (adoptiert)",
        "Grete → Paula (adoptiert)",
        "Jürgen → Tim (biologisch)",
      ],
      partnerschaften: [
        "Karl und Erika: Heirat",
        "Hans und Grete: Heirat, Scheidung",
        "Hans und Grete: Heirat",
      ],
    });
  });

  it("zeigt Karl und Erika um Paula nur einmal, obwohl Paula über zwei Wege von ihnen abstammt", async () => {
    const personen = await beispielstammbaum();
    const paula = gesucht(personen, "Paula");

    const ergebnis = await erstelleStammbaumabfragen({ repositories }).sanduhr(
      paula.id,
    );

    if (!ergebnis.ok) {
      throw new Error(ergebnis.fehler.meldung);
    }
    const { knoten, elternKind } = kurz(ergebnis.wert, personen);
    expect(knoten).toStrictEqual([
      ["Paula", "mitte", 0, null],
      ["Liese", "vorfahr", -1, "Paula"],
      ["Hans", "vorfahr", -1, "Paula"],
      ["Grete", "vorfahr", -1, "Paula"],
      ["Karl", "vorfahr", -2, "Liese"],
      ["Erika", "vorfahr", -2, "Liese"],
      ["Otto", "vorfahr", -2, "Grete"],
      ["Jürgen", "geschwister", 0, "Hans"],
    ]);
    // Beide Wege bleiben als Beziehungen erhalten.
    expect(elternKind).toEqual(
      expect.arrayContaining([
        "Karl → Hans (biologisch)",
        "Karl → Liese (biologisch)",
        "Erika → Hans (biologisch)",
        "Erika → Liese (biologisch)",
      ]),
    );
  });

  it("meldet eine archivierte, eine nicht erfasste und eine ungültige Person", async () => {
    const personen = await beispielstammbaum();
    const abfragen = erstelleStammbaumabfragen({ repositories });
    const unbekannt = "00000000-0000-4000-8000-000000000099";

    await expect(
      abfragen.sanduhr(gesucht(personen, "Erich").id),
    ).resolves.toStrictEqual({
      ok: false,
      fehler: {
        code: "archiviert",
        meldung:
          "Die Sanduhr kann nicht gezeigt werden. „Erich Mustermann“ ist archiviert und deshalb in den Stammbaumansichten ausgeblendet. Nach dem Wiederherstellen erscheint die Person dort wieder.",
      },
    });
    await expect(abfragen.sanduhr(unbekannt)).resolves.toStrictEqual({
      ok: false,
      fehler: {
        code: "nicht-gefunden",
        meldung: `Die Sanduhr kann nicht gezeigt werden. Es ist keine Person mit der ID ${unbekannt} erfasst.`,
      },
    });
    await expect(abfragen.sanduhr("abc")).resolves.toMatchObject({
      ok: false,
      fehler: { code: "ungueltige-eingabe", eingabefehler: [{ feld: "id" }] },
    });
  });

  it("liest alle Angaben in einer nur lesenden Transaktion vom selben Stand", async () => {
    const personen = await beispielstammbaum();
    const optionen: unknown[] = [];
    const mitProtokoll: Repositories = {
      ...repositories,
      transaktion: (arbeit, transaktionsoptionen) => {
        optionen.push(transaktionsoptionen);
        return repositories.transaktion(arbeit, transaktionsoptionen);
      },
    };

    await erstelleStammbaumabfragen({ repositories: mitProtokoll }).sanduhr(
      gesucht(personen, "Tim").id,
    );

    expect(optionen).toStrictEqual([{ nurLesend: true }]);
  });
});
