import { describe, expect, it } from "vitest";

import {
  erstellePerson,
  type NeuePersonDaten,
  type Person,
  personIdSchema,
} from "./person";
import { suchbegriffSchema, suchePersonen } from "./personensuche";

/** Frei erfundene Person mit fester ID. */
function person(nummer: number, daten: NeuePersonDaten): Person {
  return erstellePerson(
    personIdSchema().parse(
      `00000000-0000-4000-8000-${String(nummer).padStart(12, "0")}`,
    ),
    daten,
  );
}

const ERIKA = person(1, {
  vorname: "Erika",
  nachname: "Musterfrau",
  geburtsname: "Beispiel",
});
const JUERGEN = person(2, { vorname: "Jürgen", nachname: "Müller" });
const RENE = person(3, { vorname: "René", nachname: "Lenz" });
const KLARA = person(4, { vorname: "Klara", nachname: "Großmann" });
const ANNA = person(5, { vorname: "Anna", nachname: "Meyer-Schulz" });
const HANS = person(6, { vorname: "Hans", nachname: "Meier" });
const ARCHIVIERT: Person = {
  ...person(7, { vorname: "Erika", nachname: "Mustermann" }),
  archiviert: true,
};
/** Ohne Namen, aber mit Ort und Beruf, die nicht durchsucht werden. */
const OHNE_NAMEN = person(8, { geburtsort: "Musterstadt", beruf: "Müller" });

/** In Erfassungsreihenfolge, wie sie das Repository liefert. */
const ALLE = [ERIKA, JUERGEN, RENE, KLARA, ANNA, HANS, ARCHIVIERT, OHNE_NAMEN];

describe("suchePersonen", () => {
  it.each<[string, string, Person[]]>([
    [
      "einen Teil eines Namens, auch bei archivierten Personen",
      "muster",
      [ERIKA, ARCHIVIERT],
    ],
    ["ohne Rücksicht auf Groß- und Kleinschreibung", "MUSTERFRAU", [ERIKA]],
    [
      "jedes Wort, auch über verschiedene Namen hinweg",
      "erika beispiel",
      [ERIKA],
    ],
    ["nur, wenn alle Wörter vorkommen", "erika meier", []],
    ["den Geburtsnamen", "beispiel", [ERIKA]],
    ["„Müller“ über „Mueller“", "Mueller", [JUERGEN]],
    ["„Müller“ über „MÜLLER“", "MÜLLER", [JUERGEN]],
    ["„Großmann“ über „grossmann“", "grossmann", [KLARA]],
    ["„René“ über „rene“", "rene", [RENE]],
    ["einen Doppelnamen, Bindestrich wie Leerzeichen", "meyer schulz", [ANNA]],
    ["einen Doppelnamen mit Bindestrich", "Meyer-Schulz", [ANNA]],
    ["keine Ähnlichkeit nach Klang (Meyer ≠ Meier)", "Meyer", [ANNA]],
    ["keine Orte (im MVP nur Namen)", "Musterstadt", []],
    ["alle Personen bei leerem Suchbegriff", "", ALLE],
    ["alle Personen bei einem Suchbegriff nur aus Leerraum", "   ", ALLE],
  ])("findet %s („%s“)", (_fall, suchbegriff, erwartet) => {
    expect(suchePersonen(ALLE, suchbegriff)).toStrictEqual(erwartet);
  });

  it("durchsucht keine Berufe: „Müller“ findet nur den Nachnamen", () => {
    expect(suchePersonen(ALLE, "Müller")).toStrictEqual([JUERGEN]);
  });

  it("behält die übergebene Reihenfolge bei und kennzeichnet archivierte Treffer", () => {
    const treffer = suchePersonen([ARCHIVIERT, ERIKA], "erika");

    expect(treffer).toStrictEqual([ARCHIVIERT, ERIKA]);
    expect(treffer.map((eintrag) => eintrag.archiviert)).toEqual([true, false]);
  });
});

describe("suchbegriffSchema", () => {
  it("nimmt jeden Text an, auch einen leeren", () => {
    expect(suchbegriffSchema.parse("")).toBe("");
    expect(suchbegriffSchema.parse(" Erika ")).toBe(" Erika ");
  });

  it.each<[unknown, string]>([
    [42, "Der Suchbegriff muss ein Text sein."],
    [null, "Der Suchbegriff muss ein Text sein."],
    [undefined, "Die Angabe „Suchbegriff“ fehlt."],
  ])("lehnt %s verständlich ab", (eingabe, meldung) => {
    const ergebnis = suchbegriffSchema.safeParse(eingabe);

    expect(ergebnis.success).toBe(false);
    expect(ergebnis.error?.issues.map((issue) => issue.message)).toEqual([
      meldung,
    ]);
  });
});
