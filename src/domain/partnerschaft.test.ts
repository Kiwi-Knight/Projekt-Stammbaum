import { describe, expect, it } from "vitest";

import {
  PARTNERSCHAFT_ARTEN,
  PARTNERSCHAFT_STATUS,
  type Partnerschaft,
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
