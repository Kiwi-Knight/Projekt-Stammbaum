import { describe, expect, it } from "vitest";

import {
  formatiereTeildatum,
  ordneNachTeildatum,
  parseTeildatum,
  sortiereNachTeildatum,
  type Teildatum,
  teildatumSchema,
  vergleicheTeildaten,
} from "./teildatum";

const tag = (jahr: number, monat: number, t: number): Teildatum => ({
  praezision: "tag",
  jahr,
  monat,
  tag: t,
});
const monat = (jahr: number, m: number): Teildatum => ({
  praezision: "monat",
  jahr,
  monat: m,
});
const jahr = (j: number): Teildatum => ({ praezision: "jahr", jahr: j });
const unbekannt: Teildatum = { praezision: "unbekannt" };

const MELDUNG_JAHR = "Das Jahr muss eine ganze Zahl zwischen 1 und 9999 sein.";
const MELDUNG_MONAT = "Der Monat muss eine ganze Zahl zwischen 1 und 12 sein.";
const MELDUNG_PRAEZISION =
  "Ungültiges Teildatum: erwartet wird ein Objekt mit „praezision“ = „tag“, „monat“, „jahr“ oder „unbekannt“.";

describe("parseTeildatum", () => {
  it.each<[string, Teildatum]>([
    ["1920", jahr(1920)],
    ["0850", jahr(850)],
    ["06.1920", monat(1920, 6)],
    ["6.1920", monat(1920, 6)],
    ["12.06.1920", tag(1920, 6, 12)],
    ["2.6.1920", tag(1920, 6, 2)],
    ["29.02.2000", tag(2000, 2, 29)],
    ["Juni 1920", monat(1920, 6)],
    ["juni 1920", monat(1920, 6)],
    ["März 1920", monat(1920, 3)],
    ["12. Juni 1920", tag(1920, 6, 12)],
    ["12.Juni 1920", tag(1920, 6, 12)],
    ["  12.   Juni   1920 ", tag(1920, 6, 12)],
    ["unbekannt", unbekannt],
    ["Unbekannt", unbekannt],
    ["", unbekannt],
    ["   ", unbekannt],
  ])(
    "liest „%s“ mit genau der angegebenen Genauigkeit",
    (eingabe, erwartet) => {
      expect(parseTeildatum(eingabe)).toStrictEqual({
        ok: true,
        wert: erwartet,
      });
    },
  );

  it("ergänzt bei einer Jahresangabe weder Monat noch Tag", () => {
    const ergebnis = parseTeildatum("1920");

    expect(ergebnis).toStrictEqual({
      ok: true,
      wert: { praezision: "jahr", jahr: 1920 },
    });
    expect(ergebnis.ok && ergebnis.wert).not.toHaveProperty("monat");
    expect(ergebnis.ok && ergebnis.wert).not.toHaveProperty("tag");
  });

  it.each([
    [
      "31.04.1920",
      "tag",
      "Der Tag muss im April 1920 zwischen 1 und 30 liegen.",
    ],
    [
      "29.02.1900",
      "tag",
      "Der Tag muss im Februar 1900 zwischen 1 und 28 liegen.",
    ],
    [
      "30. Februar 1920",
      "tag",
      "Der Tag muss im Februar 1920 zwischen 1 und 29 liegen.",
    ],
    ["0.06.1920", "tag", "Der Tag muss im Juni 1920 zwischen 1 und 30 liegen."],
    ["13.1920", "monat", MELDUNG_MONAT],
    ["00.1920", "monat", MELDUNG_MONAT],
    ["0000", "jahr", MELDUNG_JAHR],
    [
      "Juno 1920",
      "monat",
      "„Juno“ ist kein bekannter Monatsname. Bitte den Monat ausschreiben (z. B. „Juni“) oder als Zahl angeben.",
    ],
  ])(
    "lehnt „%s“ mit verständlicher Meldung ab (%s)",
    (eingabe, code, meldung) => {
      expect(parseTeildatum(eingabe)).toStrictEqual({
        ok: false,
        fehler: { code, meldung },
      });
    },
  );

  it.each([
    "12.06.20",
    "1920-06-12",
    "Juni",
    "12. Juni",
    "12.06.",
    "1920.06.12",
    "12 06 1920",
    "abc",
  ])("lehnt das nicht unterstützte Format „%s“ ab", (eingabe) => {
    const ergebnis = parseTeildatum(eingabe);

    expect(ergebnis.ok).toBe(false);
    expect(ergebnis.ok || ergebnis.fehler.code).toBe("format");
    expect(ergebnis.ok || ergebnis.fehler.meldung).toContain(
      `„${eingabe.trim()}“ ist kein gültiges Datum`,
    );
  });
});

describe("formatiereTeildatum", () => {
  it.each<[Teildatum, string]>([
    [tag(1920, 6, 12), "12. Juni 1920"],
    [tag(1920, 3, 1), "1. März 1920"],
    [monat(1920, 6), "Juni 1920"],
    [jahr(1920), "1920"],
    [jahr(850), "0850"],
    [unbekannt, "unbekannt"],
  ])("zeigt %o als „%s“", (datum, text) => {
    expect(formatiereTeildatum(datum)).toBe(text);
  });
});

describe("Round-trip ohne erfundene Genauigkeit", () => {
  const beispiele: Teildatum[] = [
    tag(1920, 6, 12),
    tag(2000, 2, 29),
    tag(1, 1, 1),
    tag(9999, 12, 31),
    monat(1920, 6),
    monat(850, 3),
    jahr(1920),
    jahr(1),
    jahr(9999),
    unbekannt,
  ];

  it.each(beispiele)("Formatieren und erneutes Parsen erhält %o", (datum) => {
    expect(parseTeildatum(formatiereTeildatum(datum))).toStrictEqual({
      ok: true,
      wert: datum,
    });
  });

  it.each(beispiele)("JSON-Serialisierung und Schema erhalten %o", (datum) => {
    expect(
      teildatumSchema.parse(JSON.parse(JSON.stringify(datum))),
    ).toStrictEqual(datum);
  });

  it("macht aus „1920“ auch nach mehreren Durchläufen kein Tagesdatum", () => {
    let text = "1920";

    for (let durchlauf = 0; durchlauf < 3; durchlauf += 1) {
      const ergebnis = parseTeildatum(text);
      expect(ergebnis).toStrictEqual({ ok: true, wert: jahr(1920) });

      const gespeichert = JSON.parse(
        JSON.stringify(ergebnis.ok && ergebnis.wert),
      );
      text = formatiereTeildatum(teildatumSchema.parse(gespeichert));
    }

    expect(text).toBe("1920");
  });
});

describe("teildatumSchema", () => {
  it.each([
    tag(1920, 6, 12),
    tag(2000, 2, 29),
    monat(1920, 6),
    jahr(1920),
    unbekannt,
  ])("akzeptiert %o", (datum) => {
    expect(teildatumSchema.safeParse(datum).success).toBe(true);
  });

  it.each<[unknown, (string | number)[], string]>([
    [
      { praezision: "tag", jahr: 1920, monat: 2, tag: 30 },
      ["tag"],
      "Der Tag muss im Februar 1920 zwischen 1 und 29 liegen.",
    ],
    [
      { praezision: "tag", jahr: 1900, monat: 2, tag: 29 },
      ["tag"],
      "Der Tag muss im Februar 1900 zwischen 1 und 28 liegen.",
    ],
    [{ praezision: "monat", jahr: 1920, monat: 13 }, ["monat"], MELDUNG_MONAT],
    [{ praezision: "monat", jahr: 1920 }, ["monat"], MELDUNG_MONAT],
    [{ praezision: "jahr", jahr: 0 }, ["jahr"], MELDUNG_JAHR],
    [{ praezision: "jahr", jahr: 10000 }, ["jahr"], MELDUNG_JAHR],
    [{ praezision: "jahr", jahr: 1920.5 }, ["jahr"], MELDUNG_JAHR],
    [{ praezision: "jahr", jahr: "1920" }, ["jahr"], MELDUNG_JAHR],
    [
      { praezision: "jahr", jahr: 1920, monat: 6 },
      [],
      "Für diese Präzision nicht zulässige Angabe(n): monat.",
    ],
    [
      { praezision: "unbekannt", jahr: 1920 },
      [],
      "Für diese Präzision nicht zulässige Angabe(n): jahr.",
    ],
    [{ praezision: "woche", jahr: 1920 }, ["praezision"], MELDUNG_PRAEZISION],
    [{ jahr: 1920 }, ["praezision"], MELDUNG_PRAEZISION],
    ["1920", [], MELDUNG_PRAEZISION],
    [null, [], MELDUNG_PRAEZISION],
  ])("lehnt %o mit verständlicher Meldung ab", (eingabe, pfad, meldung) => {
    const ergebnis = teildatumSchema.safeParse(eingabe);

    expect(ergebnis.success).toBe(false);
    expect(ergebnis.error?.issues).toEqual([
      expect.objectContaining({ path: pfad, message: meldung }),
    ]);
  });
});

describe("vergleicheTeildaten", () => {
  it.each<[Teildatum, Teildatum, string]>([
    [jahr(1920), monat(1920, 6), "unbestimmt"],
    [monat(1920, 6), jahr(1920), "unbestimmt"],
    [tag(1920, 1, 1), jahr(1920), "unbestimmt"],
    [tag(1920, 2, 29), monat(1920, 2), "unbestimmt"],
    [jahr(1920), jahr(1920), "unbestimmt"],
    [monat(1920, 6), monat(1920, 6), "unbestimmt"],
    [monat(1920, 6), jahr(1921), "vorher"],
    [jahr(1921), monat(1920, 6), "nachher"],
    [tag(1919, 12, 31), jahr(1920), "vorher"],
    [monat(1920, 2), tag(1920, 3, 1), "vorher"],
    [tag(1920, 6, 12), tag(1920, 6, 13), "vorher"],
    [tag(1920, 6, 12), tag(1920, 6, 12), "gleich"],
    [unbekannt, jahr(1920), "unbestimmt"],
    [tag(1920, 6, 12), unbekannt, "unbestimmt"],
    [unbekannt, unbekannt, "unbestimmt"],
  ])("vergleicht %o mit %o als „%s“", (a, b, erwartet) => {
    expect(vergleicheTeildaten(a, b)).toBe(erwartet);
  });
});

describe("sortiereNachTeildatum", () => {
  interface Eintrag {
    readonly name: string;
    readonly datum: Teildatum;
  }

  const eintrag = (name: string, datum: Teildatum): Eintrag =>
    Object.freeze({ name, datum });
  const namen = (liste: readonly Eintrag[]) => liste.map((e) => e.name);
  const sortiere = (liste: readonly Eintrag[]) =>
    sortiereNachTeildatum(liste, (e) => e.datum);

  it("sortiert gemischte Präzisionen nach dem frühestmöglichen Tag", () => {
    const liste = Object.freeze([
      eintrag("Juni 1920", monat(1920, 6)),
      eintrag("1921", jahr(1921)),
      eintrag("ohne Datum", unbekannt),
      eintrag("3. Mai 1919", tag(1919, 5, 3)),
      eintrag("1920", jahr(1920)),
      eintrag("Mai 1919", monat(1919, 5)),
    ]);

    const ergebnis = sortiere(liste);

    expect(namen(ergebnis.datiert)).toEqual([
      "Mai 1919",
      "3. Mai 1919",
      "1920",
      "Juni 1920",
      "1921",
    ]);
    expect(namen(ergebnis.undatiert)).toEqual(["ohne Datum"]);
  });

  it("ordnet „1920“ vor „Juni 1920“ ein, unabhängig von der Eingabereihenfolge und ohne Mittelwert", () => {
    const nurJahr = eintrag("1920", jahr(1920));
    const juni = eintrag("Juni 1920", monat(1920, 6));

    expect(namen(sortiere([juni, nurJahr]).datiert)).toEqual([
      "1920",
      "Juni 1920",
    ]);
    expect(namen(sortiere([nurJahr, juni]).datiert)).toEqual([
      "1920",
      "Juni 1920",
    ]);
    // Die Sortierung behauptet keine zeitliche Reihenfolge:
    expect(vergleicheTeildaten(nurJahr.datum, juni.datum)).toBe("unbestimmt");
  });

  it("erhält bei gleichem frühestmöglichem Tag die Eingabereihenfolge (stabil)", () => {
    const liste = [
      eintrag("1920", jahr(1920)),
      eintrag("Januar 1920", monat(1920, 1)),
      eintrag("1. Januar 1920", tag(1920, 1, 1)),
      eintrag("1920 (zweite Angabe)", jahr(1920)),
    ];

    expect(namen(sortiere(liste).datiert)).toEqual(namen(liste));
    expect(namen(sortiere([...liste].reverse()).datiert)).toEqual(
      namen([...liste].reverse()),
    );
  });

  it("gibt unbekannte Angaben getrennt und in Eingabereihenfolge zurück", () => {
    const liste = [
      eintrag("X", unbekannt),
      eintrag("1920", jahr(1920)),
      eintrag("Y", unbekannt),
      eintrag("1800", jahr(1800)),
    ];

    const ergebnis = sortiere(liste);

    expect(namen(ergebnis.datiert)).toEqual(["1800", "1920"]);
    expect(namen(ergebnis.undatiert)).toEqual(["X", "Y"]);
  });

  it("verändert weder die Eingabeliste noch die Daten", () => {
    const liste = Object.freeze([
      eintrag("1921", jahr(1921)),
      eintrag("1920", jahr(1920)),
    ]);

    const ergebnis = sortiere(liste);

    expect(namen(liste)).toEqual(["1921", "1920"]);
    expect(ergebnis.datiert[0]).toBe(liste[1]);
    expect(ergebnis.datiert[0]?.datum).toStrictEqual(jahr(1920));
  });

  it("liefert für eine leere Liste leere Ergebnisse", () => {
    expect(sortiere([])).toStrictEqual({ datiert: [], undatiert: [] });
  });
});

describe("ordneNachTeildatum", () => {
  interface Eintrag {
    readonly name: string;
    readonly datum: Teildatum;
  }

  const eintrag = (name: string, datum: Teildatum): Eintrag =>
    Object.freeze({ name, datum });
  const ordne = (liste: readonly Eintrag[]) =>
    ordneNachTeildatum(liste, (e) => e.datum).map((e) => e.name);

  it("stellt Einträge mit unbekanntem Datum ans Ende, in Eingabereihenfolge", () => {
    const liste = Object.freeze([
      eintrag("Carla", unbekannt),
      eintrag("Bernd", monat(1922, 6)),
      eintrag("Erik", unbekannt),
      eintrag("Anna", jahr(1920)),
      eintrag("Dieter", jahr(1925)),
    ]);

    expect(ordne(liste)).toEqual(["Anna", "Bernd", "Dieter", "Carla", "Erik"]);
  });

  it("ordnet datierte Einträge wie sortiereNachTeildatum, stabil und ohne Mittelwert", () => {
    const liste = [
      eintrag("Juni 1920", monat(1920, 6)),
      eintrag("1920", jahr(1920)),
      eintrag("1. Januar 1920", tag(1920, 1, 1)),
    ];

    expect(ordne(liste)).toEqual(["1920", "1. Januar 1920", "Juni 1920"]);
  });

  it.each<[string, Eintrag[], string[]]>([
    ["eine leere Liste", [], []],
    [
      "nur undatierte Einträge",
      [eintrag("Y", unbekannt), eintrag("X", unbekannt)],
      ["Y", "X"],
    ],
    [
      "nur datierte Einträge",
      [eintrag("1921", jahr(1921)), eintrag("1800", jahr(1800))],
      ["1800", "1921"],
    ],
  ])("behandelt %s", (_fall, liste, erwartet) => {
    expect(ordne(liste)).toEqual(erwartet);
  });

  it("liefert dieselben Objekte und lässt die Eingabeliste unverändert", () => {
    const anna = eintrag("Anna", jahr(1920));
    const carla = eintrag("Carla", unbekannt);
    const liste = Object.freeze([carla, anna]);

    const ergebnis = ordneNachTeildatum(liste, (e) => e.datum);

    expect(ergebnis).toEqual([anna, carla]);
    expect(ergebnis[0]).toBe(anna);
    expect(liste).toEqual([carla, anna]);
  });
});
