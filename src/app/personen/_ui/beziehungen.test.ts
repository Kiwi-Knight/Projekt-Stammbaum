import { describe, expect, it } from "vitest";

import type { BeziehungenEinerPerson } from "@/domain/beziehungen-einer-person";
import {
  type ElternKindBeziehung,
  elternKindBeziehungIdSchema,
  type ElternKindTyp,
} from "@/domain/eltern-kind-beziehung";
import {
  type Lebensereignis,
  lebensereignisIdSchema,
} from "@/domain/lebensereignis";
import {
  erstellePartnerschaft,
  type Partnerschaft,
  partnerschaftIdSchema,
} from "@/domain/partnerschaft";
import { erstellePerson, type Person, personIdSchema } from "@/domain/person";
import type { Validierungsfehler } from "@/domain/validierung";

import {
  aufzaehlung,
  beziehungenZurAnzeige,
  beziehungsfeldZu,
  elternKindAenderung,
  ereignisangaben,
  ereigniswerteAus,
  kreislinie,
  LEERE_EREIGNISWERTE,
  linientext,
  neueElternKindBeziehung,
  neuePartnerschaft,
  partnerschaftAenderung,
} from "./beziehungen";

// Alle Daten sind erfunden.

const uuid = (nummer: number) =>
  `00000000-0000-4000-8000-${String(nummer).padStart(12, "0")}`;

const PAULA = erstellePerson(personIdSchema().parse(uuid(1)), {
  vorname: "Paula",
  nachname: "Beispiel",
});
const LIESE = erstellePerson(personIdSchema().parse(uuid(2)), {
  vorname: "Liese",
  nachname: "Beispiel",
  geburtsdatum: { praezision: "jahr", jahr: 1925 },
});
const HANS: Person = {
  ...erstellePerson(personIdSchema().parse(uuid(3)), { vorname: "Hans" }),
  archiviert: true,
};
const GRETE = erstellePerson(personIdSchema().parse(uuid(4)), {
  vorname: "Grete",
  geburtsname: "Muster",
});
const TIM = erstellePerson(personIdSchema().parse(uuid(5)), {
  vorname: "Tim",
});

function beziehung(
  nummer: number,
  elternteil: Person,
  kind: Person,
  typ: ElternKindTyp,
): ElternKindBeziehung {
  return {
    id: elternKindBeziehungIdSchema().parse(uuid(100 + nummer)),
    elternteilId: elternteil.id,
    kindId: kind.id,
    typ,
  };
}

const EHE: Partnerschaft = erstellePartnerschaft(
  partnerschaftIdSchema().parse(uuid(200)),
  { personIds: [HANS.id, PAULA.id], art: "Ehe", status: "beendet" },
);
const HEIRAT: Lebensereignis = {
  id: lebensereignisIdSchema().parse(uuid(300)),
  typ: "Heirat",
  partnerschaftId: EHE.id,
  datum: { praezision: "monat", jahr: 1950, monat: 6 },
};

/** Paula mit drei Elternbeziehungen wie im Beispielstammbaum. */
const BEZIEHUNGEN: BeziehungenEinerPerson = {
  eltern: [
    beziehung(1, LIESE, PAULA, "biologisch"),
    beziehung(2, HANS, PAULA, "adoptiert"),
    beziehung(3, GRETE, PAULA, "unbekannt"),
  ],
  kinder: [beziehung(4, PAULA, TIM, "sozial")],
  partnerschaften: [{ partnerschaft: EHE, lebensereignisse: [HEIRAT] }],
  personen: [LIESE, HANS, GRETE, TIM],
};

describe("beziehungenZurAnzeige", () => {
  const anzeige = beziehungenZurAnzeige(PAULA.id, BEZIEHUNGEN);

  it("zeigt alle Elternbeziehungen, auch mehr als zwei, mit Anzeigenamen und Typ", () => {
    expect(
      anzeige.eltern.map(({ person, typ }) => [person.name, typ]),
    ).toStrictEqual([
      ["Liese Beispiel", "biologisch"],
      ["Hans N. N.", "adoptiert"],
      ["Grete, geb. Muster", "Art der Beziehung unbekannt"],
    ]);
    expect(anzeige.elternplatzFrei).toBe(false);
    expect(anzeige.elternhinweis).toBe(
      "Erfasst sind 3 Elternbeziehungen. Die Oberfläche bietet im MVP zwei Elternplätze; alle Beziehungen bleiben sichtbar und lassen sich ändern oder entfernen.",
    );
  });

  it("nennt Lebensdaten und archivierte Personen", () => {
    expect(anzeige.eltern[0]?.person).toStrictEqual({
      id: LIESE.id,
      name: "Liese Beispiel",
      lebensdaten: "* 1925",
      archiviert: false,
    });
    expect(anzeige.eltern[1]?.person.archiviert).toBe(true);
  });

  it("zeigt Kinder und Partnerschaften aus Sicht der Person", () => {
    expect(anzeige.kinder.map(({ person, typ }) => [person.name, typ])).toEqual(
      [["Tim N. N.", "sozial"]],
    );
    expect(anzeige.partnerschaften).toStrictEqual([
      {
        partnerschaft: EHE,
        person: {
          id: HANS.id,
          name: "Hans N. N.",
          lebensdaten: "",
          archiviert: true,
        },
        art: "Ehe",
        status: "beendet",
        ereignisse: [{ ereignis: HEIRAT, text: "Heirat (Juni 1950)" }],
      },
    ]);
  });

  it("bietet Elternplätze an, solange weniger als zwei Elternbeziehungen erfasst sind", () => {
    const mitEinem = beziehungenZurAnzeige(PAULA.id, {
      ...BEZIEHUNGEN,
      eltern: BEZIEHUNGEN.eltern.slice(0, 1),
    });
    const mitZweien = beziehungenZurAnzeige(PAULA.id, {
      ...BEZIEHUNGEN,
      eltern: BEZIEHUNGEN.eltern.slice(0, 2),
    });

    expect([mitEinem.elternplatzFrei, mitEinem.elternhinweis]).toStrictEqual([
      true,
      undefined,
    ]);
    expect([mitZweien.elternplatzFrei, mitZweien.elternhinweis]).toStrictEqual([
      false,
      "Beide Elternplätze sind belegt; ein Elternteil lässt sich ändern oder entfernen.",
    ]);
  });

  it("nennt eine Person, die nicht mitgeliefert wurde, „unbekannte Person“", () => {
    const anzeigeOhnePersonen = beziehungenZurAnzeige(PAULA.id, {
      ...BEZIEHUNGEN,
      personen: [],
    });

    expect(anzeigeOhnePersonen.kinder[0]?.person.name).toBe(
      "unbekannte Person",
    );
  });
});

describe("Angaben der Beziehungsformulare", () => {
  const liese = beziehung(1, LIESE, PAULA, "biologisch");

  it("legt Eltern-Kind-Beziehungen von der Seite der Person aus an", () => {
    expect(
      neueElternKindBeziehung(PAULA.id, "elternteil", LIESE.id, "biologisch"),
    ).toStrictEqual({
      elternteilId: LIESE.id,
      kindId: PAULA.id,
      typ: "biologisch",
    });
    expect(
      neueElternKindBeziehung(PAULA.id, "kind", TIM.id, "unbekannt"),
    ).toStrictEqual({
      elternteilId: PAULA.id,
      kindId: TIM.id,
      typ: "unbekannt",
    });
  });

  it("ändert nur, was sich geändert hat; die Person der Seite bleibt", () => {
    expect(
      elternKindAenderung(liese, "elternteil", LIESE.id, "biologisch"),
    ).toStrictEqual({});
    expect(
      elternKindAenderung(liese, "elternteil", GRETE.id, "adoptiert"),
    ).toStrictEqual({ elternteilId: GRETE.id, typ: "adoptiert" });
    // Von der Seite des Elternteils aus ist das Kind die andere Person.
    expect(
      elternKindAenderung(liese, "kind", TIM.id, "biologisch"),
    ).toStrictEqual({ kindId: TIM.id });
  });

  it("legt Partnerschaften an und tauscht beim Ändern nur die andere Person aus", () => {
    expect(
      neuePartnerschaft(PAULA.id, TIM.id, "unbekannt", "unbekannt"),
    ).toStrictEqual({
      personIds: [PAULA.id, TIM.id],
      art: "unbekannt",
      status: "unbekannt",
    });
    expect(
      partnerschaftAenderung(EHE, PAULA.id, HANS.id, "Ehe", "beendet"),
    ).toStrictEqual({});
    // Paula steht an zweiter Stelle und bleibt dort.
    expect(
      partnerschaftAenderung(EHE, PAULA.id, TIM.id, "Ehe", "bestehend"),
    ).toStrictEqual({ personIds: [TIM.id, PAULA.id], status: "bestehend" });
    expect(
      partnerschaftAenderung(
        EHE,
        HANS.id,
        GRETE.id,
        "Partnerschaft",
        "beendet",
      ),
    ).toStrictEqual({ personIds: [HANS.id, GRETE.id], art: "Partnerschaft" });
  });

  it("liest das Datum eines Lebensereignisses ohne erfundene Genauigkeit", () => {
    expect(
      ereignisangaben({ typ: "Heirat", datum: "Juni 1950" }),
    ).toStrictEqual({
      ok: true,
      angaben: {
        typ: "Heirat",
        datum: { praezision: "monat", jahr: 1950, monat: 6 },
      },
    });
    // Ohne Typ geht keiner an die API; ein leeres Datum ist unbekannt.
    expect(ereignisangaben(LEERE_EREIGNISWERTE)).toStrictEqual({
      ok: true,
      angaben: { datum: { praezision: "unbekannt" } },
    });
    expect(ereignisangaben({ typ: "Heirat", datum: "um 1950" })).toMatchObject({
      ok: false,
    });
  });

  it("sendet beim Ändern eines Lebensereignisses nur geänderte Angaben", () => {
    const anfang = ereigniswerteAus(HEIRAT);

    expect(anfang).toStrictEqual({ typ: "Heirat", datum: "Juni 1950" });
    expect(ereignisangaben(anfang, anfang)).toStrictEqual({
      ok: true,
      angaben: {},
    });
    expect(
      ereignisangaben({ typ: "Scheidung", datum: "1950" }, anfang),
    ).toStrictEqual({
      ok: true,
      angaben: { typ: "Scheidung", datum: { praezision: "jahr", jahr: 1950 } },
    });
    expect(
      ereigniswerteAus({ ...HEIRAT, datum: { praezision: "unbekannt" } }).datum,
    ).toBe("");
  });

  it("ordnet Meldungen der API den Feldern zu", () => {
    expect(
      [
        "elternteilId",
        "kindId",
        "personIds.1",
        "typ",
        "datum.tag",
        "id",
        "",
      ].map(beziehungsfeldZu),
    ).toStrictEqual([
      "person",
      "person",
      "person",
      "typ",
      "datum",
      undefined,
      undefined,
    ]);
  });
});

describe("Meldungen", () => {
  const zyklus: Validierungsfehler = {
    code: "zyklus",
    meldung: "Diese Beziehung würde einen Kreis in der Abstammung erzeugen.",
    personIds: [PAULA.id, TIM.id],
  };

  it("findet die Linie eines Kreises nur bei einer verletzten Regel", () => {
    expect(
      kreislinie({
        code: "regel-verletzt",
        verstoesse: [
          { code: "selbstbezug", meldung: "…", personIds: [PAULA.id] },
          zyklus,
        ],
      }),
    ).toStrictEqual([PAULA.id, TIM.id]);
    expect(kreislinie({ code: "nicht-gefunden" })).toBeUndefined();
    expect(
      kreislinie({ code: "regel-verletzt", verstoesse: [] }),
    ).toBeUndefined();
  });

  it("nennt die Linie mit Anzeigenamen und zählt auf", () => {
    expect(linientext(["Karl", "Hans", "Jürgen"])).toBe(
      "Bestehende Abstammungslinie, jeweils Elternteil → Kind: Karl → Hans → Jürgen.",
    );
    expect(aufzaehlung(["a"])).toBe("a");
    expect(aufzaehlung(["a", "b", "c"])).toBe("a, b und c");
  });
});
