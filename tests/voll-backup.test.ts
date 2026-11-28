import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import type { Ergebnis } from "@/application/anwendungsfall";
import {
  BEISPIELSTAMMBAUM_UMFANG,
  legeBeispielstammbaumAn,
} from "@/application/beispielstammbaum";
import { erstelleElternKindVerwaltung } from "@/application/eltern-kind-beziehungen";
import { erstelleEreignisverwaltung } from "@/application/lebensereignisse";
import { erstellePartnerschaftsverwaltung } from "@/application/partnerschaften";
import { erstellePersonenverwaltung } from "@/application/personen";
import type { Repositories } from "@/application/repositories";
import {
  exportiereVollBackup,
  importiereVollBackup,
  type VollBackup,
  vollBackupAlsText,
  vollBackupDateiname,
} from "@/application/voll-backup";
import { partnerschaftIdSchema } from "@/domain/partnerschaft";
import type { Teildatum } from "@/domain/teildatum";

import { erstelleTestdatenbank, type Testdatenbank } from "./testdatenbank";

// Voll-Backup (ROADMAP P9): Export in das eigene, versionierte JSON-Format und
// Import nur in eine leere Datenbank. Zwei Datenbanken: die Quelle des Exports
// und eine frische, leere Installation für den Import. Alle Daten sind
// erfunden.

let quelle: Testdatenbank;
let ziel: Testdatenbank;

beforeAll(async () => {
  [quelle, ziel] = await Promise.all([
    erstelleTestdatenbank(),
    erstelleTestdatenbank(),
  ]);
}, 60_000);

beforeEach(async () => {
  await Promise.all([quelle.leere(), ziel.leere()]);
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await Promise.all([quelle.schliesse(), ziel.schliesse()]);
});

// ---------------------------------------------------------------------------
// Hilfen
// ---------------------------------------------------------------------------

const LISTEN = [
  "personen",
  "elternKindBeziehungen",
  "partnerschaften",
  "lebensereignisse",
] as const;

const LEER = {
  personen: [],
  elternKindBeziehungen: [],
  partnerschaften: [],
  lebensereignisse: [],
};

const id = (nummer: number) =>
  `00000000-0000-4000-8000-${String(nummer).padStart(12, "0")}`;

const ids = (eintraege: readonly { readonly id: string }[]) =>
  eintraege.map((eintrag) => eintrag.id);

/** Der gesamte gespeicherte Bestand, jede Liste in Erfassungsreihenfolge. */
async function bestand(repositories: Repositories) {
  return {
    personen: await repositories.personen.alle(),
    elternKindBeziehungen: await repositories.elternKindBeziehungen.alle(),
    partnerschaften: await repositories.partnerschaften.alle(),
    lebensereignisse: await repositories.lebensereignisse.alle(),
  };
}

/** Alle Datumsangaben eines Bestands in fester Reihenfolge. */
function daten(gespeichert: Awaited<ReturnType<typeof bestand>>): Teildatum[] {
  return [
    ...gespeichert.personen.flatMap((p) => [p.geburtsdatum, p.sterbedatum]),
    ...gespeichert.lebensereignisse.map((e) => e.datum),
  ];
}

/** Wie eine Sicherungsdatei: als Text geschrieben und wieder gelesen. */
function alsDatei(backup: VollBackup): unknown {
  return JSON.parse(vollBackupAlsText(backup));
}

/** Der Wert eines gelungenen Anwendungsfalls. */
function wert<T>(ergebnis: Ergebnis<T, { readonly meldung: string }>): T {
  if (!ergebnis.ok) {
    throw new Error(`Unerwarteter Fehler: ${ergebnis.fehler.meldung}`);
  }
  return ergebnis.wert;
}

/** Anwendungsfälle, die die angegebenen IDs der Reihe nach vergeben. */
function anwendungsfaelle(
  repositories: Repositories,
  vorgegebeneIds: readonly string[],
) {
  const offen = [...vorgegebeneIds];
  const umgebung = {
    repositories,
    neueId: () => {
      const naechste = offen.shift();
      if (naechste === undefined) {
        throw new Error("Für diesen Schritt ist keine ID vorgegeben.");
      }
      return naechste;
    },
  };
  return {
    personen: erstellePersonenverwaltung(umgebung),
    elternKind: erstelleElternKindVerwaltung(umgebung),
    partnerschaften: erstellePartnerschaftsverwaltung(umgebung),
    ereignisse: erstelleEreignisverwaltung(umgebung),
  };
}

// ---------------------------------------------------------------------------
// Export und Rundreise
// ---------------------------------------------------------------------------

describe("Export und Import – verlustfreie Rundreise", () => {
  it("stellt den Bestand in einer frischen, leeren Datenbank verlustfrei wieder her, samt Datumspräzision", async () => {
    await legeBeispielstammbaumAn(quelle.repositories);
    const vorher = await bestand(quelle.repositories);
    const backup = await exportiereVollBackup(quelle.repositories);

    const ergebnis = await importiereVollBackup(
      ziel.repositories,
      alsDatei(backup),
    );

    expect(ergebnis).toEqual({
      ok: true,
      wert: {
        umfang: BEISPIELSTAMMBAUM_UMFANG,
        meldung:
          "Voll-Backup importiert: 12 Personen (davon 1 archiviert), 15 Eltern-Kind-Beziehungen, 5 Partnerschaften und 5 Lebensereignisse.",
      },
    });
    const nachher = await bestand(ziel.repositories);
    expect(nachher).toStrictEqual(vorher);
    // Jede Datumsangabe behält ihre Präzision; nichts wird genauer.
    expect(daten(nachher)).toStrictEqual(daten(vorher));
    expect(new Set(daten(nachher).map((datum) => datum.praezision))).toEqual(
      new Set(["tag", "monat", "jahr", "unbekannt"]),
    );
    // Ein erneuter Export ergibt Zeichen für Zeichen dieselbe Datei.
    expect(
      vollBackupAlsText(await exportiereVollBackup(ziel.repositories)),
    ).toBe(vollBackupAlsText(backup));
  });

  it("erhält jede Angabe unverändert: leere Felder, Notizen Zeichen für Zeichen, Sonderzeichen und Grenzfälle der Daten", async () => {
    const notizen =
      '  Erste Zeile\n\tZweite Zeile mit 🌳 und "Anführungszeichen"  \n';
    const f = anwendungsfaelle(quelle.repositories, [
      id(3),
      id(1),
      id(2),
      id(11),
      id(21),
      id(31),
    ]);
    wert(await f.personen.legeAn({}));
    wert(
      await f.personen.legeAn({
        vorname: "Åse",
        nachname: "Ødegård-Łukasz",
        geburtsname: "D’Arcy",
        geschlecht: "divers",
        geburtsdatum: { praezision: "tag", jahr: 1904, monat: 2, tag: 29 },
        geburtsort: "Übungsheim an der Mühle",
        sterbedatum: { praezision: "monat", jahr: 1999, monat: 12 },
        sterbeort: "Beispieldorf",
        begraebnisort: "Musterstadt",
        beruf: "Glasbläserin",
        notizen,
        lebend: "nein",
      }),
    );
    wert(
      await f.personen.legeAn({
        vorname: "Bo",
        geburtsdatum: { praezision: "jahr", jahr: 1 },
      }),
    );
    wert(
      await f.elternKind.legeAn({
        elternteilId: id(1),
        kindId: id(2),
        typ: "sozial",
      }),
    );
    wert(await f.partnerschaften.legeAn({ personIds: [id(3), id(1)] }));
    wert(
      await f.ereignisse.legeAn({ typ: "Trennung", partnerschaftId: id(21) }),
    );
    wert(await f.personen.archiviere(id(3)));
    const vorher = await bestand(quelle.repositories);

    const ergebnis = await importiereVollBackup(
      ziel.repositories,
      alsDatei(await exportiereVollBackup(quelle.repositories)),
    );

    expect(wert(ergebnis).meldung).toBe(
      "Voll-Backup importiert: 3 Personen (davon 1 archiviert), 1 Eltern-Kind-Beziehung, 1 Partnerschaft und 1 Lebensereignis.",
    );
    const nachher = await bestand(ziel.repositories);
    expect(nachher).toStrictEqual(vorher);
    expect(nachher.personen[1]?.notizen).toBe(notizen);
    expect(daten(nachher)).toStrictEqual([
      { praezision: "unbekannt" },
      { praezision: "unbekannt" },
      { praezision: "tag", jahr: 1904, monat: 2, tag: 29 },
      { praezision: "monat", jahr: 1999, monat: 12 },
      { praezision: "jahr", jahr: 1 },
      { praezision: "unbekannt" },
      { praezision: "unbekannt" },
    ]);
  });

  it("erhält die Erfassungsreihenfolge jeder Liste, unabhängig von IDs und Namen", async () => {
    // IDs absteigend und Namen nicht alphabetisch erfasst: Eine Sortierung
    // nach ID oder Name fiele auf.
    const f = anwendungsfaelle(quelle.repositories, [
      id(30),
      id(10),
      id(20),
      id(60),
      id(50),
      id(90),
      id(80),
      id(120),
      id(110),
    ]);
    for (const vorname of ["Zora", "Anna", "Mia"]) {
      wert(await f.personen.legeAn({ vorname }));
    }
    wert(await f.elternKind.legeAn({ elternteilId: id(30), kindId: id(10) }));
    wert(await f.elternKind.legeAn({ elternteilId: id(30), kindId: id(20) }));
    wert(await f.partnerschaften.legeAn({ personIds: [id(10), id(20)] }));
    wert(await f.partnerschaften.legeAn({ personIds: [id(20), id(10)] }));
    wert(await f.ereignisse.legeAn({ typ: "Heirat", partnerschaftId: id(90) }));
    wert(
      await f.ereignisse.legeAn({ typ: "Trennung", partnerschaftId: id(90) }),
    );
    const vorher = await bestand(quelle.repositories);
    const backup = await exportiereVollBackup(quelle.repositories);

    wert(await importiereVollBackup(ziel.repositories, alsDatei(backup)));

    expect(backup.personen.map((person) => person.vorname)).toEqual([
      "Zora",
      "Anna",
      "Mia",
    ]);
    const nachher = await bestand(ziel.repositories);
    for (const liste of LISTEN) {
      expect(ids(backup[liste])).toEqual(ids(vorher[liste]));
      expect(ids(nachher[liste])).toEqual(ids(vorher[liste]));
    }
    // Undatierte Ereignisse stehen weiter in der Reihenfolge ihrer Erfassung.
    const ereignisse = await ziel.repositories.lebensereignisse.zuPartnerschaft(
      partnerschaftIdSchema().parse(id(90)),
    );
    expect(ereignisse.map((ereignis) => ereignis.typ)).toEqual([
      "Heirat",
      "Trennung",
    ]);
  });

  it("exportiert ein versioniertes JSON mit stabilen IDs und jedem Feld, ohne Laufnummer", async () => {
    const f = anwendungsfaelle(quelle.repositories, [
      id(1),
      id(2),
      id(3),
      id(11),
      id(21),
      id(31),
    ]);
    wert(
      await f.personen.legeAn({
        vorname: "Anna",
        nachname: "Beispiel",
        geburtsdatum: { praezision: "monat", jahr: 1925, monat: 6 },
        lebend: "nein",
      }),
    );
    wert(await f.personen.legeAn({ vorname: "Ben" }));
    wert(await f.personen.legeAn({ vorname: "Carl" }));
    wert(await f.elternKind.legeAn({ elternteilId: id(1), kindId: id(3) }));
    wert(
      await f.partnerschaften.legeAn({
        personIds: [id(1), id(2)],
        art: "Ehe",
        status: "bestehend",
      }),
    );
    wert(
      await f.ereignisse.legeAn({
        typ: "Heirat",
        partnerschaftId: id(21),
        datum: { praezision: "tag", jahr: 1950, monat: 6, tag: 3 },
      }),
    );

    const backup = await exportiereVollBackup(quelle.repositories);

    const ohneAngaben = {
      nachname: null,
      geburtsname: null,
      geschlecht: null,
      geburtsdatum: { praezision: "unbekannt" },
      geburtsort: null,
      sterbedatum: { praezision: "unbekannt" },
      sterbeort: null,
      begraebnisort: null,
      beruf: null,
      notizen: null,
      lebend: "unbekannt",
      archiviert: false,
    };
    expect(backup).toStrictEqual({
      schemaVersion: 1,
      personen: [
        {
          id: id(1),
          vorname: "Anna",
          nachname: "Beispiel",
          geburtsname: null,
          geschlecht: null,
          geburtsdatum: { praezision: "monat", jahr: 1925, monat: 6 },
          geburtsort: null,
          sterbedatum: { praezision: "unbekannt" },
          sterbeort: null,
          begraebnisort: null,
          beruf: null,
          notizen: null,
          lebend: "nein",
          archiviert: false,
        },
        { id: id(2), vorname: "Ben", ...ohneAngaben },
        { id: id(3), vorname: "Carl", ...ohneAngaben },
      ],
      elternKindBeziehungen: [
        { id: id(11), elternteilId: id(1), kindId: id(3), typ: "unbekannt" },
      ],
      partnerschaften: [
        {
          id: id(21),
          personIds: [id(1), id(2)],
          art: "Ehe",
          status: "bestehend",
        },
      ],
      lebensereignisse: [
        {
          id: id(31),
          typ: "Heirat",
          partnerschaftId: id(21),
          datum: { praezision: "tag", jahr: 1950, monat: 6, tag: 3 },
        },
      ],
    });
    expect(Object.keys(backup)).toEqual(["schemaVersion", ...LISTEN]);
  });

  it("liest beim Export alle Listen in einer nur lesenden Transaktion, also vom selben Stand", async () => {
    const transaktion = vi.spyOn(quelle.repositories, "transaktion");

    await exportiereVollBackup(quelle.repositories);

    expect(transaktion).toHaveBeenCalledTimes(1);
    expect(transaktion).toHaveBeenCalledWith(expect.any(Function), {
      nurLesend: true,
    });
  });

  it("exportiert und importiert auch einen leeren Bestand", async () => {
    const backup = await exportiereVollBackup(quelle.repositories);

    const ergebnis = await importiereVollBackup(
      ziel.repositories,
      alsDatei(backup),
    );

    expect(backup).toStrictEqual({ schemaVersion: 1, ...LEER });
    expect(wert(ergebnis).meldung).toBe(
      "Voll-Backup importiert: 0 Personen (davon 0 archiviert), 0 Eltern-Kind-Beziehungen, 0 Partnerschaften und 0 Lebensereignisse.",
    );
    expect(await bestand(ziel.repositories)).toStrictEqual(LEER);
  });
});

// ---------------------------------------------------------------------------
// Import nur in eine leere Datenbank
// ---------------------------------------------------------------------------

describe("Import – nur in eine leere Datenbank", () => {
  const ABGELEHNT = {
    code: "bestand-nicht-leer",
    meldung:
      "Das Voll-Backup kann nicht importiert werden. Die Datenbank enthält bereits Daten. Ein Voll-Backup wird nur in eine " +
      "leere Datenbank importiert, damit es sich nicht mit vorhandenen Angaben vermischt; es wurde nichts geändert.",
  };

  it("lehnt den Import in eine Datenbank mit eigenen Daten ab und ändert nichts", async () => {
    await legeBeispielstammbaumAn(quelle.repositories);
    const backup = await exportiereVollBackup(quelle.repositories);
    wert(
      await anwendungsfaelle(ziel.repositories, [id(99)]).personen.legeAn({
        vorname: "Eigene",
        nachname: "Angabe",
      }),
    );
    const vorher = await bestand(ziel.repositories);

    const ergebnis = await importiereVollBackup(
      ziel.repositories,
      alsDatei(backup),
    );

    expect(ergebnis).toEqual({ ok: false, fehler: ABGELEHNT });
    expect(await bestand(ziel.repositories)).toStrictEqual(vorher);
  });

  it("lehnt einen zweiten Import ab; auch eine archivierte Person allein ist Bestand", async () => {
    const f = anwendungsfaelle(quelle.repositories, [id(1)]);
    wert(await f.personen.legeAn({ vorname: "Archiviert" }));
    wert(await f.personen.archiviere(id(1)));
    const backup = alsDatei(await exportiereVollBackup(quelle.repositories));

    const erster = await importiereVollBackup(ziel.repositories, backup);
    const vorher = await bestand(ziel.repositories);
    const zweiter = await importiereVollBackup(ziel.repositories, backup);

    expect(wert(erster).meldung).toBe(
      "Voll-Backup importiert: 1 Person (davon 1 archiviert), 0 Eltern-Kind-Beziehungen, 0 Partnerschaften und 0 Lebensereignisse.",
    );
    expect(zweiter).toEqual({ ok: false, fehler: ABGELEHNT });
    expect(await bestand(ziel.repositories)).toStrictEqual(vorher);
  });

  it("hinterlässt nach einem Fehler beim Schreiben nichts (ganz oder gar nicht)", async () => {
    const fehlerhaft: Repositories = {
      ...ziel.repositories,
      transaktion: (arbeit, optionen) =>
        ziel.repositories.transaktion(
          (transaktion) =>
            arbeit({
              ...transaktion,
              lebensereignisse: {
                ...transaktion.lebensereignisse,
                legeAn: () => Promise.reject(new Error("Simulierter Fehler")),
              },
            }),
          optionen,
        ),
    };

    await expect(
      importiereVollBackup(fehlerhaft, gueltigesBackup()),
    ).rejects.toThrow("Simulierter Fehler");

    expect(await bestand(ziel.repositories)).toStrictEqual(LEER);
  });
});

// ---------------------------------------------------------------------------
// Prüfung der Eingabe
// ---------------------------------------------------------------------------

type Datensatz = Record<string, unknown>;

/** Ein Voll-Backup als JSON-Daten, zum gezielten Verändern. */
interface Rohdaten {
  [angabe: string]: unknown;
  personen: Datensatz[];
  elternKindBeziehungen: Datensatz[];
  partnerschaften: Datensatz[];
  lebensereignisse: Datensatz[];
}

const ANNA = id(1);
const BEN = id(2);
const CARL = id(3);
const ANNA_CARL = id(11);
const BEN_CARL = id(12);
const ANNA_BEN = id(21);
const HEIRAT = id(31);

function person(personId: string, vorname: string): Datensatz {
  return {
    id: personId,
    vorname,
    nachname: "Beispiel",
    geburtsname: null,
    geschlecht: null,
    geburtsdatum: { praezision: "unbekannt" },
    geburtsort: null,
    sterbedatum: { praezision: "unbekannt" },
    sterbeort: null,
    begraebnisort: null,
    beruf: null,
    notizen: null,
    lebend: "unbekannt",
    archiviert: false,
  };
}

/** Ein gültiges, von Hand geschriebenes Voll-Backup: Carl ist Kind von Anna und Ben. */
function gueltigesBackup(): Rohdaten {
  return {
    schemaVersion: 1,
    personen: [person(ANNA, "Anna"), person(BEN, "Ben"), person(CARL, "Carl")],
    elternKindBeziehungen: [
      { id: ANNA_CARL, elternteilId: ANNA, kindId: CARL, typ: "biologisch" },
      { id: BEN_CARL, elternteilId: BEN, kindId: CARL, typ: "biologisch" },
    ],
    partnerschaften: [
      {
        id: ANNA_BEN,
        personIds: [ANNA, BEN],
        art: "Ehe",
        status: "bestehend",
      },
    ],
    lebensereignisse: [
      {
        id: HEIRAT,
        typ: "Heirat",
        partnerschaftId: ANNA_BEN,
        datum: { praezision: "jahr", jahr: 1950 },
      },
    ],
  };
}

/** Das gültige Voll-Backup mit einer Änderung. */
function geaendert(aenderung: (backup: Rohdaten) => void): Rohdaten {
  const backup = gueltigesBackup();
  aenderung(backup);
  return backup;
}

/**
 * Importiert eine fehlerhafte Eingabe, erwartet den Fehler
 * „ungueltige-eingabe“ und eine unveränderte, leere Datenbank.
 */
async function abgelehnt(eingabe: unknown) {
  const ergebnis = await importiereVollBackup(ziel.repositories, eingabe);
  expect(await bestand(ziel.repositories)).toStrictEqual(LEER);
  if (ergebnis.ok || ergebnis.fehler.code !== "ungueltige-eingabe") {
    throw new Error(
      `Erwartet wurde „ungueltige-eingabe“, erhalten: ${JSON.stringify(ergebnis)}`,
    );
  }
  expect(ergebnis.fehler.meldung).toBe(
    [
      "Das Voll-Backup kann nicht importiert werden.",
      ...ergebnis.fehler.eingabefehler.map((fehler) => fehler.meldung),
    ].join(" "),
  );
  return ergebnis.fehler.eingabefehler;
}

describe("Import – Prüfung der Eingabe", () => {
  it("nimmt ein gültiges Voll-Backup an und legt es unverändert an", async () => {
    const backup = gueltigesBackup();

    const ergebnis = await importiereVollBackup(ziel.repositories, backup);

    expect(wert(ergebnis).meldung).toBe(
      "Voll-Backup importiert: 3 Personen (davon 0 archiviert), 2 Eltern-Kind-Beziehungen, 1 Partnerschaft und 1 Lebensereignis.",
    );
    const { schemaVersion, ...listen } = backup;
    expect(schemaVersion).toBe(1);
    expect(await bestand(ziel.repositories)).toStrictEqual(listen);
  });

  it.each([
    ["einen Text", "kein Voll-Backup"],
    ["eine Liste", []],
    ["null", null],
  ])("lehnt %s statt eines Objekts ab", async (_, eingabe) => {
    await expect(abgelehnt(eingabe)).resolves.toEqual([
      { feld: "", meldung: "Erwartet wird ein Voll-Backup als JSON-Objekt." },
    ]);
  });

  it.each([
    [
      "eine fehlende Formatversion",
      (backup: Rohdaten) => {
        delete backup.schemaVersion;
      },
      "Die Angabe „schemaVersion“ fehlt. Importiert werden kann ein Voll-Backup der Formatversion 1.",
    ],
    [
      "eine andere Formatversion",
      (backup: Rohdaten) => {
        backup.schemaVersion = 2;
      },
      "Die Formatversion 2 wird nicht unterstützt. Importiert werden kann ein Voll-Backup der Formatversion 1.",
    ],
    [
      "eine Formatversion als Text",
      (backup: Rohdaten) => {
        backup.schemaVersion = "1";
      },
      "Die Angabe „schemaVersion“ muss eine Zahl sein. Importiert werden kann ein Voll-Backup der Formatversion 1.",
    ],
  ])(
    "lehnt %s ab, ohne die Datensätze zu prüfen",
    async (_, aendern, meldung) => {
      // Die Datensätze sind zusätzlich fehlerhaft; gemeldet wird nur die Version.
      const backup = geaendert((roh) => {
        aendern(roh);
        roh.personen = [{}];
      });

      await expect(abgelehnt(backup)).resolves.toEqual([
        { feld: "schemaVersion", meldung },
      ]);
    },
  );

  it("lehnt fehlende Listen und unbekannte Angaben des Voll-Backups ab", async () => {
    const backup = geaendert((roh) => {
      delete (roh as Partial<Rohdaten>).lebensereignisse;
      roh.partnerschaften = {} as unknown as Datensatz[];
      roh.exportiertAm = "2026-11-28";
    });

    await expect(abgelehnt(backup)).resolves.toEqual([
      {
        feld: "partnerschaften",
        meldung: "Die Angabe „partnerschaften“ muss eine Liste sein.",
      },
      {
        feld: "lebensereignisse",
        meldung: "Die Angabe „lebensereignisse“ fehlt.",
      },
      {
        feld: "",
        meldung:
          "Für ein Voll-Backup nicht vorgesehene Angabe(n): exportiertAm.",
      },
    ]);
  });

  it("lehnt einen unvollständigen Datensatz mit einer Meldung je fehlender Angabe ab, statt ihn zu ergänzen", async () => {
    const backup = geaendert((roh) => {
      delete roh.personen[1]?.vorname;
      delete roh.personen[1]?.geburtsdatum;
      delete roh.lebensereignisse[0]?.datum;
    });

    await expect(abgelehnt(backup)).resolves.toEqual([
      {
        feld: "personen.1.vorname",
        meldung: `Person Nr. 2 (ID ${BEN}): Die Angabe „Vorname“ fehlt.`,
      },
      {
        feld: "personen.1.geburtsdatum",
        meldung: `Person Nr. 2 (ID ${BEN}): Die Angabe „Geburtsdatum“ fehlt.`,
      },
      {
        feld: "lebensereignisse.0.datum",
        meldung: `Lebensereignis Nr. 1 (ID ${HEIRAT}): Die Angabe „Datum“ fehlt.`,
      },
    ]);
  });

  it("lehnt unbekannte und ungültige Angaben in Datensätzen ab, alle auf einmal und mit Fundstelle", async () => {
    const backup = geaendert((roh) => {
      roh.personen[0] = { ...roh.personen[0], laufnummer: 1 };
      roh.personen[1] = {
        ...roh.personen[1],
        geburtsdatum: { praezision: "jahr", jahr: 1950, monat: 6 },
      };
      roh.personen[2] = {
        ...roh.personen[2],
        id: "ABCDEF00-0000-4000-8000-000000000003",
      };
      roh.partnerschaften[0] = { ...roh.partnerschaften[0], art: "ehe" };
      roh.lebensereignisse[0] = {
        ...roh.lebensereignisse[0],
        datum: { praezision: "tag", jahr: 1950, monat: 2, tag: 30 },
      };
    });

    await expect(abgelehnt(backup)).resolves.toEqual([
      {
        feld: "personen.0",
        meldung: `Person Nr. 1 (ID ${ANNA}): Für eine Person nicht vorgesehene Angabe(n): laufnummer.`,
      },
      {
        feld: "personen.1.geburtsdatum",
        meldung: `Person Nr. 2 (ID ${BEN}), Geburtsdatum: Für diese Präzision nicht zulässige Angabe(n): monat.`,
      },
      {
        feld: "personen.2.id",
        meldung:
          "Person Nr. 3: Die Angabe „ID“ muss eine UUID in Kleinbuchstaben sein (Format xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx).",
      },
      {
        feld: "partnerschaften.0.art",
        meldung: `Partnerschaft Nr. 1 (ID ${ANNA_BEN}): Die Angabe „Art“ muss „Ehe“, „Partnerschaft“ oder „unbekannt“ sein.`,
      },
      {
        feld: "lebensereignisse.0.datum.tag",
        meldung: `Lebensereignis Nr. 1 (ID ${HEIRAT}), Datum: Der Tag muss im Februar 1950 zwischen 1 und 28 liegen.`,
      },
    ]);
  });

  it("lehnt eine ID ab, die in einer Liste mehrfach vorkommt", async () => {
    const backup = geaendert((roh) => {
      roh.personen.push(person(ANNA, "Doppelt"));
    });

    await expect(abgelehnt(backup)).resolves.toEqual([
      {
        feld: "personen.3.id",
        meldung: `Person Nr. 4 (ID ${ANNA}): Die ID ist bereits bei Person Nr. 1 vergeben; jede ID darf je Liste nur einmal vorkommen.`,
      },
    ]);
  });

  it("lehnt Verweise auf Datensätze ab, die das Voll-Backup nicht enthält", async () => {
    const backup = geaendert((roh) => {
      roh.elternKindBeziehungen[0] = {
        ...roh.elternKindBeziehungen[0],
        elternteilId: id(97),
      };
      roh.partnerschaften[0] = {
        ...roh.partnerschaften[0],
        personIds: [ANNA, id(98)],
      };
      roh.lebensereignisse[0] = {
        ...roh.lebensereignisse[0],
        partnerschaftId: id(99),
      };
    });

    await expect(abgelehnt(backup)).resolves.toEqual([
      {
        feld: "elternKindBeziehungen.0",
        meldung: `Eltern-Kind-Beziehung Nr. 1 (ID ${ANNA_CARL}): Die Elternperson ist nicht erfasst. Eine Eltern-Kind-Beziehung ist nur mit einer konkreten Elternperson möglich; ist sie unbekannt, wird keine Beziehung angelegt.`,
      },
      {
        feld: "partnerschaften.0",
        meldung: `Partnerschaft Nr. 1 (ID ${ANNA_BEN}): Eine an der Partnerschaft beteiligte Person ist nicht erfasst.`,
      },
      {
        feld: "lebensereignisse.0.partnerschaftId",
        meldung: `Lebensereignis Nr. 1 (ID ${HEIRAT}): Es ist keine Partnerschaft mit der ID ${id(99)} erfasst.`,
      },
    ]);
  });

  it("lehnt Verstöße gegen die blockierenden Regeln ab: Selbstbezug, doppelte Elternbeziehung, Kreis, Partnerschaft mit nur einer Person", async () => {
    const backup = geaendert((roh) => {
      roh.elternKindBeziehungen.push(
        { id: id(13), elternteilId: CARL, kindId: CARL, typ: "sozial" },
        { id: id(14), elternteilId: ANNA, kindId: CARL, typ: "biologisch" },
        // Schließt den Kreis Anna → Carl → Anna; gemeldet wird er hier.
        { id: id(15), elternteilId: CARL, kindId: ANNA, typ: "adoptiert" },
      );
      roh.partnerschaften.push({
        id: id(22),
        personIds: [BEN, BEN],
        art: "unbekannt",
        status: "unbekannt",
      });
    });

    await expect(abgelehnt(backup)).resolves.toEqual([
      {
        feld: "elternKindBeziehungen.2",
        meldung: `Eltern-Kind-Beziehung Nr. 3 (ID ${id(13)}): Eine Person kann nicht ihr eigener Elternteil sein.`,
      },
      {
        feld: "elternKindBeziehungen.3",
        meldung: `Eltern-Kind-Beziehung Nr. 4 (ID ${id(14)}): Diese Elternbeziehung ist bereits erfasst: Die Elternperson ist schon mit demselben Typ als Elternteil der Kindperson eingetragen.`,
      },
      {
        feld: "elternKindBeziehungen.4",
        meldung: `Eltern-Kind-Beziehung Nr. 5 (ID ${id(15)}): Diese Beziehung würde einen Kreis in der Abstammung erzeugen: Die Elternperson ist bereits ein Nachkomme der Kindperson.`,
      },
      {
        feld: "partnerschaften.1",
        meldung: `Partnerschaft Nr. 2 (ID ${id(22)}): Eine Partnerschaft braucht zwei verschiedene Personen.`,
      },
    ]);
  });
});

// ---------------------------------------------------------------------------
// Sicherungsdatei
// ---------------------------------------------------------------------------

describe("Sicherungsdatei", () => {
  it("schreibt JSON mit zwei Leerzeichen Einrückung und Zeilenumbruch am Ende, das sich verlustfrei wieder lesen lässt", async () => {
    await legeBeispielstammbaumAn(quelle.repositories);
    const backup = await exportiereVollBackup(quelle.repositories);

    const text = vollBackupAlsText(backup);

    expect(text.startsWith('{\n  "schemaVersion": 1,\n  "personen": [\n')).toBe(
      true,
    );
    expect(text.endsWith("\n}\n")).toBe(true);
    expect(JSON.parse(text)).toStrictEqual(backup);
  });

  it("nennt im vorgegebenen Dateinamen Datum und Uhrzeit in Ortszeit", () => {
    expect(vollBackupDateiname(new Date(2026, 10, 28, 9, 5, 7))).toBe(
      "stammbaum-2026-11-28-090507.json",
    );
    expect(vollBackupDateiname(new Date(2027, 0, 1, 23, 59, 59))).toBe(
      "stammbaum-2027-01-01-235959.json",
    );
  });
});
