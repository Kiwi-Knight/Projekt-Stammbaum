import { describe, expect, it } from "vitest";

import {
  type ElternKindBeziehung,
  elternKindBeziehungIdSchema,
  type ElternKindTyp,
} from "@/domain/eltern-kind-beziehung";
import { lebensereignisIdSchema } from "@/domain/lebensereignis";
import {
  erstellePartnerschaft,
  type Partnerschaft,
  partnerschaftIdSchema,
} from "@/domain/partnerschaft";
import { erstellePerson, type Person, personIdSchema } from "@/domain/person";
import { bildeSanduhr, type Sanduhr } from "@/domain/sanduhr";
import type { Teildatum } from "@/domain/teildatum";

import {
  type Anordnung,
  type Box,
  generationsbezeichnung,
  MASSE,
  ordneAn,
} from "./anordnung";

// Alle Daten sind erfunden; der Aufbau folgt dem Beispielstammbaum.

const uuid = (nummer: number) =>
  `00000000-0000-4000-8000-${String(nummer).padStart(12, "0")}`;
const jahr = (wert: number): Teildatum => ({ praezision: "jahr", jahr: wert });

let nummer = 0;
function person(
  vorname: string,
  geburtsdatum: Teildatum = { praezision: "unbekannt" },
  archiviert = false,
): Person {
  nummer += 1;
  return {
    ...erstellePerson(personIdSchema().parse(uuid(nummer)), {
      vorname,
      nachname: "Muster",
      geburtsdatum,
    }),
    archiviert,
  };
}
function beziehung(
  elternteil: Person,
  kind: Person,
  typ: ElternKindTyp = "biologisch",
): ElternKindBeziehung {
  nummer += 1;
  return {
    id: elternKindBeziehungIdSchema().parse(uuid(nummer)),
    elternteilId: elternteil.id,
    kindId: kind.id,
    typ,
  };
}
function partnerschaft(
  erste: Person,
  zweite: Person,
  status: Partnerschaft["status"] = "unbekannt",
): Partnerschaft {
  nummer += 1;
  return erstellePartnerschaft(partnerschaftIdSchema().parse(uuid(nummer)), {
    personIds: [erste.id, zweite.id],
    art: "Ehe",
    status,
  });
}

const KARL = person("Karl", jahr(1890));
const ERIKA = person("Erika", jahr(1895));
const HANS = person("Hans", jahr(1921));
const LIESE = person("Liese", jahr(1923));
const ERICH = person("Erich", jahr(1926), true);
const OTTO = person("Otto");
const GRETE = person("Grete", jahr(1925));
const JUERGEN = person("Jürgen", jahr(1950));
const PAULA = person("Paula", jahr(1958));
const TIM = person("Tim", jahr(1980));

const ERSTE_EHE = partnerschaft(HANS, GRETE, "beendet");
const WIEDERHEIRAT = partnerschaft(GRETE, HANS);
const BESTAND = {
  personen: [KARL, ERIKA, HANS, LIESE, ERICH, OTTO, GRETE, JUERGEN, PAULA, TIM],
  elternKindBeziehungen: [
    beziehung(KARL, HANS),
    beziehung(ERIKA, HANS),
    beziehung(KARL, LIESE),
    beziehung(ERIKA, LIESE),
    beziehung(KARL, ERICH),
    beziehung(OTTO, GRETE, "unbekannt"),
    beziehung(HANS, JUERGEN),
    beziehung(GRETE, JUERGEN),
    beziehung(LIESE, PAULA),
    beziehung(HANS, PAULA, "adoptiert"),
    beziehung(GRETE, PAULA, "adoptiert"),
    beziehung(JUERGEN, TIM),
  ],
  partnerschaften: [partnerschaft(KARL, ERIKA), ERSTE_EHE, WIEDERHEIRAT],
  lebensereignisse: [
    {
      id: lebensereignisIdSchema().parse(uuid(900)),
      typ: "Heirat" as const,
      partnerschaftId: ERSTE_EHE.id,
      datum: jahr(1948),
    },
  ],
};

function sanduhrUm(mitte: Person): Sanduhr {
  const sanduhr = bildeSanduhr(mitte.id, BESTAND);
  if (sanduhr === undefined) {
    throw new Error("Erwartet wurde eine Sanduhr.");
  }
  return sanduhr;
}

/** Die Zeilen knapp: Generation und Vornamen von links nach rechts. */
function zeilenKurz(anordnung: Anordnung) {
  return anordnung.zeilen.map((zeile) => [
    zeile.generation,
    zeile.boxen.map((box) => box.person.vorname),
  ]);
}

function boxVon(anordnung: Anordnung, gesucht: Person): Box {
  const box = anordnung.zeilen
    .flatMap((zeile) => zeile.boxen)
    .find((kandidat) => kandidat.person.id === gesucht.id);
  if (box === undefined) {
    throw new Error(`${gesucht.vorname} hat keine Box.`);
  }
  return box;
}

const mittig = (box: Box) => box.x + MASSE.boxBreite / 2;

describe("ordneAn", () => {
  it("stellt Vorfahren oben, Nachkommen unten, Partner rechts und Geschwister links, jede Person einmal", () => {
    const anordnung = ordneAn(sanduhrUm(HANS));

    expect(zeilenKurz(anordnung)).toStrictEqual([
      [-1, ["Karl", "Erika"]],
      [0, ["Liese", "Hans", "Grete"]],
      [1, ["Jürgen", "Paula"]],
      [2, ["Tim"]],
    ]);
    const hans = boxVon(anordnung, HANS);
    // Die Eltern mittig über ihrem Kind, die Kinder mittig unter dem Paar.
    expect(
      (mittig(boxVon(anordnung, KARL)) + mittig(boxVon(anordnung, ERIKA))) / 2,
    ).toBe(mittig(hans));
    expect(
      (mittig(boxVon(anordnung, JUERGEN)) + mittig(boxVon(anordnung, PAULA))) /
        2,
    ).toBe((mittig(hans) + mittig(boxVon(anordnung, GRETE))) / 2);
    expect(mittig(boxVon(anordnung, TIM))).toBe(
      mittig(boxVon(anordnung, JUERGEN)),
    );
    expect(anordnung.zeilen.map((zeile) => zeile.bezeichnung)).toStrictEqual([
      "Eltern",
      "Gewählte Person mit Partnern und Geschwistern",
      "Kinder",
      "Enkel",
    ]);
  });

  it("zeigt Personen mit mehreren Wegen einmal und zieht für jede Beziehung eine eigene Linie", () => {
    const sanduhr = sanduhrUm(PAULA);
    const anordnung = ordneAn(sanduhr);

    expect(zeilenKurz(anordnung)).toStrictEqual([
      [-2, ["Karl", "Erika", "Otto"]],
      [-1, ["Liese", "Hans", "Grete"]],
      [0, ["Jürgen", "Paula"]],
    ]);
    const elternKind = anordnung.linien.filter(
      (linie) => linie.art === "eltern-kind",
    );
    expect(elternKind.map((linie) => linie.id)).toStrictEqual(
      sanduhr.elternKindBeziehungen.map((beziehung) => beziehung.id),
    );
    expect(elternKind.map((linie) => linie.beschreibung)).toContain(
      "Karl Muster ist Elternteil von Hans Muster (biologisch)",
    );
    expect(elternKind.map((linie) => linie.beschreibung)).toContain(
      "Hans Muster ist Elternteil von Paula Muster (adoptiert)",
    );
    expect(elternKind.map((linie) => linie.beschreibung)).toContain(
      "Otto Muster ist Elternteil von Grete Muster (Art der Beziehung unbekannt)",
    );
  });

  it("legt keine Boxen übereinander und hält die Sanduhr innerhalb ihrer Maße", () => {
    for (const mitte of [KARL, HANS, PAULA, TIM, OTTO]) {
      const anordnung = ordneAn(sanduhrUm(mitte));
      for (const zeile of anordnung.zeilen) {
        zeile.boxen.slice(1).forEach((box, index) => {
          const vorige = zeile.boxen[index];
          expect(box.x - (vorige?.x ?? 0)).toBeGreaterThanOrEqual(
            MASSE.boxBreite + MASSE.abstandX,
          );
        });
        for (const box of zeile.boxen) {
          expect(box.x).toBeGreaterThanOrEqual(MASSE.rand);
          expect(box.x + MASSE.boxBreite).toBeLessThanOrEqual(
            anordnung.breite - MASSE.rand,
          );
          expect(box.y + MASSE.boxHoehe).toBeLessThanOrEqual(
            anordnung.hoehe - MASSE.rand,
          );
        }
      }
    }
  });

  it("führt Eltern-Kind-Linien vom Elternteil zum Kind und verbindet ein Paar mit mehreren Partnerschaften durch eine Linie", () => {
    const anordnung = ordneAn(sanduhrUm(HANS));
    const hans = boxVon(anordnung, HANS);
    const grete = boxVon(anordnung, GRETE);
    const juergen = boxVon(anordnung, JUERGEN);

    const zuJuergen = anordnung.linien.find(
      (linie) =>
        linie.art === "eltern-kind" &&
        linie.beschreibung.startsWith("Hans Muster ist Elternteil von Jürgen"),
    );
    // Vom unteren Rand von Hans zum oberen Rand von Jürgen.
    expect(zuJuergen?.pfad).toBe(
      `M ${mittig(hans)} ${hans.y + MASSE.boxHoehe} C ${mittig(hans)} ${(hans.y + MASSE.boxHoehe + juergen.y) / 2} ${mittig(juergen)} ${(hans.y + MASSE.boxHoehe + juergen.y) / 2} ${mittig(juergen)} ${juergen.y}`,
    );
    const partnerschaften = anordnung.linien.filter(
      (linie) => linie.art === "partnerschaft",
    );
    // In der Reihenfolge der Partnerschaften: die datierte erste Ehe zuerst.
    expect(partnerschaften.map((linie) => linie.beschreibung)).toStrictEqual([
      "Hans Muster und Grete Muster: Ehe, beendet; Ehe, Status unbekannt",
      "Karl Muster und Erika Muster: Ehe, Status unbekannt",
    ]);
    // Nebeneinander: eine waagrechte Linie zwischen den Boxen.
    const mittelhoehe = hans.y + MASSE.boxHoehe / 2;
    expect(partnerschaften[0]?.pfad).toBe(
      `M ${hans.x + MASSE.boxBreite} ${mittelhoehe} L ${grete.x} ${mittelhoehe}`,
    );
  });

  it("zeigt eine Person ohne Beziehungen allein", () => {
    const ina = person("Ina");
    const sanduhr = bildeSanduhr(ina.id, { ...BESTAND, personen: [ina] });
    if (sanduhr === undefined) {
      throw new Error("Erwartet wurde eine Sanduhr.");
    }
    const anordnung = ordneAn(sanduhr);

    expect(zeilenKurz(anordnung)).toStrictEqual([[0, ["Ina"]]]);
    expect(anordnung.linien).toStrictEqual([]);
    expect(anordnung.breite).toBe(MASSE.boxBreite + 2 * MASSE.rand);
    expect(anordnung.hoehe).toBe(MASSE.boxHoehe + 2 * MASSE.rand);
  });
});

describe("generationsbezeichnung", () => {
  it("benennt nahe Generationen und zählt entfernte", () => {
    expect(
      [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4].map(generationsbezeichnung),
    ).toStrictEqual([
      "Vorfahren, 5. Generation",
      "Vorfahren, 4. Generation",
      "Urgroßeltern",
      "Großeltern",
      "Eltern",
      "Gewählte Person mit Partnern und Geschwistern",
      "Kinder",
      "Enkel",
      "Urenkel",
      "Nachkommen, 4. Generation",
    ]);
  });
});
