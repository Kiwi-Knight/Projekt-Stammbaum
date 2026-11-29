import { describe, expect, it } from "vitest";

import type { Beziehungsbestand } from "./beziehungen-einer-person";
import {
  type ElternKindBeziehung,
  elternKindBeziehungIdSchema,
  type ElternKindTyp,
} from "./eltern-kind-beziehung";
import { type Lebensereignis, lebensereignisIdSchema } from "./lebensereignis";
import {
  erstellePartnerschaft,
  type Partnerschaft,
  partnerschaftIdSchema,
} from "./partnerschaft";
import { erstellePerson, type Person, personIdSchema } from "./person";
import { bildeSanduhr, type Sanduhr } from "./sanduhr";
import type { Teildatum } from "./teildatum";

// Alle Daten sind erfunden.

const uuid = (nummer: number) =>
  `00000000-0000-4000-8000-${String(nummer).padStart(12, "0")}`;

let naechstePerson = 0;
let naechsteBeziehung = 0;
let naechstePartnerschaft = 0;
let naechstesEreignis = 0;

const jahr = (wert: number): Teildatum => ({ praezision: "jahr", jahr: wert });

function person(
  vorname: string,
  angaben: { geburtsdatum?: Teildatum; archiviert?: boolean } = {},
): Person {
  naechstePerson += 1;
  return {
    ...erstellePerson(personIdSchema().parse(uuid(naechstePerson)), {
      vorname,
      geburtsdatum: angaben.geburtsdatum,
    }),
    archiviert: angaben.archiviert ?? false,
  };
}

function beziehung(
  elternteil: Person,
  kind: Person,
  typ: ElternKindTyp = "biologisch",
): ElternKindBeziehung {
  naechsteBeziehung += 1;
  return {
    id: elternKindBeziehungIdSchema().parse(uuid(1000 + naechsteBeziehung)),
    elternteilId: elternteil.id,
    kindId: kind.id,
    typ,
  };
}

function partnerschaft(erste: Person, zweite: Person): Partnerschaft {
  naechstePartnerschaft += 1;
  return erstellePartnerschaft(
    partnerschaftIdSchema().parse(uuid(2000 + naechstePartnerschaft)),
    { personIds: [erste.id, zweite.id] },
  );
}

function heirat(zu: Partnerschaft, datum: Teildatum): Lebensereignis {
  naechstesEreignis += 1;
  return {
    id: lebensereignisIdSchema().parse(uuid(3000 + naechstesEreignis)),
    typ: "Heirat",
    partnerschaftId: zu.id,
    datum,
  };
}

function bestand(teile: Partial<Beziehungsbestand>): Beziehungsbestand {
  return {
    personen: [],
    elternKindBeziehungen: [],
    partnerschaften: [],
    lebensereignisse: [],
    ...teile,
  };
}

/** Die Knoten knapp: Vorname, Rolle, Generation und über wen erreicht. */
function knotenKurz(sanduhr: Sanduhr | undefined) {
  if (sanduhr === undefined) {
    throw new Error("Erwartet wurde eine Sanduhr.");
  }
  const vorname = new Map(
    sanduhr.knoten.map(({ person }) => [person.id, person.vorname]),
  );
  return sanduhr.knoten.map(({ person, rolle, generation, ueber }) => [
    person.vorname,
    rolle,
    generation,
    ueber === null ? null : vorname.get(ueber),
  ]);
}

describe("bildeSanduhr", () => {
  it("zeigt die Vorfahren über alle Generationen, jede Person einmal über den kürzesten Weg", () => {
    const mia = person("Mia");
    const anton = person("Anton");
    const berta = person("Berta");
    const gustav = person("Gustav");
    const gisela = person("Gisela");
    const xaver = person("Xaver");
    const urs = person("Urs");
    const beziehungen = [
      beziehung(anton, mia),
      beziehung(berta, mia, "adoptiert"),
      beziehung(gustav, anton),
      beziehung(gisela, anton),
      beziehung(xaver, anton, "sozial"),
      // Gustav ist über Anton und über Berta Vorfahr: ein Knoten, zwei Wege.
      beziehung(gustav, berta),
      // Xaver ist Großvater und zugleich Urgroßvater: Es zählt der kürzere Weg.
      beziehung(xaver, gisela, "unbekannt"),
      beziehung(urs, gustav),
    ];

    const sanduhr = bildeSanduhr(
      mia.id,
      bestand({
        personen: [mia, anton, berta, gustav, gisela, xaver, urs],
        elternKindBeziehungen: beziehungen,
      }),
    );

    expect(knotenKurz(sanduhr)).toStrictEqual([
      ["Mia", "mitte", 0, null],
      ["Anton", "vorfahr", -1, "Mia"],
      ["Berta", "vorfahr", -1, "Mia"],
      ["Gustav", "vorfahr", -2, "Anton"],
      ["Gisela", "vorfahr", -2, "Anton"],
      ["Xaver", "vorfahr", -2, "Anton"],
      ["Urs", "vorfahr", -3, "Gustav"],
    ]);
    // Alle Wege bleiben als Beziehungen erhalten.
    expect(sanduhr?.elternKindBeziehungen).toStrictEqual(beziehungen);
  });

  it("zeigt die Nachkommen über alle Generationen in Geburtsfolge; ein Kind zweier Nachkommen erscheint einmal", () => {
    const mia = person("Mia");
    const carla = person("Carla", { geburtsdatum: jahr(1985) });
    const chris = person("Chris", { geburtsdatum: jahr(1982) });
    const ella = person("Ella", { geburtsdatum: jahr(2010) });
    const finn = person("Finn");
    const beziehungen = [
      beziehung(mia, carla),
      beziehung(mia, chris),
      beziehung(carla, ella),
      beziehung(chris, ella, "adoptiert"),
      beziehung(ella, finn),
    ];

    const sanduhr = bildeSanduhr(
      mia.id,
      bestand({
        personen: [mia, carla, chris, ella, finn],
        elternKindBeziehungen: beziehungen,
      }),
    );

    expect(knotenKurz(sanduhr)).toStrictEqual([
      ["Mia", "mitte", 0, null],
      // Chris ist älter als Carla, obwohl später erfasst.
      ["Chris", "nachkomme", 1, "Mia"],
      ["Carla", "nachkomme", 1, "Mia"],
      ["Ella", "nachkomme", 2, "Chris"],
      ["Finn", "nachkomme", 3, "Ella"],
    ]);
    expect(sanduhr?.elternKindBeziehungen).toStrictEqual(beziehungen);
  });

  it("stellt die Partner nach ihren Partnerschaften neben die Mitte und die Geschwister in Geburtsfolge", () => {
    const mia = person("Mia", { geburtsdatum: jahr(1960) });
    const anton = person("Anton");
    const berta = person("Berta");
    const sara = person("Sara", { geburtsdatum: jahr(1958) });
    const sven = person("Sven", { geburtsdatum: jahr(1955) });
    const stefan = person("Stefan");
    const paul = person("Paul");
    const peter = person("Peter");
    const quirin = person("Quirin");
    const olga = person("Olga");
    const mitPaul = partnerschaft(mia, paul);
    const mitPeter = partnerschaft(peter, mia);
    const wiederMitPaul = partnerschaft(paul, mia);
    const peterOlga = partnerschaft(peter, olga);
    const heirat1990 = heirat(mitPaul, jahr(1990));
    const heirat1980 = heirat(mitPeter, jahr(1980));
    const beziehungen = [
      beziehung(anton, mia),
      beziehung(berta, mia),
      beziehung(anton, stefan),
      beziehung(anton, sara),
      beziehung(berta, sara),
      // Sven ist Halbbruder: nur Berta ist gemeinsamer Elternteil.
      beziehung(berta, sven),
      beziehung(quirin, paul),
    ];

    const sanduhr = bildeSanduhr(
      mia.id,
      bestand({
        personen: [
          mia,
          anton,
          berta,
          sara,
          sven,
          stefan,
          paul,
          peter,
          quirin,
          olga,
        ],
        elternKindBeziehungen: beziehungen,
        partnerschaften: [mitPaul, mitPeter, wiederMitPaul, peterOlga],
        lebensereignisse: [heirat1990, heirat1980],
      }),
    );

    expect(knotenKurz(sanduhr)).toStrictEqual([
      ["Mia", "mitte", 0, null],
      ["Anton", "vorfahr", -1, "Mia"],
      ["Berta", "vorfahr", -1, "Mia"],
      // Die erste Ehe (1980) vor der zweiten (1990); Paul nur einmal.
      ["Peter", "partner", 0, "Mia"],
      ["Paul", "partner", 0, "Mia"],
      // Unbekanntes Geburtsdatum am Ende.
      ["Sven", "geschwister", 0, "Berta"],
      ["Sara", "geschwister", 0, "Anton"],
      ["Stefan", "geschwister", 0, "Anton"],
    ]);
    // Eltern von Partnern und Partner von Partnern gehören nicht dazu.
    expect(sanduhr?.elternKindBeziehungen).toStrictEqual(
      beziehungen.slice(0, 6),
    );
    expect(sanduhr?.partnerschaften).toStrictEqual([
      { partnerschaft: mitPeter, lebensereignisse: [heirat1980] },
      { partnerschaft: mitPaul, lebensereignisse: [heirat1990] },
      { partnerschaft: wiederMitPaul, lebensereignisse: [] },
    ]);
  });

  it("verbindet weitere Wege mit demselben Knoten, statt Personen zu verdoppeln", () => {
    // Wie im Beispielstammbaum: Die Schwester der Mitte ist leibliche Mutter
    // ihres Adoptivkindes, und die Partnerin ist Mutter des Kindes.
    const mia = person("Mia");
    const anton = person("Anton");
    const sara = person("Sara");
    const pia = person("Pia");
    const ella = person("Ella");
    const beziehungen = [
      beziehung(anton, mia),
      beziehung(anton, sara),
      beziehung(sara, ella),
      beziehung(mia, ella, "adoptiert"),
      beziehung(pia, ella, "adoptiert"),
    ];
    const ehe = partnerschaft(mia, pia);

    const sanduhr = bildeSanduhr(
      mia.id,
      bestand({
        personen: [mia, anton, sara, pia, ella],
        elternKindBeziehungen: beziehungen,
        partnerschaften: [ehe],
      }),
    );

    expect(knotenKurz(sanduhr)).toStrictEqual([
      ["Mia", "mitte", 0, null],
      ["Anton", "vorfahr", -1, "Mia"],
      ["Ella", "nachkomme", 1, "Mia"],
      ["Pia", "partner", 0, "Mia"],
      ["Sara", "geschwister", 0, "Anton"],
    ]);
    expect(sanduhr?.elternKindBeziehungen).toStrictEqual(beziehungen);
    expect(sanduhr?.partnerschaften).toStrictEqual([
      { partnerschaft: ehe, lebensereignisse: [] },
    ]);
  });

  it("blendet archivierte Personen aus, samt allem, was nur über sie erreichbar wäre", () => {
    const mia = person("Mia");
    const anton = person("Anton");
    const zora = person("Zora", { archiviert: true });
    const ulrich = person("Ulrich");
    const zeno = person("Zeno");
    const sara = person("Sara");
    const susi = person("Susi", { archiviert: true });
    const conny = person("Conny", { archiviert: true });
    const emil = person("Emil");
    const pia = person("Pia", { archiviert: true });

    const sanduhr = bildeSanduhr(
      mia.id,
      bestand({
        personen: [
          mia,
          anton,
          zora,
          ulrich,
          zeno,
          sara,
          susi,
          conny,
          emil,
          pia,
        ],
        elternKindBeziehungen: [
          beziehung(anton, mia),
          beziehung(zora, mia),
          beziehung(ulrich, zora),
          beziehung(zora, zeno),
          beziehung(anton, sara),
          beziehung(anton, susi),
          beziehung(mia, conny),
          beziehung(conny, emil),
        ],
        partnerschaften: [partnerschaft(mia, pia)],
      }),
    );

    expect(knotenKurz(sanduhr)).toStrictEqual([
      ["Mia", "mitte", 0, null],
      ["Anton", "vorfahr", -1, "Mia"],
      ["Sara", "geschwister", 0, "Anton"],
    ]);
    expect(sanduhr?.elternKindBeziehungen.length).toBe(2);
    expect(sanduhr?.partnerschaften).toStrictEqual([]);
  });

  it("liefert nichts für eine nicht erfasste oder archivierte Mitte", () => {
    const mia = person("Mia");
    const archiviert = person("Arne", { archiviert: true });
    const unbekannt = personIdSchema().parse(uuid(999));

    expect(
      bildeSanduhr(unbekannt, bestand({ personen: [mia] })),
    ).toBeUndefined();
    expect(
      bildeSanduhr(archiviert.id, bestand({ personen: [mia, archiviert] })),
    ).toBeUndefined();
    expect(
      bildeSanduhr(mia.id, bestand({ personen: [mia, archiviert] })),
    ).toStrictEqual({
      mitteId: mia.id,
      knoten: [{ person: mia, rolle: "mitte", generation: 0, ueber: null }],
      elternKindBeziehungen: [],
      partnerschaften: [],
    });
  });
});
