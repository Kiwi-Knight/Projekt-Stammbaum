import { describe, expect, it } from "vitest";

import { anzeigename, type Namensangaben } from "./anzeigename";

function namen(
  vorname: string | null,
  nachname: string | null,
  geburtsname: string | null,
): Namensangaben {
  return { vorname, nachname, geburtsname };
}

describe("anzeigename", () => {
  // Die Tabelle aus docs/UI_SPEC.md („Umgang mit Personen- und
  // Beziehungsdaten“), Zeile für Zeile.
  it.each([
    ["Maria", "Schmidt", "Müller", "Maria Schmidt, geb. Müller"],
    ["Maria", "Schmidt", "Schmidt", "Maria Schmidt"],
    ["Maria", "Schmidt", null, "Maria Schmidt"],
    ["Maria", null, "Müller", "Maria, geb. Müller"],
    ["Maria", null, null, "Maria N. N."],
    [null, "Schmidt", "Müller", "N. N. Schmidt, geb. Müller"],
    [null, "Schmidt", null, "N. N. Schmidt"],
    [null, null, "Müller", "N. N., geb. Müller"],
    [null, null, null, "N. N."],
  ])(
    "Vorname %s, Nachname %s, Geburtsname %s → „%s“",
    (vorname, nachname, geburtsname, erwartet) => {
      expect(anzeigename(namen(vorname, nachname, geburtsname))).toBe(erwartet);
    },
  );

  it("vergleicht Nach- und Geburtsname Zeichen für Zeichen", () => {
    expect(anzeigename(namen("Maria", "Müller", "Mueller"))).toBe(
      "Maria Müller, geb. Mueller",
    );
    expect(anzeigename(namen("Maria", "Müller", "müller"))).toBe(
      "Maria Müller, geb. müller",
    );
  });

  it("übernimmt mehrteilige Namen unverändert", () => {
    expect(
      anzeigename(namen("Anna Lena", "von Berg", "Meyer-Lüdenscheid")),
    ).toBe("Anna Lena von Berg, geb. Meyer-Lüdenscheid");
  });
});
