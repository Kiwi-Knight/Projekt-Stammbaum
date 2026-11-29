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
  PARTNERSCHAFT_ARTEN,
  type Partnerschaft,
  type PartnerschaftArt,
  partnerschaftIdSchema,
  type PartnerschaftStatus,
} from "./partnerschaft";
import {
  erstellePerson,
  type LebendStatus,
  type NeuePersonDaten,
  type Person,
  type PersonId,
  personIdSchema,
} from "./person";
import type { Teildatum } from "./teildatum";
import {
  normalisiereName,
  type PersonPruefbestand,
  warnungenZurElternKindBeziehung,
  warnungenZurPartnerschaft,
  warnungenZurPartnerschaftsaenderung,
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
const JAHR_1901: Teildatum = { praezision: "jahr", jahr: 1901 };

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

/** Bestand aus den angegebenen Personen, ohne Beziehungen. */
function nurPersonen(...personen: Person[]): PersonPruefbestand {
  return { personen, elternKindBeziehungen: [] };
}

const BESTAND: PersonPruefbestand = Object.freeze({
  personen: Object.freeze([ERIKA, MAX]),
  elternKindBeziehungen: Object.freeze([]),
});
const LEERER_BESTAND = nurPersonen();

const BITTE_PRUEFEN_DUPLIKAT =
  "Bitte prüfen; es wird nichts automatisch zusammengeführt.";
const MELDUNG_DUPLIKAT_ERIKA = `Möglicherweise doppelt erfasst: „Erika Musterfrau“ (geboren Juni 1950) hat denselben Vor- und Nachnamen und ein überlappendes Geburtsdatum. ${BITTE_PRUEFEN_DUPLIKAT}`;

describe("warnungenZurPerson – Lebend-Kennzeichen „ja“ trotz Angaben zum Tod", () => {
  const BITTE_PRUEFEN =
    "Bitte prüfen; das Kennzeichen wird nicht automatisch geändert.";

  it.each<[string, Teildatum]>([
    ["1990", { praezision: "jahr", jahr: 1990 }],
    ["März 1990", { praezision: "monat", jahr: 1990, monat: 3 }],
    ["3. März 1990", { praezision: "tag", jahr: 1990, monat: 3, tag: 3 }],
  ])("warnt bei einem Sterbedatum „%s“", (anzeige, sterbedatum) => {
    const person = { ...ERIKA, lebend: "ja" as const, sterbedatum };

    expect(warnungenZurPerson(person, LEERER_BESTAND)).toEqual([
      {
        code: "lebend-trotz-todesangaben",
        meldung: `Das Lebend-Kennzeichen steht auf „ja“, obwohl ein Sterbedatum (${anzeige}) erfasst ist. ${BITTE_PRUEFEN}`,
        personId: ERIKA.id,
      },
    ]);
  });

  it.each<[string, Partial<Person>, string]>([
    [
      "einem Sterbeort",
      { sterbeort: "Beispieldorf" },
      "ein Sterbeort (Beispieldorf)",
    ],
    [
      "einem Begräbnisort",
      { begraebnisort: "Musterstadt" },
      "ein Begräbnisort (Musterstadt)",
    ],
  ])("warnt bei %s auch ohne Sterbedatum", (_fall, abweichend, angabe) => {
    const person: Person = { ...ERIKA, lebend: "ja", ...abweichend };

    expect(warnungenZurPerson(person, LEERER_BESTAND)).toEqual([
      {
        code: "lebend-trotz-todesangaben",
        meldung: `Das Lebend-Kennzeichen steht auf „ja“, obwohl ${angabe} erfasst ist. ${BITTE_PRUEFEN}`,
        personId: ERIKA.id,
      },
    ]);
  });

  it("nennt alle erfassten Angaben zum Tod in einer Warnung", () => {
    const person: Person = {
      ...ERIKA,
      lebend: "ja",
      sterbedatum: { praezision: "jahr", jahr: 1990 },
      sterbeort: "Beispieldorf",
      begraebnisort: "Musterstadt",
    };

    expect(warnungenZurPerson(person, LEERER_BESTAND)).toEqual([
      expect.objectContaining({
        meldung: `Das Lebend-Kennzeichen steht auf „ja“, obwohl ein Sterbedatum (1990), ein Sterbeort (Beispieldorf) und ein Begräbnisort (Musterstadt) erfasst sind. ${BITTE_PRUEFEN}`,
      }),
    ]);
  });

  it("warnt nicht ohne Angaben zum Tod", () => {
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
        sterbeort: "Beispieldorf",
        begraebnisort: "Musterstadt",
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
      "einem unbekannten Geburtsdatum nur bei der neuen Person",
      { geburtsdatum: { praezision: "unbekannt" } },
    ],
    ["einem anderen Vornamen", { vorname: "Erik" }],
    ["einem anderen Nachnamen", { nachname: "Mustermann" }],
    ["fehlendem Vornamen", { vorname: null }],
    ["fehlendem Nach- und Geburtsnamen", { nachname: null }],
  ])("warnt nicht bei %s", (_fall, abweichend) => {
    expect(warnungenZurPerson(neueErika(abweichend), BESTAND)).toEqual([]);
  });

  it("warnt nicht, wenn nur die bereits erfasste Person kein Geburtsdatum hat", () => {
    const bestand = nurPersonen({
      ...ERIKA,
      geburtsdatum: { praezision: "unbekannt" },
    });

    expect(warnungenZurPerson(neueErika(), bestand)).toEqual([]);
  });

  it("warnt, wenn bei beiden das Geburtsdatum unbekannt ist", () => {
    const unbekannt: Teildatum = { praezision: "unbekannt" };
    const bestand = nurPersonen({ ...ERIKA, geburtsdatum: unbekannt });
    const neu = neueErika({ geburtsdatum: unbekannt });

    expect(warnungenZurPerson(neu, bestand)).toEqual([
      {
        code: "moegliches-duplikat",
        meldung: `Möglicherweise doppelt erfasst: „Erika Musterfrau“ hat denselben Vor- und Nachnamen; bei beiden ist das Geburtsdatum unbekannt. ${BITTE_PRUEFEN_DUPLIKAT}`,
        personIds: [neu.id, ERIKA.id],
        gemeinsameElternIds: [],
      },
    ]);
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

  describe("Geburtsname", () => {
    const MARIA = erstellePerson(personId(30), {
      vorname: "Maria",
      nachname: "Schmidt",
      geburtsname: "Müller",
      geburtsdatum: JAHR_1901,
    });
    const bestand = nurPersonen(MARIA);

    function neueMaria(daten: NeuePersonDaten): Person {
      return erstellePerson(personId(31), {
        vorname: "Maria",
        geburtsdatum: JAHR_1901,
        ...daten,
      });
    }

    it("erkennt eine Person, die einmal unter dem Geburtsnamen erfasst ist", () => {
      const neu = neueMaria({ nachname: "Müller" });

      expect(warnungenZurPerson(neu, bestand)).toEqual([
        {
          code: "moegliches-duplikat",
          // Die vorhandene Person erscheint unter ihrem Anzeigenamen.
          meldung: `Möglicherweise doppelt erfasst: „Maria Schmidt, geb. Müller“ (geboren 1901) hat denselben Vornamen, einen übereinstimmenden Nach- oder Geburtsnamen und ein überlappendes Geburtsdatum. ${BITTE_PRUEFEN_DUPLIKAT}`,
          personIds: [neu.id, MARIA.id],
          gemeinsameElternIds: [],
        },
      ]);
    });

    it("erkennt den Geburtsnamen der neuen Person als Nachnamen der vorhandenen", () => {
      const verheiratet = neueErika({
        nachname: "Beispiel",
        geburtsname: "Musterfrau",
      });

      expect(warnungenZurPerson(verheiratet, BESTAND)).toEqual([
        expect.objectContaining({
          meldung: `Möglicherweise doppelt erfasst: „Erika Musterfrau“ (geboren Juni 1950) hat denselben Vornamen, einen übereinstimmenden Nach- oder Geburtsnamen und ein überlappendes Geburtsdatum. ${BITTE_PRUEFEN_DUPLIKAT}`,
          personIds: [verheiratet.id, ERIKA.id],
        }),
      ]);
    });

    it.each<[string, NeuePersonDaten]>([
      [
        "gleichem Geburtsnamen bei verschiedenen Nachnamen",
        { nachname: "Weber", geburtsname: "Müller" },
      ],
      [
        "einem Geburtsnamen ohne Nachnamen",
        { nachname: null, geburtsname: "Müller" },
      ],
    ])("warnt bei %s", (_fall, daten) => {
      expect(
        warnungenZurPerson(neueMaria(daten), bestand).map(
          (warnung) => warnung.code,
        ),
      ).toEqual(["moegliches-duplikat"]);
    });

    it("warnt nicht, wenn nur der Vorname übereinstimmt", () => {
      expect(
        warnungenZurPerson(neueMaria({ nachname: "Weber" }), bestand),
      ).toEqual([]);
    });
  });

  describe("Schreibvarianten", () => {
    const JUERGEN = erstellePerson(personId(20), {
      vorname: "Jürgen",
      nachname: "Müller",
      geburtsdatum: JUNI_1950,
    });
    const bestand = nurPersonen(JUERGEN);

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

    it("erkennt ausgeschriebene Umlaute als gleich", () => {
      const ausgeschrieben = erstellePerson(personId(22), {
        vorname: "Juergen",
        nachname: "Mueller",
        geburtsdatum: JUNI_1950,
      });

      expect(warnungenZurPerson(ausgeschrieben, bestand)).toEqual([
        expect.objectContaining({
          personIds: [ausgeschrieben.id, JUERGEN.id],
        }),
      ]);
    });

    it("erkennt ß und ss, Akzente und Bindestriche als gleich", () => {
      const vorhanden = erstellePerson(personId(23), {
        vorname: "René-Pierre",
        nachname: "Strauß",
        geburtsdatum: JUNI_1950,
      });
      const neu = erstellePerson(personId(24), {
        vorname: "Rene Pierre",
        nachname: "Strauss",
        geburtsdatum: JUNI_1950,
      });

      expect(warnungenZurPerson(neu, nurPersonen(vorhanden))).toEqual([
        expect.objectContaining({ personIds: [neu.id, vorhanden.id] }),
      ]);
    });

    it("hält klangähnliche Namen weiterhin für verschieden", () => {
      const meier = erstellePerson(personId(25), {
        vorname: "Jürgen",
        nachname: "Meier",
        geburtsdatum: JUNI_1950,
      });
      const meyer = erstellePerson(personId(26), {
        vorname: "Jürgen",
        nachname: "Meyer",
        geburtsdatum: JUNI_1950,
      });

      expect(warnungenZurPerson(meyer, nurPersonen(meier))).toEqual([]);
    });
  });

  it("bezieht archivierte Personen ein und kennzeichnet sie", () => {
    const neu = neueErika();
    const bestand = nurPersonen({ ...ERIKA, archiviert: true });

    expect(warnungenZurPerson(neu, bestand)).toEqual([
      {
        code: "moegliches-duplikat",
        meldung: `Möglicherweise doppelt erfasst: „Erika Musterfrau“ (geboren Juni 1950, archiviert) hat denselben Vor- und Nachnamen und ein überlappendes Geburtsdatum. Die vorhandene Person ist archiviert und lässt sich wiederherstellen. ${BITTE_PRUEFEN_DUPLIKAT}`,
        personIds: [neu.id, ERIKA.id],
        gemeinsameElternIds: [],
      },
    ]);
  });

  it("überspringt die geprüfte Person selbst (Bearbeiten)", () => {
    expect(warnungenZurPerson(ERIKA, BESTAND)).toEqual([]);
  });

  it("meldet jede mögliche Doppelerfassung einzeln in der Reihenfolge des Bestands", () => {
    const zweiteErika = neueErika({ id: personId(11) });
    const bestand = nurPersonen(ERIKA, MAX, zweiteErika);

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
        meldung: `Möglicherweise doppelt erfasst: „Erika Musterfrau“ (geboren Juni 1950) hat denselben Vor- und Nachnamen und ein überlappendes Geburtsdatum. Beide haben eine gemeinsame Elternperson; das verstärkt den Verdacht. ${BITTE_PRUEFEN_DUPLIKAT}`,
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
    ).toEqual(["lebend-trotz-todesangaben", "moegliches-duplikat"]);
  });
});

describe("normalisiereName", () => {
  it.each([
    ["  Anna   Maria ", "anna maria"],
    ["ERIKA", "erika"],
    ["Müller", "mueller"],
    ["MÜLLER", "mueller"],
    ["Müller", "mueller"],
    ["Mueller", "mueller"],
    ["Müller-Lüdenscheidt", "mueller luedenscheidt"],
    ["Strauß", "strauss"],
    ["Strasse", "strasse"],
    ["René", "rene"],
    ["Hans-Peter", "hans peter"],
    ["Hans – Peter", "hans peter"],
    ["Meyer", "meyer"],
  ])("normalisiert „%s“ zu „%s“", (name, erwartet) => {
    expect(normalisiereName(name)).toBe(erwartet);
  });
});

describe("warnungenZurElternKindBeziehung – Verweis auf archivierte Person", () => {
  const BEZIEHUNG = elternteil(101, MUTTER, ERIKA.id);
  const HINWEIS =
    "Sie und diese Beziehung erscheinen erst nach dem Wiederherstellen im Stammbaum. Bitte prüfen; es wird nichts automatisch wiederhergestellt.";

  it("warnt nicht, solange keine der beiden Personen archiviert ist", () => {
    expect(
      warnungenZurElternKindBeziehung(BEZIEHUNG, {
        archiviertePersonIds: new Set([MAX.id]),
      }),
    ).toEqual([]);
  });

  it.each<[string, PersonId[], string]>([
    ["die Elternperson", [MUTTER], "Die Elternperson ist archiviert."],
    ["die Kindperson", [ERIKA.id], "Die Kindperson ist archiviert."],
    [
      "beide Personen",
      [MUTTER, ERIKA.id],
      "Eltern- und Kindperson sind archiviert.",
    ],
  ])(
    "warnt, wenn %s archiviert ist, und blockiert nichts",
    (_fall, archiviert, beschreibung) => {
      expect(
        warnungenZurElternKindBeziehung(BEZIEHUNG, {
          archiviertePersonIds: new Set(archiviert),
        }),
      ).toEqual([
        {
          code: "verweis-auf-archivierte-person",
          meldung: `${beschreibung} ${HINWEIS}`,
          personIds: archiviert,
        },
      ]);
    },
  );
});

describe("warnungenZurPartnerschaft", () => {
  const PARTNERSCHAFT_ID = partnerschaftIdSchema().parse(uuid(201));
  const WIEDERHEIRAT_ID = partnerschaftIdSchema().parse(uuid(202));

  function partnerschaft(
    status: PartnerschaftStatus,
    art: PartnerschaftArt = "Ehe",
    id = PARTNERSCHAFT_ID,
  ): Partnerschaft {
    return { id, personIds: [ERIKA.id, MAX.id], art, status };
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

  /** Bestand mit diesen Ereignissen und ohne archivierte Personen. */
  function mitEreignissen(...lebensereignisse: Lebensereignis[]) {
    return { lebensereignisse, archiviertePersonIds: new Set<PersonId>() };
  }

  const HEIRAT = ereignis(301, "Heirat", { praezision: "jahr", jahr: 1970 });
  const SCHEIDUNG = ereignis(302, "Scheidung", {
    praezision: "monat",
    jahr: 1980,
    monat: 3,
  });
  const TRENNUNG = ereignis(305, "Trennung", {
    praezision: "jahr",
    jahr: 1979,
  });

  describe("Status im Widerspruch zu Ereignissen", () => {
    it("warnt bei Status „bestehend“ trotz Scheidung", () => {
      expect(
        warnungenZurPartnerschaft(
          partnerschaft("bestehend"),
          mitEreignissen(HEIRAT, SCHEIDUNG),
        ),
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

    it.each(PARTNERSCHAFT_ARTEN)(
      "warnt bei einer Scheidung unabhängig von der Art („%s“)",
      (art) => {
        // Bei der Art „Partnerschaft“ kommt die Warnung zur Art hinzu.
        expect(
          warnungenZurPartnerschaft(
            partnerschaft("bestehend", art),
            mitEreignissen(SCHEIDUNG),
          ).map((warnung) => warnung.code),
        ).toContain("partnerschaftsstatus-widerspricht-ereignis");
      },
    );

    it("nennt alle widersprechenden Ereignisse, auch ohne bekanntes Datum", () => {
      const zweiteScheidung = ereignis(303, "Scheidung", {
        praezision: "unbekannt",
      });

      expect(
        warnungenZurPartnerschaft(
          partnerschaft("bestehend"),
          mitEreignissen(SCHEIDUNG, zweiteScheidung),
        ),
      ).toEqual([
        expect.objectContaining({
          meldung:
            "Der Status „bestehend“ widerspricht den erfassten Ereignissen Scheidung (März 1980) und Scheidung (Datum unbekannt). Bitte prüfen; der Status wird nicht automatisch geändert.",
          ereignisIds: [SCHEIDUNG.id, zweiteScheidung.id],
        }),
      ]);
    });

    it("warnt bei einer Trennung, wenn die Art „Partnerschaft“ ist", () => {
      expect(
        warnungenZurPartnerschaft(
          partnerschaft("bestehend", "Partnerschaft"),
          mitEreignissen(TRENNUNG),
        ),
      ).toEqual([
        {
          code: "partnerschaftsstatus-widerspricht-ereignis",
          meldung:
            "Der Status „bestehend“ widerspricht dem erfassten Ereignis Trennung (1979). Bitte prüfen; der Status wird nicht automatisch geändert.",
          partnerschaftId: PARTNERSCHAFT_ID,
          ereignisIds: [TRENNUNG.id],
        },
      ]);
    });

    it.each<PartnerschaftArt>(["Ehe", "unbekannt"])(
      "warnt bei einer Trennung nicht, wenn die Art „%s“ ist",
      (art) => {
        expect(
          warnungenZurPartnerschaft(
            partnerschaft("bestehend", art),
            mitEreignissen(HEIRAT, TRENNUNG),
          ),
        ).toEqual([]);
      },
    );

    it("warnt nicht ohne widersprechendes Ereignis", () => {
      expect(
        warnungenZurPartnerschaft(
          partnerschaft("bestehend"),
          mitEreignissen(HEIRAT),
        ),
      ).toEqual([]);
    });

    it.each<PartnerschaftStatus>(["beendet", "unbekannt"])(
      "warnt nicht beim Status „%s“ mit Scheidung oder Trennung",
      (status) => {
        // Es bleibt nur die Warnung zur Art (Heirat und Scheidung).
        expect(
          warnungenZurPartnerschaft(
            partnerschaft(status, "Partnerschaft"),
            mitEreignissen(HEIRAT, TRENNUNG, SCHEIDUNG),
          ).map((warnung) => warnung.code),
        ).toEqual(["partnerschaftsart-widerspricht-ereignis"]);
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
        warnungenZurPartnerschaft(
          partnerschaft("bestehend", "Ehe", WIEDERHEIRAT_ID),
          mitEreignissen(HEIRAT, SCHEIDUNG, wiederheirat),
        ),
      ).toEqual([]);
    });
  });

  describe("Art im Widerspruch zu Ereignissen", () => {
    it("warnt bei einer Heirat, wenn die Art „Partnerschaft“ ist", () => {
      expect(
        warnungenZurPartnerschaft(
          partnerschaft("unbekannt", "Partnerschaft"),
          mitEreignissen(HEIRAT),
        ),
      ).toEqual([
        {
          code: "partnerschaftsart-widerspricht-ereignis",
          meldung:
            "Die Art „Partnerschaft“ (nicht ehelich) widerspricht dem erfassten Ereignis Heirat (1970). Bitte prüfen; die Art wird nicht automatisch geändert.",
          partnerschaftId: PARTNERSCHAFT_ID,
          ereignisIds: [HEIRAT.id],
        },
      ]);
    });

    it("nennt Heirat und Scheidung, aber keine Trennung", () => {
      expect(
        warnungenZurPartnerschaft(
          partnerschaft("beendet", "Partnerschaft"),
          mitEreignissen(HEIRAT, TRENNUNG, SCHEIDUNG),
        ),
      ).toEqual([
        expect.objectContaining({
          meldung:
            "Die Art „Partnerschaft“ (nicht ehelich) widerspricht den erfassten Ereignissen Heirat (1970) und Scheidung (März 1980). Bitte prüfen; die Art wird nicht automatisch geändert.",
          ereignisIds: [HEIRAT.id, SCHEIDUNG.id],
        }),
      ]);
    });

    it("warnt nicht bei einer Trennung allein", () => {
      expect(
        warnungenZurPartnerschaft(
          partnerschaft("beendet", "Partnerschaft"),
          mitEreignissen(TRENNUNG),
        ),
      ).toEqual([]);
    });

    it.each<PartnerschaftArt>(["Ehe", "unbekannt"])(
      "warnt nicht, wenn die Art „%s“ ist",
      (art) => {
        expect(
          warnungenZurPartnerschaft(
            partnerschaft("beendet", art),
            mitEreignissen(HEIRAT, SCHEIDUNG),
          ),
        ).toEqual([]);
      },
    );

    it("berücksichtigt nur Ereignisse dieser Partnerschaft", () => {
      expect(
        warnungenZurPartnerschaft(
          partnerschaft("unbekannt", "Partnerschaft", WIEDERHEIRAT_ID),
          mitEreignissen(HEIRAT, SCHEIDUNG),
        ),
      ).toEqual([]);
    });

    it("liefert Status- und Artwarnung gemeinsam, den Status zuerst", () => {
      expect(
        warnungenZurPartnerschaft(
          partnerschaft("bestehend", "Partnerschaft"),
          mitEreignissen(SCHEIDUNG),
        ).map((warnung) => warnung.code),
      ).toEqual([
        "partnerschaftsstatus-widerspricht-ereignis",
        "partnerschaftsart-widerspricht-ereignis",
      ]);
    });
  });

  describe("Verweis auf archivierte Personen", () => {
    const HINWEIS =
      "Sie und diese Partnerschaft erscheinen erst nach dem Wiederherstellen im Stammbaum. Bitte prüfen; es wird nichts automatisch wiederhergestellt.";

    it.each<[string, PersonId[], string]>([
      ["eine der beiden", [MAX.id], "Eine der beiden Personen ist archiviert."],
      ["beide", [ERIKA.id, MAX.id], "Beide Personen sind archiviert."],
    ])(
      "warnt, wenn %s Personen archiviert sind",
      (_fall, archiviert, beschreibung) => {
        expect(
          warnungenZurPartnerschaft(partnerschaft("unbekannt"), {
            lebensereignisse: [],
            archiviertePersonIds: new Set(archiviert),
          }),
        ).toEqual([
          {
            code: "verweis-auf-archivierte-person",
            meldung: `${beschreibung} ${HINWEIS}`,
            personIds: archiviert,
          },
        ]);
      },
    );

    it("liefert Status- und Archivwarnung gemeinsam", () => {
      expect(
        warnungenZurPartnerschaft(partnerschaft("bestehend"), {
          lebensereignisse: [SCHEIDUNG],
          archiviertePersonIds: new Set([ERIKA.id]),
        }).map((warnung) => warnung.code),
      ).toEqual([
        "partnerschaftsstatus-widerspricht-ereignis",
        "verweis-auf-archivierte-person",
      ]);
    });
  });
});

describe("warnungenZurPartnerschaftsaenderung – Person einer Partnerschaft ausgetauscht", () => {
  const PARTNERSCHAFT_ID = partnerschaftIdSchema().parse(uuid(201));
  const MORITZ = personId(5);
  const LEA = personId(6);
  const BISHERIG: Partnerschaft = {
    id: PARTNERSCHAFT_ID,
    personIds: [ERIKA.id, MAX.id],
    art: "Ehe",
    status: "beendet",
  };
  const HEIRAT: Lebensereignis = {
    id: lebensereignisIdSchema().parse(uuid(301)),
    typ: "Heirat",
    partnerschaftId: PARTNERSCHAFT_ID,
    datum: { praezision: "jahr", jahr: 1970 },
  };
  const SCHEIDUNG: Lebensereignis = {
    ...HEIRAT,
    id: lebensereignisIdSchema().parse(uuid(302)),
    typ: "Scheidung",
    datum: { praezision: "unbekannt" },
  };
  const ANDERE_PARTNERSCHAFT: Lebensereignis = {
    ...HEIRAT,
    id: lebensereignisIdSchema().parse(uuid(303)),
    partnerschaftId: partnerschaftIdSchema().parse(uuid(202)),
  };
  const HINWEIS =
    "Bitte prüfen, ob stattdessen eine neue Partnerschaft gemeint war; es wird nichts automatisch geändert.";

  function bestand(...lebensereignisse: Lebensereignis[]) {
    return { lebensereignisse, archiviertePersonIds: new Set<PersonId>() };
  }

  function mitPersonen(erste: PersonId, zweite: PersonId): Partnerschaft {
    return { ...BISHERIG, personIds: [erste, zweite] };
  }

  it("warnt, wenn bei einer Partnerschaft mit Ereignissen eine Person ausgetauscht wird", () => {
    expect(
      warnungenZurPartnerschaftsaenderung(
        BISHERIG,
        mitPersonen(ERIKA.id, MORITZ),
        bestand(HEIRAT, ANDERE_PARTNERSCHAFT),
      ),
    ).toEqual([
      {
        code: "person-einer-partnerschaft-ausgetauscht",
        meldung: `Eine Person der Partnerschaft wurde ausgetauscht. Das erfasste Ereignis Heirat (1970) gehört nun zum geänderten Paar. ${HINWEIS}`,
        partnerschaftId: PARTNERSCHAFT_ID,
        bisherigePersonIds: [MAX.id],
        neuePersonIds: [MORITZ],
        ereignisIds: [HEIRAT.id],
      },
    ]);
  });

  it("nennt beide ausgetauschten Personen und alle Ereignisse", () => {
    expect(
      warnungenZurPartnerschaftsaenderung(
        BISHERIG,
        mitPersonen(LEA, MORITZ),
        bestand(HEIRAT, SCHEIDUNG),
      ),
    ).toEqual([
      {
        code: "person-einer-partnerschaft-ausgetauscht",
        meldung: `Beide Personen der Partnerschaft wurden ausgetauscht. Die erfassten Ereignisse Heirat (1970) und Scheidung (Datum unbekannt) gehören nun zum geänderten Paar. ${HINWEIS}`,
        partnerschaftId: PARTNERSCHAFT_ID,
        bisherigePersonIds: [ERIKA.id, MAX.id],
        neuePersonIds: [LEA, MORITZ],
        ereignisIds: [HEIRAT.id, SCHEIDUNG.id],
      },
    ]);
  });

  it("warnt nicht beim bloßen Vertauschen der Reihenfolge", () => {
    expect(
      warnungenZurPartnerschaftsaenderung(
        BISHERIG,
        mitPersonen(MAX.id, ERIKA.id),
        bestand(HEIRAT),
      ),
    ).toEqual([]);
  });

  it("warnt nicht ohne Ereignisse an dieser Partnerschaft", () => {
    expect(
      warnungenZurPartnerschaftsaenderung(
        BISHERIG,
        mitPersonen(ERIKA.id, MORITZ),
        bestand(ANDERE_PARTNERSCHAFT),
      ),
    ).toEqual([]);
  });

  it("liefert zusätzlich die Warnungen zum geänderten Stand", () => {
    const geaendert: Partnerschaft = {
      ...mitPersonen(ERIKA.id, MORITZ),
      status: "bestehend",
    };

    expect(
      warnungenZurPartnerschaftsaenderung(BISHERIG, geaendert, {
        lebensereignisse: [HEIRAT, SCHEIDUNG],
        archiviertePersonIds: new Set([MORITZ]),
      }).map((warnung) => warnung.code),
    ).toEqual([
      "person-einer-partnerschaft-ausgetauscht",
      "partnerschaftsstatus-widerspricht-ereignis",
      "verweis-auf-archivierte-person",
    ]);
  });
});
