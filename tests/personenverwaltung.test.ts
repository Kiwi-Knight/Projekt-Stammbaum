import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { Ergebnis } from "@/application/anwendungsfall";
import {
  erstellePersonenverwaltung,
  type Personenverwaltung,
} from "@/application/personen";
import type { Repositories } from "@/application/repositories";
import {
  type ElternKindBeziehung,
  elternKindBeziehungIdSchema,
  erstelleElternKindBeziehung,
} from "@/domain/eltern-kind-beziehung";
import {
  type Lebensereignis,
  lebensereignisIdSchema,
  type LebensereignisTyp,
} from "@/domain/lebensereignis";
import {
  erstellePartnerschaft,
  type Partnerschaft,
  partnerschaftIdSchema,
} from "@/domain/partnerschaft";
import type { Person } from "@/domain/person";
import type { Teildatum } from "@/domain/teildatum";

import { erstelleTestdatenbank, type Testdatenbank } from "./testdatenbank";

// Anwendungsfälle für Personen gegen PostgreSQL in WebAssembly (PGlite), mit
// den echten Repositories. IDs sind fest vorgegeben; alle Daten sind erfunden.

let testdatenbank: Testdatenbank;
let repositories: Repositories;
let personen: Personenverwaltung;

const uuid = (nummer: number) =>
  `00000000-0000-4000-8000-${String(nummer).padStart(12, "0")}`;

beforeAll(async () => {
  testdatenbank = await erstelleTestdatenbank();
  repositories = testdatenbank.repositories;
}, 60_000);

beforeEach(async () => {
  await testdatenbank.leere();
  let nummer = 0;
  personen = erstellePersonenverwaltung({
    repositories,
    neueId: () => uuid((nummer += 1)),
  });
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

async function lege(angaben: object): Promise<Person> {
  return wert(await personen.legeAn(angaben)).person;
}

// Beziehungen und Ereignisse legen erst die Anwendungsfälle aus P7 an; hier
// entstehen sie direkt über die Repositories.

async function beziehung(
  nummer: number,
  elternteil: Person,
  kind: Person,
): Promise<ElternKindBeziehung> {
  return repositories.elternKindBeziehungen.legeAn(
    erstelleElternKindBeziehung(
      elternKindBeziehungIdSchema().parse(uuid(100 + nummer)),
      { elternteilId: elternteil.id, kindId: kind.id, typ: "biologisch" },
    ),
  );
}

async function partnerschaft(
  nummer: number,
  erste: Person,
  zweite: Person,
): Promise<Partnerschaft> {
  return repositories.partnerschaften.legeAn(
    erstellePartnerschaft(partnerschaftIdSchema().parse(uuid(200 + nummer)), {
      personIds: [erste.id, zweite.id],
      art: "Ehe",
    }),
  );
}

async function ereignis(
  nummer: number,
  zu: Partnerschaft,
  typ: LebensereignisTyp,
  datum: Teildatum,
): Promise<Lebensereignis> {
  return repositories.lebensereignisse.legeAn({
    id: lebensereignisIdSchema().parse(uuid(300 + nummer)),
    typ,
    partnerschaftId: zu.id,
    datum,
  });
}

const MELDUNG_ID =
  "Die Angabe „ID“ muss eine UUID in Kleinbuchstaben sein (Format xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx).";

// ---------------------------------------------------------------------------
// Anlegen
// ---------------------------------------------------------------------------

describe("Person anlegen", () => {
  it("legt eine Person mit Vorbelegungen an und erhält die Datumspräzision", async () => {
    const ergebnis = wert(
      await personen.legeAn({
        vorname: " Erika ",
        nachname: "Musterfrau",
        geburtsdatum: { praezision: "monat", jahr: 1920, monat: 6 },
      }),
    );

    expect(ergebnis).toStrictEqual({
      person: {
        id: uuid(1),
        vorname: "Erika",
        nachname: "Musterfrau",
        geburtsname: null,
        geschlecht: null,
        geburtsdatum: { praezision: "monat", jahr: 1920, monat: 6 },
        geburtsort: null,
        sterbedatum: { praezision: "unbekannt" },
        sterbeort: null,
        begraebnisort: null,
        beruf: null,
        notizen: null,
        lebend: "unbekannt",
        archiviert: false,
      },
      warnungen: [],
    });
    expect(wert(await personen.finde(uuid(1)))).toStrictEqual(ergebnis.person);
  });

  it("vergibt ohne Vorgabe zufällige UUIDs in Kleinbuchstaben", async () => {
    const ohneVorgabe = erstellePersonenverwaltung({ repositories });

    const erste = wert(await ohneVorgabe.legeAn({})).person;
    const zweite = wert(await ohneVorgabe.legeAn({})).person;

    expect(erste.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
    expect(zweite.id).not.toBe(erste.id);
  });

  it("meldet ungültige Angaben einzeln und verständlich und speichert nichts", async () => {
    const ergebnis = fehler(
      await personen.legeAn({
        vorname: 42,
        geburtsdatum: { praezision: "tag", jahr: 1921, monat: 2, tag: 29 },
        archiviert: true,
      }),
    );

    expect(ergebnis).toStrictEqual({
      code: "ungueltige-eingabe",
      meldung:
        "Die Person kann nicht angelegt werden. Die Angabe „Vorname“ muss ein Text sein. " +
        "Geburtsdatum: Der Tag muss im Februar 1921 zwischen 1 und 28 liegen. " +
        "Für eine neue Person nicht vorgesehene Angabe(n): archiviert.",
      eingabefehler: [
        {
          feld: "vorname",
          meldung: "Die Angabe „Vorname“ muss ein Text sein.",
        },
        {
          feld: "geburtsdatum.tag",
          meldung:
            "Geburtsdatum: Der Tag muss im Februar 1921 zwischen 1 und 28 liegen.",
        },
        {
          feld: "",
          meldung:
            "Für eine neue Person nicht vorgesehene Angabe(n): archiviert.",
        },
      ],
    });
    expect(wert(await personen.suche(""))).toEqual([]);
  });

  it("meldet eine Eingabe, die kein Objekt ist", async () => {
    expect(fehler(await personen.legeAn("Erika"))).toStrictEqual({
      code: "ungueltige-eingabe",
      meldung:
        "Die Person kann nicht angelegt werden. Erwartet wird eine neue Person als Objekt.",
      eingabefehler: [
        { feld: "", meldung: "Erwartet wird eine neue Person als Objekt." },
      ],
    });
  });

  it("speichert trotz Warnungen und liefert sie mit dem Ergebnis", async () => {
    const vorhanden = await lege({
      vorname: "Erika",
      nachname: "Musterfrau",
      geburtsdatum: { praezision: "jahr", jahr: 1920 },
    });
    wert(await personen.archiviere(vorhanden.id));

    const { person, warnungen } = wert(
      await personen.legeAn({
        vorname: "Erika",
        nachname: "Musterfrau",
        geburtsdatum: { praezision: "monat", jahr: 1920, monat: 6 },
        lebend: "ja",
        sterbeort: "Beispieldorf",
      }),
    );

    expect(warnungen.map((warnung) => warnung.code)).toEqual([
      "lebend-trotz-todesangaben",
      "moegliches-duplikat",
    ]);
    expect(warnungen[1]).toMatchObject({
      personIds: [person.id, vorhanden.id],
      gemeinsameElternIds: [],
    });
    expect(warnungen[1]?.meldung).toContain("archiviert");
    expect(wert(await personen.finde(person.id))).toStrictEqual(person);
  });
});

// ---------------------------------------------------------------------------
// Bearbeiten und Finden
// ---------------------------------------------------------------------------

describe("Person bearbeiten", () => {
  it("ändert nur die angegebenen Angaben, leert mit null und behält die Präzision", async () => {
    const erika = await lege({
      vorname: "Erika",
      nachname: "Musterfrau",
      beruf: "Lehrerin",
      geburtsdatum: { praezision: "jahr", jahr: 1920 },
    });
    const erwartet: Person = {
      ...erika,
      nachname: "Mustermann",
      beruf: null,
      sterbedatum: { praezision: "tag", jahr: 1990, monat: 3, tag: 1 },
    };

    expect(
      wert(
        await personen.bearbeite(erika.id, {
          nachname: "Mustermann",
          beruf: null,
          sterbedatum: { praezision: "tag", jahr: 1990, monat: 3, tag: 1 },
        }),
      ),
    ).toStrictEqual({ person: erwartet, warnungen: [] });
    expect(wert(await personen.finde(erika.id))).toStrictEqual(erwartet);
  });

  it("ändert weder ID noch Archiv-Kennzeichen", async () => {
    const erika = await lege({ vorname: "Erika" });

    expect(
      fehler(
        await personen.bearbeite(erika.id, { archiviert: true, id: uuid(9) }),
      ),
    ).toStrictEqual({
      code: "ungueltige-eingabe",
      meldung:
        "Die Person kann nicht geändert werden. Für die Änderung einer Person nicht vorgesehene Angabe(n): archiviert, id.",
      eingabefehler: [
        {
          feld: "",
          meldung:
            "Für die Änderung einer Person nicht vorgesehene Angabe(n): archiviert, id.",
        },
      ],
    });
    expect(wert(await personen.finde(erika.id))).toStrictEqual(erika);
  });

  it("meldet eine nicht erfasste und eine ungültige ID", async () => {
    expect(
      fehler(await personen.bearbeite(uuid(9), { vorname: "Max" })),
    ).toStrictEqual({
      code: "nicht-gefunden",
      meldung: `Die Person kann nicht geändert werden. Es ist keine Person mit der ID ${uuid(9)} erfasst.`,
    });
    expect(fehler(await personen.bearbeite("ABC", {}))).toStrictEqual({
      code: "ungueltige-eingabe",
      meldung: `Die Person kann nicht geändert werden. ${MELDUNG_ID}`,
      eingabefehler: [{ feld: "id", meldung: MELDUNG_ID }],
    });
  });

  it("warnt vor einem möglichen Duplikat und nennt gemeinsame Eltern", async () => {
    const mutter = await lege({ vorname: "Lea" });
    const max = await lege({ vorname: "Max", nachname: "Muster" });
    const moritz = await lege({ vorname: "Moritz", nachname: "Muster" });
    await beziehung(1, mutter, max);
    await beziehung(2, mutter, moritz);

    const { warnungen } = wert(
      await personen.bearbeite(moritz.id, { vorname: "Max" }),
    );

    expect(warnungen).toMatchObject([
      {
        code: "moegliches-duplikat",
        personIds: [moritz.id, max.id],
        gemeinsameElternIds: [mutter.id],
      },
    ]);
  });

  it("meldet beim Laden eine nicht erfasste Person", async () => {
    expect(fehler(await personen.finde(uuid(9)))).toStrictEqual({
      code: "nicht-gefunden",
      meldung: `Die Person kann nicht geladen werden. Es ist keine Person mit der ID ${uuid(9)} erfasst.`,
    });
  });
});

// ---------------------------------------------------------------------------
// Suchen
// ---------------------------------------------------------------------------

describe("Personen suchen", () => {
  it("liefert archivierte Personen gekennzeichnet und findet Schreibvarianten", async () => {
    const juergen = await lege({ vorname: "Jürgen", nachname: "Müller" });
    const rene = await lege({ vorname: "René", nachname: "Lenz" });
    const anna = await lege({ vorname: "Anna", nachname: "Müller-Beispiel" });
    const annaArchiviert = wert(await personen.archiviere(anna.id));

    expect(annaArchiviert.archiviert).toBe(true);
    expect(wert(await personen.suche("Mueller"))).toStrictEqual([
      juergen,
      annaArchiviert,
    ]);
    expect(wert(await personen.suche("rene"))).toStrictEqual([rene]);
    expect(wert(await personen.suche("anna beispiel"))).toStrictEqual([
      annaArchiviert,
    ]);
    expect(wert(await personen.suche(""))).toStrictEqual([
      juergen,
      rene,
      annaArchiviert,
    ]);
  });

  it.each<[unknown, string]>([
    [42, "Der Suchbegriff muss ein Text sein."],
    [undefined, "Die Angabe „Suchbegriff“ fehlt."],
  ])("meldet den ungültigen Suchbegriff %s", async (suchbegriff, meldung) => {
    expect(fehler(await personen.suche(suchbegriff))).toStrictEqual({
      code: "ungueltige-eingabe",
      meldung: `Die Suche ist nicht möglich. ${meldung}`,
      eingabefehler: [{ feld: "suchbegriff", meldung }],
    });
  });
});

// ---------------------------------------------------------------------------
// Archivieren und Wiederherstellen
// ---------------------------------------------------------------------------

describe("Person archivieren und wiederherstellen", () => {
  it("setzt das Archiv-Kennzeichen wiederholbar, ohne andere Angaben zu ändern", async () => {
    const erika = await lege({ vorname: "Erika", beruf: "Lehrerin" });
    const archiviert: Person = { ...erika, archiviert: true };

    expect(wert(await personen.archiviere(erika.id))).toStrictEqual(archiviert);
    expect(wert(await personen.archiviere(erika.id))).toStrictEqual(archiviert);
    expect(wert(await personen.stelleWiederHer(erika.id))).toStrictEqual(erika);
    expect(wert(await personen.stelleWiederHer(erika.id))).toStrictEqual(erika);
  });

  it("meldet eine nicht erfasste und eine ungültige ID", async () => {
    expect(fehler(await personen.archiviere(uuid(9)))).toStrictEqual({
      code: "nicht-gefunden",
      meldung: `Die Person kann nicht archiviert werden. Es ist keine Person mit der ID ${uuid(9)} erfasst.`,
    });
    expect(fehler(await personen.stelleWiederHer(7))).toStrictEqual({
      code: "ungueltige-eingabe",
      meldung: `Die Person kann nicht wiederhergestellt werden. ${MELDUNG_ID}`,
      eingabefehler: [{ feld: "id", meldung: MELDUNG_ID }],
    });
  });
});

// ---------------------------------------------------------------------------
// Löschen
// ---------------------------------------------------------------------------

describe("Person löschen", () => {
  it("löscht eine Person ohne Verweise und liefert ihren letzten Stand", async () => {
    const erika = await lege({ vorname: "Erika" });

    expect(wert(await personen.loesche(erika.id))).toStrictEqual(erika);
    expect(fehler(await personen.finde(erika.id)).code).toBe("nicht-gefunden");
    expect(fehler(await personen.loesche(erika.id))).toStrictEqual({
      code: "nicht-gefunden",
      meldung: `Die Person kann nicht gelöscht werden. Es ist keine Person mit der ID ${erika.id} erfasst.`,
    });
  });

  it("blockiert, solange Verweise bestehen, und nennt sie samt Ereignissen und beteiligten Personen", async () => {
    const grossmutter = await lege({ vorname: "Erika" });
    const mutter = await lege({ vorname: "Lea" });
    const kind = await lege({ vorname: "Max" });
    const partner = await lege({ vorname: "Moritz" });
    const unbeteiligt = await lege({ vorname: "Klara" });
    const elternschaft = await beziehung(1, grossmutter, mutter);
    const mutterschaft = await beziehung(2, mutter, kind);
    const ehe = await partnerschaft(1, mutter, partner);
    const heirat = await ereignis(1, ehe, "Heirat", {
      praezision: "jahr",
      jahr: 1950,
    });
    const scheidung = await ereignis(2, ehe, "Scheidung", {
      praezision: "unbekannt",
    });
    const wiederheirat = await partnerschaft(2, partner, mutter);

    expect(fehler(await personen.loesche(mutter.id))).toStrictEqual({
      code: "verweise-bestehen",
      meldung:
        "Die Person kann nicht gelöscht werden, solange Verweise auf sie bestehen: " +
        "2 Eltern-Kind-Beziehungen und 2 Partnerschaften mit 2 Lebensereignissen. " +
        "Bitte zuerst diese Verweise entfernen oder die Person stattdessen archivieren; es wird nichts automatisch mitgelöscht.",
      verweise: {
        elternKindBeziehungen: [elternschaft, mutterschaft],
        partnerschaften: [ehe, wiederheirat],
        lebensereignisse: [heirat, scheidung],
        personen: [grossmutter, kind, partner],
      },
    });

    // Nichts wurde gelöscht, und Archivieren bleibt als Alternative.
    expect(wert(await personen.finde(mutter.id))).toStrictEqual(mutter);
    expect(await repositories.elternKindBeziehungen.alle()).toHaveLength(2);
    expect(await repositories.lebensereignisse.alle()).toHaveLength(2);
    expect(wert(await personen.archiviere(mutter.id)).archiviert).toBe(true);
    expect(fehler(await personen.loesche(mutter.id)).code).toBe(
      "verweise-bestehen",
    );
    expect(wert(await personen.loesche(unbeteiligt.id))).toStrictEqual(
      unbeteiligt,
    );
  });

  it("nennt einzelne Verweise in der Einzahl", async () => {
    const erika = await lege({ vorname: "Erika" });
    const max = await lege({ vorname: "Max" });
    const lea = await lege({ vorname: "Lea" });
    await beziehung(1, erika, lea);
    await ereignis(1, await partnerschaft(1, erika, max), "Heirat", {
      praezision: "unbekannt",
    });

    expect(fehler(await personen.loesche(lea.id)).meldung).toContain(
      "solange Verweise auf sie bestehen: 1 Eltern-Kind-Beziehung. ",
    );
    expect(fehler(await personen.loesche(max.id)).meldung).toContain(
      "solange Verweise auf sie bestehen: 1 Partnerschaft mit 1 Lebensereignis. ",
    );
  });

  it("blockiert auch, wenn zwischen Prüfung und Löschen ein Verweis hinzukommt", async () => {
    const mutter = await lege({ vorname: "Erika" });
    const kind = await lege({ vorname: "Lea" });
    let gleichzeitig: ElternKindBeziehung | undefined;
    // Simuliert einen zweiten Zugriff, der nach der Prüfung eine Beziehung anlegt.
    const mitGleichzeitigemZugriff: Repositories = {
      ...repositories,
      personen: {
        ...repositories.personen,
        loesche: async (id) => {
          gleichzeitig = await beziehung(1, mutter, kind);
          return repositories.personen.loesche(id);
        },
      },
    };

    const ergebnis = fehler(
      await erstellePersonenverwaltung({
        repositories: mitGleichzeitigemZugriff,
      }).loesche(kind.id),
    );

    expect(ergebnis).toMatchObject({
      code: "verweise-bestehen",
      verweise: {
        elternKindBeziehungen: [gleichzeitig],
        partnerschaften: [],
        lebensereignisse: [],
        personen: [mutter],
      },
    });
    expect(wert(await personen.finde(kind.id))).toStrictEqual(kind);
  });

  it("meldet eine ungültige ID", async () => {
    expect(fehler(await personen.loesche(null))).toStrictEqual({
      code: "ungueltige-eingabe",
      meldung: `Die Person kann nicht gelöscht werden. ${MELDUNG_ID}`,
      eingabefehler: [{ feld: "id", meldung: MELDUNG_ID }],
    });
  });
});

// ---------------------------------------------------------------------------
// Beziehungen einer Person
// ---------------------------------------------------------------------------

describe("Beziehungen einer Person", () => {
  it("liefert Eltern, Kinder und Partnerschaften samt Ereignissen und beteiligten Personen", async () => {
    const grossmutter = await lege({ vorname: "Erika" });
    const mutter = await lege({ vorname: "Lea" });
    const kind = await lege({ vorname: "Max" });
    const partner = await lege({ vorname: "Moritz" });
    const unbeteiligt = await lege({ vorname: "Klara" });
    const elternschaft = await beziehung(1, grossmutter, mutter);
    const mutterschaft = await beziehung(2, mutter, kind);
    // Zuerst erfasst, aber später geschlossen: die zweite Ehe.
    const zweiteEhe = await partnerschaft(1, partner, mutter);
    const heirat1960 = await ereignis(1, zweiteEhe, "Heirat", {
      praezision: "jahr",
      jahr: 1960,
    });
    const ersteEhe = await partnerschaft(2, mutter, partner);
    const scheidung = await ereignis(2, ersteEhe, "Scheidung", {
      praezision: "tag",
      jahr: 1955,
      monat: 6,
      tag: 15,
    });
    const heirat1950 = await ereignis(3, ersteEhe, "Heirat", {
      praezision: "monat",
      jahr: 1950,
      monat: 5,
    });

    expect(wert(await personen.beziehungen(mutter.id))).toStrictEqual({
      eltern: [elternschaft],
      kinder: [mutterschaft],
      partnerschaften: [
        { partnerschaft: ersteEhe, lebensereignisse: [heirat1950, scheidung] },
        { partnerschaft: zweiteEhe, lebensereignisse: [heirat1960] },
      ],
      personen: [grossmutter, kind, partner],
    });
    expect(wert(await personen.beziehungen(unbeteiligt.id))).toStrictEqual({
      eltern: [],
      kinder: [],
      partnerschaften: [],
      personen: [],
    });
  });

  it("liest alle Angaben in einer nur lesenden Transaktion vom selben Stand", async () => {
    const erika = await lege({ vorname: "Erika" });
    const optionen: unknown[] = [];
    const mitProtokoll: Repositories = {
      ...repositories,
      transaktion: (arbeit, transaktionsoptionen) => {
        optionen.push(transaktionsoptionen);
        return repositories.transaktion(arbeit, transaktionsoptionen);
      },
    };

    await erstellePersonenverwaltung({
      repositories: mitProtokoll,
    }).beziehungen(erika.id);

    expect(optionen).toStrictEqual([{ nurLesend: true }]);
  });

  it("meldet eine nicht erfasste und eine ungültige ID", async () => {
    const unbekannt = uuid(99);

    expect(fehler(await personen.beziehungen(unbekannt))).toStrictEqual({
      code: "nicht-gefunden",
      meldung: `Die Beziehungen der Person können nicht geladen werden. Es ist keine Person mit der ID ${unbekannt} erfasst.`,
    });
    expect(fehler(await personen.beziehungen("abc"))).toStrictEqual({
      code: "ungueltige-eingabe",
      meldung: `Die Beziehungen der Person können nicht geladen werden. ${MELDUNG_ID}`,
      eingabefehler: [{ feld: "id", meldung: MELDUNG_ID }],
    });
  });
});
