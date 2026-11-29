import { describe, expect, it } from "vitest";

import { erstellePerson, type Person, personIdSchema } from "@/domain/person";

import {
  angabenAus,
  datumsfehler,
  datumsvorschau,
  FELDGRUPPEN,
  FELDNAMEN,
  formularfehlerAus,
  type Formularwerte,
  formularwerteAus,
  geaenderteFelder,
  leereFormularwerte,
} from "./formular";

const ID = personIdSchema().parse("00000000-0000-4000-8000-000000000001");

/** Eine erfundene Person mit Daten aller Genauigkeiten. */
const PERSON: Person = erstellePerson(ID, {
  vorname: "Erika",
  nachname: "Musterfrau",
  geburtsname: "Beispiel",
  geburtsdatum: { praezision: "monat", jahr: 1950, monat: 6 },
  geburtsort: "Musterstadt",
  sterbedatum: { praezision: "jahr", jahr: 2020 },
  notizen: "  Zeile 1\r\nZeile 2  ",
  lebend: "nein",
});

function mit(aenderungen: Partial<Formularwerte>): Formularwerte {
  return { ...leereFormularwerte(), ...aenderungen };
}

describe("Gliederung des Formulars", () => {
  it("führt jede Angabe einer Person in genau einer Gruppe", () => {
    const inGruppen = FELDGRUPPEN.flatMap((gruppe) => gruppe.felder);
    expect([...inGruppen].sort()).toEqual([...FELDNAMEN].sort());
    expect(new Set(inGruppen).size).toBe(inGruppen.length);
  });
});

describe("leereFormularwerte", () => {
  it("beginnt leer, mit dem Lebend-Kennzeichen „unbekannt“", () => {
    const werte = leereFormularwerte();
    expect(werte.lebend).toBe("unbekannt");
    expect(
      FELDNAMEN.filter((name) => name !== "lebend").map((name) => werte[name]),
    ).toEqual(Array(FELDNAMEN.length - 1).fill(""));
  });
});

describe("angabenAus", () => {
  it("liest jedes Datum mit genau der eingegebenen Genauigkeit", () => {
    const pruefung = angabenAus(
      mit({
        geburtsdatum: "1920",
        sterbedatum: "Juni 1990",
      }),
      ["geburtsdatum", "sterbedatum"],
    );
    expect(pruefung).toEqual({
      ok: true,
      angaben: {
        geburtsdatum: { praezision: "jahr", jahr: 1920 },
        sterbedatum: { praezision: "monat", jahr: 1990, monat: 6 },
      },
    });
  });

  it("liest ein exaktes Datum und ein leeres Feld als „unbekannt“", () => {
    expect(
      angabenAus(mit({ geburtsdatum: "12.06.1920" }), [
        "geburtsdatum",
        "sterbedatum",
      ]),
    ).toEqual({
      ok: true,
      angaben: {
        geburtsdatum: { praezision: "tag", jahr: 1920, monat: 6, tag: 12 },
        sterbedatum: { praezision: "unbekannt" },
      },
    });
  });

  it("gibt Texte unverändert weiter; Leerraum und Leere regelt die Domain", () => {
    const pruefung = angabenAus(
      mit({ vorname: "  Erika ", notizen: " Notiz\r\n", lebend: "ja" }),
      FELDNAMEN,
    );
    expect(pruefung.ok && pruefung.angaben).toMatchObject({
      vorname: "  Erika ",
      nachname: "",
      notizen: " Notiz\r\n",
      lebend: "ja",
    });
  });

  it("meldet ein unlesbares Datum an seinem Feld, mit der Meldung der Domain", () => {
    // „ca.“ gibt es im MVP nicht (docs/NACH_MVP.md); es wird abgelehnt statt
    // stillschweigend zu einem genauen Jahr.
    const pruefung = angabenAus(
      mit({ geburtsdatum: "ca. 1920", sterbedatum: "31.02.1990" }),
      FELDNAMEN,
    );
    expect(pruefung).toEqual({
      ok: false,
      fehler: {
        geburtsdatum:
          "„ca. 1920“ ist kein gültiges Datum. Möglich sind z. B. „12.06.1920“, „06.1920“, „1920“, „12. Juni 1920“, „Juni 1920“ oder „unbekannt“ (Jahr immer vierstellig).",
        sterbedatum: "Der Tag muss im Februar 1990 zwischen 1 und 28 liegen.",
      },
    });
  });
});

describe("formularwerteAus", () => {
  it("zeigt gespeicherte Daten mit ihrer Genauigkeit und Unbekanntes leer", () => {
    expect(formularwerteAus(PERSON)).toEqual({
      vorname: "Erika",
      nachname: "Musterfrau",
      geburtsname: "Beispiel",
      geschlecht: "",
      lebend: "nein",
      beruf: "",
      geburtsdatum: "Juni 1950",
      geburtsort: "Musterstadt",
      sterbedatum: "2020",
      sterbeort: "",
      begraebnisort: "",
      notizen: "  Zeile 1\r\nZeile 2  ",
    });
  });

  it("ergibt beim Speichern wieder genau dieselben Daten: unscharf bleibt unscharf", () => {
    const pruefung = angabenAus(formularwerteAus(PERSON), [
      "geburtsdatum",
      "sterbedatum",
    ]);
    expect(pruefung).toEqual({
      ok: true,
      angaben: {
        geburtsdatum: PERSON.geburtsdatum,
        sterbedatum: PERSON.sterbedatum,
      },
    });
  });
});

describe("geaenderteFelder", () => {
  it("findet nichts, solange nichts geändert ist", () => {
    const anfang = formularwerteAus(PERSON);
    expect(geaenderteFelder(anfang, { ...anfang })).toEqual([]);
  });

  it("findet genau die geänderten Eingaben, auch geleerte", () => {
    const anfang = formularwerteAus(PERSON);
    expect(
      geaenderteFelder(anfang, {
        ...anfang,
        beruf: "Lehrerin",
        geburtsort: "",
      }),
    ).toEqual(["beruf", "geburtsort"]);
  });
});

describe("Datumseingabe", () => {
  it.each([
    ["12.06.1920", "Wird gespeichert als „12. Juni 1920“ (genauer Tag)."],
    ["06.1920", "Wird gespeichert als „Juni 1920“ (nur Monat und Jahr)."],
    ["1920", "Wird gespeichert als „1920“ (nur Jahr)."],
    ["unbekannt", "Wird gespeichert als „unbekannt“ (Datum unbekannt)."],
  ])("zeigt vorab, wie „%s“ gespeichert wird", (eingabe, vorschau) => {
    expect(datumsvorschau(eingabe)).toBe(vorschau);
    expect(datumsfehler(eingabe)).toBeUndefined();
  });

  it("zeigt bei leerer oder unlesbarer Eingabe keine Vorschau", () => {
    expect(datumsvorschau("")).toBeUndefined();
    expect(datumsfehler("")).toBeUndefined();
    expect(datumsvorschau("20")).toBeUndefined();
    expect(datumsfehler("20")).toContain("„20“ ist kein gültiges Datum.");
  });
});

describe("formularfehlerAus", () => {
  it("ordnet Meldungen über den Feldpfad ihren Feldern zu", () => {
    expect(
      formularfehlerAus({
        code: "ungueltige-eingabe",
        meldung: "Die Person kann nicht angelegt werden. …",
        eingabefehler: [
          { feld: "geburtsdatum.tag", meldung: "Geburtsdatum: Der Tag …" },
          { feld: "lebend", meldung: "Die Angabe „Lebend-Kennzeichen“ …" },
          { feld: "lebend", meldung: "Zweite Meldung." },
          { feld: "", meldung: "Erwartet wird eine neue Person als Objekt." },
        ],
      }),
    ).toEqual({
      felder: {
        geburtsdatum: "Geburtsdatum: Der Tag …",
        lebend: "Die Angabe „Lebend-Kennzeichen“ … Zweite Meldung.",
      },
      allgemein:
        "Bitte die markierten Angaben prüfen. Erwartet wird eine neue Person als Objekt.",
    });
  });

  it("zeigt Meldungen ohne passendes Feld und andere Fehler für das ganze Formular", () => {
    expect(
      formularfehlerAus({
        code: "ungueltige-eingabe",
        meldung: "Die Person kann nicht angelegt werden. Unbekannt: x.",
        eingabefehler: [{ feld: "", meldung: "Unbekannt: x." }],
      }),
    ).toEqual({
      felder: {},
      allgemein: "Die Person kann nicht angelegt werden. Unbekannt: x.",
    });
    expect(
      formularfehlerAus({
        code: "nicht-gefunden",
        meldung: "Es ist keine Person mit der ID … erfasst.",
      }),
    ).toEqual({
      felder: {},
      allgemein: "Es ist keine Person mit der ID … erfasst.",
    });
  });
});
