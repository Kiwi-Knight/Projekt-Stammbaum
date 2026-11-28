import { describe, expect, it } from "vitest";

import {
  aenderePartnerschaft,
  erstellePartnerschaft,
  neuePartnerschaftSchema,
  PARTNERSCHAFT_ART_STANDARD,
  PARTNERSCHAFT_ARTEN,
  PARTNERSCHAFT_STATUS,
  PARTNERSCHAFT_STATUS_STANDARD,
  type Partnerschaft,
  partnerschaftAenderungSchema,
  type PartnerschaftArt,
  partnerschaftIdSchema,
  partnerschaftSchema,
  type PartnerschaftStatus,
} from "./partnerschaft";
import { type PersonId, personIdSchema } from "./person";

const PARTNERSCHAFT_ID = "00000000-0000-4000-8000-000000000201";
const PERSON_A = personIdSchema().parse("00000000-0000-4000-8000-000000000001");
const PERSON_B = personIdSchema().parse("00000000-0000-4000-8000-000000000002");
const PERSON_C = personIdSchema().parse("00000000-0000-4000-8000-000000000003");

const MELDUNG_PERSONEN =
  "Die Angabe „Personen“ muss genau zwei Personen-IDs enthalten.";
const MELDUNG_ART =
  "Die Angabe „Art“ muss „Ehe“, „Partnerschaft“ oder „unbekannt“ sein.";
const MELDUNG_STATUS =
  "Die Angabe „Status“ muss „bestehend“, „beendet“ oder „unbekannt“ sein.";

const PARTNERSCHAFT: Partnerschaft = {
  id: partnerschaftIdSchema().parse(PARTNERSCHAFT_ID),
  personIds: [PERSON_A, PERSON_B],
  art: "Ehe",
  status: "bestehend",
};

const KOMBINATIONEN = PARTNERSCHAFT_ARTEN.flatMap((art) =>
  PARTNERSCHAFT_STATUS.map(
    (status): [PartnerschaftArt, PartnerschaftStatus] => [art, status],
  ),
);

describe("partnerschaftSchema", () => {
  it.each(KOMBINATIONEN)(
    "akzeptiert die Art „%s“ mit dem Status „%s“",
    (art, status) => {
      const partnerschaft = { ...PARTNERSCHAFT, art, status };

      expect(partnerschaftSchema.parse(partnerschaft)).toStrictEqual(
        partnerschaft,
      );
    },
  );

  it("erhält die Reihenfolge der beiden Personen unverändert", () => {
    const partnerschaft = { ...PARTNERSCHAFT, personIds: [PERSON_B, PERSON_A] };

    expect(partnerschaftSchema.parse(partnerschaft).personIds).toEqual([
      PERSON_B,
      PERSON_A,
    ]);
  });

  it("übersteht eine JSON-Rundreise unverändert", () => {
    const gespeichert: unknown = JSON.parse(JSON.stringify(PARTNERSCHAFT));

    expect(partnerschaftSchema.parse(gespeichert)).toStrictEqual(PARTNERSCHAFT);
  });

  it.each<[string, unknown, (string | number)[], string]>([
    [
      "nur eine Person",
      { ...PARTNERSCHAFT, personIds: [PERSON_A] },
      ["personIds"],
      MELDUNG_PERSONEN,
    ],
    [
      "drei Personen",
      { ...PARTNERSCHAFT, personIds: [PERSON_A, PERSON_B, PERSON_C] },
      ["personIds"],
      MELDUNG_PERSONEN,
    ],
    [
      "eine einzelne ID statt einer Liste",
      { ...PARTNERSCHAFT, personIds: PERSON_A },
      ["personIds"],
      MELDUNG_PERSONEN,
    ],
    [
      "eine Partnerschaft ohne Personen",
      { ...PARTNERSCHAFT, personIds: undefined },
      ["personIds"],
      "Die Angabe „Personen“ fehlt.",
    ],
    [
      "eine ungültige Personen-ID",
      { ...PARTNERSCHAFT, personIds: [PERSON_A, "max"] },
      ["personIds", 1],
      "Die Angabe „Personen-ID“ muss eine UUID in Kleinbuchstaben sein (Format xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx).",
    ],
    [
      "eine nicht vorgesehene Art",
      { ...PARTNERSCHAFT, art: "Verlobung" },
      ["art"],
      MELDUNG_ART,
    ],
    [
      "eine Art in anderer Schreibweise",
      { ...PARTNERSCHAFT, art: "ehe" },
      ["art"],
      MELDUNG_ART,
    ],
    [
      "einen nicht vorgesehenen Status",
      { ...PARTNERSCHAFT, status: "geschieden" },
      ["status"],
      MELDUNG_STATUS,
    ],
    [
      "eine Partnerschaft ohne Status",
      { ...PARTNERSCHAFT, status: undefined },
      ["status"],
      "Die Angabe „Status“ fehlt.",
    ],
    [
      "ein eigenes Datumsfeld (Daten leben im Lebensereignis)",
      { ...PARTNERSCHAFT, heiratsdatum: { praezision: "jahr", jahr: 1950 } },
      [],
      "Für eine Partnerschaft nicht vorgesehene Angabe(n): heiratsdatum.",
    ],
    [
      "eine fehlende Eingabe",
      null,
      [],
      "Erwartet wird eine Partnerschaft als Objekt.",
    ],
  ])(
    "lehnt %s mit verständlicher Meldung ab",
    (_fall, eingabe, pfad, meldung) => {
      const ergebnis = partnerschaftSchema.safeParse(eingabe);

      expect(ergebnis.success).toBe(false);
      expect(ergebnis.error?.issues).toEqual([
        expect.objectContaining({ path: pfad, message: meldung }),
      ]);
    },
  );

  it("unterscheidet ID-Arten beim Kompilieren; zur Laufzeit bleibt die ID Text", () => {
    // @ts-expect-error Eine Partnerschafts-ID ist keine Personen-ID.
    const alsPersonId: PersonId = PARTNERSCHAFT.id;

    expect(alsPersonId).toBe(PARTNERSCHAFT_ID);
  });
});

describe("neue Partnerschaft", () => {
  const NEUE_ID = partnerschaftIdSchema().parse(
    "00000000-0000-4000-8000-000000000202",
  );

  it("belegt Art und Status mit „unbekannt“ vor", () => {
    const daten = neuePartnerschaftSchema.parse({
      personIds: [PERSON_A, PERSON_C],
    });

    expect(PARTNERSCHAFT_ART_STANDARD).toBe("unbekannt");
    expect(PARTNERSCHAFT_STATUS_STANDARD).toBe("unbekannt");
    expect(erstellePartnerschaft(NEUE_ID, daten)).toStrictEqual({
      id: NEUE_ID,
      personIds: [PERSON_A, PERSON_C],
      art: "unbekannt",
      status: "unbekannt",
    });
  });

  it.each(KOMBINATIONEN)(
    "übernimmt die angegebene Art „%s“ und den Status „%s“",
    (art, status) => {
      const daten = neuePartnerschaftSchema.parse({
        personIds: [PERSON_A, PERSON_B],
        art,
        status,
      });

      expect(erstellePartnerschaft(NEUE_ID, daten)).toMatchObject({
        art,
        status,
      });
    },
  );

  it("erzeugt eine gültige Partnerschaft und erhält die Reihenfolge der Personen", () => {
    const personIds = [PERSON_B, PERSON_A] as const;

    const partnerschaft = erstellePartnerschaft(NEUE_ID, { personIds });

    expect(partnerschaftSchema.parse(partnerschaft)).toStrictEqual(
      partnerschaft,
    );
    expect(partnerschaft.personIds).toEqual([PERSON_B, PERSON_A]);
    expect(partnerschaft.personIds).not.toBe(personIds);
  });

  it.each<[string, unknown, (string | number)[], string]>([
    [
      "fehlende Personen",
      { art: "Ehe" },
      ["personIds"],
      "Die Angabe „Personen“ fehlt.",
    ],
    [
      "nur eine Person",
      { personIds: [PERSON_A] },
      ["personIds"],
      MELDUNG_PERSONEN,
    ],
    [
      "eine nicht vorgesehene Art",
      { personIds: [PERSON_A, PERSON_B], art: "Verlobung" },
      ["art"],
      MELDUNG_ART,
    ],
    [
      "einen nicht vorgesehenen Status",
      { personIds: [PERSON_A, PERSON_B], status: "getrennt" },
      ["status"],
      MELDUNG_STATUS,
    ],
    [
      "eine von außen vorgegebene ID",
      { personIds: [PERSON_A, PERSON_B], id: PARTNERSCHAFT_ID },
      [],
      "Für eine neue Partnerschaft nicht vorgesehene Angabe(n): id.",
    ],
  ])(
    "lehnt %s mit verständlicher Meldung ab",
    (_fall, eingabe, pfad, meldung) => {
      const ergebnis = neuePartnerschaftSchema.safeParse(eingabe);

      expect(ergebnis.success).toBe(false);
      expect(ergebnis.error?.issues).toEqual([
        expect.objectContaining({ path: pfad, message: meldung }),
      ]);
    },
  );
});

describe("partnerschaftAenderungSchema und aenderePartnerschaft", () => {
  it("ändert nur die angegebenen Angaben; die ID bleibt", () => {
    const aenderung = partnerschaftAenderungSchema.parse({
      personIds: [PERSON_A, PERSON_C],
      status: "beendet",
    });

    expect(aenderePartnerschaft(PARTNERSCHAFT, aenderung)).toStrictEqual({
      ...PARTNERSCHAFT,
      personIds: [PERSON_A, PERSON_C],
      status: "beendet",
    });
    expect(aenderePartnerschaft(PARTNERSCHAFT, {})).toStrictEqual(
      PARTNERSCHAFT,
    );
    expect(
      aenderePartnerschaft(PARTNERSCHAFT, { art: undefined }),
    ).toStrictEqual(PARTNERSCHAFT);
  });

  it.each<[string, unknown, (string | number)[], string]>([
    [
      "ein Datum (lebt nur im Lebensereignis)",
      { datum: { praezision: "jahr", jahr: 1950 } },
      [],
      "Für die Änderung einer Partnerschaft nicht vorgesehene Angabe(n): datum.",
    ],
    [
      "eine geänderte ID",
      { id: PARTNERSCHAFT_ID },
      [],
      "Für die Änderung einer Partnerschaft nicht vorgesehene Angabe(n): id.",
    ],
    [
      "nur eine Person",
      { personIds: [PERSON_B] },
      ["personIds"],
      MELDUNG_PERSONEN,
    ],
    ["eine nicht vorgesehene Art", { art: "Verlobung" }, ["art"], MELDUNG_ART],
  ])(
    "lehnt %s mit verständlicher Meldung ab",
    (_fall, eingabe, pfad, meldung) => {
      const ergebnis = partnerschaftAenderungSchema.safeParse(eingabe);

      expect(ergebnis.success).toBe(false);
      expect(ergebnis.error?.issues).toEqual([
        expect.objectContaining({ path: pfad, message: meldung }),
      ]);
    },
  );
});
