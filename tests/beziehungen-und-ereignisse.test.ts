import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type {
  Anwendungsumgebung,
  Ergebnis,
} from "@/application/anwendungsfall";
import {
  type ElternKindVerwaltung,
  erstelleElternKindVerwaltung,
} from "@/application/eltern-kind-beziehungen";
import {
  type Ereignisverwaltung,
  erstelleEreignisverwaltung,
} from "@/application/lebensereignisse";
import {
  erstellePartnerschaftsverwaltung,
  type Partnerschaftsverwaltung,
} from "@/application/partnerschaften";
import {
  erstellePersonenverwaltung,
  type Personenverwaltung,
} from "@/application/personen";
import type { Repositories } from "@/application/repositories";
import type {
  Lebensereignis,
  LebensereignisTyp,
} from "@/domain/lebensereignis";
import type { Partnerschaft } from "@/domain/partnerschaft";
import type { Person } from "@/domain/person";
import type { Teildatum } from "@/domain/teildatum";

import { erstelleTestdatenbank, type Testdatenbank } from "./testdatenbank";

// Anwendungsfälle für Eltern-Kind-Beziehungen, Partnerschaften und
// Lebensereignisse gegen PostgreSQL in WebAssembly (PGlite), mit den echten
// Repositories. IDs werden fortlaufend vergeben; alle Daten sind erfunden.

let testdatenbank: Testdatenbank;
let repositories: Repositories;
let umgebung: Anwendungsumgebung;
let personen: Personenverwaltung;
let elternKind: ElternKindVerwaltung;
let partnerschaften: Partnerschaftsverwaltung;
let ereignisse: Ereignisverwaltung;

const uuid = (nummer: number) =>
  `00000000-0000-4000-8000-${String(nummer).padStart(12, "0")}`;

beforeAll(async () => {
  testdatenbank = await erstelleTestdatenbank();
  repositories = testdatenbank.repositories;
}, 60_000);

beforeEach(async () => {
  await testdatenbank.leere();
  let nummer = 0;
  umgebung = { repositories, neueId: () => uuid((nummer += 1)) };
  personen = erstellePersonenverwaltung(umgebung);
  elternKind = erstelleElternKindVerwaltung(umgebung);
  partnerschaften = erstellePartnerschaftsverwaltung(umgebung);
  ereignisse = erstelleEreignisverwaltung(umgebung);
});

afterAll(async () => {
  await testdatenbank.schliesse();
});

// ---------------------------------------------------------------------------
// Hilfen
// ---------------------------------------------------------------------------

/** Der Wert eines erfolgreichen Ergebnisses; sonst scheitert der Test. */
function wert<T, F>(ergebnis: Ergebnis<T, F>): T {
  if (!ergebnis.ok) {
    throw new Error(`Erfolg erwartet, erhalten: ${JSON.stringify(ergebnis)}`);
  }
  return ergebnis.wert;
}

/** Der Fehler eines gescheiterten Ergebnisses; sonst scheitert der Test. */
function fehler<T, F>(ergebnis: Ergebnis<T, F>): F {
  if (ergebnis.ok) {
    throw new Error(`Fehler erwartet, erhalten: ${JSON.stringify(ergebnis)}`);
  }
  return ergebnis.fehler;
}

async function lege(vorname: string): Promise<Person> {
  return wert(await personen.legeAn({ vorname })).person;
}

async function paar(
  erste: Person,
  zweite: Person,
  angaben: object = {},
): Promise<Partnerschaft> {
  return wert(
    await partnerschaften.legeAn({
      personIds: [erste.id, zweite.id],
      ...angaben,
    }),
  ).partnerschaft;
}

async function ereignis(
  zu: Partnerschaft,
  typ: LebensereignisTyp,
  datum: Teildatum,
): Promise<Lebensereignis> {
  return wert(await ereignisse.legeAn({ typ, partnerschaftId: zu.id, datum }))
    .lebensereignis;
}

const JAHR_1950: Teildatum = { praezision: "jahr", jahr: 1950 };
const JAHR_1960: Teildatum = { praezision: "jahr", jahr: 1960 };
const UNBEKANNT: Teildatum = { praezision: "unbekannt" };

const MELDUNG_ID =
  "Die Angabe „ID“ muss eine UUID in Kleinbuchstaben sein (Format xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx).";
const MELDUNG_SELBSTBEZUG =
  "Eine Person kann nicht ihr eigener Elternteil sein.";
const MELDUNG_ZYKLUS =
  "Diese Beziehung würde einen Kreis in der Abstammung erzeugen: Die Elternperson ist bereits ein Nachkomme der Kindperson.";
const MELDUNG_GLEICHE_PERSON =
  "Eine Partnerschaft braucht zwei verschiedene Personen.";

// ---------------------------------------------------------------------------
// Eltern-Kind-Beziehungen
// ---------------------------------------------------------------------------

describe("Eltern-Kind-Beziehung anlegen", () => {
  it("legt eine Beziehung an; ohne Typ ist er „unbekannt“", async () => {
    const mutter = await lege("Erika");
    const kind = await lege("Lea");

    const ergebnis = wert(
      await elternKind.legeAn({ elternteilId: mutter.id, kindId: kind.id }),
    );

    expect(ergebnis).toStrictEqual({
      elternKindBeziehung: {
        id: uuid(3),
        elternteilId: mutter.id,
        kindId: kind.id,
        typ: "unbekannt",
      },
      warnungen: [],
    });
    expect(await repositories.elternKindBeziehungen.alle()).toStrictEqual([
      ergebnis.elternKindBeziehung,
    ]);
  });

  it("blockiert den Selbstbezug und speichert nichts", async () => {
    const erika = await lege("Erika");

    expect(
      fehler(
        await elternKind.legeAn({
          elternteilId: erika.id,
          kindId: erika.id,
          typ: "biologisch",
        }),
      ),
    ).toStrictEqual({
      code: "regel-verletzt",
      meldung: `Die Eltern-Kind-Beziehung kann nicht angelegt werden. ${MELDUNG_SELBSTBEZUG}`,
      verstoesse: [
        {
          code: "selbstbezug",
          meldung: MELDUNG_SELBSTBEZUG,
          personIds: [erika.id],
        },
      ],
    });
    expect(await repositories.elternKindBeziehungen.alle()).toEqual([]);
  });

  it("blockiert einen Kreis in der Abstammung, auch über andere Typen, und nennt die bestehende Linie", async () => {
    const grossmutter = await lege("Erika");
    const mutter = await lege("Lea");
    const kind = await lege("Max");
    wert(
      await elternKind.legeAn({
        elternteilId: grossmutter.id,
        kindId: mutter.id,
        typ: "biologisch",
      }),
    );
    wert(
      await elternKind.legeAn({
        elternteilId: mutter.id,
        kindId: kind.id,
        typ: "sozial",
      }),
    );
    const vorher = await repositories.elternKindBeziehungen.alle();

    expect(
      fehler(
        await elternKind.legeAn({
          elternteilId: kind.id,
          kindId: grossmutter.id,
          typ: "adoptiert",
        }),
      ),
    ).toStrictEqual({
      code: "regel-verletzt",
      meldung: `Die Eltern-Kind-Beziehung kann nicht angelegt werden. ${MELDUNG_ZYKLUS}`,
      verstoesse: [
        {
          code: "zyklus",
          meldung: MELDUNG_ZYKLUS,
          personIds: [grossmutter.id, mutter.id, kind.id],
        },
      ],
    });
    expect(await repositories.elternKindBeziehungen.alle()).toStrictEqual(
      vorher,
    );
  });

  it("blockiert nicht erfasste Eltern- und Kindpersonen", async () => {
    const ergebnis = fehler(
      await elternKind.legeAn({ elternteilId: uuid(98), kindId: uuid(99) }),
    );

    expect(ergebnis).toMatchObject({
      code: "regel-verletzt",
      verstoesse: [
        { code: "elternperson-nicht-erfasst", personIds: [uuid(98)] },
        { code: "kindperson-nicht-erfasst", personIds: [uuid(99)] },
      ],
    });
  });

  it("blockiert eine doppelte Beziehung gleichen Typs und erlaubt einen anderen Typ", async () => {
    const mutter = await lege("Erika");
    const kind = await lege("Lea");
    const angaben = { elternteilId: mutter.id, kindId: kind.id };
    wert(await elternKind.legeAn({ ...angaben, typ: "biologisch" }));

    expect(
      fehler(await elternKind.legeAn({ ...angaben, typ: "biologisch" })),
    ).toMatchObject({
      code: "regel-verletzt",
      verstoesse: [{ code: "elternbeziehung-bereits-erfasst" }],
    });
    wert(await elternKind.legeAn({ ...angaben, typ: "adoptiert" }));
    expect(
      (await repositories.elternKindBeziehungen.alle()).map(({ typ }) => typ),
    ).toEqual(["biologisch", "adoptiert"]);
  });

  it("speichert trotz Verweis auf eine archivierte Person und warnt", async () => {
    const mutter = await lege("Erika");
    const kind = await lege("Lea");
    wert(await personen.archiviere(mutter.id));

    const { elternKindBeziehung, warnungen } = wert(
      await elternKind.legeAn({ elternteilId: mutter.id, kindId: kind.id }),
    );

    expect(warnungen).toMatchObject([
      { code: "verweis-auf-archivierte-person", personIds: [mutter.id] },
    ]);
    expect(
      await repositories.elternKindBeziehungen.finde(elternKindBeziehung.id),
    ).toStrictEqual(elternKindBeziehung);
  });

  it("meldet ungültige Angaben einzeln und speichert nichts", async () => {
    const ergebnis = fehler(
      await elternKind.legeAn({ elternteilId: "Erika", typ: "leiblich" }),
    );

    expect(ergebnis.code).toBe("ungueltige-eingabe");
    expect(ergebnis.meldung).toMatch(
      /^Die Eltern-Kind-Beziehung kann nicht angelegt werden\. /,
    );
    expect(
      "eingabefehler" in ergebnis &&
        ergebnis.eingabefehler.map(({ feld }) => feld),
    ).toEqual(["elternteilId", "kindId", "typ"]);
    expect(await repositories.elternKindBeziehungen.alle()).toEqual([]);
  });
});

describe("Eltern-Kind-Beziehung ändern", () => {
  it("ändert Typ und Personen; die ID bleibt, und die bisherige Fassung ist kein Konflikt", async () => {
    const mutter = await lege("Erika");
    const vater = await lege("Max");
    const kind = await lege("Lea");
    const { elternKindBeziehung } = wert(
      await elternKind.legeAn({
        elternteilId: mutter.id,
        kindId: kind.id,
        typ: "biologisch",
      }),
    );

    const neuerTyp = wert(
      await elternKind.aendere(elternKindBeziehung.id, { typ: "adoptiert" }),
    );
    const neuerElternteil = wert(
      await elternKind.aendere(elternKindBeziehung.id, {
        elternteilId: vater.id,
      }),
    );

    expect(neuerTyp).toStrictEqual({
      elternKindBeziehung: { ...elternKindBeziehung, typ: "adoptiert" },
      warnungen: [],
    });
    expect(neuerElternteil.elternKindBeziehung).toStrictEqual({
      ...elternKindBeziehung,
      elternteilId: vater.id,
      typ: "adoptiert",
    });
    expect(await repositories.elternKindBeziehungen.alle()).toStrictEqual([
      neuerElternteil.elternKindBeziehung,
    ]);
  });

  it("blockiert eine Änderung, die einen Kreis schließt, und lässt die Beziehung unverändert", async () => {
    const a = await lege("Erika");
    const b = await lege("Lea");
    const c = await lege("Max");
    const { elternKindBeziehung: aZuB } = wert(
      await elternKind.legeAn({ elternteilId: a.id, kindId: b.id }),
    );
    wert(await elternKind.legeAn({ elternteilId: b.id, kindId: c.id }));

    expect(
      fehler(await elternKind.aendere(aZuB.id, { elternteilId: c.id })),
    ).toStrictEqual({
      code: "regel-verletzt",
      meldung: `Die Eltern-Kind-Beziehung kann nicht geändert werden. ${MELDUNG_ZYKLUS}`,
      verstoesse: [
        { code: "zyklus", meldung: MELDUNG_ZYKLUS, personIds: [b.id, c.id] },
      ],
    });
    expect(
      fehler(await elternKind.aendere(aZuB.id, { kindId: a.id })),
    ).toMatchObject({ verstoesse: [{ code: "selbstbezug" }] });
    expect(
      await repositories.elternKindBeziehungen.finde(aZuB.id),
    ).toStrictEqual(aZuB);
  });

  it("meldet eine nicht erfasste Beziehung, eine ungültige ID und eine geänderte ID", async () => {
    const mutter = await lege("Erika");
    const kind = await lege("Lea");
    const { elternKindBeziehung } = wert(
      await elternKind.legeAn({ elternteilId: mutter.id, kindId: kind.id }),
    );

    expect(
      fehler(await elternKind.aendere(uuid(99), { typ: "sozial" })),
    ).toStrictEqual({
      code: "nicht-gefunden",
      meldung: `Die Eltern-Kind-Beziehung kann nicht geändert werden. Es ist keine Eltern-Kind-Beziehung mit der ID ${uuid(99)} erfasst.`,
    });
    expect(fehler(await elternKind.aendere("ABC", {}))).toStrictEqual({
      code: "ungueltige-eingabe",
      meldung: `Die Eltern-Kind-Beziehung kann nicht geändert werden. ${MELDUNG_ID}`,
      eingabefehler: [{ feld: "id", meldung: MELDUNG_ID }],
    });
    expect(
      fehler(await elternKind.aendere(elternKindBeziehung.id, { id: uuid(99) }))
        .meldung,
    ).toBe(
      "Die Eltern-Kind-Beziehung kann nicht geändert werden. Für die Änderung einer Eltern-Kind-Beziehung nicht vorgesehene Angabe(n): id.",
    );
  });
});

describe("Eltern-Kind-Beziehung entfernen", () => {
  it("entfernt die Beziehung und liefert ihren letzten Stand", async () => {
    const mutter = await lege("Erika");
    const kind = await lege("Lea");
    const { elternKindBeziehung } = wert(
      await elternKind.legeAn({ elternteilId: mutter.id, kindId: kind.id }),
    );

    expect(
      wert(await elternKind.entferne(elternKindBeziehung.id)),
    ).toStrictEqual(elternKindBeziehung);
    expect(await repositories.elternKindBeziehungen.alle()).toEqual([]);
    expect(
      fehler(await elternKind.entferne(elternKindBeziehung.id)),
    ).toStrictEqual({
      code: "nicht-gefunden",
      meldung: `Die Eltern-Kind-Beziehung kann nicht entfernt werden. Es ist keine Eltern-Kind-Beziehung mit der ID ${elternKindBeziehung.id} erfasst.`,
    });
    // Ohne Verweise ist das geführte Löschen der Person nun möglich.
    expect(wert(await personen.loesche(kind.id))).toStrictEqual(kind);
  });

  it("meldet eine ungültige ID", async () => {
    expect(fehler(await elternKind.entferne(42))).toStrictEqual({
      code: "ungueltige-eingabe",
      meldung: `Die Eltern-Kind-Beziehung kann nicht entfernt werden. ${MELDUNG_ID}`,
      eingabefehler: [{ feld: "id", meldung: MELDUNG_ID }],
    });
  });
});

// ---------------------------------------------------------------------------
// Partnerschaften
// ---------------------------------------------------------------------------

describe("Partnerschaft anlegen", () => {
  it("legt eine Partnerschaft an; ohne Angabe sind Art und Status „unbekannt“", async () => {
    const erika = await lege("Erika");
    const max = await lege("Max");

    expect(
      wert(await partnerschaften.legeAn({ personIds: [erika.id, max.id] })),
    ).toStrictEqual({
      partnerschaft: {
        id: uuid(3),
        personIds: [erika.id, max.id],
        art: "unbekannt",
        status: "unbekannt",
      },
      warnungen: [],
    });
  });

  it("braucht zwei verschiedene, erfasste Personen und speichert sonst nichts", async () => {
    const erika = await lege("Erika");

    expect(
      fehler(await partnerschaften.legeAn({ personIds: [erika.id, erika.id] })),
    ).toStrictEqual({
      code: "regel-verletzt",
      meldung: `Die Partnerschaft kann nicht angelegt werden. ${MELDUNG_GLEICHE_PERSON}`,
      verstoesse: [
        {
          code: "partnerschaft-gleiche-person",
          meldung: MELDUNG_GLEICHE_PERSON,
          personIds: [erika.id],
        },
      ],
    });
    expect(
      fehler(await partnerschaften.legeAn({ personIds: [erika.id, uuid(99)] })),
    ).toMatchObject({
      code: "regel-verletzt",
      verstoesse: [
        { code: "partnerschaft-person-nicht-erfasst", personIds: [uuid(99)] },
      ],
    });
    expect(await repositories.partnerschaften.alle()).toEqual([]);
  });

  it("nimmt kein Datum an, weil Daten nur im Lebensereignis leben", async () => {
    const erika = await lege("Erika");
    const max = await lege("Max");

    expect(
      fehler(
        await partnerschaften.legeAn({
          personIds: [erika.id, max.id],
          datum: JAHR_1950,
        }),
      ),
    ).toStrictEqual({
      code: "ungueltige-eingabe",
      meldung:
        "Die Partnerschaft kann nicht angelegt werden. Für eine neue Partnerschaft nicht vorgesehene Angabe(n): datum.",
      eingabefehler: [
        {
          feld: "",
          meldung:
            "Für eine neue Partnerschaft nicht vorgesehene Angabe(n): datum.",
        },
      ],
    });
  });

  it("legt bei Wiederheirat desselben Paares zwei getrennte Partnerschaften an", async () => {
    const erika = await lege("Erika");
    const max = await lege("Max");

    const ersteEhe = await paar(erika, max, { art: "Ehe", status: "beendet" });
    const heirat = await ereignis(ersteEhe, "Heirat", JAHR_1950);
    const scheidung = await ereignis(ersteEhe, "Scheidung", JAHR_1960);
    const zweiteEhe = await paar(max, erika, {
      art: "Ehe",
      status: "bestehend",
    });
    const wiederheirat = wert(
      await ereignisse.legeAn({
        typ: "Heirat",
        partnerschaftId: zweiteEhe.id,
        datum: { praezision: "monat", jahr: 1970, monat: 5 },
      }),
    );

    expect(zweiteEhe.id).not.toBe(ersteEhe.id);
    expect(await repositories.partnerschaften.zuPerson(erika.id)).toStrictEqual(
      [ersteEhe, zweiteEhe],
    );
    expect(
      await repositories.lebensereignisse.zuPartnerschaft(ersteEhe.id),
    ).toStrictEqual([heirat, scheidung]);
    expect(
      await repositories.lebensereignisse.zuPartnerschaft(zweiteEhe.id),
    ).toStrictEqual([wiederheirat.lebensereignis]);
    // Die Scheidung der ersten Ehe widerspricht nicht dem Status der zweiten.
    expect(wiederheirat.warnungen).toEqual([]);
  });

  it("speichert trotz Verweis auf eine archivierte Person und warnt", async () => {
    const erika = await lege("Erika");
    const max = await lege("Max");
    wert(await personen.archiviere(max.id));

    const { partnerschaft, warnungen } = wert(
      await partnerschaften.legeAn({ personIds: [erika.id, max.id] }),
    );

    expect(warnungen).toMatchObject([
      { code: "verweis-auf-archivierte-person", personIds: [max.id] },
    ]);
    expect(
      await repositories.partnerschaften.finde(partnerschaft.id),
    ).toStrictEqual(partnerschaft);
  });
});

describe("Partnerschaft ändern", () => {
  it("ändert Art und Status manuell, behält ID und Ereignisse und warnt bei Widerspruch zu Status und Art", async () => {
    const erika = await lege("Erika");
    const max = await lege("Max");
    const ehe = await paar(erika, max, { art: "Ehe", status: "beendet" });
    const scheidung = await ereignis(ehe, "Scheidung", JAHR_1960);

    const { partnerschaft, warnungen } = wert(
      await partnerschaften.aendere(ehe.id, {
        art: "Partnerschaft",
        status: "bestehend",
      }),
    );

    expect(partnerschaft).toStrictEqual({
      ...ehe,
      art: "Partnerschaft",
      status: "bestehend",
    });
    expect(warnungen).toStrictEqual([
      {
        code: "partnerschaftsstatus-widerspricht-ereignis",
        meldung:
          "Der Status „bestehend“ widerspricht dem erfassten Ereignis Scheidung (1960). Bitte prüfen; der Status wird nicht automatisch geändert.",
        partnerschaftId: ehe.id,
        ereignisIds: [scheidung.id],
      },
      {
        code: "partnerschaftsart-widerspricht-ereignis",
        meldung:
          "Die Art „Partnerschaft“ (nicht ehelich) widerspricht dem erfassten Ereignis Scheidung (1960). Bitte prüfen; die Art wird nicht automatisch geändert.",
        partnerschaftId: ehe.id,
        ereignisIds: [scheidung.id],
      },
    ]);
    expect(await repositories.partnerschaften.finde(ehe.id)).toStrictEqual(
      partnerschaft,
    );
    expect(
      await repositories.lebensereignisse.zuPartnerschaft(ehe.id),
    ).toStrictEqual([scheidung]);
  });

  it("warnt beim Austausch einer Person, wenn Ereignisse an der Partnerschaft hängen, und speichert", async () => {
    const erika = await lege("Erika");
    const max = await lege("Max");
    const moritz = await lege("Moritz");
    const ehe = await paar(erika, max, { art: "Ehe" });
    const heirat = await ereignis(ehe, "Heirat", JAHR_1950);

    const { partnerschaft, warnungen } = wert(
      await partnerschaften.aendere(ehe.id, {
        personIds: [erika.id, moritz.id],
      }),
    );

    expect(partnerschaft).toStrictEqual({
      ...ehe,
      personIds: [erika.id, moritz.id],
    });
    expect(warnungen).toStrictEqual([
      {
        code: "person-einer-partnerschaft-ausgetauscht",
        meldung:
          "Eine Person der Partnerschaft wurde ausgetauscht. Das erfasste Ereignis Heirat (1950) gehört nun zum geänderten Paar. " +
          "Bitte prüfen, ob stattdessen eine neue Partnerschaft gemeint war; es wird nichts automatisch geändert.",
        partnerschaftId: ehe.id,
        bisherigePersonIds: [max.id],
        neuePersonIds: [moritz.id],
        ereignisIds: [heirat.id],
      },
    ]);
    expect(
      await repositories.lebensereignisse.zuPartnerschaft(ehe.id),
    ).toStrictEqual([heirat]);
    expect(await repositories.partnerschaften.zuPerson(max.id)).toEqual([]);
  });

  it("warnt nicht beim Vertauschen der Reihenfolge und nicht ohne Ereignisse", async () => {
    const erika = await lege("Erika");
    const max = await lege("Max");
    const moritz = await lege("Moritz");
    const mitEreignis = await paar(erika, max);
    await ereignis(mitEreignis, "Heirat", UNBEKANNT);
    const ohneEreignis = await paar(erika, max);

    expect(
      wert(
        await partnerschaften.aendere(mitEreignis.id, {
          personIds: [max.id, erika.id],
        }),
      ).warnungen,
    ).toEqual([]);
    expect(
      wert(
        await partnerschaften.aendere(ohneEreignis.id, {
          personIds: [moritz.id, max.id],
        }),
      ).warnungen,
    ).toEqual([]);
  });

  it("blockiert zweimal dieselbe Person und lässt die Partnerschaft unverändert", async () => {
    const erika = await lege("Erika");
    const max = await lege("Max");
    const ehe = await paar(erika, max);

    expect(
      fehler(
        await partnerschaften.aendere(ehe.id, {
          personIds: [max.id, max.id],
        }),
      ),
    ).toStrictEqual({
      code: "regel-verletzt",
      meldung: `Die Partnerschaft kann nicht geändert werden. ${MELDUNG_GLEICHE_PERSON}`,
      verstoesse: [
        {
          code: "partnerschaft-gleiche-person",
          meldung: MELDUNG_GLEICHE_PERSON,
          personIds: [max.id],
        },
      ],
    });
    expect(await repositories.partnerschaften.finde(ehe.id)).toStrictEqual(ehe);
  });

  it("meldet eine nicht erfasste Partnerschaft und ein Datum", async () => {
    const erika = await lege("Erika");
    const max = await lege("Max");
    const ehe = await paar(erika, max);

    expect(
      fehler(await partnerschaften.aendere(uuid(99), { status: "beendet" })),
    ).toStrictEqual({
      code: "nicht-gefunden",
      meldung: `Die Partnerschaft kann nicht geändert werden. Es ist keine Partnerschaft mit der ID ${uuid(99)} erfasst.`,
    });
    expect(
      fehler(await partnerschaften.aendere(ehe.id, { datum: JAHR_1950 }))
        .meldung,
    ).toBe(
      "Die Partnerschaft kann nicht geändert werden. Für die Änderung einer Partnerschaft nicht vorgesehene Angabe(n): datum.",
    );
  });
});

describe("Partnerschaft entfernen", () => {
  it("entfernt eine Partnerschaft ohne Ereignisse ohne Rückfrage", async () => {
    const erika = await lege("Erika");
    const max = await lege("Max");
    const ehe = await paar(erika, max);

    expect(wert(await partnerschaften.entferne(ehe.id))).toStrictEqual({
      partnerschaft: ehe,
      lebensereignisse: [],
    });
    expect(await repositories.partnerschaften.alle()).toEqual([]);
  });

  it("entfernt Ereignisse nur nach ausdrücklicher Bestätigung, dann samt Partnerschaft", async () => {
    const erika = await lege("Erika");
    const max = await lege("Max");
    const ehe = await paar(erika, max, { art: "Ehe" });
    const heirat = await ereignis(ehe, "Heirat", JAHR_1950);
    const scheidung = await ereignis(ehe, "Scheidung", UNBEKANNT);
    const andere = await paar(erika, max);
    const andereHeirat = await ereignis(andere, "Heirat", JAHR_1960);

    expect(fehler(await partnerschaften.entferne(ehe.id))).toStrictEqual({
      code: "bestaetigung-erforderlich",
      meldung:
        "Die Partnerschaft wird nur nach ausdrücklicher Bestätigung entfernt, weil an ihr 2 Lebensereignisse hängen: " +
        "Heirat (1950) und Scheidung (Datum unbekannt). Sie werden dabei mitentfernt; bisher wurde nichts entfernt.",
      lebensereignisse: [heirat, scheidung],
    });
    expect(await repositories.partnerschaften.alle()).toStrictEqual([
      ehe,
      andere,
    ]);
    expect(await repositories.lebensereignisse.alle()).toStrictEqual([
      heirat,
      scheidung,
      andereHeirat,
    ]);

    // Die Reihenfolge der bestätigten IDs spielt keine Rolle.
    expect(
      wert(await partnerschaften.entferne(ehe.id, [scheidung.id, heirat.id])),
    ).toStrictEqual({
      partnerschaft: ehe,
      lebensereignisse: [heirat, scheidung],
    });
    expect(await repositories.partnerschaften.alle()).toStrictEqual([andere]);
    expect(await repositories.lebensereignisse.alle()).toStrictEqual([
      andereHeirat,
    ]);
  });

  it("nennt ein einzelnes Ereignis in der Einzahl", async () => {
    const ehe = await paar(await lege("Erika"), await lege("Max"));
    await ereignis(ehe, "Trennung", JAHR_1960);

    expect(fehler(await partnerschaften.entferne(ehe.id)).meldung).toBe(
      "Die Partnerschaft wird nur nach ausdrücklicher Bestätigung entfernt, weil an ihr 1 Lebensereignis hängt: " +
        "Trennung (1960). Es wird dabei mitentfernt; bisher wurde nichts entfernt.",
    );
  });

  it("verlangt eine neue Bestätigung, wenn seit der Rückfrage ein Ereignis hinzugekommen ist", async () => {
    const ehe = await paar(await lege("Erika"), await lege("Max"));
    const heirat = await ereignis(ehe, "Heirat", JAHR_1950);
    // Die Rückfrage nennt nur die Heirat; danach kommt eine Scheidung hinzu.
    expect(fehler(await partnerschaften.entferne(ehe.id))).toMatchObject({
      code: "bestaetigung-erforderlich",
      lebensereignisse: [heirat],
    });
    const scheidung = await ereignis(ehe, "Scheidung", JAHR_1960);

    expect(
      fehler(await partnerschaften.entferne(ehe.id, [heirat.id])),
    ).toStrictEqual({
      code: "bestaetigung-erforderlich",
      meldung:
        "Die Bestätigung passt nicht zum aktuellen Stand; bisher wurde nichts entfernt. " +
        "An der Partnerschaft hängen 2 Lebensereignisse: Heirat (1950) und Scheidung (1960). " +
        "Sie werden beim Entfernen mitentfernt und müssen dafür neu bestätigt werden.",
      lebensereignisse: [heirat, scheidung],
    });
    expect(await repositories.partnerschaften.alle()).toStrictEqual([ehe]);
    expect(await repositories.lebensereignisse.alle()).toStrictEqual([
      heirat,
      scheidung,
    ]);
  });

  it("verlangt eine neue Bestätigung, wenn seit der Rückfrage ein Ereignis weggefallen ist", async () => {
    const ehe = await paar(await lege("Erika"), await lege("Max"));
    const heirat = await ereignis(ehe, "Heirat", JAHR_1950);
    const scheidung = await ereignis(ehe, "Scheidung", JAHR_1960);
    wert(await ereignisse.entferne(scheidung.id));

    expect(
      fehler(await partnerschaften.entferne(ehe.id, [heirat.id, scheidung.id])),
    ).toStrictEqual({
      code: "bestaetigung-erforderlich",
      meldung:
        "Die Bestätigung passt nicht zum aktuellen Stand; bisher wurde nichts entfernt. " +
        "An der Partnerschaft hängt 1 Lebensereignis: Heirat (1950). " +
        "Es wird beim Entfernen mitentfernt und muss dafür neu bestätigt werden.",
      lebensereignisse: [heirat],
    });
    expect(await repositories.lebensereignisse.alle()).toStrictEqual([heirat]);
  });

  it("behandelt eine leere Bestätigung bei vorhandenen Ereignissen als veraltet", async () => {
    const ehe = await paar(await lege("Erika"), await lege("Max"));
    const heirat = await ereignis(ehe, "Heirat", JAHR_1950);

    expect(fehler(await partnerschaften.entferne(ehe.id, []))).toMatchObject({
      code: "bestaetigung-erforderlich",
      lebensereignisse: [heirat],
    });
    expect(await repositories.partnerschaften.alle()).toStrictEqual([ehe]);
  });

  it("entfernt ohne Ereignisse auch dann, wenn eine Bestätigung angegeben ist", async () => {
    const ehe = await paar(await lege("Erika"), await lege("Max"));

    expect(
      wert(await partnerschaften.entferne(ehe.id, [uuid(98)])),
    ).toStrictEqual({ partnerschaft: ehe, lebensereignisse: [] });
    expect(await repositories.partnerschaften.alle()).toEqual([]);
  });

  it("entfernt ganz oder gar nicht: Scheitert ein Schritt, bleiben Partnerschaft und Ereignisse erhalten", async () => {
    const ehe = await paar(await lege("Erika"), await lege("Max"));
    const heirat = await ereignis(ehe, "Heirat", JAHR_1950);
    const scheidung = await ereignis(ehe, "Scheidung", JAHR_1960);
    // Simuliert einen Abbruch, nachdem die Ereignisse schon entfernt sind.
    const mitAbbruch: Repositories = {
      ...repositories,
      transaktion: (arbeit) =>
        repositories.transaktion((tx) =>
          arbeit({
            ...tx,
            partnerschaften: {
              ...tx.partnerschaften,
              loesche: () =>
                Promise.reject(new Error("Verbindung unterbrochen")),
            },
          }),
        ),
    };

    await expect(
      erstellePartnerschaftsverwaltung({ repositories: mitAbbruch }).entferne(
        ehe.id,
        [heirat.id, scheidung.id],
      ),
    ).rejects.toThrow("Verbindung unterbrochen");
    expect(await repositories.partnerschaften.alle()).toStrictEqual([ehe]);
    expect(await repositories.lebensereignisse.alle()).toStrictEqual([
      heirat,
      scheidung,
    ]);
  });

  it("macht nach dem Entfernen das geführte Löschen der Personen möglich", async () => {
    const erika = await lege("Erika");
    const max = await lege("Max");
    const ehe = await paar(erika, max);
    const heirat = await ereignis(ehe, "Heirat", JAHR_1950);

    expect(fehler(await personen.loesche(max.id)).code).toBe(
      "verweise-bestehen",
    );
    wert(await partnerschaften.entferne(ehe.id, [heirat.id]));
    expect(wert(await personen.loesche(max.id))).toStrictEqual(max);
  });

  it("meldet eine ungültige Bestätigung, eine ungültige ID und eine nicht erfasste Partnerschaft", async () => {
    const ehe = await paar(await lege("Erika"), await lege("Max"));
    const keineListe =
      "Die Angabe „bestätigte Lebensereignisse“ muss eine Liste von Lebensereignis-IDs sein.";
    const keineId =
      "Die Angabe „ID eines bestätigten Lebensereignisses“ muss eine UUID in Kleinbuchstaben sein (Format xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx).";

    for (const ungueltig of [true, "ja", null]) {
      expect(
        fehler(await partnerschaften.entferne(ehe.id, ungueltig)),
      ).toStrictEqual({
        code: "ungueltige-eingabe",
        meldung: `Die Partnerschaft kann nicht entfernt werden. ${keineListe}`,
        eingabefehler: [
          { feld: "bestaetigteLebensereignisIds", meldung: keineListe },
        ],
      });
    }
    expect(
      fehler(await partnerschaften.entferne(ehe.id, [uuid(98), "ABC"])),
    ).toStrictEqual({
      code: "ungueltige-eingabe",
      meldung: `Die Partnerschaft kann nicht entfernt werden. ${keineId}`,
      eingabefehler: [
        { feld: "bestaetigteLebensereignisIds.1", meldung: keineId },
      ],
    });
    expect(fehler(await partnerschaften.entferne("ABC"))).toStrictEqual({
      code: "ungueltige-eingabe",
      meldung: `Die Partnerschaft kann nicht entfernt werden. ${MELDUNG_ID}`,
      eingabefehler: [{ feld: "id", meldung: MELDUNG_ID }],
    });
    expect(fehler(await partnerschaften.entferne(uuid(99), []))).toStrictEqual({
      code: "nicht-gefunden",
      meldung: `Die Partnerschaft kann nicht entfernt werden. Es ist keine Partnerschaft mit der ID ${uuid(99)} erfasst.`,
    });
    expect(await repositories.partnerschaften.alle()).toStrictEqual([ehe]);
  });
});

// ---------------------------------------------------------------------------
// Lebensereignisse
// ---------------------------------------------------------------------------

describe("Lebensereignis anlegen", () => {
  it("verknüpft das Ereignis mit einer Partnerschaft und erhält die Datumspräzision", async () => {
    const ehe = await paar(await lege("Erika"), await lege("Max"));

    const heirat = wert(
      await ereignisse.legeAn({
        typ: "Heirat",
        partnerschaftId: ehe.id,
        datum: { praezision: "monat", jahr: 1950, monat: 6 },
      }),
    );
    const trennung = wert(
      await ereignisse.legeAn({ typ: "Trennung", partnerschaftId: ehe.id }),
    );

    expect(heirat).toStrictEqual({
      lebensereignis: {
        id: uuid(4),
        typ: "Heirat",
        partnerschaftId: ehe.id,
        datum: { praezision: "monat", jahr: 1950, monat: 6 },
      },
      warnungen: [],
    });
    expect(trennung.lebensereignis.datum).toStrictEqual(UNBEKANNT);
    expect(
      await repositories.lebensereignisse.zuPartnerschaft(ehe.id),
    ).toStrictEqual([heirat.lebensereignis, trennung.lebensereignis]);
  });

  it("meldet eine nicht erfasste Partnerschaft und speichert nichts", async () => {
    expect(
      fehler(
        await ereignisse.legeAn({ typ: "Heirat", partnerschaftId: uuid(99) }),
      ),
    ).toStrictEqual({
      code: "nicht-gefunden",
      meldung: `Das Lebensereignis kann nicht angelegt werden. Es ist keine Partnerschaft mit der ID ${uuid(99)} erfasst.`,
    });
    expect(await repositories.lebensereignisse.alle()).toEqual([]);
  });

  it("lehnt Typen außerhalb des Starterkatalogs und unmögliche Daten verständlich ab", async () => {
    const ehe = await paar(await lege("Erika"), await lege("Max"));

    expect(
      fehler(
        await ereignisse.legeAn({
          typ: "Geburt",
          partnerschaftId: ehe.id,
          datum: { praezision: "tag", jahr: 1950, monat: 2, tag: 29 },
        }),
      ),
    ).toStrictEqual({
      code: "ungueltige-eingabe",
      meldung:
        "Das Lebensereignis kann nicht angelegt werden. " +
        "Die Angabe „Typ“ muss „Heirat“, „Scheidung“ oder „Trennung“ sein. " +
        "Datum: Der Tag muss im Februar 1950 zwischen 1 und 28 liegen.",
      eingabefehler: [
        {
          feld: "typ",
          meldung:
            "Die Angabe „Typ“ muss „Heirat“, „Scheidung“ oder „Trennung“ sein.",
        },
        {
          feld: "datum.tag",
          meldung:
            "Datum: Der Tag muss im Februar 1950 zwischen 1 und 28 liegen.",
        },
      ],
    });
  });

  it("speichert trotz Widerspruch zum Status und warnt", async () => {
    const ehe = await paar(await lege("Erika"), await lege("Max"), {
      art: "Ehe",
      status: "bestehend",
    });

    const { lebensereignis, warnungen } = wert(
      await ereignisse.legeAn({
        typ: "Scheidung",
        partnerschaftId: ehe.id,
        datum: JAHR_1960,
      }),
    );

    expect(warnungen).toMatchObject([
      {
        code: "partnerschaftsstatus-widerspricht-ereignis",
        partnerschaftId: ehe.id,
        ereignisIds: [lebensereignis.id],
      },
    ]);
    expect(
      await repositories.lebensereignisse.finde(lebensereignis.id),
    ).toStrictEqual(lebensereignis);
    expect((await repositories.partnerschaften.finde(ehe.id))?.status).toBe(
      "bestehend",
    );
  });

  it("speichert eine Heirat trotz der Art „Partnerschaft“ und warnt", async () => {
    const partnerschaft = await paar(await lege("Erika"), await lege("Max"), {
      art: "Partnerschaft",
      status: "unbekannt",
    });

    const { lebensereignis, warnungen } = wert(
      await ereignisse.legeAn({
        typ: "Heirat",
        partnerschaftId: partnerschaft.id,
        datum: JAHR_1960,
      }),
    );

    expect(warnungen).toMatchObject([
      {
        code: "partnerschaftsart-widerspricht-ereignis",
        partnerschaftId: partnerschaft.id,
        ereignisIds: [lebensereignis.id],
      },
    ]);
    expect(
      await repositories.lebensereignisse.finde(lebensereignis.id),
    ).toStrictEqual(lebensereignis);
    expect(
      (await repositories.partnerschaften.finde(partnerschaft.id))?.art,
    ).toBe("Partnerschaft");
  });
});

describe("Lebensereignis ändern", () => {
  it("ändert Typ und Datum; die Statuswarnung richtet sich nach dem geänderten Stand", async () => {
    const ehe = await paar(await lege("Erika"), await lege("Max"), {
      art: "Ehe",
      status: "bestehend",
    });
    const heirat = await ereignis(ehe, "Heirat", JAHR_1950);

    const { lebensereignis, warnungen } = wert(
      await ereignisse.aendere(heirat.id, {
        typ: "Scheidung",
        datum: { praezision: "tag", jahr: 1960, monat: 2, tag: 29 },
      }),
    );

    expect(lebensereignis).toStrictEqual({
      ...heirat,
      typ: "Scheidung",
      datum: { praezision: "tag", jahr: 1960, monat: 2, tag: 29 },
    });
    expect(warnungen).toMatchObject([
      {
        code: "partnerschaftsstatus-widerspricht-ereignis",
        ereignisIds: [heirat.id],
      },
    ]);
    expect(await repositories.lebensereignisse.alle()).toStrictEqual([
      lebensereignis,
    ]);
    expect(
      wert(await ereignisse.aendere(heirat.id, { typ: "Heirat" })).warnungen,
    ).toEqual([]);
  });

  it("lässt die Zuordnung zur Partnerschaft nicht ändern", async () => {
    const erika = await lege("Erika");
    const max = await lege("Max");
    const ehe = await paar(erika, max);
    const andere = await paar(erika, max);
    const heirat = await ereignis(ehe, "Heirat", JAHR_1950);
    const meldung =
      "Für die Änderung eines Lebensereignisses nicht vorgesehene Angabe(n): partnerschaftId. " +
      "Die Zuordnung zur Partnerschaft lässt sich nicht ändern; ein falsch zugeordnetes Ereignis wird entfernt und bei der richtigen Partnerschaft neu angelegt.";

    expect(
      fehler(
        await ereignisse.aendere(heirat.id, { partnerschaftId: andere.id }),
      ),
    ).toStrictEqual({
      code: "ungueltige-eingabe",
      meldung: `Das Lebensereignis kann nicht geändert werden. ${meldung}`,
      eingabefehler: [{ feld: "", meldung }],
    });
    expect(await repositories.lebensereignisse.finde(heirat.id)).toStrictEqual(
      heirat,
    );
  });

  it("meldet ein nicht erfasstes Ereignis und eine ungültige ID", async () => {
    expect(
      fehler(await ereignisse.aendere(uuid(99), { typ: "Heirat" })),
    ).toStrictEqual({
      code: "nicht-gefunden",
      meldung: `Das Lebensereignis kann nicht geändert werden. Es ist kein Lebensereignis mit der ID ${uuid(99)} erfasst.`,
    });
    expect(fehler(await ereignisse.aendere(undefined, {}))).toStrictEqual({
      code: "ungueltige-eingabe",
      meldung:
        "Das Lebensereignis kann nicht geändert werden. Die Angabe „ID“ fehlt.",
      eingabefehler: [{ feld: "id", meldung: "Die Angabe „ID“ fehlt." }],
    });
  });
});

describe("Lebensereignis entfernen", () => {
  it("entfernt jederzeit, und die Statuswarnung entfällt danach", async () => {
    const ehe = await paar(await lege("Erika"), await lege("Max"), {
      art: "Ehe",
      status: "bestehend",
    });
    const scheidung = await ereignis(ehe, "Scheidung", JAHR_1960);
    expect(wert(await partnerschaften.aendere(ehe.id, {})).warnungen).toEqual([
      expect.objectContaining({
        code: "partnerschaftsstatus-widerspricht-ereignis",
      }),
    ]);

    expect(wert(await ereignisse.entferne(scheidung.id))).toStrictEqual(
      scheidung,
    );
    expect(await repositories.lebensereignisse.alle()).toEqual([]);
    expect(wert(await partnerschaften.aendere(ehe.id, {})).warnungen).toEqual(
      [],
    );
    expect(fehler(await ereignisse.entferne(scheidung.id))).toStrictEqual({
      code: "nicht-gefunden",
      meldung: `Das Lebensereignis kann nicht entfernt werden. Es ist kein Lebensereignis mit der ID ${scheidung.id} erfasst.`,
    });
  });

  it("meldet eine ungültige ID", async () => {
    expect(fehler(await ereignisse.entferne("ABC"))).toStrictEqual({
      code: "ungueltige-eingabe",
      meldung: `Das Lebensereignis kann nicht entfernt werden. ${MELDUNG_ID}`,
      eingabefehler: [{ feld: "id", meldung: MELDUNG_ID }],
    });
  });
});
