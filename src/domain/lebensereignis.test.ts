import { describe, expect, it } from "vitest";

import {
  type Lebensereignis,
  LEBENSEREIGNIS_TYPEN,
  lebensereignisIdSchema,
  lebensereignisSchema,
} from "./lebensereignis";
import { partnerschaftIdSchema } from "./partnerschaft";
import type { Teildatum } from "./teildatum";

const PARTNERSCHAFT_1 = "00000000-0000-4000-8000-000000000201";
const PARTNERSCHAFT_2 = "00000000-0000-4000-8000-000000000202";

const MELDUNG_TYP =
  "Die Angabe „Typ“ muss „Heirat“, „Scheidung“ oder „Trennung“ sein.";
const MELDUNG_TEILDATUM =
  "Ungültiges Teildatum: erwartet wird ein Objekt mit „praezision“ = „tag“, „monat“, „jahr“ oder „unbekannt“.";

const HEIRAT: Lebensereignis = {
  id: lebensereignisIdSchema().parse("00000000-0000-4000-8000-000000000301"),
  typ: "Heirat",
  partnerschaftId: partnerschaftIdSchema().parse(PARTNERSCHAFT_1),
  datum: { praezision: "monat", jahr: 1950, monat: 6 },
};

describe("lebensereignisSchema", () => {
  it.each(LEBENSEREIGNIS_TYPEN)("akzeptiert den Typ „%s“", (typ) => {
    const ereignis = { ...HEIRAT, typ };

    expect(lebensereignisSchema.parse(ereignis)).toStrictEqual(ereignis);
  });

  it.each<Teildatum>([
    { praezision: "tag", jahr: 1950, monat: 6, tag: 3 },
    { praezision: "monat", jahr: 1950, monat: 6 },
    { praezision: "jahr", jahr: 1950 },
    { praezision: "unbekannt" },
  ])("erhält das Datum %o samt Präzision über eine JSON-Rundreise", (datum) => {
    const ereignis = { ...HEIRAT, datum };
    const gespeichert: unknown = JSON.parse(JSON.stringify(ereignis));

    expect(lebensereignisSchema.parse(gespeichert)).toStrictEqual(ereignis);
  });

  it.each<[string, unknown, (string | number)[], string]>([
    [
      "eine Geburt (im MVP ein Personenfeld)",
      { ...HEIRAT, typ: "Geburt" },
      ["typ"],
      MELDUNG_TYP,
    ],
    [
      "einen Tod (im MVP ein Personenfeld)",
      { ...HEIRAT, typ: "Tod" },
      ["typ"],
      MELDUNG_TYP,
    ],
    [
      "einen Typ in anderer Schreibweise",
      { ...HEIRAT, typ: "heirat" },
      ["typ"],
      MELDUNG_TYP,
    ],
    [
      "ein Ereignis ohne Partnerschaft",
      { ...HEIRAT, partnerschaftId: undefined },
      ["partnerschaftId"],
      "Die Angabe „Partnerschafts-ID“ fehlt.",
    ],
    [
      "mehrere Partnerschaften",
      { ...HEIRAT, partnerschaftId: [PARTNERSCHAFT_1, PARTNERSCHAFT_2] },
      ["partnerschaftId"],
      "Die Angabe „Partnerschafts-ID“ muss eine UUID in Kleinbuchstaben sein (Format xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx).",
    ],
    [
      "ein Ereignis ohne Datum",
      { ...HEIRAT, datum: undefined },
      ["datum"],
      MELDUNG_TEILDATUM,
    ],
    [
      "ein unmögliches Datum",
      {
        ...HEIRAT,
        datum: { praezision: "tag", jahr: 1950, monat: 2, tag: 29 },
      },
      ["datum", "tag"],
      "Der Tag muss im Februar 1950 zwischen 1 und 28 liegen.",
    ],
    [
      "einen Ort (spätere Erweiterung)",
      { ...HEIRAT, ort: "Musterstadt" },
      [],
      "Für ein Lebensereignis nicht vorgesehene Angabe(n): ort.",
    ],
    [
      "einen Text statt eines Objekts",
      "Heirat",
      [],
      "Erwartet wird ein Lebensereignis als Objekt.",
    ],
  ])(
    "lehnt %s mit verständlicher Meldung ab",
    (_fall, eingabe, pfad, meldung) => {
      const ergebnis = lebensereignisSchema.safeParse(eingabe);

      expect(ergebnis.success).toBe(false);
      expect(ergebnis.error?.issues).toEqual([
        expect.objectContaining({ path: pfad, message: meldung }),
      ]);
    },
  );
});
