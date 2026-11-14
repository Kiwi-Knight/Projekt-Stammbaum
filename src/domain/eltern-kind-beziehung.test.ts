import { describe, expect, it } from "vitest";

import {
  ELTERN_KIND_TYPEN,
  type ElternKindBeziehung,
  elternKindBeziehungIdSchema,
  elternKindBeziehungSchema,
} from "./eltern-kind-beziehung";
import { personIdSchema } from "./person";

const uuidMeldung = (bezeichnung: string) =>
  `Die Angabe „${bezeichnung}“ muss eine UUID in Kleinbuchstaben sein (Format xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx).`;
const MELDUNG_TYP =
  "Die Angabe „Typ“ muss „biologisch“, „adoptiert“, „sozial“ oder „unbekannt“ sein.";

const BEZIEHUNG: ElternKindBeziehung = {
  id: elternKindBeziehungIdSchema().parse(
    "00000000-0000-4000-8000-000000000101",
  ),
  elternteilId: personIdSchema().parse("00000000-0000-4000-8000-000000000001"),
  kindId: personIdSchema().parse("00000000-0000-4000-8000-000000000003"),
  typ: "biologisch",
};

describe("elternKindBeziehungSchema", () => {
  it.each(ELTERN_KIND_TYPEN)("akzeptiert den Typ „%s“", (typ) => {
    const beziehung = { ...BEZIEHUNG, typ };

    expect(elternKindBeziehungSchema.parse(beziehung)).toStrictEqual(beziehung);
  });

  it("übersteht eine JSON-Rundreise unverändert", () => {
    const gespeichert: unknown = JSON.parse(JSON.stringify(BEZIEHUNG));

    expect(elternKindBeziehungSchema.parse(gespeichert)).toStrictEqual(
      BEZIEHUNG,
    );
  });

  it.each<[string, unknown, (string | number)[], string]>([
    [
      "eine Beziehung ohne Elternperson",
      { ...BEZIEHUNG, elternteilId: undefined },
      ["elternteilId"],
      "Die Angabe „Elternteil-ID“ fehlt.",
    ],
    [
      "einen Platzhalter statt einer Elternperson",
      { ...BEZIEHUNG, elternteilId: null },
      ["elternteilId"],
      uuidMeldung("Elternteil-ID"),
    ],
    [
      "eine leere Elternperson",
      { ...BEZIEHUNG, elternteilId: "" },
      ["elternteilId"],
      uuidMeldung("Elternteil-ID"),
    ],
    [
      "eine Beziehung ohne Kind",
      { ...BEZIEHUNG, kindId: undefined },
      ["kindId"],
      "Die Angabe „Kind-ID“ fehlt.",
    ],
    [
      "eine ungültige Kind-ID",
      { ...BEZIEHUNG, kindId: "kind" },
      ["kindId"],
      uuidMeldung("Kind-ID"),
    ],
    [
      "einen nicht vorgesehenen Typ",
      { ...BEZIEHUNG, typ: "leiblich" },
      ["typ"],
      MELDUNG_TYP,
    ],
    [
      "einen Typ in anderer Schreibweise",
      { ...BEZIEHUNG, typ: "Biologisch" },
      ["typ"],
      MELDUNG_TYP,
    ],
    [
      "eine Beziehung ohne Typ",
      { ...BEZIEHUNG, typ: undefined },
      ["typ"],
      "Die Angabe „Typ“ fehlt.",
    ],
    [
      "einen Zeitraum (nicht im MVP)",
      { ...BEZIEHUNG, zeitraum: "1920–1930" },
      [],
      "Für eine Eltern-Kind-Beziehung nicht vorgesehene Angabe(n): zeitraum.",
    ],
    [
      "eine Liste statt eines Objekts",
      [BEZIEHUNG],
      [],
      "Erwartet wird eine Eltern-Kind-Beziehung als Objekt.",
    ],
  ])(
    "lehnt %s mit verständlicher Meldung ab",
    (_fall, eingabe, pfad, meldung) => {
      const ergebnis = elternKindBeziehungSchema.safeParse(eingabe);

      expect(ergebnis.success).toBe(false);
      expect(ergebnis.error?.issues).toEqual([
        expect.objectContaining({ path: pfad, message: meldung }),
      ]);
    },
  );
});
