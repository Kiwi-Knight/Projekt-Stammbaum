import { fileURLToPath } from "node:url";

import { PGlite, type Transaction } from "@electric-sql/pglite";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  expectTypeOf,
  it,
  vi,
} from "vitest";

import {
  Speicherfehler,
  type SpeicherfehlerCode,
} from "@/application/repositories";
import {
  type ElternKindBeziehung,
  elternKindBeziehungIdSchema,
  type ElternKindTyp,
} from "@/domain/eltern-kind-beziehung";
import {
  type Lebensereignis,
  lebensereignisIdSchema,
} from "@/domain/lebensereignis";
import {
  type Partnerschaft,
  partnerschaftIdSchema,
} from "@/domain/partnerschaft";
import {
  erstellePerson,
  type NeuePersonDaten,
  type Person,
  personIdSchema,
} from "@/domain/person";
import { ordneNachTeildatum, type Teildatum } from "@/domain/teildatum";

import { type Datenbank, erstelleRepositories } from "./repositories";

// Integrationstests gegen PostgreSQL in WebAssembly (PGlite) mit denselben
// Migrationen wie im Betrieb: ohne Docker und ohne Zugangsdaten, im Speicher.
// Vor jedem Test werden alle Tabellen geleert. Alle Daten sind erfunden.
const MIGRATIONSORDNER = fileURLToPath(
  new URL("./migrationen", import.meta.url),
);

const client = new PGlite();
const db = drizzle({ client });
const repositories = erstelleRepositories(db);
const { personen, elternKindBeziehungen, partnerschaften, lebensereignisse } =
  repositories;

beforeAll(async () => {
  await migrate(db, { migrationsFolder: MIGRATIONSORDNER });
}, 60_000);

beforeEach(async () => {
  await client.exec("truncate person, eltern_kind, partnerschaft, ereignis");
});

afterAll(async () => {
  await client.close();
});

// ---------------------------------------------------------------------------
// Testdaten und Hilfen
// ---------------------------------------------------------------------------

const uuid = (nummer: number) =>
  `00000000-0000-4000-8000-${String(nummer).padStart(12, "0")}`;

function musterperson(nummer: number, daten: NeuePersonDaten = {}): Person {
  return erstellePerson(personIdSchema().parse(uuid(nummer)), daten);
}

function beziehung(
  nummer: number,
  elternteil: Person,
  kind: Person,
  typ: ElternKindTyp = "biologisch",
): ElternKindBeziehung {
  return {
    id: elternKindBeziehungIdSchema().parse(uuid(100 + nummer)),
    elternteilId: elternteil.id,
    kindId: kind.id,
    typ,
  };
}

function partnerschaftVon(
  nummer: number,
  erste: Person,
  zweite: Person,
): Partnerschaft {
  return {
    id: partnerschaftIdSchema().parse(uuid(200 + nummer)),
    personIds: [erste.id, zweite.id],
    art: "Ehe",
    status: "bestehend",
  };
}

function heirat(
  nummer: number,
  partner: Partnerschaft,
  datum: Teildatum,
): Lebensereignis {
  return {
    id: lebensereignisIdSchema().parse(uuid(300 + nummer)),
    typ: "Heirat",
    partnerschaftId: partner.id,
    datum,
  };
}

const ids = (eintraege: readonly { id: string }[]) =>
  eintraege.map((eintrag) => eintrag.id);

/** Erwartet einen `Speicherfehler` mit dem Code und liefert seine Meldung. */
async function speicherfehler(
  vorgang: Promise<unknown>,
  code: SpeicherfehlerCode,
): Promise<string> {
  let fehler: unknown;
  try {
    await vorgang;
  } catch (grund) {
    fehler = grund;
  }
  expect(fehler).toBeInstanceOf(Speicherfehler);
  expect((fehler as Speicherfehler).code).toBe(code);
  return (fehler as Speicherfehler).message;
}

const PRAEZISIONEN: [string, Teildatum][] = [
  ["tag", { praezision: "tag", jahr: 1920, monat: 6, tag: 12 }],
  ["monat", { praezision: "monat", jahr: 1920, monat: 6 }],
  ["jahr", { praezision: "jahr", jahr: 1920 }],
  ["unbekannt", { praezision: "unbekannt" }],
];

// ---------------------------------------------------------------------------
// Personen
// ---------------------------------------------------------------------------

describe("Personen-Repository", () => {
  it.each(PRAEZISIONEN)(
    "legt eine Person mit Teildaten der Präzision „%s“ an und liest sie unverändert",
    async (_praezision, datum) => {
      const erika = musterperson(1, {
        vorname: "Erika",
        nachname: "Musterfrau",
        geburtsname: "Beispiel",
        geschlecht: "weiblich",
        geburtsdatum: datum,
        geburtsort: "Musterstadt",
        sterbedatum: datum,
        sterbeort: "Beispieldorf",
        begraebnisort: "Beispieldorf",
        beruf: "Lehrerin",
        notizen: "  Erste Zeile\nzweite Zeile  ",
        lebend: "nein",
      });

      await expect(personen.legeAn(erika)).resolves.toStrictEqual(erika);
      await expect(personen.finde(erika.id)).resolves.toStrictEqual(erika);
    },
  );

  it("aktualisiert alle Angaben, ohne Präzision zu verlieren oder zu erfinden", async () => {
    const erika = musterperson(1, {
      vorname: "Erika",
      geburtsdatum: { praezision: "jahr", jahr: 1920 },
    });
    await personen.legeAn(erika);

    const genauer: Person = {
      ...erika,
      nachname: "Musterfrau",
      geburtsdatum: { praezision: "monat", jahr: 1920, monat: 6 },
      sterbedatum: { praezision: "tag", jahr: 1990, monat: 3, tag: 1 },
      lebend: "nein",
    };
    await expect(personen.aktualisiere(genauer)).resolves.toStrictEqual(
      genauer,
    );
    await expect(personen.finde(erika.id)).resolves.toStrictEqual(genauer);

    const ungenauer: Person = {
      ...genauer,
      geburtsdatum: { praezision: "jahr", jahr: 1920 },
      sterbedatum: { praezision: "unbekannt" },
    };
    await personen.aktualisiere(ungenauer);
    await expect(personen.finde(erika.id)).resolves.toStrictEqual(ungenauer);
  });

  it("liefert für eine unbekannte ID nichts und legt beim Aktualisieren nichts an", async () => {
    const unbekannt = musterperson(9, { vorname: "Max" });

    await expect(personen.finde(unbekannt.id)).resolves.toBeUndefined();
    await expect(personen.aktualisiere(unbekannt)).resolves.toBeUndefined();
    await expect(personen.alle()).resolves.toEqual([]);
  });

  it("liefert alle Personen in Erfassungsreihenfolge, auch nach dem Aktualisieren", async () => {
    // IDs absichtlich nicht aufsteigend: sortiert wird nicht nach der ID.
    const erste = musterperson(9, { vorname: "Erika" });
    const zweite = musterperson(5, { vorname: "Max" });
    const dritte = musterperson(7, { vorname: "Lea" });
    for (const eintrag of [erste, zweite, dritte]) {
      await personen.legeAn(eintrag);
    }

    await personen.aktualisiere({ ...erste, beruf: "Lehrerin" });

    expect(ids(await personen.alle())).toEqual(ids([erste, zweite, dritte]));
  });

  it("liefert die Erfassungsreihenfolge, nach der ordneNachTeildatum undatierte Personen ordnet", async () => {
    const undatiertA = musterperson(4);
    const geboren1950 = musterperson(3, {
      geburtsdatum: { praezision: "jahr", jahr: 1950 },
    });
    const undatiertB = musterperson(2);
    const geboren1930 = musterperson(1, {
      geburtsdatum: { praezision: "jahr", jahr: 1930 },
    });
    for (const eintrag of [undatiertA, geboren1950, undatiertB, geboren1930]) {
      await personen.legeAn(eintrag);
    }
    await personen.aktualisiere({ ...undatiertA, vorname: "Erika" });

    const geordnet = ordneNachTeildatum(
      await personen.alle(),
      (eintrag) => eintrag.geburtsdatum,
    );

    expect(ids(geordnet)).toEqual(
      ids([geboren1930, geboren1950, undatiertA, undatiertB]),
    );
  });

  it("setzt das Archiv-Kennzeichen und hebt es wieder auf, ohne übrige Angaben zu ändern", async () => {
    const erika = musterperson(1, { vorname: "Erika", beruf: "Lehrerin" });
    await personen.legeAn(erika);

    await expect(
      personen.setzeArchiviert(erika.id, true),
    ).resolves.toStrictEqual({ ...erika, archiviert: true });
    await expect(personen.finde(erika.id)).resolves.toStrictEqual({
      ...erika,
      archiviert: true,
    });

    await expect(
      personen.setzeArchiviert(erika.id, false),
    ).resolves.toStrictEqual(erika);
    await expect(
      personen.setzeArchiviert(musterperson(9).id, true),
    ).resolves.toBeUndefined();
  });

  describe("Suche (Regeln aus docs/DOMAIN_MODEL.md, „Person“)", () => {
    const erika = musterperson(1, {
      vorname: "Erika",
      nachname: "Musterfrau",
      geburtsname: "Beispiel",
    });
    const max = musterperson(2, { vorname: "Max", nachname: "Mustermann" });
    const juergen = musterperson(3, { vorname: "Jürgen", nachname: "Übermut" });
    const archiviert: Person = {
      ...musterperson(4, { vorname: "Erika", nachname: "Mustermann" }),
      archiviert: true,
    };
    const ohneNamen = musterperson(5);
    const alle = [erika, max, juergen, archiviert, ohneNamen];

    beforeEach(async () => {
      for (const eintrag of alle) {
        await personen.legeAn(eintrag);
      }
    });

    it.each<[string, string, Person[]]>([
      [
        "Teil eines Namens, auch archivierte",
        "muster",
        [erika, max, archiviert],
      ],
      ["ohne Rücksicht auf Groß- und Kleinschreibung", "MUSTERFRAU", [erika]],
      ["auch bei Umlauten", "ÜBERMUT", [juergen]],
      ["jedes Wort, über Vor- und Nachname hinweg", "erika mann", [archiviert]],
      [
        "mehrere Leerzeichen zwischen Wörtern",
        " Erika   Muster ",
        [erika, archiviert],
      ],
      ["im Geburtsnamen", "beispiel", [erika]],
      ["leerer Suchbegriff: alle", "", alle],
      ["nur Leerraum: alle", "   ", alle],
      ["„%“ ist kein Platzhalter", "%", []],
      ["„_“ ist kein Platzhalter", "_", []],
      ["Schreibvarianten wie beim Duplikatvergleich", "Uebermut", [juergen]],
      ["kein Treffer", "Beispielsweise", []],
    ])("findet %s („%s“)", async (_fall, suchbegriff, erwartet) => {
      await expect(personen.suche(suchbegriff)).resolves.toStrictEqual(
        erwartet,
      );
    });
  });

  it("löscht eine Person ohne Verweise", async () => {
    const erika = musterperson(1, { vorname: "Erika" });
    await personen.legeAn(erika);

    await expect(personen.loesche(erika.id)).resolves.toBe(true);
    await expect(personen.finde(erika.id)).resolves.toBeUndefined();
    await expect(personen.loesche(erika.id)).resolves.toBe(false);
  });

  it("löscht keine Person, auf die eine Beziehung oder Partnerschaft verweist", async () => {
    const mutter = musterperson(1, { vorname: "Erika" });
    const kind = musterperson(2, { vorname: "Lea" });
    const partner = musterperson(3, { vorname: "Max" });
    for (const eintrag of [mutter, kind, partner]) {
      await personen.legeAn(eintrag);
    }
    const elternschaft = beziehung(1, mutter, kind);
    const ehe = partnerschaftVon(1, kind, partner);
    await elternKindBeziehungen.legeAn(elternschaft);
    await partnerschaften.legeAn(ehe);

    for (const eintrag of [mutter, kind, partner]) {
      await expect(
        speicherfehler(personen.loesche(eintrag.id), "verweise-bestehen"),
      ).resolves.toBe(
        "Die Person kann nicht gelöscht werden, solange Eltern-Kind-Beziehungen oder Partnerschaften auf sie verweisen.",
      );
    }
    expect(ids(await personen.alle())).toEqual(ids([mutter, kind, partner]));

    await elternKindBeziehungen.loesche(elternschaft.id);
    await partnerschaften.loesche(ehe.id);
    await expect(personen.loesche(mutter.id)).resolves.toBe(true);
  });

  it("lehnt eine bereits vergebene ID ab und behält den gespeicherten Stand", async () => {
    const erika = musterperson(1, { vorname: "Erika" });
    await personen.legeAn(erika);

    await expect(
      speicherfehler(
        personen.legeAn({ ...erika, vorname: "Max" }),
        "id-bereits-vergeben",
      ),
    ).resolves.toBe(
      `Die Person kann nicht angelegt werden: Die ID ${erika.id} ist bereits vergeben.`,
    );
    await expect(personen.alle()).resolves.toStrictEqual([erika]);
  });

  it("speichert keine Angaben, die gegen das Domain-Schema verstoßen", async () => {
    const erika = musterperson(1, { vorname: "Erika" });
    const ungueltig = {
      ...erika,
      lebend: "vielleicht",
    } as unknown as Person;

    await expect(
      speicherfehler(personen.legeAn(ungueltig), "ungueltige-angaben"),
    ).resolves.toBe(
      "Die Person kann nicht gespeichert werden: lebend: Die Angabe „Lebend-Kennzeichen“ muss „ja“, „nein“ oder „unbekannt“ sein.",
    );
    await expect(personen.alle()).resolves.toEqual([]);

    await personen.legeAn(erika);
    const unmoeglichesDatum: Person = {
      ...erika,
      geburtsdatum: { praezision: "tag", jahr: 1921, monat: 2, tag: 29 },
    };
    await expect(
      speicherfehler(
        personen.aktualisiere(unmoeglichesDatum),
        "ungueltige-angaben",
      ),
    ).resolves.toBe(
      "Die Person kann nicht gespeichert werden: geburtsdatum.tag: Der Tag muss im Februar 1921 zwischen 1 und 28 liegen.",
    );
    await expect(personen.finde(erika.id)).resolves.toStrictEqual(erika);
  });

  it("meldet einen ungültigen gespeicherten Datensatz verständlich, statt ihn zu liefern", async () => {
    const id = uuid(1);
    // Ein Datensatz, der am Repository vorbei geschrieben wurde.
    await client.query(
      `insert into person (id, geburtsdatum, sterbedatum, lebend, archiviert, laufnummer)
       values ($1, $2::jsonb, $3::jsonb, 'unbekannt', false, nextval('laufnummer_seq'))`,
      [
        id,
        JSON.stringify({ praezision: "tag", jahr: 1921, monat: 2, tag: 29 }),
        JSON.stringify({ praezision: "unbekannt" }),
      ],
    );
    const erwartet = `Ein gespeicherter Datensatz (Person, ID ${id}) ist ungültig: geburtsdatum.tag: Der Tag muss im Februar 1921 zwischen 1 und 28 liegen.`;

    await expect(
      speicherfehler(
        personen.finde(personIdSchema().parse(id)),
        "ungueltiger-datensatz",
      ),
    ).resolves.toBe(erwartet);
    await expect(
      speicherfehler(personen.alle(), "ungueltiger-datensatz"),
    ).resolves.toBe(erwartet);
  });
});

// ---------------------------------------------------------------------------
// Eltern-Kind-Beziehungen
// ---------------------------------------------------------------------------

describe("Eltern-Kind-Beziehungs-Repository", () => {
  const grossmutter = musterperson(1, { vorname: "Erika" });
  const mutter = musterperson(2, { vorname: "Lea" });
  const kind = musterperson(3, { vorname: "Max" });

  beforeEach(async () => {
    for (const eintrag of [grossmutter, mutter, kind]) {
      await personen.legeAn(eintrag);
    }
  });

  it("legt eine Beziehung an, liest, aktualisiert und löscht sie", async () => {
    const elternschaft = beziehung(1, mutter, kind, "biologisch");

    await expect(
      elternKindBeziehungen.legeAn(elternschaft),
    ).resolves.toStrictEqual(elternschaft);
    await expect(
      elternKindBeziehungen.finde(elternschaft.id),
    ).resolves.toStrictEqual(elternschaft);

    const adoptiert: ElternKindBeziehung = {
      ...elternschaft,
      typ: "adoptiert",
    };
    await expect(
      elternKindBeziehungen.aktualisiere(adoptiert),
    ).resolves.toStrictEqual(adoptiert);
    await expect(
      elternKindBeziehungen.finde(elternschaft.id),
    ).resolves.toStrictEqual(adoptiert);

    await expect(elternKindBeziehungen.loesche(elternschaft.id)).resolves.toBe(
      true,
    );
    await expect(
      elternKindBeziehungen.finde(elternschaft.id),
    ).resolves.toBeUndefined();
  });

  it("liefert die Beziehungen einer Person als Elternteil und als Kind in Erfassungsreihenfolge", async () => {
    const mutterKind = beziehung(1, mutter, kind);
    const grossmutterMutter = beziehung(2, grossmutter, mutter, "unbekannt");
    const grossmutterKind = beziehung(3, grossmutter, kind, "sozial");
    for (const eintrag of [mutterKind, grossmutterMutter, grossmutterKind]) {
      await elternKindBeziehungen.legeAn(eintrag);
    }

    await expect(
      elternKindBeziehungen.zuPerson(mutter.id),
    ).resolves.toStrictEqual([mutterKind, grossmutterMutter]);
    await expect(
      elternKindBeziehungen.zuPerson(kind.id),
    ).resolves.toStrictEqual([mutterKind, grossmutterKind]);
    await expect(elternKindBeziehungen.alle()).resolves.toStrictEqual([
      mutterKind,
      grossmutterMutter,
      grossmutterKind,
    ]);
  });

  it("lehnt eine Beziehung zu einer nicht erfassten Person ab", async () => {
    const elternschaft = beziehung(1, mutter, kind);
    const meldung =
      "Die Eltern-Kind-Beziehung kann nicht gespeichert werden: Die Eltern- oder die Kindperson ist nicht erfasst.";

    await expect(
      speicherfehler(
        elternKindBeziehungen.legeAn(beziehung(2, musterperson(9), kind)),
        "verweis-fehlt",
      ),
    ).resolves.toBe(meldung);

    await elternKindBeziehungen.legeAn(elternschaft);
    await expect(
      speicherfehler(
        elternKindBeziehungen.aktualisiere({
          ...elternschaft,
          kindId: musterperson(9).id,
        }),
        "verweis-fehlt",
      ),
    ).resolves.toBe(meldung);
    await expect(elternKindBeziehungen.alle()).resolves.toStrictEqual([
      elternschaft,
    ]);
  });
});

// ---------------------------------------------------------------------------
// Partnerschaften
// ---------------------------------------------------------------------------

describe("Partnerschafts-Repository", () => {
  const erika = musterperson(1, { vorname: "Erika" });
  const max = musterperson(2, { vorname: "Max" });
  const lea = musterperson(3, { vorname: "Lea" });

  beforeEach(async () => {
    for (const eintrag of [erika, max, lea]) {
      await personen.legeAn(eintrag);
    }
  });

  it("legt eine Partnerschaft an, liest, aktualisiert und löscht sie; die Reihenfolge der Personen bleibt", async () => {
    const ehe = partnerschaftVon(1, max, erika);

    await expect(partnerschaften.legeAn(ehe)).resolves.toStrictEqual(ehe);
    await expect(partnerschaften.finde(ehe.id)).resolves.toStrictEqual(ehe);

    const beendet: Partnerschaft = {
      ...ehe,
      personIds: [erika.id, max.id],
      art: "unbekannt",
      status: "beendet",
    };
    await expect(partnerschaften.aktualisiere(beendet)).resolves.toStrictEqual(
      beendet,
    );
    await expect(partnerschaften.finde(ehe.id)).resolves.toStrictEqual(beendet);

    await expect(partnerschaften.loesche(ehe.id)).resolves.toBe(true);
    await expect(partnerschaften.finde(ehe.id)).resolves.toBeUndefined();
  });

  it("liefert die Partnerschaften einer Person, gleich an welcher Stelle sie steht", async () => {
    const ersteEhe = partnerschaftVon(1, erika, max);
    const zweiteEhe = partnerschaftVon(2, lea, erika);
    // Wiederheirat desselben Paares: eine zweite, eigene Partnerschaft.
    const wiederheirat = partnerschaftVon(3, max, erika);
    for (const eintrag of [ersteEhe, zweiteEhe, wiederheirat]) {
      await partnerschaften.legeAn(eintrag);
    }

    await expect(partnerschaften.zuPerson(erika.id)).resolves.toStrictEqual([
      ersteEhe,
      zweiteEhe,
      wiederheirat,
    ]);
    await expect(partnerschaften.zuPerson(lea.id)).resolves.toStrictEqual([
      zweiteEhe,
    ]);
  });

  it("lehnt eine Partnerschaft mit einer nicht erfassten Person ab", async () => {
    await expect(
      speicherfehler(
        partnerschaften.legeAn(partnerschaftVon(1, erika, musterperson(9))),
        "verweis-fehlt",
      ),
    ).resolves.toBe(
      "Die Partnerschaft kann nicht gespeichert werden: Mindestens eine der beiden Personen ist nicht erfasst.",
    );
    await expect(partnerschaften.alle()).resolves.toEqual([]);
  });

  it("löscht keine Partnerschaft, auf die ein Lebensereignis verweist", async () => {
    const ehe = partnerschaftVon(1, erika, max);
    const hochzeit = heirat(1, ehe, { praezision: "jahr", jahr: 1950 });
    await partnerschaften.legeAn(ehe);
    await lebensereignisse.legeAn(hochzeit);

    await expect(
      speicherfehler(partnerschaften.loesche(ehe.id), "verweise-bestehen"),
    ).resolves.toBe(
      "Die Partnerschaft kann nicht gelöscht werden, solange Lebensereignisse auf sie verweisen.",
    );
    await expect(partnerschaften.finde(ehe.id)).resolves.toStrictEqual(ehe);

    await lebensereignisse.loesche(hochzeit.id);
    await expect(partnerschaften.loesche(ehe.id)).resolves.toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Lebensereignisse
// ---------------------------------------------------------------------------

describe("Lebensereignis-Repository", () => {
  const erika = musterperson(1, { vorname: "Erika" });
  const max = musterperson(2, { vorname: "Max" });
  const ehe = partnerschaftVon(1, erika, max);
  const wiederheirat = partnerschaftVon(2, erika, max);

  beforeEach(async () => {
    await personen.legeAn(erika);
    await personen.legeAn(max);
    await partnerschaften.legeAn(ehe);
    await partnerschaften.legeAn(wiederheirat);
  });

  it.each(PRAEZISIONEN)(
    "legt ein Ereignis mit Datum der Präzision „%s“ an, liest und aktualisiert es unverändert",
    async (_praezision, datum) => {
      const hochzeit = heirat(1, ehe, datum);

      await expect(lebensereignisse.legeAn(hochzeit)).resolves.toStrictEqual(
        hochzeit,
      );
      await expect(lebensereignisse.finde(hochzeit.id)).resolves.toStrictEqual(
        hochzeit,
      );

      const scheidung: Lebensereignis = {
        ...hochzeit,
        typ: "Scheidung",
        datum: { praezision: "monat", jahr: 1961, monat: 11 },
      };
      await expect(
        lebensereignisse.aktualisiere(scheidung),
      ).resolves.toStrictEqual(scheidung);
      await expect(lebensereignisse.finde(hochzeit.id)).resolves.toStrictEqual(
        scheidung,
      );
    },
  );

  it("liefert die Ereignisse einer Partnerschaft in Erfassungsreihenfolge", async () => {
    const zweiteHochzeit = heirat(1, wiederheirat, { praezision: "unbekannt" });
    const ersteHochzeit = heirat(2, ehe, { praezision: "jahr", jahr: 1950 });
    const trennung: Lebensereignis = {
      ...heirat(3, ehe, { praezision: "unbekannt" }),
      typ: "Trennung",
    };
    for (const eintrag of [zweiteHochzeit, ersteHochzeit, trennung]) {
      await lebensereignisse.legeAn(eintrag);
    }

    await expect(
      lebensereignisse.zuPartnerschaft(ehe.id),
    ).resolves.toStrictEqual([ersteHochzeit, trennung]);
    await expect(
      lebensereignisse.zuPartnerschaft(wiederheirat.id),
    ).resolves.toStrictEqual([zweiteHochzeit]);
  });

  it("lehnt ein Ereignis zu einer nicht erfassten Partnerschaft ab", async () => {
    const ohnePartnerschaft = heirat(1, partnerschaftVon(9, erika, max), {
      praezision: "unbekannt",
    });

    await expect(
      speicherfehler(
        lebensereignisse.legeAn(ohnePartnerschaft),
        "verweis-fehlt",
      ),
    ).resolves.toBe(
      "Das Lebensereignis kann nicht gespeichert werden: Seine Partnerschaft ist nicht erfasst.",
    );
    await expect(lebensereignisse.alle()).resolves.toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Transaktionen und Treiber
// ---------------------------------------------------------------------------

describe("Transaktionen", () => {
  const mutter = musterperson(1, { vorname: "Erika" });
  const kind = musterperson(2, { vorname: "Lea" });

  it("übernimmt alle Änderungen gemeinsam und liefert das Ergebnis der Arbeit", async () => {
    const elternschaft = beziehung(1, mutter, kind);

    await expect(
      repositories.transaktion(async (tx) => {
        await tx.personen.legeAn(mutter);
        await tx.personen.legeAn(kind);
        await tx.elternKindBeziehungen.legeAn(elternschaft);
        return "fertig";
      }),
    ).resolves.toBe("fertig");

    expect(ids(await personen.alle())).toEqual(ids([mutter, kind]));
    await expect(elternKindBeziehungen.alle()).resolves.toStrictEqual([
      elternschaft,
    ]);
  });

  it("übernimmt nichts, wenn ein Schritt scheitert, und reicht den Speicherfehler weiter", async () => {
    await expect(
      speicherfehler(
        repositories.transaktion(async (tx) => {
          await tx.personen.legeAn(mutter);
          await tx.elternKindBeziehungen.legeAn(beziehung(1, mutter, kind));
        }),
        "verweis-fehlt",
      ),
    ).resolves.toContain("nicht erfasst");

    await expect(personen.alle()).resolves.toEqual([]);
  });

  it("übernimmt nichts, wenn die Arbeit mit einem anderen Fehler abbricht", async () => {
    await expect(
      repositories.transaktion(async (tx) => {
        await tx.personen.legeAn(mutter);
        throw new Error("Abbruch durch den Test");
      }),
    ).rejects.toThrow("Abbruch durch den Test");

    await expect(personen.alle()).resolves.toEqual([]);
  });

  it("liest auf Wunsch nur und lässt dann keine Änderung zu", async () => {
    await personen.legeAn(mutter);

    await expect(
      repositories.transaktion((tx) => tx.personen.alle(), {
        nurLesend: true,
      }),
    ).resolves.toEqual([mutter]);
    // SQLSTATE read_only_sql_transaction: Die Datenbank lehnt das Schreiben ab.
    await expect(
      repositories.transaktion((tx) => tx.personen.legeAn(kind), {
        nurLesend: true,
      }),
    ).rejects.toMatchObject({ cause: { code: "25006" } });

    expect(ids(await personen.alle())).toEqual(ids([mutter]));
  });
});

describe("Zugriffe in einer Transaktion", () => {
  const mutter = musterperson(1, { vorname: "Erika" });
  const kind = musterperson(2, { vorname: "Lea" });

  /**
   * Beobachtet die Abfragen an die Verbindung jeder Transaktion: wie viele es
   * sind und wie viele höchstens gleichzeitig laufen. Gleichzeitige Abfragen
   * auf einer Verbindung reiht node-postgres zwar noch selbst ein, meldet das
   * aber als veraltet (docs/ARCHITECTURE.md, „Zugriffe in einer
   * Transaktion“).
   */
  function beobachteTransaktionen() {
    const beobachtung = { abfragen: 0, gleichzeitig: 0, hoechstens: 0 };
    const beobachtet = (tx: Transaction): Transaction =>
      new Proxy(tx, {
        get(ziel, name) {
          if (name === "query") {
            return async (...argumente: Parameters<Transaction["query"]>) => {
              beobachtung.abfragen += 1;
              beobachtung.gleichzeitig += 1;
              beobachtung.hoechstens = Math.max(
                beobachtung.hoechstens,
                beobachtung.gleichzeitig,
              );
              try {
                return await ziel.query(...argumente);
              } finally {
                beobachtung.gleichzeitig -= 1;
              }
            };
          }
          const wert: unknown = Reflect.get(ziel, name, ziel);
          return typeof wert === "function" ? wert.bind(ziel) : wert;
        },
      });
    const transaktion = client.transaction.bind(client);
    vi.spyOn(client, "transaction").mockImplementation((arbeit) =>
      transaktion((tx) => arbeit(beobachtet(tx))),
    );
    return beobachtung;
  }

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("reiht parallele Lesezugriffe nacheinander ein", async () => {
    await personen.legeAn(mutter);
    const beobachtung = beobachteTransaktionen();

    const ergebnis = await repositories.transaktion((tx) =>
      Promise.all([
        tx.personen.alle(),
        tx.personen.finde(mutter.id),
        tx.personen.suche("Erika"),
        tx.elternKindBeziehungen.zuPerson(mutter.id),
        tx.partnerschaften.alle(),
        tx.lebensereignisse.alle(),
      ]),
    );

    expect(ergebnis).toEqual([[mutter], mutter, [mutter], [], [], []]);
    expect(beobachtung.abfragen).toBeGreaterThanOrEqual(6);
    expect(beobachtung.hoechstens).toBe(1);
  });

  it("führt Zugriffe in der Reihenfolge ihres Aufrufs aus, auch Schreibzugriffe und verschachtelte Transaktionen", async () => {
    const beobachtung = beobachteTransaktionen();

    const [, , [innen], danach] = await repositories.transaktion((tx) =>
      Promise.all([
        tx.personen.legeAn(mutter),
        tx.personen.legeAn(kind),
        tx.transaktion((verschachtelt) =>
          Promise.all([
            verschachtelt.personen.alle(),
            verschachtelt.personen.setzeArchiviert(kind.id, true),
          ]),
        ),
        tx.personen.alle(),
      ]),
    );

    expect(ids(innen)).toEqual(ids([mutter, kind]));
    expect(danach.map((person) => person.archiviert)).toEqual([false, true]);
    expect(beobachtung.hoechstens).toBe(1);
    expect(ids(await personen.alle())).toEqual(ids([mutter, kind]));
  });

  it("setzt die Reihe nach einem gescheiterten Zugriff fort", async () => {
    const ungueltig = { ...mutter, lebend: "vielleicht" } as unknown as Person;

    const ergebnisse = await repositories.transaktion((tx) =>
      Promise.allSettled([
        tx.personen.legeAn(ungueltig),
        tx.personen.legeAn(mutter),
        tx.personen.alle(),
      ]),
    );

    expect(ergebnisse.map((ergebnis) => ergebnis.status)).toEqual([
      "rejected",
      "fulfilled",
      "fulfilled",
    ]);
    expect(ids(await personen.alle())).toEqual(ids([mutter]));
  });
});

describe("Treiber", () => {
  it("nimmt auch eine Verbindung über node-postgres an, den Treiber im Betrieb (Typprüfung)", () => {
    // Wird von `npm run typecheck` geprüft; zur Laufzeit gibt es nichts zu tun.
    expectTypeOf<NodePgDatabase>().toExtend<Datenbank>();
    expectTypeOf(db).toExtend<Datenbank>();
  });
});
