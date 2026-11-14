import { describe, expect, it } from "vitest";

import {
  ELTERN_KIND_TYPEN,
  type ElternKindBeziehung,
  elternKindBeziehungIdSchema,
  type ElternKindTyp,
} from "./eltern-kind-beziehung";
import { type Partnerschaft, partnerschaftIdSchema } from "./partnerschaft";
import { type PersonId, personIdSchema } from "./person";
import {
  type ElternKindPruefbestand,
  pruefeElternKindBeziehung,
  pruefePartnerschaft,
} from "./validierung";

const uuid = (nummer: number) =>
  `00000000-0000-4000-8000-${String(nummer).padStart(12, "0")}`;
const personId = (nummer: number): PersonId =>
  personIdSchema().parse(uuid(nummer));

function beziehung(
  nummer: number,
  elternteilId: PersonId,
  kindId: PersonId,
  typ: ElternKindTyp = "biologisch",
): ElternKindBeziehung {
  return {
    id: elternKindBeziehungIdSchema().parse(uuid(nummer)),
    elternteilId,
    kindId,
    typ,
  };
}

// Fiktiver Stammbaum: Großmutter → Vater → Kind → Enkel; dazu weitere Personen.
const GROSSMUTTER = personId(1);
const VATER = personId(2);
const KIND = personId(3);
const ENKEL = personId(4);
const NACHBARIN = personId(5);
const TANTE = personId(6);
const COUSINE = personId(7);
const URGROSSVATER = personId(8);
const NICHT_ERFASST = personId(99);

const ERFASST: ReadonlySet<PersonId> = new Set([
  GROSSMUTTER,
  VATER,
  KIND,
  ENKEL,
  NACHBARIN,
  TANTE,
  COUSINE,
  URGROSSVATER,
]);

const LINIE = Object.freeze([
  beziehung(101, GROSSMUTTER, VATER),
  beziehung(102, VATER, KIND),
  beziehung(103, KIND, ENKEL),
]);

const BESTAND: ElternKindPruefbestand = Object.freeze({
  personIds: ERFASST,
  elternKindBeziehungen: LINIE,
});

const MELDUNG_ZYKLUS =
  "Diese Beziehung würde einen Kreis in der Abstammung erzeugen: Die Elternperson ist bereits ein Nachkomme der Kindperson.";

describe("pruefeElternKindBeziehung", () => {
  it("akzeptiert eine Beziehung zwischen zwei erfassten Personen", () => {
    expect(
      pruefeElternKindBeziehung(
        beziehung(201, NACHBARIN, KIND, "sozial"),
        BESTAND,
      ),
    ).toEqual([]);
  });

  it("braucht nur die beiden beteiligten Personen als erfasst", () => {
    const bestand = {
      personIds: new Set([NACHBARIN, KIND]),
      elternKindBeziehungen: [],
    };

    expect(
      pruefeElternKindBeziehung(beziehung(201, NACHBARIN, KIND), bestand),
    ).toEqual([]);
  });

  it("erlaubt weitere typisierte Beziehungen zwischen denselben Personen", () => {
    expect(
      pruefeElternKindBeziehung(
        beziehung(201, VATER, KIND, "adoptiert"),
        BESTAND,
      ),
    ).toEqual([]);
  });

  describe("doppelte Elternbeziehung", () => {
    const MELDUNG_DOPPELT =
      "Diese Elternbeziehung ist bereits erfasst: Die Elternperson ist schon mit demselben Typ als Elternteil der Kindperson eingetragen.";

    it("lehnt dieselbe Beziehung mit demselben Typ ein zweites Mal ab", () => {
      expect(
        pruefeElternKindBeziehung(beziehung(201, VATER, KIND), BESTAND),
      ).toEqual([
        {
          code: "elternbeziehung-bereits-erfasst",
          meldung: MELDUNG_DOPPELT,
          personIds: [VATER, KIND],
        },
      ]);
    });

    it.each(ELTERN_KIND_TYPEN)(
      "erkennt die Doppelung auch beim Typ „%s“",
      (typ) => {
        const bestand = {
          personIds: ERFASST,
          elternKindBeziehungen: [beziehung(101, VATER, KIND, typ)],
        };

        const codes = pruefeElternKindBeziehung(
          beziehung(201, VATER, KIND, typ),
          bestand,
        ).map((verstoss) => verstoss.code);

        expect(codes).toEqual(["elternbeziehung-bereits-erfasst"]);
      },
    );

    it("lässt das erneute Speichern derselben Beziehung (gleiche ID) zu", () => {
      expect(
        pruefeElternKindBeziehung(beziehung(102, VATER, KIND), BESTAND),
      ).toEqual([]);
    });

    it("lehnt das Ändern auf einen Typ ab, den es zwischen denselben Personen schon gibt", () => {
      // Beziehung 201 (adoptiert) soll „biologisch“ werden; das ist 102 schon.
      const bestand = {
        personIds: ERFASST,
        elternKindBeziehungen: [
          ...LINIE,
          beziehung(201, VATER, KIND, "adoptiert"),
        ],
      };

      const codes = pruefeElternKindBeziehung(
        beziehung(201, VATER, KIND, "biologisch"),
        bestand,
      ).map((verstoss) => verstoss.code);

      expect(codes).toEqual(["elternbeziehung-bereits-erfasst"]);
    });
  });

  describe("Selbstbezug", () => {
    it("lehnt eine Person als eigenen Elternteil ab", () => {
      expect(
        pruefeElternKindBeziehung(beziehung(201, KIND, KIND), BESTAND),
      ).toEqual([
        {
          code: "selbstbezug",
          meldung: "Eine Person kann nicht ihr eigener Elternteil sein.",
          personIds: [KIND],
        },
      ]);
    });

    it("meldet bei einer nicht erfassten Person zusätzlich nur die fehlende Elternperson", () => {
      const codes = pruefeElternKindBeziehung(
        beziehung(201, NICHT_ERFASST, NICHT_ERFASST),
        BESTAND,
      ).map((verstoss) => verstoss.code);

      expect(codes).toEqual(["elternperson-nicht-erfasst", "selbstbezug"]);
    });
  });

  describe("Zyklen", () => {
    it("erkennt einen direkten Kreis (Kind als Elternteil der eigenen Elternperson)", () => {
      expect(
        pruefeElternKindBeziehung(beziehung(201, KIND, VATER), BESTAND),
      ).toEqual([
        { code: "zyklus", meldung: MELDUNG_ZYKLUS, personIds: [VATER, KIND] },
      ]);
    });

    it("erkennt einen Kreis über mehrere Generationen und nennt die Abstammungslinie", () => {
      expect(
        pruefeElternKindBeziehung(beziehung(201, ENKEL, GROSSMUTTER), BESTAND),
      ).toEqual([
        {
          code: "zyklus",
          meldung: MELDUNG_ZYKLUS,
          personIds: [GROSSMUTTER, VATER, KIND, ENKEL],
        },
      ]);
    });

    it.each(ELTERN_KIND_TYPEN)(
      "erkennt Kreise auch über Beziehungen vom Typ „%s“",
      (typ) => {
        const bestand = {
          personIds: ERFASST,
          elternKindBeziehungen: LINIE.map((b) => ({ ...b, typ })),
        };

        const verstoesse = pruefeElternKindBeziehung(
          beziehung(201, ENKEL, GROSSMUTTER),
          bestand,
        );

        expect(verstoesse.map((verstoss) => verstoss.code)).toEqual(["zyklus"]);
      },
    );

    it("nennt bei mehreren Linien die kürzeste", () => {
      const bestand = {
        personIds: ERFASST,
        elternKindBeziehungen: [...LINIE, beziehung(104, GROSSMUTTER, ENKEL)],
      };

      expect(
        pruefeElternKindBeziehung(beziehung(201, ENKEL, GROSSMUTTER), bestand),
      ).toEqual([
        {
          code: "zyklus",
          meldung: MELDUNG_ZYKLUS,
          personIds: [GROSSMUTTER, ENKEL],
        },
      ]);
    });

    it("hält sich wieder treffende Abstammungslinien (Ahnenschwund) nicht für einen Kreis", () => {
      // Kind und Cousine stammen beide von der Großmutter ab und sind
      // gemeinsam Eltern des Enkels: Der Enkel ist über zwei Linien erreichbar.
      const bestand = {
        personIds: ERFASST,
        elternKindBeziehungen: [
          ...LINIE,
          beziehung(104, GROSSMUTTER, TANTE),
          beziehung(105, TANTE, COUSINE),
          beziehung(106, COUSINE, ENKEL),
        ],
      };

      expect(
        pruefeElternKindBeziehung(
          beziehung(201, URGROSSVATER, GROSSMUTTER),
          bestand,
        ),
      ).toEqual([]);
    });

    it("prüft beim Ändern gegen den neuen statt den bisherigen Stand derselben Beziehung", () => {
      // Beziehung 102 (Vater → Kind) wird korrigiert zu Kind → Vater.
      const korrigiert = beziehung(102, KIND, VATER);

      expect(pruefeElternKindBeziehung(korrigiert, BESTAND)).toEqual([]);
    });

    it("lässt die übergebenen Beziehungen unverändert", () => {
      // LINIE ist eingefroren: Ein Anhängen oder Entfernen würde werfen.
      const vorher = JSON.stringify(LINIE);

      pruefeElternKindBeziehung(beziehung(201, ENKEL, GROSSMUTTER), BESTAND);

      expect(JSON.stringify(LINIE)).toBe(vorher);
    });
  });

  describe("keine leeren Elternbeziehungen", () => {
    it("lehnt eine Beziehung ohne erfasste Elternperson ab", () => {
      expect(
        pruefeElternKindBeziehung(beziehung(201, NICHT_ERFASST, KIND), BESTAND),
      ).toEqual([
        {
          code: "elternperson-nicht-erfasst",
          meldung:
            "Die Elternperson ist nicht erfasst. Eine Eltern-Kind-Beziehung ist nur mit einer konkreten Elternperson möglich; ist sie unbekannt, wird keine Beziehung angelegt.",
          personIds: [NICHT_ERFASST],
        },
      ]);
    });

    it("lehnt eine Beziehung ohne erfasste Kindperson ab", () => {
      expect(
        pruefeElternKindBeziehung(beziehung(201, KIND, NICHT_ERFASST), BESTAND),
      ).toEqual([
        {
          code: "kindperson-nicht-erfasst",
          meldung: "Die Kindperson ist nicht erfasst.",
          personIds: [NICHT_ERFASST],
        },
      ]);
    });

    it("meldet alle Verstöße zugleich", () => {
      const bestand = {
        personIds: new Set<PersonId>(),
        elternKindBeziehungen: LINIE,
      };

      const codes = pruefeElternKindBeziehung(
        beziehung(201, KIND, VATER),
        bestand,
      ).map((verstoss) => verstoss.code);

      expect(codes).toEqual([
        "elternperson-nicht-erfasst",
        "kindperson-nicht-erfasst",
        "zyklus",
      ]);
    });
  });
});

describe("pruefePartnerschaft", () => {
  function partnerschaft(a: PersonId, b: PersonId): Partnerschaft {
    return {
      id: partnerschaftIdSchema().parse(uuid(201)),
      personIds: [a, b],
      art: "Ehe",
      status: "bestehend",
    };
  }
  const bestand = { personIds: ERFASST };

  it("akzeptiert zwei verschiedene erfasste Personen", () => {
    expect(
      pruefePartnerschaft(partnerschaft(VATER, NACHBARIN), bestand),
    ).toEqual([]);
  });

  it("lehnt eine Partnerschaft einer Person mit sich selbst ab", () => {
    expect(pruefePartnerschaft(partnerschaft(VATER, VATER), bestand)).toEqual([
      {
        code: "partnerschaft-gleiche-person",
        meldung: "Eine Partnerschaft braucht zwei verschiedene Personen.",
        personIds: [VATER],
      },
    ]);
  });

  it.each([
    ["erste", [NICHT_ERFASST, VATER]],
    ["zweite", [VATER, NICHT_ERFASST]],
  ] as const)("lehnt eine nicht erfasste %s Person ab", (_position, [a, b]) => {
    expect(pruefePartnerschaft(partnerschaft(a, b), bestand)).toEqual([
      {
        code: "partnerschaft-person-nicht-erfasst",
        meldung:
          "Eine an der Partnerschaft beteiligte Person ist nicht erfasst.",
        personIds: [NICHT_ERFASST],
      },
    ]);
  });

  it("meldet eine nicht erfasste Person, die doppelt angegeben ist, nur einmal", () => {
    const codes = pruefePartnerschaft(
      partnerschaft(NICHT_ERFASST, NICHT_ERFASST),
      bestand,
    ).map((verstoss) => verstoss.code);

    expect(codes).toEqual([
      "partnerschaft-person-nicht-erfasst",
      "partnerschaft-gleiche-person",
    ]);
  });
});
