import { describe, expect, it } from "vitest";

import {
  aendereLebensereignis,
  beschreibeLebensereignis,
  erstelleLebensereignis,
  type Lebensereignis,
  LEBENSEREIGNIS_TYPEN,
  lebensereignisAenderungSchema,
  lebensereignisIdSchema,
  lebensereignisSchema,
  neuesLebensereignisSchema,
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

describe("neuesLebensereignisSchema und erstelleLebensereignis", () => {
  const ID = lebensereignisIdSchema().parse(
    "00000000-0000-4000-8000-000000000302",
  );

  it("übernimmt Typ, Partnerschaft und Datum samt Präzision", () => {
    const daten = neuesLebensereignisSchema.parse({
      typ: "Scheidung",
      partnerschaftId: PARTNERSCHAFT_1,
      datum: { praezision: "jahr", jahr: 1960 },
    });

    expect(erstelleLebensereignis(ID, daten)).toStrictEqual({
      id: ID,
      typ: "Scheidung",
      partnerschaftId: PARTNERSCHAFT_1,
      datum: { praezision: "jahr", jahr: 1960 },
    });
  });

  it("setzt ohne Datum „unbekannt“ und erfindet keine Genauigkeit", () => {
    const daten = neuesLebensereignisSchema.parse({
      typ: "Trennung",
      partnerschaftId: PARTNERSCHAFT_1,
    });

    expect(erstelleLebensereignis(ID, daten).datum).toStrictEqual({
      praezision: "unbekannt",
    });
  });

  it.each<[string, unknown, (string | number)[], string]>([
    [
      "ein Ereignis ohne Typ",
      { partnerschaftId: PARTNERSCHAFT_1 },
      ["typ"],
      "Die Angabe „Typ“ fehlt.",
    ],
    [
      "ein Ereignis ohne Partnerschaft",
      { typ: "Heirat" },
      ["partnerschaftId"],
      "Die Angabe „Partnerschafts-ID“ fehlt.",
    ],
    [
      "eine Geburt (im MVP ein Personenfeld)",
      { typ: "Geburt", partnerschaftId: PARTNERSCHAFT_1 },
      ["typ"],
      MELDUNG_TYP,
    ],
    [
      "eine von außen vorgegebene ID",
      { typ: "Heirat", partnerschaftId: PARTNERSCHAFT_1, id: HEIRAT.id },
      [],
      "Für ein neues Lebensereignis nicht vorgesehene Angabe(n): id.",
    ],
  ])(
    "lehnt %s mit verständlicher Meldung ab",
    (_fall, eingabe, pfad, meldung) => {
      const ergebnis = neuesLebensereignisSchema.safeParse(eingabe);

      expect(ergebnis.success).toBe(false);
      expect(ergebnis.error?.issues).toEqual([
        expect.objectContaining({ path: pfad, message: meldung }),
      ]);
    },
  );
});

describe("lebensereignisAenderungSchema und aendereLebensereignis", () => {
  it("ändert Typ und Datum; ID und Partnerschaft bleiben", () => {
    const aenderung = lebensereignisAenderungSchema.parse({
      typ: "Scheidung",
      datum: { praezision: "unbekannt" },
    });

    expect(aendereLebensereignis(HEIRAT, aenderung)).toStrictEqual({
      ...HEIRAT,
      typ: "Scheidung",
      datum: { praezision: "unbekannt" },
    });
    expect(aendereLebensereignis(HEIRAT, {})).toStrictEqual(HEIRAT);
    expect(aendereLebensereignis(HEIRAT, { datum: undefined })).toStrictEqual(
      HEIRAT,
    );
  });

  it("lehnt eine geänderte Zuordnung ab und nennt den Weg über Entfernen und Neuanlegen", () => {
    const ergebnis = lebensereignisAenderungSchema.safeParse({
      partnerschaftId: PARTNERSCHAFT_2,
    });

    expect(ergebnis.error?.issues).toEqual([
      expect.objectContaining({
        path: [],
        message:
          "Für die Änderung eines Lebensereignisses nicht vorgesehene Angabe(n): partnerschaftId. " +
          "Die Zuordnung zur Partnerschaft lässt sich nicht ändern; ein falsch zugeordnetes Ereignis wird entfernt und bei der richtigen Partnerschaft neu angelegt.",
      }),
    ]);
  });

  it.each<[string, unknown, (string | number)[], string]>([
    [
      "eine geänderte ID",
      { id: HEIRAT.id },
      [],
      "Für die Änderung eines Lebensereignisses nicht vorgesehene Angabe(n): id.",
    ],
    ["einen nicht vorgesehenen Typ", { typ: "Tod" }, ["typ"], MELDUNG_TYP],
    ["ein geleertes Datum", { datum: null }, ["datum"], MELDUNG_TEILDATUM],
  ])(
    "lehnt %s mit verständlicher Meldung ab",
    (_fall, eingabe, pfad, meldung) => {
      const ergebnis = lebensereignisAenderungSchema.safeParse(eingabe);

      expect(ergebnis.success).toBe(false);
      expect(ergebnis.error?.issues).toEqual([
        expect.objectContaining({ path: pfad, message: meldung }),
      ]);
    },
  );
});

describe("beschreibeLebensereignis", () => {
  it("nennt Typ und Datum in seiner Präzision", () => {
    expect(beschreibeLebensereignis(HEIRAT)).toBe("Heirat (Juni 1950)");
    expect(
      beschreibeLebensereignis({
        ...HEIRAT,
        datum: { praezision: "unbekannt" },
      }),
    ).toBe("Heirat (Datum unbekannt)");
  });
});
