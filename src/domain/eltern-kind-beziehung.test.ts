import { describe, expect, it } from "vitest";

import {
  aendereElternKindBeziehung,
  ELTERN_KIND_TYP_STANDARD,
  ELTERN_KIND_TYPEN,
  type ElternKindBeziehung,
  elternKindBeziehungAenderungSchema,
  elternKindBeziehungIdSchema,
  elternKindBeziehungSchema,
  erstelleElternKindBeziehung,
  neueElternKindBeziehungSchema,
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

describe("neue Eltern-Kind-Beziehung", () => {
  const NEUE_ID = elternKindBeziehungIdSchema().parse(
    "00000000-0000-4000-8000-000000000102",
  );
  const DATEN = {
    elternteilId: BEZIEHUNG.elternteilId,
    kindId: BEZIEHUNG.kindId,
  };

  it("belegt den Typ mit „unbekannt“ vor", () => {
    const daten = neueElternKindBeziehungSchema.parse(DATEN);

    expect(ELTERN_KIND_TYP_STANDARD).toBe("unbekannt");
    expect(erstelleElternKindBeziehung(NEUE_ID, daten)).toStrictEqual({
      id: NEUE_ID,
      ...DATEN,
      typ: "unbekannt",
    });
  });

  it.each(ELTERN_KIND_TYPEN)("übernimmt den angegebenen Typ „%s“", (typ) => {
    const daten = neueElternKindBeziehungSchema.parse({ ...DATEN, typ });

    expect(erstelleElternKindBeziehung(NEUE_ID, daten).typ).toBe(typ);
  });

  it("erzeugt eine vollständige, gültige Beziehung", () => {
    const beziehung = erstelleElternKindBeziehung(NEUE_ID, DATEN);

    expect(elternKindBeziehungSchema.parse(beziehung)).toStrictEqual(beziehung);
  });

  it.each<[string, unknown, (string | number)[], string]>([
    [
      "eine fehlende Elternperson",
      { kindId: DATEN.kindId },
      ["elternteilId"],
      "Die Angabe „Elternteil-ID“ fehlt.",
    ],
    [
      "einen nicht vorgesehenen Typ",
      { ...DATEN, typ: "leiblich" },
      ["typ"],
      MELDUNG_TYP,
    ],
    [
      "eine von außen vorgegebene ID",
      { ...DATEN, id: "00000000-0000-4000-8000-000000000103" },
      [],
      "Für eine neue Eltern-Kind-Beziehung nicht vorgesehene Angabe(n): id.",
    ],
  ])(
    "lehnt %s mit verständlicher Meldung ab",
    (_fall, eingabe, pfad, meldung) => {
      const ergebnis = neueElternKindBeziehungSchema.safeParse(eingabe);

      expect(ergebnis.success).toBe(false);
      expect(ergebnis.error?.issues).toEqual([
        expect.objectContaining({ path: pfad, message: meldung }),
      ]);
    },
  );
});

describe("elternKindBeziehungAenderungSchema und aendereElternKindBeziehung", () => {
  const ANDERE_PERSON = personIdSchema().parse(
    "00000000-0000-4000-8000-000000000004",
  );

  it("ändert nur die angegebenen Angaben; die ID bleibt", () => {
    const aenderung = elternKindBeziehungAenderungSchema.parse({
      elternteilId: ANDERE_PERSON,
      typ: "adoptiert",
    });

    expect(aendereElternKindBeziehung(BEZIEHUNG, aenderung)).toStrictEqual({
      ...BEZIEHUNG,
      elternteilId: ANDERE_PERSON,
      typ: "adoptiert",
    });
    expect(aendereElternKindBeziehung(BEZIEHUNG, {})).toStrictEqual(BEZIEHUNG);
    expect(
      aendereElternKindBeziehung(BEZIEHUNG, { typ: undefined }),
    ).toStrictEqual(BEZIEHUNG);
  });

  it.each<[string, unknown, (string | number)[], string]>([
    [
      "eine geänderte ID",
      { id: "00000000-0000-4000-8000-000000000109" },
      [],
      "Für die Änderung einer Eltern-Kind-Beziehung nicht vorgesehene Angabe(n): id.",
    ],
    ["einen nicht vorgesehenen Typ", { typ: "leiblich" }, ["typ"], MELDUNG_TYP],
    [
      "eine geleerte Kindperson",
      { kindId: null },
      ["kindId"],
      uuidMeldung("Kind-ID"),
    ],
  ])(
    "lehnt %s mit verständlicher Meldung ab",
    (_fall, eingabe, pfad, meldung) => {
      const ergebnis = elternKindBeziehungAenderungSchema.safeParse(eingabe);

      expect(ergebnis.success).toBe(false);
      expect(ergebnis.error?.issues).toEqual([
        expect.objectContaining({ path: pfad, message: meldung }),
      ]);
    },
  );
});
