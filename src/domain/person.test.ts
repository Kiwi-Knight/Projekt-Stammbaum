import { describe, expect, it } from "vitest";

import {
  aenderePerson,
  erstellePerson,
  LEBEND_STATUS,
  type NeuePersonDaten,
  neuePersonSchema,
  type Person,
  personAenderungSchema,
  personIdSchema,
  personSchema,
} from "./person";
import type { Teildatum } from "./teildatum";

const ID = personIdSchema().parse("00000000-0000-4000-8000-000000000001");
const UNBEKANNT: Teildatum = { praezision: "unbekannt" };

const MELDUNG_LEBEND =
  "Die Angabe „Lebend-Kennzeichen“ muss „ja“, „nein“ oder „unbekannt“ sein.";
const MELDUNG_TEILDATUM =
  "Ungültiges Teildatum: erwartet wird ein Objekt mit „praezision“ = „tag“, „monat“, „jahr“ oder „unbekannt“.";

/** Frei erfundene, vollständig erfasste Angaben. */
const ERIKA_DATEN = {
  vorname: "Erika",
  nachname: "Musterfrau",
  geburtsname: "Beispiel",
  geschlecht: "weiblich",
  geburtsdatum: { praezision: "tag", jahr: 1901, monat: 3, tag: 14 },
  geburtsort: "Musterstadt",
  sterbedatum: { praezision: "jahr", jahr: 1980 },
  sterbeort: "Beispieldorf",
  begraebnisort: "Beispieldorf",
  beruf: "Schneiderin",
  notizen: "Frei erfundene Testperson.\nZweite Zeile.",
  lebend: "nein",
} satisfies NeuePersonDaten;

const ERIKA: Person = { id: ID, ...ERIKA_DATEN, archiviert: false };

/** Person, von der außer der ID nichts erfasst ist. */
const OHNE_ANGABEN: Person = {
  id: ID,
  vorname: null,
  nachname: null,
  geburtsname: null,
  geschlecht: null,
  geburtsdatum: UNBEKANNT,
  geburtsort: null,
  sterbedatum: UNBEKANNT,
  sterbeort: null,
  begraebnisort: null,
  beruf: null,
  notizen: null,
  lebend: "unbekannt",
  archiviert: false,
};

describe("personSchema", () => {
  it.each<[string, Person]>([
    ["vollständig erfasste Person", ERIKA],
    ["Person ohne Angaben", OHNE_ANGABEN],
    ["archivierte Person", { ...ERIKA, archiviert: true }],
  ])("akzeptiert eine %s unverändert", (_fall, person) => {
    expect(personSchema.parse(person)).toStrictEqual(person);
  });

  it.each(LEBEND_STATUS)("akzeptiert das Lebend-Kennzeichen „%s“", (lebend) => {
    expect(personSchema.parse({ ...ERIKA, lebend }).lebend).toBe(lebend);
  });

  it("erhält alle Angaben samt Datumspräzision über eine JSON-Rundreise", () => {
    const gespeichert: unknown = JSON.parse(JSON.stringify(ERIKA));

    expect(personSchema.parse(gespeichert)).toStrictEqual(ERIKA);
  });

  it("nimmt das Geschlecht als freie Angabe ohne Werteliste", () => {
    const person = { ...ERIKA, geschlecht: "nicht überliefert" };

    expect(personSchema.parse(person)).toStrictEqual(person);
  });

  it("entfernt Leerraum am Rand und speichert leere Texte als null", () => {
    const eingabe = { ...ERIKA, vorname: "  Erika ", nachname: "", beruf: " " };

    expect(personSchema.parse(eingabe)).toStrictEqual({
      ...ERIKA,
      nachname: null,
      beruf: null,
    });
  });

  it("speichert Notizen Zeichen für Zeichen, auch mit Leerraum am Rand", () => {
    const person = { ...ERIKA, notizen: "  Eingerückt.\nZweite Zeile.\n" };

    expect(personSchema.parse(person)).toStrictEqual(person);
  });

  it("speichert eine Notiz ohne sichtbaren Inhalt als nicht erfasst", () => {
    expect(personSchema.parse({ ...ERIKA, notizen: " \n\t " })).toStrictEqual({
      ...ERIKA,
      notizen: null,
    });
  });

  it.each<[string, unknown, (string | number)[], string]>([
    [
      "ein unbekanntes Lebend-Kennzeichen",
      { ...ERIKA, lebend: "vielleicht" },
      ["lebend"],
      MELDUNG_LEBEND,
    ],
    [
      "ein Lebend-Kennzeichen als Wahrheitswert",
      { ...ERIKA, lebend: true },
      ["lebend"],
      MELDUNG_LEBEND,
    ],
    [
      "eine Zahl als Vorname",
      { ...ERIKA, vorname: 42 },
      ["vorname"],
      "Die Angabe „Vorname“ muss ein Text sein.",
    ],
    [
      "ein unmögliches Geburtsdatum",
      {
        ...ERIKA,
        geburtsdatum: { praezision: "tag", jahr: 1920, monat: 4, tag: 31 },
      },
      ["geburtsdatum", "tag"],
      "Der Tag muss im April 1920 zwischen 1 und 30 liegen.",
    ],
    [
      "ein Sterbedatum als Text",
      { ...ERIKA, sterbedatum: "1980" },
      ["sterbedatum"],
      MELDUNG_TEILDATUM,
    ],
    [
      "eine ungültige ID",
      { ...ERIKA, id: "erika" },
      ["id"],
      "Die Angabe „ID“ muss eine UUID in Kleinbuchstaben sein (Format xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx).",
    ],
    [
      "ein Archiv-Kennzeichen als Text",
      { ...ERIKA, archiviert: "nein" },
      ["archiviert"],
      "Die Angabe „Archiv-Kennzeichen“ muss true oder false sein.",
    ],
    [
      "mehrere Wohnorte (nicht im MVP)",
      { ...ERIKA, wohnorte: ["Musterstadt", "Beispieldorf"] },
      [],
      "Für eine Person nicht vorgesehene Angabe(n): wohnorte.",
    ],
    [
      "einen Text statt eines Objekts",
      "Erika Musterfrau",
      [],
      "Erwartet wird eine Person als Objekt.",
    ],
  ])(
    "lehnt %s mit verständlicher Meldung ab",
    (_fall, eingabe, pfad, meldung) => {
      const ergebnis = personSchema.safeParse(eingabe);

      expect(ergebnis.success).toBe(false);
      expect(ergebnis.error?.issues).toEqual([
        expect.objectContaining({ path: pfad, message: meldung }),
      ]);
    },
  );

  it("meldet jede fehlende Angabe eines unvollständigen Datensatzes", () => {
    // JSON lässt Felder mit `undefined` weg – wie ein unvollständiger Import.
    const unvollstaendig: unknown = JSON.parse(
      JSON.stringify({
        ...ERIKA,
        vorname: undefined,
        sterbedatum: undefined,
        lebend: undefined,
        archiviert: undefined,
      }),
    );

    expect(personSchema.safeParse(unvollstaendig).error?.issues).toEqual([
      expect.objectContaining({
        path: ["vorname"],
        message: "Die Angabe „Vorname“ fehlt.",
      }),
      expect.objectContaining({
        path: ["sterbedatum"],
        message: MELDUNG_TEILDATUM,
      }),
      expect.objectContaining({
        path: ["lebend"],
        message: "Die Angabe „Lebend-Kennzeichen“ fehlt.",
      }),
      expect.objectContaining({
        path: ["archiviert"],
        message: "Die Angabe „Archiv-Kennzeichen“ fehlt.",
      }),
    ]);
  });
});

describe("erstellePerson", () => {
  it("gibt einer neuen Person das Lebend-Kennzeichen „unbekannt“", () => {
    expect(erstellePerson(ID).lebend).toBe("unbekannt");
    expect(erstellePerson(ID, { vorname: "Max" }).lebend).toBe("unbekannt");
  });

  it("legt ohne Angaben eine nicht archivierte Person an, ohne Angaben zu erfinden", () => {
    expect(erstellePerson(ID)).toStrictEqual(OHNE_ANGABEN);
  });

  it("übernimmt alle angegebenen Werte, auch ein gesetztes Lebend-Kennzeichen", () => {
    expect(erstellePerson(ID, ERIKA_DATEN)).toStrictEqual(ERIKA);
    expect(erstellePerson(ID, { lebend: "ja" }).lebend).toBe("ja");
  });

  it("erzeugt Personen, die das Personenschema erfüllen", () => {
    for (const person of [
      erstellePerson(ID),
      erstellePerson(ID, ERIKA_DATEN),
    ]) {
      expect(personSchema.parse(person)).toStrictEqual(person);
    }
  });
});

describe("neuePersonSchema", () => {
  it("führt zu einer neuen Person mit Lebend-Kennzeichen „unbekannt“, wenn keines angegeben ist", () => {
    const daten = neuePersonSchema.parse({
      vorname: " Max ",
      nachname: "Mustermann",
      geburtsdatum: { praezision: "jahr", jahr: 1920 },
    });

    expect(erstellePerson(ID, daten)).toStrictEqual({
      ...OHNE_ANGABEN,
      vorname: "Max",
      nachname: "Mustermann",
      geburtsdatum: { praezision: "jahr", jahr: 1920 },
    });
  });

  it("akzeptiert eine leere Eingabe ebenso wie vollständige Angaben", () => {
    expect(neuePersonSchema.parse({})).toStrictEqual({});
    expect(neuePersonSchema.parse(ERIKA_DATEN)).toStrictEqual(ERIKA_DATEN);
  });

  it("behandelt leere Formularfelder als nicht erfasst", () => {
    const daten = neuePersonSchema.parse({
      vorname: "Max",
      geburtsort: "",
      notizen: "  ",
    });

    expect(erstellePerson(ID, daten)).toStrictEqual({
      ...OHNE_ANGABEN,
      vorname: "Max",
    });
  });

  it.each<[string, unknown, (string | number)[], string]>([
    [
      "eine von außen vorgegebene ID",
      { id: "00000000-0000-4000-8000-000000000002" },
      [],
      "Für eine neue Person nicht vorgesehene Angabe(n): id.",
    ],
    [
      "ein Archiv-Kennzeichen",
      { archiviert: true },
      [],
      "Für eine neue Person nicht vorgesehene Angabe(n): archiviert.",
    ],
    [
      "ein Lebend-Kennzeichen in anderer Schreibweise",
      { lebend: "Ja" },
      ["lebend"],
      MELDUNG_LEBEND,
    ],
    [
      "ein unmögliches Sterbedatum",
      { sterbedatum: { praezision: "monat", jahr: 1980, monat: 13 } },
      ["sterbedatum", "monat"],
      "Der Monat muss eine ganze Zahl zwischen 1 und 12 sein.",
    ],
    [
      "eine fehlende Eingabe",
      undefined,
      [],
      "Erwartet wird eine neue Person als Objekt.",
    ],
  ])(
    "lehnt %s mit verständlicher Meldung ab",
    (_fall, eingabe, pfad, meldung) => {
      const ergebnis = neuePersonSchema.safeParse(eingabe);

      expect(ergebnis.success).toBe(false);
      expect(ergebnis.error?.issues).toEqual([
        expect.objectContaining({ path: pfad, message: meldung }),
      ]);
    },
  );
});

describe("personAenderungSchema und aenderePerson", () => {
  it("ändert nur die angegebenen Angaben; die übrigen und die Präzision bleiben", () => {
    const aenderung = personAenderungSchema.parse({
      nachname: " Mustermann ",
      geburtsdatum: { praezision: "monat", jahr: 1901, monat: 3 },
    });

    expect(aenderePerson(ERIKA, aenderung)).toStrictEqual({
      ...ERIKA,
      nachname: "Mustermann",
      geburtsdatum: { praezision: "monat", jahr: 1901, monat: 3 },
    });
  });

  it("leert Angaben mit null, leerem Text oder dem Teildatum „unbekannt“", () => {
    const aenderung = personAenderungSchema.parse({
      beruf: null,
      sterbeort: "",
      sterbedatum: UNBEKANNT,
    });

    expect(aenderePerson(ERIKA, aenderung)).toStrictEqual({
      ...ERIKA,
      beruf: null,
      sterbeort: null,
      sterbedatum: UNBEKANNT,
    });
  });

  it("behält ID und Archiv-Kennzeichen; ausdrücklich undefinierte Angaben ändern nichts", () => {
    const archiviert: Person = { ...ERIKA, archiviert: true };

    expect(aenderePerson(archiviert, {})).toStrictEqual(archiviert);
    expect(aenderePerson(archiviert, { vorname: undefined })).toStrictEqual(
      archiviert,
    );
  });

  it.each<[string, unknown, string]>([
    [
      "ein Archiv-Kennzeichen und eine ID",
      { archiviert: false, id: "00000000-0000-4000-8000-000000000002" },
      "Für die Änderung einer Person nicht vorgesehene Angabe(n): archiviert, id.",
    ],
    [
      "eine Eingabe, die kein Objekt ist",
      "Erika",
      "Erwartet wird die Änderung einer Person als Objekt.",
    ],
  ])("lehnt %s mit verständlicher Meldung ab", (_fall, eingabe, meldung) => {
    const ergebnis = personAenderungSchema.safeParse(eingabe);

    expect(ergebnis.success).toBe(false);
    expect(ergebnis.error?.issues).toEqual([
      expect.objectContaining({ path: [], message: meldung }),
    ]);
  });
});
