import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { Antwort } from "@/app/_ui/api-client";
import { formularfehlerZu } from "@/app/_ui/formularfehler";
import { erstelleApi } from "@/app/api/_api/api";
import {
  beziehungenZurAnzeige,
  beziehungsfeldZu,
  elternKindAenderung,
  ereignisangaben,
  ereigniswerteAus,
  kreislinie,
  linientext,
  neueElternKindBeziehung,
  neuePartnerschaft,
  partnerschaftAenderung,
} from "@/app/personen/_ui/beziehungen";
import {
  type BeziehungenApi,
  erstelleBeziehungenApi,
} from "@/app/personen/_ui/beziehungen-api";
import {
  erstellePersonenApi,
  type PersonenApi,
} from "@/app/personen/_ui/personen-api";
import { legeBeispielstammbaumAn } from "@/application/beispielstammbaum";
import { anzeigename } from "@/domain/anzeigename";
import type { Person } from "@/domain/person";

import { abrufUeber } from "./api-abruf";
import { erstelleTestdatenbank, type Testdatenbank } from "./testdatenbank";

// Beziehungen, Partnerschaften und Lebensereignisse in der Oberfläche
// (ROADMAP P11b) über ihren API-Zugriff, verbunden mit den echten API-Routen
// (`erstelleApi`) und PostgreSQL in WebAssembly (PGlite) statt mit
// DATABASE_URL. Die Angaben entstehen wie in den Formularen der Seite einer
// Person. Alle Daten sind erfunden.

let testdatenbank: Testdatenbank;
let personen: PersonenApi;
let beziehungen: BeziehungenApi;

beforeAll(async () => {
  testdatenbank = await erstelleTestdatenbank();
  const abruf = abrufUeber(
    erstelleApi({
      repositories: () => testdatenbank.repositories,
      meldungZu: (fehler) => `Unerwartet: ${String(fehler)}`,
    }),
  );
  personen = erstellePersonenApi(abruf);
  beziehungen = erstelleBeziehungenApi(abruf);
}, 60_000);

beforeEach(async () => {
  await testdatenbank.leere();
});

afterAll(async () => {
  await testdatenbank.schliesse();
});

/** Der Wert eines gelungenen Aufrufs; sonst scheitert der Test. */
function wert<T, F>(antwort: Antwort<T, F>): T {
  if (!antwort.ok) {
    throw new Error(`Erfolg erwartet, erhalten: ${JSON.stringify(antwort)}`);
  }
  return antwort.wert;
}

/** Der Fehler eines gescheiterten Aufrufs; sonst scheitert der Test. */
function fehler<T, F>(antwort: Antwort<T, F>) {
  if (antwort.ok) {
    throw new Error(`Fehler erwartet, erhalten: ${JSON.stringify(antwort)}`);
  }
  return antwort.fehler;
}

async function person(vorname: string, nachname = "Beispiel"): Promise<Person> {
  return wert(await personen.legeAn({ vorname, nachname })).person;
}

/** Die Beziehungen, wie die Seite der Person sie anzeigt. */
async function anzeige(von: Person) {
  return beziehungenZurAnzeige(
    von.id,
    wert(await personen.beziehungen(von.id)),
  );
}

describe("Beziehungen auf der Seite einer Person", () => {
  it("Durchstich: Elternteil, Kind und Partnerschaft mit Heirat anlegen, ändern und entfernen", async () => {
    const paula = await person("Paula");
    const liese = await person("Liese");
    const grete = await person("Grete");
    const tim = await person("Tim");
    const hans = await person("Hans");

    const elternteil = wert(
      await beziehungen.elternKind.legeAn(
        neueElternKindBeziehung(paula.id, "elternteil", liese.id, "unbekannt"),
      ),
    ).elternKindBeziehung;
    const kind = wert(
      await beziehungen.elternKind.legeAn(
        neueElternKindBeziehung(paula.id, "kind", tim.id, "biologisch"),
      ),
    ).elternKindBeziehung;
    const partnerschaft = wert(
      await beziehungen.partnerschaft.legeAn(
        neuePartnerschaft(paula.id, hans.id, "Ehe", "bestehend"),
      ),
    ).partnerschaft;
    const heiratsangaben = ereignisangaben({
      typ: "Heirat",
      datum: "12.06.1950",
    });
    if (!heiratsangaben.ok) {
      throw new Error(heiratsangaben.datum);
    }
    const heirat = wert(
      await beziehungen.lebensereignis.legeAn({
        ...heiratsangaben.angaben,
        partnerschaftId: partnerschaft.id,
      }),
    ).lebensereignis;

    const angelegt = await anzeige(paula);
    expect(angelegt.eltern.map(({ person: p, typ }) => [p.name, typ])).toEqual([
      ["Liese Beispiel", "Art der Beziehung unbekannt"],
    ]);
    expect(angelegt.kinder.map(({ person: p, typ }) => [p.name, typ])).toEqual([
      ["Tim Beispiel", "biologisch"],
    ]);
    expect(
      angelegt.partnerschaften.map((eintrag) => [
        eintrag.art,
        eintrag.person.name,
        eintrag.status,
        eintrag.ereignisse.map(({ text }) => text),
      ]),
    ).toEqual([
      ["Ehe", "Hans Beispiel", "bestehend", ["Heirat (12. Juni 1950)"]],
    ]);
    // Auf Tims Seite erscheint Paula als Elternteil.
    expect((await anzeige(tim)).eltern.map(({ person: p }) => p.name)).toEqual([
      "Paula Beispiel",
    ]);

    // Ändern: nur geänderte Angaben gehen an die API.
    const geaendertesElternteil = wert(
      await beziehungen.elternKind.aendere(
        elternteil.id,
        elternKindAenderung(elternteil, "elternteil", grete.id, "adoptiert"),
      ),
    ).elternKindBeziehung;
    const geaenderteEhe = wert(
      await beziehungen.partnerschaft.aendere(
        partnerschaft.id,
        partnerschaftAenderung(
          partnerschaft,
          paula.id,
          hans.id,
          "Ehe",
          "beendet",
        ),
      ),
    ).partnerschaft;
    const jahr = ereignisangaben(
      { typ: "Heirat", datum: "1950" },
      ereigniswerteAus(heirat),
    );
    expect(jahr).toStrictEqual({
      ok: true,
      angaben: { datum: { praezision: "jahr", jahr: 1950 } },
    });
    const ungenauer = wert(
      await beziehungen.lebensereignis.aendere(
        heirat.id,
        jahr.ok ? jahr.angaben : {},
      ),
    ).lebensereignis;

    expect(geaendertesElternteil).toStrictEqual({
      ...elternteil,
      elternteilId: grete.id,
      typ: "adoptiert",
    });
    expect(geaenderteEhe).toStrictEqual({
      ...partnerschaft,
      status: "beendet",
    });
    // Aus dem Tagesdatum wird ein Jahr, ohne dass ein Tag erfunden oder behalten wird.
    expect(ungenauer).toStrictEqual({
      ...heirat,
      datum: { praezision: "jahr", jahr: 1950 },
    });

    // Entfernen: Die Personen bleiben erhalten.
    wert(await beziehungen.elternKind.entferne(elternteil.id));
    wert(await beziehungen.elternKind.entferne(kind.id));
    wert(await beziehungen.lebensereignis.entferne(heirat.id));
    wert(await beziehungen.partnerschaft.entferne(partnerschaft.id, []));

    expect(wert(await personen.beziehungen(paula.id))).toStrictEqual({
      eltern: [],
      kinder: [],
      partnerschaften: [],
      personen: [],
    });
    expect(wert(await personen.suche(""))).toHaveLength(5);
  });

  it("entfernt eine Partnerschaft mit Ereignissen erst nach Bestätigung genau dieser Ereignisse", async () => {
    const anna = await person("Anna");
    const ben = await person("Ben");
    const partnerschaft = wert(
      await beziehungen.partnerschaft.legeAn(
        neuePartnerschaft(anna.id, ben.id, "Ehe", "beendet"),
      ),
    ).partnerschaft;
    const heirat = wert(
      await beziehungen.lebensereignis.legeAn({
        typ: "Heirat",
        partnerschaftId: partnerschaft.id,
        datum: { praezision: "jahr", jahr: 1950 },
      }),
    ).lebensereignis;
    // Die Seite zeigt die Heirat und fragt nach; inzwischen kommt eine Scheidung hinzu.
    const angezeigt =
      (await anzeige(anna)).partnerschaften[0]?.ereignisse ?? [];
    const scheidung = wert(
      await beziehungen.lebensereignis.legeAn({
        typ: "Scheidung",
        partnerschaftId: partnerschaft.id,
      }),
    ).lebensereignis;

    const rueckfrage = fehler(
      await beziehungen.partnerschaft.entferne(
        partnerschaft.id,
        angezeigt.map(({ ereignis }) => ereignis.id),
      ),
    );

    expect(angezeigt.map(({ text }) => text)).toEqual(["Heirat (1950)"]);
    expect(rueckfrage).toStrictEqual({
      code: "bestaetigung-erforderlich",
      meldung:
        "Die Bestätigung passt nicht zum aktuellen Stand; bisher wurde nichts entfernt. " +
        "An der Partnerschaft hängen 2 Lebensereignisse: Heirat (1950) und Scheidung (Datum unbekannt). " +
        "Sie werden beim Entfernen mitentfernt und müssen dafür neu bestätigt werden.",
      lebensereignisse: [heirat, scheidung],
    });
    expect((await anzeige(anna)).partnerschaften).toHaveLength(1);

    // Die erneute Rückfrage bestätigt den aktuellen Stand.
    const entfernt = wert(
      await beziehungen.partnerschaft.entferne(
        partnerschaft.id,
        rueckfrage.code === "bestaetigung-erforderlich"
          ? rueckfrage.lebensereignisse.map(({ id }) => id)
          : [],
      ),
    );

    expect(entfernt).toStrictEqual({
      partnerschaft,
      lebensereignisse: [heirat, scheidung],
    });
    expect((await anzeige(anna)).partnerschaften).toEqual([]);
  });
});

describe("Warnungen und blockierende Regeln in der Oberfläche", () => {
  it("nennt bei einem Kreis in der Abstammung die Linie mit Anzeigenamen", async () => {
    const karl = await person("Karl");
    const hans = await person("Hans");
    const juergen = await person("Jürgen");
    for (const [elternteil, kind] of [
      [karl, hans],
      [hans, juergen],
    ] as const) {
      wert(
        await beziehungen.elternKind.legeAn(
          neueElternKindBeziehung(
            kind.id,
            "elternteil",
            elternteil.id,
            "biologisch",
          ),
        ),
      );
    }

    // Auf Karls Seite: Jürgen als Elternteil eintragen.
    const abgelehnt = fehler(
      await beziehungen.elternKind.legeAn(
        neueElternKindBeziehung(karl.id, "elternteil", juergen.id, "unbekannt"),
      ),
    );
    const linie = kreislinie(abgelehnt) ?? [];
    const namen = await Promise.all(
      linie.map(async (id) => anzeigename(wert(await personen.finde(id)))),
    );

    expect(formularfehlerZu(abgelehnt, beziehungsfeldZu)).toStrictEqual({
      felder: {},
      allgemein:
        "Die Eltern-Kind-Beziehung kann nicht angelegt werden. " +
        "Diese Beziehung würde einen Kreis in der Abstammung erzeugen: Die Elternperson ist bereits ein Nachkomme der Kindperson.",
    });
    expect(linientext(namen)).toBe(
      "Bestehende Abstammungslinie, jeweils Elternteil → Kind: Karl Beispiel → Hans Beispiel → Jürgen Beispiel.",
    );
    expect((await anzeige(karl)).eltern).toEqual([]);
  });

  it("meldet ungültige Angaben an ihrem Feld und speichert trotz Warnungen", async () => {
    const anna = await person("Anna");
    const ben = await person("Ben");
    const partnerschaft = wert(
      await beziehungen.partnerschaft.legeAn(
        neuePartnerschaft(anna.id, ben.id, "Ehe", "bestehend"),
      ),
    ).partnerschaft;

    // Ohne gewählten Typ: Die Meldung steht am Feld „Typ“.
    const ohneTyp = ereignisangaben({ typ: "", datum: "1960" });
    const abgelehnt = fehler(
      await beziehungen.lebensereignis.legeAn({
        ...(ohneTyp.ok ? ohneTyp.angaben : {}),
        partnerschaftId: partnerschaft.id,
      }),
    );
    // Eine Scheidung bei „bestehend“ wird gespeichert und gewarnt.
    const scheidung = wert(
      await beziehungen.lebensereignis.legeAn({
        typ: "Scheidung",
        partnerschaftId: partnerschaft.id,
        datum: { praezision: "jahr", jahr: 1960 },
      }),
    );
    // Ein Verweis auf eine archivierte Person ist erlaubt, aber gewarnt.
    wert(await personen.archiviere(ben.id));
    const kind = wert(
      await beziehungen.elternKind.legeAn(
        neueElternKindBeziehung(anna.id, "kind", ben.id, "unbekannt"),
      ),
    );
    // Dieselbe Person auf beiden Seiten lehnt die Domain ab.
    const mitSichSelbst = fehler(
      await beziehungen.partnerschaft.legeAn(
        neuePartnerschaft(anna.id, anna.id, "unbekannt", "unbekannt"),
      ),
    );

    expect(formularfehlerZu(abgelehnt, beziehungsfeldZu)).toStrictEqual({
      felder: { typ: "Die Angabe „Typ“ fehlt." },
      allgemein: "Bitte die markierten Angaben prüfen.",
    });
    expect(scheidung.warnungen.map(({ code }) => code)).toEqual([
      "partnerschaftsstatus-widerspricht-ereignis",
    ]);
    expect(kind.warnungen.map(({ meldung }) => meldung)).toEqual([
      "Die Kindperson ist archiviert. Sie und diese Beziehung erscheinen erst nach dem Wiederherstellen im Stammbaum. Bitte prüfen; es wird nichts automatisch wiederhergestellt.",
    ]);
    expect((await anzeige(anna)).kinder[0]?.person.archiviert).toBe(true);
    expect(mitSichSelbst.meldung).toBe(
      "Die Partnerschaft kann nicht angelegt werden. Eine Partnerschaft braucht zwei verschiedene Personen.",
    );
  });
});

describe("Beispielstammbaum", () => {
  it("zeigt alle drei Elternbeziehungen von Paula und ordnet die Partnerschaften von Hans nach Datum", async () => {
    await legeBeispielstammbaumAn(testdatenbank.repositories);
    const alle = wert(await personen.suche(""));
    const finde = (vorname: string) => {
      const gefunden = alle.find((p) => p.vorname === vorname);
      if (gefunden === undefined) {
        throw new Error(`${vorname} fehlt im Beispielstammbaum.`);
      }
      return gefunden;
    };

    const paula = await anzeige(finde("Paula"));
    const hans = await anzeige(finde("Hans"));

    expect(paula.eltern.map(({ person: p, typ }) => [p.name, typ])).toEqual([
      [anzeigename(finde("Liese")), "biologisch"],
      [anzeigename(finde("Hans")), "adoptiert"],
      [anzeigename(finde("Grete")), "adoptiert"],
    ]);
    expect(paula.elternplatzFrei).toBe(false);
    expect(paula.elternhinweis).toContain("Erfasst sind 3 Elternbeziehungen.");
    // Wiederheirat: zwei Partnerschaften mit Grete, die frühere zuerst.
    expect(
      hans.partnerschaften.map(({ ereignisse }) =>
        ereignisse.map(({ text }) => text),
      ),
    ).toEqual([
      ["Heirat (1948)", "Scheidung (15. Juni 1955)"],
      ["Heirat (Mai 1957)"],
    ]);
  });
});
