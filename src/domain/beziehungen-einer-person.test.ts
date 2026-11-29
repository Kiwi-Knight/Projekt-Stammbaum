import { describe, expect, it } from "vitest";

import {
  type Beziehungsbestand,
  ordneBeziehungen,
} from "./beziehungen-einer-person";
import {
  type ElternKindBeziehung,
  elternKindBeziehungIdSchema,
  type ElternKindTyp,
} from "./eltern-kind-beziehung";
import {
  type Lebensereignis,
  lebensereignisIdSchema,
  type LebensereignisTyp,
} from "./lebensereignis";
import {
  erstellePartnerschaft,
  type Partnerschaft,
  partnerschaftIdSchema,
} from "./partnerschaft";
import { erstellePerson, type Person, personIdSchema } from "./person";
import type { Teildatum } from "./teildatum";

// Alle Daten sind erfunden.

const uuid = (nummer: number) =>
  `00000000-0000-4000-8000-${String(nummer).padStart(12, "0")}`;

const person = (nummer: number, vorname: string): Person =>
  erstellePerson(personIdSchema().parse(uuid(nummer)), { vorname });

function beziehung(
  nummer: number,
  elternteil: Person,
  kind: Person,
  typ: ElternKindTyp = "biologisch",
): ElternKindBeziehung {
  return {
    id: elternKindBeziehungIdSchema().parse(uuid(100 + nummer)),
    elternteilId: elternteil.id,
    kindId: kind.id,
    typ,
  };
}

function partnerschaft(
  nummer: number,
  erste: Person,
  zweite: Person,
): Partnerschaft {
  return erstellePartnerschaft(
    partnerschaftIdSchema().parse(uuid(200 + nummer)),
    { personIds: [erste.id, zweite.id], art: "Ehe" },
  );
}

function ereignis(
  nummer: number,
  zu: Partnerschaft,
  typ: LebensereignisTyp,
  datum: Teildatum,
): Lebensereignis {
  return {
    id: lebensereignisIdSchema().parse(uuid(300 + nummer)),
    typ,
    partnerschaftId: zu.id,
    datum,
  };
}

const jahr = (wert: number): Teildatum => ({ praezision: "jahr", jahr: wert });
const UNBEKANNT: Teildatum = { praezision: "unbekannt" };

const PAULA = person(1, "Paula");
const LIESE = person(2, "Liese");
const HANS = person(3, "Hans");
const GRETE = person(4, "Grete");
const TIM = person(5, "Tim");
const OTTO = person(6, "Otto");
const KLARA = person(7, "Klara");

const LEER: Beziehungsbestand = {
  personen: [],
  elternKindBeziehungen: [],
  partnerschaften: [],
  lebensereignisse: [],
};

describe("ordneBeziehungen", () => {
  it("trennt Eltern und Kinder; die Eltern bleiben in Erfassungsreihenfolge", () => {
    const liese = beziehung(1, LIESE, PAULA);
    const zuTim = beziehung(2, PAULA, TIM, "adoptiert");
    const hans = beziehung(3, HANS, PAULA, "adoptiert");
    const grete = beziehung(4, GRETE, PAULA, "sozial");
    const fremd = beziehung(5, OTTO, KLARA);

    const ergebnis = ordneBeziehungen(PAULA.id, {
      ...LEER,
      personen: [PAULA, LIESE, HANS, GRETE, TIM, OTTO, KLARA],
      elternKindBeziehungen: [liese, zuTim, hans, grete, fremd],
    });

    // Auch mehr als zwei Elternbeziehungen gehen nicht verloren.
    expect(ergebnis.eltern).toStrictEqual([liese, hans, grete]);
    expect(ergebnis.kinder).toStrictEqual([zuTim]);
    expect(ergebnis.personen).toStrictEqual([LIESE, HANS, GRETE, TIM]);
  });

  it("ordnet die Kinder in Geburtsfolge, Kinder mit unbekanntem Geburtsdatum am Ende in Erfassungsreihenfolge", () => {
    const geboren = (nummer: number, vorname: string, datum: Teildatum) =>
      erstellePerson(personIdSchema().parse(uuid(nummer)), {
        vorname,
        geburtsdatum: datum,
      });
    const jahr1985 = geboren(11, "Jahr 1985", jahr(1985));
    const unbekannt = geboren(12, "Unbekannt", UNBEKANNT);
    const juni1980 = geboren(13, "Juni 1980", {
      praezision: "monat",
      jahr: 1980,
      monat: 6,
    });
    const jahr1980 = geboren(14, "Jahr 1980", jahr(1980));
    const auchUnbekannt = geboren(15, "Auch unbekannt", UNBEKANNT);
    const zu1985 = beziehung(1, PAULA, jahr1985);
    const zuUnbekannt = beziehung(2, PAULA, unbekannt, "adoptiert");
    const zuJuni1980 = beziehung(3, PAULA, juni1980);
    const zuJahr1980 = beziehung(4, PAULA, jahr1980, "sozial");
    const zuAuchUnbekannt = beziehung(5, PAULA, auchUnbekannt);
    // Ohne erfasste Person gilt das Geburtsdatum als unbekannt.
    const zuFehlender = beziehung(6, PAULA, KLARA);

    const { kinder } = ordneBeziehungen(PAULA.id, {
      ...LEER,
      personen: [PAULA, jahr1985, unbekannt, juni1980, jahr1980, auchUnbekannt],
      elternKindBeziehungen: [
        zu1985,
        zuUnbekannt,
        zuJuni1980,
        zuJahr1980,
        zuAuchUnbekannt,
        zuFehlender,
      ],
    });

    // „1980“ beginnt vor „Juni 1980“ (DOMAIN_MODEL, „Sortierung gemischter
    // Präzision“); unbekannte Daten behaupten keine Reihenfolge.
    expect(kinder).toStrictEqual([
      zuJahr1980,
      zuJuni1980,
      zu1985,
      zuUnbekannt,
      zuAuchUnbekannt,
      zuFehlender,
    ]);
  });

  it("ordnet Partnerschaften nach ihrem frühesten datierten Ereignis, solche ohne Datum ans Ende", () => {
    const ohneEreignis = partnerschaft(1, PAULA, OTTO);
    const wiederheirat = partnerschaft(2, HANS, PAULA);
    const ersteEhe = partnerschaft(3, PAULA, HANS);
    const undatiert = partnerschaft(4, PAULA, TIM);
    const fremd = partnerschaft(5, OTTO, KLARA);
    const heirat1957 = ereignis(1, wiederheirat, "Heirat", jahr(1957));
    const scheidung = ereignis(2, ersteEhe, "Scheidung", {
      praezision: "tag",
      jahr: 1955,
      monat: 6,
      tag: 15,
    });
    const heirat1948 = ereignis(3, ersteEhe, "Heirat", jahr(1948));
    const ohneDatum = ereignis(4, undatiert, "Heirat", UNBEKANNT);
    const fremdesEreignis = ereignis(5, fremd, "Heirat", jahr(1900));

    const ergebnis = ordneBeziehungen(PAULA.id, {
      ...LEER,
      personen: [PAULA, HANS, TIM, OTTO, KLARA],
      partnerschaften: [ohneEreignis, wiederheirat, ersteEhe, undatiert, fremd],
      lebensereignisse: [
        heirat1957,
        scheidung,
        heirat1948,
        ohneDatum,
        fremdesEreignis,
      ],
    });

    expect(ergebnis.partnerschaften).toStrictEqual([
      // Die Ereignisse stehen nach Datum, nicht in Erfassungsreihenfolge.
      { partnerschaft: ersteEhe, lebensereignisse: [heirat1948, scheidung] },
      { partnerschaft: wiederheirat, lebensereignisse: [heirat1957] },
      // Ohne datiertes Ereignis: am Ende, in Erfassungsreihenfolge.
      { partnerschaft: ohneEreignis, lebensereignisse: [] },
      { partnerschaft: undatiert, lebensereignisse: [ohneDatum] },
    ]);
    expect(ergebnis.personen).toStrictEqual([HANS, TIM, OTTO]);
  });

  it("behauptet bei überlappenden und unbekannten Daten keine Reihenfolge", () => {
    const ehe = partnerschaft(1, PAULA, HANS);
    const unbekannt = ereignis(1, ehe, "Trennung", UNBEKANNT);
    const juni1920 = ereignis(2, ehe, "Heirat", {
      praezision: "monat",
      jahr: 1920,
      monat: 6,
    });
    const jahr1920 = ereignis(3, ehe, "Scheidung", jahr(1920));
    const auchUnbekannt = ereignis(4, ehe, "Scheidung", UNBEKANNT);

    const { partnerschaften } = ordneBeziehungen(PAULA.id, {
      ...LEER,
      partnerschaften: [ehe],
      lebensereignisse: [unbekannt, juni1920, jahr1920, auchUnbekannt],
    });

    // Nach dem frühestmöglichen Tag, wie überall (DOMAIN_MODEL, „Sortierung
    // gemischter Präzision“); unbekannte Daten am Ende in Erfassungsreihenfolge.
    expect(partnerschaften).toStrictEqual([
      {
        partnerschaft: ehe,
        lebensereignisse: [jahr1920, juni1920, unbekannt, auchUnbekannt],
      },
    ]);
  });

  it("liefert für eine Person ohne Beziehungen leere Listen", () => {
    expect(
      ordneBeziehungen(KLARA.id, {
        ...LEER,
        personen: [PAULA, KLARA],
        elternKindBeziehungen: [beziehung(1, LIESE, PAULA)],
        partnerschaften: [partnerschaft(1, PAULA, HANS)],
      }),
    ).toStrictEqual({
      eltern: [],
      kinder: [],
      partnerschaften: [],
      personen: [],
    });
  });
});
