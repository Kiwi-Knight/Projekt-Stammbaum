import { describe, expect, it } from "vitest";
import { z } from "zod";

import {
  auswahlSchema,
  idSchema,
  notizSchema,
  objektFehler,
  textSchema,
  wahrheitswertSchema,
} from "./schema-bausteine";

/** Erwartet, dass `schema` die Eingabe mit genau dieser Meldung ablehnt. */
function erwarteAblehnung(
  schema: z.ZodType,
  eingabe: unknown,
  meldung: string,
) {
  const ergebnis = schema.safeParse(eingabe);

  expect(ergebnis.success).toBe(false);
  expect(ergebnis.error?.issues).toEqual([
    expect.objectContaining({ path: [], message: meldung }),
  ]);
}

describe("idSchema", () => {
  const schema = idSchema<"BeispielId">("ID");
  const MELDUNG_UUID =
    "Die Angabe „ID“ muss eine UUID in Kleinbuchstaben sein (Format xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx).";

  it.each([
    "00000000-0000-4000-8000-000000000001",
    "3b241101-e2bb-4255-8caf-4136c566a962",
    "01890a5d-ac96-774b-bcce-b302099a8057",
  ])("akzeptiert „%s“ und gibt die ID unverändert zurück", (id) => {
    expect(schema.parse(id)).toBe(id);
  });

  it("akzeptiert IDs aus crypto.randomUUID()", () => {
    const id = crypto.randomUUID();

    expect(schema.parse(id)).toBe(id);
  });

  it.each<unknown>([
    "3B241101-E2BB-4255-8CAF-4136C566A962",
    "{3b241101-e2bb-4255-8caf-4136c566a962}",
    "3b241101e2bb42558caf4136c566a962",
    " 3b241101-e2bb-4255-8caf-4136c566a962",
    "erika",
    "",
    42,
    null,
  ])("lehnt %o ab, statt die ID umzuschreiben", (eingabe) => {
    erwarteAblehnung(schema, eingabe, MELDUNG_UUID);
  });

  it("meldet eine fehlende ID als fehlend", () => {
    erwarteAblehnung(schema, undefined, "Die Angabe „ID“ fehlt.");
  });
});

describe("textSchema", () => {
  const schema = textSchema("Beruf");

  it.each<[unknown, string | null]>([
    ["Schneiderin", "Schneiderin"],
    ["  Schneiderin ", "Schneiderin"],
    ["Zeile 1\nZeile 2", "Zeile 1\nZeile 2"],
    ["", null],
    ["   ", null],
    [null, null],
  ])("speichert %o als %o", (eingabe, erwartet) => {
    expect(schema.parse(eingabe)).toBe(erwartet);
  });

  it.each<[unknown, string]>([
    [42, "Die Angabe „Beruf“ muss ein Text sein."],
    [["Schneiderin"], "Die Angabe „Beruf“ muss ein Text sein."],
    [undefined, "Die Angabe „Beruf“ fehlt."],
  ])("lehnt %o mit verständlicher Meldung ab", (eingabe, meldung) => {
    erwarteAblehnung(schema, eingabe, meldung);
  });
});

describe("notizSchema", () => {
  const schema = notizSchema("Notizen");

  it.each<[unknown, string | null]>([
    ["Erste Zeile", "Erste Zeile"],
    ["  eingerückt\nZweite Zeile\n", "  eingerückt\nZweite Zeile\n"],
    ["\tTabulator am Anfang ", "\tTabulator am Anfang "],
    ["", null],
    ["   ", null],
    [" \n\t\n ", null],
    [null, null],
  ])("speichert %o als %o", (eingabe, erwartet) => {
    expect(schema.parse(eingabe)).toBe(erwartet);
  });

  it.each<[unknown, string]>([
    [42, "Die Angabe „Notizen“ muss ein Text sein."],
    [undefined, "Die Angabe „Notizen“ fehlt."],
  ])("lehnt %o mit verständlicher Meldung ab", (eingabe, meldung) => {
    erwarteAblehnung(schema, eingabe, meldung);
  });
});

describe("auswahlSchema", () => {
  const schema = auswahlSchema(["rot", "grün", "blau"], "Farbe");

  it("akzeptiert genau die vorgegebenen Werte", () => {
    expect(schema.parse("grün")).toBe("grün");
  });

  it.each<unknown>(["Rot", "gelb", "", 1, null])(
    "lehnt %o ab und nennt die erlaubten Werte",
    (eingabe) => {
      erwarteAblehnung(
        schema,
        eingabe,
        "Die Angabe „Farbe“ muss „rot“, „grün“ oder „blau“ sein.",
      );
    },
  );

  it("nennt bei zwei erlaubten Werten beide", () => {
    erwarteAblehnung(
      auswahlSchema(["ja", "nein"], "Antwort"),
      "vielleicht",
      "Die Angabe „Antwort“ muss „ja“ oder „nein“ sein.",
    );
  });

  it("meldet eine fehlende Auswahl als fehlend", () => {
    erwarteAblehnung(schema, undefined, "Die Angabe „Farbe“ fehlt.");
  });
});

describe("wahrheitswertSchema", () => {
  const schema = wahrheitswertSchema("Archiv-Kennzeichen");

  it.each([true, false])("akzeptiert %s", (wert) => {
    expect(schema.parse(wert)).toBe(wert);
  });

  it.each<[unknown, string]>([
    ["true", "Die Angabe „Archiv-Kennzeichen“ muss true oder false sein."],
    [0, "Die Angabe „Archiv-Kennzeichen“ muss true oder false sein."],
    [undefined, "Die Angabe „Archiv-Kennzeichen“ fehlt."],
  ])("lehnt %o mit verständlicher Meldung ab", (eingabe, meldung) => {
    erwarteAblehnung(schema, eingabe, meldung);
  });
});

describe("objektFehler", () => {
  const schema = z.strictObject(
    { name: z.string() },
    { error: objektFehler("ein Beispiel") },
  );

  it("nennt nicht vorgesehene Angaben, statt sie zu verwerfen", () => {
    erwarteAblehnung(
      schema,
      { name: "x", farbe: "rot", groesse: 3 },
      "Für ein Beispiel nicht vorgesehene Angabe(n): farbe, groesse.",
    );
  });

  it.each<[unknown]>([[null], ["x"], [42], [[{ name: "x" }]]])(
    "meldet %o als fehlendes Objekt",
    (eingabe) => {
      erwarteAblehnung(
        schema,
        eingabe,
        "Erwartet wird ein Beispiel als Objekt.",
      );
    },
  );
});
