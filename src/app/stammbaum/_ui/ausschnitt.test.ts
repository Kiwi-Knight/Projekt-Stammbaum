import { describe, expect, it } from "vitest";

import {
  erstellePartnerschaft,
  partnerschaftIdSchema,
} from "@/domain/partnerschaft";
import { erstellePerson, type Person, personIdSchema } from "@/domain/person";
import { bildeSanduhr } from "@/domain/sanduhr";

import { MASSE, ordneAn } from "./anordnung";
import {
  ANFANG,
  type Ausschnitt,
  begrenze,
  boxRechteck,
  GROESSTER_MASSSTAB,
  KLEINSTER_MASSSTAB,
  mitteVon,
  naechsteZoomstufe,
  passeEin,
  type Punkt,
  rad,
  type Radbewegung,
  RAND_BEIM_ZEIGEN,
  SICHTBARER_REST,
  tastenaktion,
  verschiebe,
  zeichnungsgroesse,
  zeige,
  zentriere,
  ZOOMSTUFEN,
  zoomeAuf,
  zweiFinger,
} from "./ausschnitt";

// Der Ausschnitt der interaktiven Ansicht als reine Rechnung (UI_SPEC,
// „Interaktive Stammbaumansicht“): Zoomen, Verschieben und Zentrieren.

const FENSTER = { breite: 800, hoehe: 600 };
const ZEICHNUNG = { breite: 2000, hoehe: 1000 };

/** Wo ein Punkt der Zeichnung im Fenster erscheint. */
function imFenster(ausschnitt: Ausschnitt, punkt: Punkt): Punkt {
  return {
    x: ausschnitt.x + punkt.x * ausschnitt.massstab,
    y: ausschnitt.y + punkt.y * ausschnitt.massstab,
  };
}

/** Welcher Punkt der Zeichnung an einer Stelle des Fensters erscheint. */
function inZeichnung(ausschnitt: Ausschnitt, punkt: Punkt): Punkt {
  return {
    x: (punkt.x - ausschnitt.x) / ausschnitt.massstab,
    y: (punkt.y - ausschnitt.y) / ausschnitt.massstab,
  };
}

function nahe(ist: Punkt, soll: Punkt) {
  expect(ist.x).toBeCloseTo(soll.x, 6);
  expect(ist.y).toBeCloseTo(soll.y, 6);
}

describe("Zoomen", () => {
  it("hält die Stelle unter dem Zoompunkt fest", () => {
    const vorher: Ausschnitt = { x: -120, y: 40, massstab: 0.8 };
    const um = { x: 300, y: 200 };
    const stelle = inZeichnung(vorher, um);

    const nachher = zoomeAuf(vorher, 1.5, um);

    expect(nachher.massstab).toBe(1.5);
    nahe(imFenster(nachher, stelle), um);
  });

  it("bleibt zwischen kleinster und größter Zoomstufe", () => {
    expect(zoomeAuf(ANFANG, 50, { x: 0, y: 0 }).massstab).toBe(
      GROESSTER_MASSSTAB,
    );
    expect(zoomeAuf(ANFANG, 0.001, { x: 0, y: 0 }).massstab).toBe(
      KLEINSTER_MASSSTAB,
    );
    expect(KLEINSTER_MASSSTAB).toBe(0.2);
    expect(GROESSTER_MASSSTAB).toBe(2);
  });

  it("springt mit den Knöpfen von Stufe zu Stufe, auch von einem Wert dazwischen", () => {
    expect(naechsteZoomstufe(1, 1)).toBe(1.25);
    expect(naechsteZoomstufe(1, -1)).toBe(0.8);
    expect(naechsteZoomstufe(1.1, 1)).toBe(1.25);
    expect(naechsteZoomstufe(1.1, -1)).toBe(1);
    // Knapp neben einer Stufe ergibt nicht dieselbe Stufe.
    expect(naechsteZoomstufe(1.0004, -1)).toBe(0.8);
    expect(naechsteZoomstufe(GROESSTER_MASSSTAB, 1)).toBe(GROESSTER_MASSSTAB);
    expect(naechsteZoomstufe(KLEINSTER_MASSSTAB, -1)).toBe(KLEINSTER_MASSSTAB);
    expect([...ZOOMSTUFEN]).toStrictEqual(
      [...ZOOMSTUFEN].sort((a, b) => a - b),
    );
  });
});

describe("Verschieben und Begrenzen", () => {
  it("verschiebt um die gezogene Strecke, ohne zu zoomen", () => {
    expect(verschiebe({ x: 10, y: 20, massstab: 0.5 }, 30, -50)).toStrictEqual({
      x: 40,
      y: -30,
      massstab: 0.5,
    });
  });

  it("lässt die Zeichnung nie ganz aus dem Fenster verschwinden", () => {
    const weitLinksOben = begrenze(
      { x: -5000, y: -5000, massstab: 1 },
      ZEICHNUNG,
      FENSTER,
    );
    expect(weitLinksOben).toStrictEqual({
      x: SICHTBARER_REST - ZEICHNUNG.breite,
      y: SICHTBARER_REST - ZEICHNUNG.hoehe,
      massstab: 1,
    });

    const weitRechtsUnten = begrenze(
      { x: 5000, y: 5000, massstab: 0.5 },
      ZEICHNUNG,
      FENSTER,
    );
    expect(weitRechtsUnten).toStrictEqual({
      x: FENSTER.breite - SICHTBARER_REST,
      y: FENSTER.hoehe - SICHTBARER_REST,
      massstab: 0.5,
    });
  });

  it("lässt einen Ausschnitt innerhalb der Grenzen unverändert", () => {
    const ausschnitt = { x: -300, y: -100, massstab: 1 };
    expect(begrenze(ausschnitt, ZEICHNUNG, FENSTER)).toStrictEqual(ausschnitt);
  });

  it("hält eine sehr kleine Zeichnung ganz im Fenster", () => {
    const klein = { breite: 100, hoehe: 40 };
    expect(
      begrenze({ x: -500, y: 900, massstab: 0.2 }, klein, FENSTER),
    ).toStrictEqual({ x: 0, y: FENSTER.hoehe - 8, massstab: 0.2 });
  });
});

describe("Zentrieren", () => {
  it("stellt die Stelle in die Mitte des Fensters, im aktuellen Maßstab", () => {
    const ziel = { x: 1500, y: 700 };

    const ausschnitt = zentriere(0.67, ziel, FENSTER);

    expect(ausschnitt.massstab).toBe(0.67);
    nahe(imFenster(ausschnitt, ziel), { x: 400, y: 300 });
  });

  it("lässt sich jede Stelle der Zeichnung zentrieren, ohne dass die Begrenzung eingreift", () => {
    for (const ziel of [
      { x: 0, y: 0 },
      { x: ZEICHNUNG.breite, y: ZEICHNUNG.hoehe },
      { x: 0, y: ZEICHNUNG.hoehe },
    ]) {
      for (const massstab of [KLEINSTER_MASSSTAB, 1, GROESSTER_MASSSTAB]) {
        const zentriert = zentriere(massstab, ziel, FENSTER);
        expect(begrenze(zentriert, ZEICHNUNG, FENSTER)).toStrictEqual(
          zentriert,
        );
      }
    }
  });

  it("zeigt den ganzen Baum mittig, höchstens in Originalgröße", () => {
    const eingepasst = passeEin(ZEICHNUNG, FENSTER);
    // Die Breite bestimmt: (800 − 2 · Rand) / 2000.
    expect(eingepasst.massstab).toBeCloseTo(
      (FENSTER.breite - 2 * RAND_BEIM_ZEIGEN) / ZEICHNUNG.breite,
      9,
    );
    nahe(imFenster(eingepasst, { x: 1000, y: 500 }), { x: 400, y: 300 });
    const links = imFenster(eingepasst, { x: 0, y: 0 });
    const rechts = imFenster(eingepasst, { x: 2000, y: 1000 });
    expect(links.x).toBeCloseTo(RAND_BEIM_ZEIGEN, 6);
    expect(rechts.x).toBeCloseTo(FENSTER.breite - RAND_BEIM_ZEIGEN, 6);
    expect(links.y).toBeGreaterThan(0);
    expect(rechts.y).toBeLessThan(FENSTER.hoehe);

    // Ein kleiner Baum wird nicht vergrößert.
    expect(passeEin({ breite: 200, hoehe: 100 }, FENSTER).massstab).toBe(1);
    // Ein riesiger Baum bleibt bei der kleinsten Zoomstufe.
    expect(passeEin({ breite: 50_000, hoehe: 100 }, FENSTER).massstab).toBe(
      KLEINSTER_MASSSTAB,
    );
  });
});

describe("Eine Box ins Bild rücken", () => {
  const box = { x: 1000, y: 700, breite: 160, hoehe: 72 };

  it("lässt eine sichtbare Box, wo sie ist", () => {
    const ausschnitt = { x: -700, y: -200, massstab: 1 };
    expect(zeige(ausschnitt, box, FENSTER)).toStrictEqual(ausschnitt);
  });

  it("verschiebt eine Box außerhalb nur so weit, bis sie mit Abstand zum Rand ganz sichtbar ist", () => {
    // Rechts und unterhalb des Fensters.
    const nachher = zeige({ x: 0, y: 0, massstab: 1 }, box, FENSTER);
    const rechtsUnten = imFenster(nachher, {
      x: box.x + box.breite,
      y: box.y + box.hoehe,
    });
    expect(rechtsUnten).toStrictEqual({
      x: FENSTER.breite - RAND_BEIM_ZEIGEN,
      y: FENSTER.hoehe - RAND_BEIM_ZEIGEN,
    });

    // Links und oberhalb des Fensters.
    const vorher = zeige({ x: -1500, y: -900, massstab: 0.5 }, box, FENSTER);
    expect(imFenster(vorher, box)).toStrictEqual({
      x: RAND_BEIM_ZEIGEN,
      y: RAND_BEIM_ZEIGEN,
    });
    expect(vorher.massstab).toBe(0.5);
  });

  it("zeigt bei einer Box, die nicht ins Fenster passt, die linke obere Ecke", () => {
    const winzig = { breite: 100, hoehe: 50 };
    const nachher = zeige({ x: 0, y: 0, massstab: 2 }, box, winzig);
    expect(imFenster(nachher, box)).toStrictEqual({
      x: RAND_BEIM_ZEIGEN,
      y: RAND_BEIM_ZEIGEN,
    });
  });
});

describe("Gesten", () => {
  it("zoomt mit zwei Fingern nach ihrem Abstand und verschiebt mit ihrer Mitte", () => {
    const vorher: Ausschnitt = { x: 0, y: 0, massstab: 1 };
    const stelle = inZeichnung(vorher, { x: 200, y: 200 });

    const nachher = zweiFinger(
      vorher,
      [
        { x: 150, y: 200 },
        { x: 250, y: 200 },
      ],
      [
        { x: 200, y: 250 },
        { x: 400, y: 250 },
      ],
    );

    expect(nachher.massstab).toBeCloseTo(2, 9);
    // Was unter der alten Mitte lag, liegt unter der neuen.
    nahe(imFenster(nachher, stelle), { x: 300, y: 250 });
  });

  it("verschiebt bei zwei Fingern am selben Punkt nur", () => {
    const punkt = { x: 10, y: 10 };
    expect(
      zweiFinger(
        ANFANG,
        [punkt, punkt],
        [
          { x: 20, y: 15 },
          { x: 20, y: 15 },
        ],
      ),
    ).toStrictEqual({ x: 10, y: 5, massstab: 1 });
  });

  const bewegung = (angaben: Partial<Radbewegung>): Radbewegung => ({
    deltaX: 0,
    deltaY: 0,
    deltaMode: 0,
    zoomen: false,
    umschalt: false,
    punkt: { x: 100, y: 100 },
    ...angaben,
  });

  it("verschiebt mit dem Mausrad, mit Umschalt waagrecht", () => {
    expect(
      rad(ANFANG, bewegung({ deltaX: 10, deltaY: 30 }), FENSTER),
    ).toStrictEqual({ x: -10, y: -30, massstab: 1 });
    expect(
      rad(ANFANG, bewegung({ deltaY: 30, umschalt: true }), FENSTER),
    ).toStrictEqual({ x: -30, y: 0, massstab: 1 });
    // Zeilen und Seiten werden in Pixel umgerechnet.
    expect(
      rad(ANFANG, bewegung({ deltaY: 3, deltaMode: 1 }), FENSTER),
    ).toStrictEqual({ x: 0, y: -48, massstab: 1 });
    expect(
      rad(ANFANG, bewegung({ deltaY: 1, deltaMode: 2 }), FENSTER),
    ).toStrictEqual({ x: 0, y: -FENSTER.hoehe, massstab: 1 });
  });

  it("zoomt mit Strg und Mausrad um den Mauszeiger, nach oben größer", () => {
    const punkt = { x: 300, y: 120 };
    const stelle = inZeichnung(ANFANG, punkt);

    const groesser = rad(
      ANFANG,
      bewegung({ deltaY: -100, zoomen: true, punkt }),
      FENSTER,
    );
    const kleiner = rad(
      ANFANG,
      bewegung({ deltaY: 100, zoomen: true, punkt }),
      FENSTER,
    );

    expect(groesser.massstab).toBeGreaterThan(1);
    expect(kleiner.massstab).toBeLessThan(1);
    expect(groesser.massstab * kleiner.massstab).toBeCloseTo(1, 9);
    nahe(imFenster(groesser, stelle), punkt);
  });

  it("ordnet Pfeiltasten, Plus und Minus zu und lässt Tasten mit Strg, Alt oder ⌘ dem Browser", () => {
    const taste = (
      key: string,
      mehr: Partial<Record<"ctrlKey" | "altKey" | "metaKey", boolean>> = {},
    ) =>
      tastenaktion({
        key,
        ctrlKey: false,
        altKey: false,
        metaKey: false,
        ...mehr,
      });

    // Die Pfeiltaste bewegt den Blick: Nach rechts schauen schiebt die Zeichnung nach links.
    expect(taste("ArrowRight")).toStrictEqual({
      art: "verschieben",
      dx: -48,
      dy: 0,
    });
    expect(taste("ArrowLeft")).toStrictEqual({
      art: "verschieben",
      dx: 48,
      dy: 0,
    });
    expect(taste("ArrowUp")).toStrictEqual({
      art: "verschieben",
      dx: 0,
      dy: 48,
    });
    expect(taste("ArrowDown")).toStrictEqual({
      art: "verschieben",
      dx: 0,
      dy: -48,
    });
    expect(taste("+")).toStrictEqual({ art: "zoomen", richtung: 1 });
    expect(taste("=")).toStrictEqual({ art: "zoomen", richtung: 1 });
    expect(taste("-")).toStrictEqual({ art: "zoomen", richtung: -1 });
    expect(taste("+", { ctrlKey: true })).toBeUndefined();
    expect(taste("ArrowUp", { altKey: true })).toBeUndefined();
    expect(taste("-", { metaKey: true })).toBeUndefined();
    expect(taste("Enter")).toBeUndefined();
    expect(taste("Tab")).toBeUndefined();
  });
});

describe("Boxen der Anordnung in Pixeln", () => {
  const person = (nummer: number, vorname: string): Person =>
    erstellePerson(
      personIdSchema().parse(
        `00000000-0000-4000-8000-${String(nummer).padStart(12, "0")}`,
      ),
      { vorname },
    );
  const ANNA = person(1, "Anna");
  const BEN = person(2, "Ben");
  const sanduhr = bildeSanduhr(ANNA.id, {
    personen: [ANNA, BEN],
    elternKindBeziehungen: [],
    partnerschaften: [
      erstellePartnerschaft(
        partnerschaftIdSchema().parse("00000000-0000-4000-8000-000000000003"),
        { personIds: [ANNA.id, BEN.id] },
      ),
    ],
    lebensereignisse: [],
  });
  if (sanduhr === undefined) {
    throw new Error("Erwartet wurde eine Sanduhr.");
  }
  const anordnung = ordneAn(sanduhr);

  it("rechnet die Box einer Person und die ganze Zeichnung von rem in Pixel um", () => {
    const anna = boxRechteck(anordnung, ANNA.id, 16);
    const ben = boxRechteck(anordnung, BEN.id, 16);

    expect(anna).toStrictEqual({
      x: MASSE.rand * 16,
      y: MASSE.rand * 16,
      breite: MASSE.boxBreite * 16,
      hoehe: MASSE.boxHoehe * 16,
    });
    expect(ben?.x).toBe((MASSE.rand + MASSE.boxBreite + MASSE.abstandX) * 16);
    expect(anna === undefined ? undefined : mitteVon(anna)).toStrictEqual({
      x: (MASSE.rand + MASSE.boxBreite / 2) * 16,
      y: (MASSE.rand + MASSE.boxHoehe / 2) * 16,
    });
    expect(zeichnungsgroesse(anordnung, 20)).toStrictEqual({
      breite: anordnung.breite * 20,
      hoehe: anordnung.hoehe * 20,
    });
  });

  it("liefert für eine Person außerhalb der Sanduhr nichts", () => {
    expect(
      boxRechteck(anordnung, "00000000-0000-4000-8000-000000000099", 16),
    ).toBeUndefined();
  });
});
