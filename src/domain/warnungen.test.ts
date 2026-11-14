import { describe, expect, it } from "vitest";

import {
  type ElternKindBeziehung,
  elternKindBeziehungIdSchema,
} from "./eltern-kind-beziehung";
import {
  type Lebensereignis,
  lebensereignisIdSchema,
  type LebensereignisTyp,
} from "./lebensereignis";
import {
  type Partnerschaft,
  partnerschaftIdSchema,
  type PartnerschaftStatus,
} from "./partnerschaft";
import {
  erstellePerson,
  type LebendStatus,
  type Person,
  type PersonId,
  personIdSchema,
} from "./person";
import type { Teildatum } from "./teildatum";
import {
  normalisiereName,
  type PersonPruefbestand,
  warnungenZurPartnerschaft,
  warnungenZurPerson,
} from "./warnungen";

const uuid = (nummer: number) =>
  `00000000-0000-4000-8000-${String(nummer).padStart(12, "0")}`;
const personId = (nummer: number): PersonId =>
  personIdSchema().parse(uuid(nummer));

function elternteil(
  nummer: number,
  elternteilId: PersonId,
  kindId: PersonId,
): ElternKindBeziehung {
  return {
    id: elternKindBeziehungIdSchema().parse(uuid(nummer)),
    elternteilId,
    kindId,
    typ: "biologisch",
  };
}

const JUNI_1950: Teildatum = { praezision: "monat", jahr: 1950, monat: 6 };

const ERIKA = erstellePerson(personId(1), {
  vorname: "Erika",
  nachname: "Musterfrau",
  geburtsdatum: JUNI_1950,
});
const MAX = erstellePerson(personId(2), {
  vorname: "Max",
  nachname: "Mustermann",
  geburtsdatum: { praezision: "jahr", jahr: 1948 },
});
const MUTTER = personId(3);
const VATER = personId(4);

/** Eine neu erfasste Person mit Erikas Angaben, abweichend wie angegeben. */
function neueErika(abweichend: Partial<Person> = {}): Person {
  return { ...ERIKA, id: personId(10), ...abweichend };
}

const BESTAND: PersonPruefbestand = Object.freeze({
  personen: Object.freeze([ERIKA, MAX]),
  elternKindBeziehungen: Object.freeze([]),
});
const LEERER_BESTAND: PersonPruefbestand = {
  personen: [],
  elternKindBeziehungen: [],
};

const MELDUNG_DUPLIKAT_ERIKA =
  "Möglicherweise doppelt erfasst: „Erika Musterfrau“ (geboren Juni 1950) hat denselben Vor- und Nachnamen und ein überlappendes Geburtsdatum. Bitte prüfen; es wird nichts automatisch zusammengeführt.";

describe("warnungenZurPerson – Lebend-Kennzeichen „ja“ trotz Sterbedatum", () => {
  it.each<[string, Teildatum]>([
    ["1990", { praezision: "jahr", jahr: 1990 }],
    ["März 1990", { praezision: "monat", jahr: 1990, monat: 3 }],
    ["3. März 1990", { praezision: "tag", jahr: 1990, monat: 3, tag: 3 }],
  ])("warnt bei einem Sterbedatum „%s“", (anzeige, sterbedatum) => {
    const person = { ...ERIKA, lebend: "ja" as const, sterbedatum };

    expect(warnungenZurPerson(person, LEERER_BESTAND)).toEqual([
      {
        code: "lebend-trotz-sterbedatum",
        meldung: `Das Lebend-Kennzeichen steht auf „ja“, obwohl ein Sterbedatum (${anzeige}) erfasst ist. Bitte prüfen; das Kennzeichen wird nicht automatisch geändert.`,
        personId: ERIKA.id,
      },
    ]);
  });

  it("warnt nicht, solange das Sterbedatum unbekannt ist", () => {
    const person = { ...ERIKA, lebend: "ja" as const };

    expect(warnungenZurPerson(person, LEERER_BESTAND)).toEqual([]);
  });

  it.each<LebendStatus>(["nein", "unbekannt"])(
    "warnt nicht beim Lebend-Kennzeichen „%s“",
    (lebend) => {
      const person: Person = {
        ...ERIKA,
        lebend,
        sterbedatum: { praezision: "jahr", jahr: 1990 },
      };

      expect(warnungenZurPerson(person, LEERER_BESTAND)).toEqual([]);
    },
  );
});

describe("warnungenZurPerson – mögliche Doppelerfassung", () => {
  it("warnt bei gleichem Namen und gleichem Geburtsdatum und führt nichts zusammen", () => {
    const neu = neueErika();

    expect(warnungenZurPerson(neu, BESTAND)).toEqual([
      {
        code: "moegliches-duplikat",
        meldung: MELDUNG_DUPLIKAT_ERIKA,
        personIds: [neu.id, ERIKA.id],
        gemeinsameElternIds: [],
      },
    ]);
    expect(BESTAND.personen).toEqual([ERIKA, MAX]);
  });

  it.each<[string, Teildatum]>([
    ["1950", { praezision: "jahr", jahr: 1950 }],
    ["3. Juni 1950", { praezision: "tag", jahr: 1950, monat: 6, tag: 3 }],
  ])(
    "warnt bei überlappender Geburtsangabe unterschiedlicher Präzision („%s“)",
    (_anzeige, geburtsdatum) => {
      const warnungen = warnungenZurPerson(
        neueErika({ geburtsdatum }),
        BESTAND,
      );

      expect(warnungen.map((warnung) => warnung.code)).toEqual([
        "moegliches-duplikat",
      ]);
    },
  );

  it.each<[string, Partial<Person>]>([
    [
      "einem anderen Geburtsjahr",
      { geburtsdatum: { praezision: "jahr", jahr: 1951 } },
    ],
    [
      "einem anderen Geburtsmonat",
      { geburtsdatum: { praezision: "monat", jahr: 1950, monat: 7 } },
    ],
    [
      "einem unbekannten Geburtsdatum",
      { geburtsdatum: { praezision: "unbekannt" } },
    ],
    ["einem anderen Vornamen", { vorname: "Erik" }],
    ["einem anderen Nachnamen", { nachname: "Mustermann" }],
    ["fehlendem Vornamen", { vorname: null }],
    ["fehlendem Nachnamen", { nachname: null }],
  ])("warnt nicht bei %s", (_fall, abweichend) => {
    expect(warnungenZurPerson(neueErika(abweichend), BESTAND)).toEqual([]);
  });

  it("warnt nicht, wenn die bereits erfasste Person kein Geburtsdatum hat", () => {
    const bestand = {
      personen: [
        { ...ERIKA, geburtsdatum: { praezision: "unbekannt" as const } },
      ],
      elternKindBeziehungen: [],
    };

    expect(warnungenZurPerson(neueErika(), bestand)).toEqual([]);
  });

  it("vergleicht nur den Nachnamen, nicht den Geburtsnamen", () => {
    const verheiratet = neueErika({
      nachname: "Beispiel",
      geburtsname: "Musterfrau",
    });

    expect(warnungenZurPerson(verheiratet, BESTAND)).toEqual([]);
  });

  it.each<[string, Partial<Person>]>([
    ["Groß- und Kleinschreibung", { vorname: "ERIKA", nachname: "musterfrau" }],
    ["Leerraum", { vorname: "  Erika ", nachname: "Musterfrau\t" }],
  ])("erkennt gleiche Namen trotz %s", (_fall, abweichend) => {
    const warnungen = warnungenZurPerson(neueErika(abweichend), BESTAND);

    expect(warnungen.map((warnung) => warnung.code)).toEqual([
      "moegliches-duplikat",
    ]);
  });

  describe("Umlaute", () => {
    const JUERGEN = erstellePerson(personId(20), {
      vorname: "Jürgen",
      nachname: "Müller",
      geburtsdatum: JUNI_1950,
    });
    const bestand = { personen: [JUERGEN], elternKindBeziehungen: [] };

    it("erkennt zusammengesetzte und zerlegte Unicode-Schreibweise als gleich", () => {
      const zerlegt = erstellePerson(personId(21), {
        vorname: "Jürgen",
        nachname: "Müller",
        geburtsdatum: JUNI_1950,
      });

      expect(warnungenZurPerson(zerlegt, bestand)).toEqual([
        expect.objectContaining({ personIds: [zerlegt.id, JUERGEN.id] }),
      ]);
    });

    it("hält ausgeschriebene Umlaute für einen anderen Namen (offene Fachentscheidung)", () => {
      const ausgeschrieben = erstellePerson(personId(22), {
        vorname: "Juergen",
        nachname: "Mueller",
        geburtsdatum: JUNI_1950,
      });

      expect(warnungenZurPerson(ausgeschrieben, bestand)).toEqual([]);
    });
  });

  it("überspringt die geprüfte Person selbst (Bearbeiten)", () => {
    expect(warnungenZurPerson(ERIKA, BESTAND)).toEqual([]);
  });

  it("meldet jede mögliche Doppelerfassung einzeln in der Reihenfolge des Bestands", () => {
    const zweiteErika = neueErika({ id: personId(11) });
    const bestand = {
      personen: [ERIKA, MAX, zweiteErika],
      elternKindBeziehungen: [],
    };

    const warnungen = warnungenZurPerson(neueErika(), bestand);

    expect(warnungen).toEqual([
      expect.objectContaining({ personIds: [personId(10), ERIKA.id] }),
      expect.objectContaining({ personIds: [personId(10), zweiteErika.id] }),
    ]);
  });

  it("verstärkt den Verdacht bei einer gemeinsamen Elternperson", () => {
    const neu = neueErika();
    const bestand = {
      personen: [ERIKA],
      elternKindBeziehungen: [
        elternteil(101, MUTTER, ERIKA.id),
        elternteil(102, VATER, ERIKA.id),
        elternteil(103, MUTTER, neu.id),
      ],
    };

    expect(warnungenZurPerson(neu, bestand)).toEqual([
      {
        code: "moegliches-duplikat",
        meldung:
          "Möglicherweise doppelt erfasst: „Erika Musterfrau“ (geboren Juni 1950) hat denselben Vor- und Nachnamen und ein überlappendes Geburtsdatum. Beide haben eine gemeinsame Elternperson; das verstärkt den Verdacht. Bitte prüfen; es wird nichts automatisch zusammengeführt.",
        personIds: [neu.id, ERIKA.id],
        gemeinsameElternIds: [MUTTER],
      },
    ]);
  });

  it("nennt mehrere gemeinsame Elternpersonen", () => {
    const neu = neueErika();
    const bestand = {
      personen: [ERIKA],
      elternKindBeziehungen: [
        elternteil(101, MUTTER, ERIKA.id),
        elternteil(102, VATER, ERIKA.id),
        elternteil(103, VATER, neu.id),
        elternteil(104, MUTTER, neu.id),
      ],
    };

    const [warnung] = warnungenZurPerson(neu, bestand);

    expect(warnung).toMatchObject({
      code: "moegliches-duplikat",
      gemeinsameElternIds: [MUTTER, VATER],
    });
    expect(warnung?.meldung).toContain(
      "Beide haben 2 gemeinsame Elternpersonen; das verstärkt den Verdacht.",
    );
  });

  it("löst allein wegen gemeinsamer Eltern keine Warnung aus", () => {
    const geschwister = erstellePerson(personId(12), {
      vorname: "Max",
      nachname: "Musterfrau",
      geburtsdatum: JUNI_1950,
    });
    const bestand = {
      personen: [ERIKA],
      elternKindBeziehungen: [
        elternteil(101, MUTTER, ERIKA.id),
        elternteil(102, MUTTER, geschwister.id),
      ],
    };

    expect(warnungenZurPerson(geschwister, bestand)).toEqual([]);
  });

  it("liefert Lebend- und Duplikat-Warnung gemeinsam", () => {
    const neu = neueErika({
      lebend: "ja",
      sterbedatum: { praezision: "jahr", jahr: 1990 },
    });

    expect(
      warnungenZurPerson(neu, BESTAND).map((warnung) => warnung.code),
    ).toEqual(["lebend-trotz-sterbedatum", "moegliches-duplikat"]);
  });
});

describe("normalisiereName", () => {
  it.each([
    ["  Anna   Maria ", "anna maria"],
    ["ERIKA", "erika"],
    ["Müller", "müller"],
    ["Anna Maria", "anna maria"],
    ["Müller-Lüdenscheidt", "müller-lüdenscheidt"],
    ["Strasse", "strasse"],
  ])("normalisiert „%s“ zu „%s“", (name, erwartet) => {
    expect(normalisiereName(name)).toBe(erwartet);
  });
});

describe("warnungenZurPartnerschaft – Status im Widerspruch zu Ereignissen", () => {
  const PARTNERSCHAFT_ID = partnerschaftIdSchema().parse(uuid(201));
  const WIEDERHEIRAT_ID = partnerschaftIdSchema().parse(uuid(202));

  function partnerschaft(
    status: PartnerschaftStatus,
    id = PARTNERSCHAFT_ID,
  ): Partnerschaft {
    return { id, personIds: [ERIKA.id, MAX.id], art: "Ehe", status };
  }

  function ereignis(
    nummer: number,
    typ: LebensereignisTyp,
    datum: Teildatum,
    partnerschaftId = PARTNERSCHAFT_ID,
  ): Lebensereignis {
    return {
      id: lebensereignisIdSchema().parse(uuid(nummer)),
      typ,
      partnerschaftId,
      datum,
    };
  }

  const HEIRAT = ereignis(301, "Heirat", { praezision: "jahr", jahr: 1970 });
  const SCHEIDUNG = ereignis(302, "Scheidung", {
    praezision: "monat",
    jahr: 1980,
    monat: 3,
  });

  it("warnt bei Status „bestehend“ trotz Scheidung", () => {
    expect(
      warnungenZurPartnerschaft(partnerschaft("bestehend"), [
        HEIRAT,
        SCHEIDUNG,
      ]),
    ).toEqual([
      {
        code: "partnerschaftsstatus-widerspricht-ereignis",
        meldung:
          "Der Status „bestehend“ widerspricht dem erfassten Ereignis Scheidung (März 1980). Bitte prüfen; der Status wird nicht automatisch geändert.",
        partnerschaftId: PARTNERSCHAFT_ID,
        ereignisIds: [SCHEIDUNG.id],
      },
    ]);
  });

  it("nennt alle widersprechenden Ereignisse, auch ohne bekanntes Datum", () => {
    const zweiteScheidung = ereignis(303, "Scheidung", {
      praezision: "unbekannt",
    });

    expect(
      warnungenZurPartnerschaft(partnerschaft("bestehend"), [
        SCHEIDUNG,
        zweiteScheidung,
      ]),
    ).toEqual([
      expect.objectContaining({
        meldung:
          "Der Status „bestehend“ widerspricht den erfassten Ereignissen Scheidung (März 1980) und Scheidung (Datum unbekannt). Bitte prüfen; der Status wird nicht automatisch geändert.",
        ereignisIds: [SCHEIDUNG.id, zweiteScheidung.id],
      }),
    ]);
  });

  it("warnt nicht ohne widersprechendes Ereignis", () => {
    expect(
      warnungenZurPartnerschaft(partnerschaft("bestehend"), [HEIRAT]),
    ).toEqual([]);
  });

  it.each<PartnerschaftStatus>(["beendet", "unbekannt"])(
    "warnt nicht beim Status „%s“ mit Scheidung",
    (status) => {
      expect(
        warnungenZurPartnerschaft(partnerschaft(status), [HEIRAT, SCHEIDUNG]),
      ).toEqual([]);
    },
  );

  it("berücksichtigt nur Ereignisse dieser Partnerschaft (Wiederheirat)", () => {
    const wiederheirat = ereignis(
      304,
      "Heirat",
      { praezision: "jahr", jahr: 1985 },
      WIEDERHEIRAT_ID,
    );

    expect(
      warnungenZurPartnerschaft(partnerschaft("bestehend", WIEDERHEIRAT_ID), [
        HEIRAT,
        SCHEIDUNG,
        wiederheirat,
      ]),
    ).toEqual([]);
  });

  it("warnt bei einer Trennung nicht (offene Fachentscheidung, docs/OFFENE_PUNKTE.md)", () => {
    const trennung = ereignis(305, "Trennung", {
      praezision: "jahr",
      jahr: 1979,
    });

    expect(
      warnungenZurPartnerschaft(partnerschaft("bestehend"), [HEIRAT, trennung]),
    ).toEqual([]);
  });
});
