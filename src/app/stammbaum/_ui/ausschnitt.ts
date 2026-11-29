/**
 * Der sichtbare Ausschnitt der interaktiven Ansicht: Verschieben, Zoomen und
 * Zentrieren als reine Rechnung, ohne Browser testbar.
 *
 * Grundlage: docs/UI_SPEC.md („Interaktive Stammbaumansicht“). Die Sanduhr
 * selbst ordnet `ordneAn` an wie in der klassischen Ansicht; hier wird nur
 * bestimmt, welcher Teil davon im Fenster erscheint. Der Ausschnitt ist
 * reiner Ansichtszustand und ändert keine fachlichen Daten.
 *
 * Alle Längen in Pixeln: `x` und `y` sind die Verschiebung der Zeichnung im
 * Fenster, `massstab` ihre Vergrößerung. Ein Punkt der Zeichnung an der Stelle
 * `p` erscheint im Fenster an `x + p · massstab`.
 */

import type { PersonId } from "@/domain/person";

import { type Anordnung, MASSE } from "./anordnung";

export interface Ausschnitt {
  readonly x: number;
  readonly y: number;
  readonly massstab: number;
}

export interface Punkt {
  readonly x: number;
  readonly y: number;
}

export interface Groesse {
  readonly breite: number;
  readonly hoehe: number;
}

/** Ein Rechteck der Zeichnung in Pixeln bei Maßstab 1. */
export interface Rechteck extends Punkt, Groesse {}

/** Zoomstufen der Knöpfe; Mausrad und zwei Finger zoomen stufenlos dazwischen. */
export const ZOOMSTUFEN = [
  0.2, 0.3, 0.4, 0.5, 0.67, 0.8, 1, 1.25, 1.5, 2,
] as const;
export const KLEINSTER_MASSSTAB: number = Math.min(...ZOOMSTUFEN);
export const GROESSTER_MASSSTAB: number = Math.max(...ZOOMSTUFEN);

/** So viel der Zeichnung bleibt beim Verschieben mindestens im Fenster. */
export const SICHTBARER_REST = 48;
/** Abstand zum Fensterrand, wenn eine Person ins Bild gerückt wird. */
export const RAND_BEIM_ZEIGEN = 16;
/** Schritt der Pfeiltasten. */
export const TASTENSCHRITT = 48;
/** Ab dieser Strecke ist ein Druck auf die Zeichnung ein Ziehen, kein Klick. */
export const ZIEHSCHWELLE = 4;

export const ANFANG: Ausschnitt = { x: 0, y: 0, massstab: 1 };

/** Hält den Maßstab zwischen kleinster und größter Zoomstufe. */
export function begrenzeMassstab(massstab: number): number {
  return Math.min(GROESSTER_MASSSTAB, Math.max(KLEINSTER_MASSSTAB, massstab));
}

/** Die nächste Zoomstufe über (`+1`) oder unter (`-1`) dem Maßstab. */
export function naechsteZoomstufe(massstab: number, richtung: 1 | -1): number {
  // Eine kleine Toleranz, damit ein stufenlos erreichter Wert knapp neben
  // einer Stufe nicht dieselbe Stufe noch einmal ergibt.
  const toleranz = 0.001;
  if (richtung === 1) {
    return (
      ZOOMSTUFEN.find((stufe) => stufe > massstab + toleranz) ??
      GROESSTER_MASSSTAB
    );
  }
  return (
    [...ZOOMSTUFEN].reverse().find((stufe) => stufe < massstab - toleranz) ??
    KLEINSTER_MASSSTAB
  );
}

/** Verschiebt die Zeichnung um `dx`, `dy` Pixel im Fenster. */
export function verschiebe(
  ausschnitt: Ausschnitt,
  dx: number,
  dy: number,
): Ausschnitt {
  return { ...ausschnitt, x: ausschnitt.x + dx, y: ausschnitt.y + dy };
}

/**
 * Zoomt auf den Maßstab `massstab` (begrenzt); der Punkt `um` des Fensters
 * zeigt danach dieselbe Stelle der Zeichnung wie vorher.
 */
export function zoomeAuf(
  ausschnitt: Ausschnitt,
  massstab: number,
  um: Punkt,
): Ausschnitt {
  const neu = begrenzeMassstab(massstab);
  const faktor = neu / ausschnitt.massstab;
  return {
    x: um.x - (um.x - ausschnitt.x) * faktor,
    y: um.y - (um.y - ausschnitt.y) * faktor,
    massstab: neu,
  };
}

/** Stellt die Stelle `ziel` der Zeichnung in die Mitte des Fensters. */
export function zentriere(
  massstab: number,
  ziel: Punkt,
  fenster: Groesse,
): Ausschnitt {
  return {
    x: fenster.breite / 2 - ziel.x * massstab,
    y: fenster.hoehe / 2 - ziel.y * massstab,
    massstab,
  };
}

/**
 * Zeigt die ganze Zeichnung mittig im Fenster, höchstens in Originalgröße und
 * nie kleiner als die kleinste Zoomstufe.
 */
export function passeEin(
  zeichnung: Groesse,
  fenster: Groesse,
  rand = RAND_BEIM_ZEIGEN,
): Ausschnitt {
  const massstab = begrenzeMassstab(
    Math.min(
      1,
      (fenster.breite - 2 * rand) / zeichnung.breite,
      (fenster.hoehe - 2 * rand) / zeichnung.hoehe,
    ),
  );
  return zentriere(
    massstab,
    { x: zeichnung.breite / 2, y: zeichnung.hoehe / 2 },
    fenster,
  );
}

/**
 * Rückt ein Rechteck der Zeichnung mit möglichst kleiner Verschiebung ganz
 * ins Fenster; ist es schon sichtbar, bleibt alles, wie es ist. Passt es
 * nicht ganz hinein, steht seine linke obere Ecke im Bild.
 */
export function zeige(
  ausschnitt: Ausschnitt,
  rechteck: Rechteck,
  fenster: Groesse,
  rand = RAND_BEIM_ZEIGEN,
): Ausschnitt {
  const achse = (
    verschiebung: number,
    anfang: number,
    laenge: number,
    platz: number,
  ) => {
    const links = verschiebung + anfang * ausschnitt.massstab;
    const rechts = links + laenge * ausschnitt.massstab;
    if (links < rand) {
      return verschiebung + rand - links;
    }
    if (rechts > platz - rand) {
      return verschiebung - Math.min(rechts - (platz - rand), links - rand);
    }
    return verschiebung;
  };
  return {
    x: achse(ausschnitt.x, rechteck.x, rechteck.breite, fenster.breite),
    y: achse(ausschnitt.y, rechteck.y, rechteck.hoehe, fenster.hoehe),
    massstab: ausschnitt.massstab,
  };
}

/**
 * Hält die Zeichnung im Fenster: Von ihr bleiben in jeder Richtung mindestens
 * `rest` Pixel sichtbar (oder die ganze Zeichnung, wenn sie kleiner ist), so
 * dass sie sich nicht aus dem Blick schieben lässt.
 */
export function begrenze(
  ausschnitt: Ausschnitt,
  zeichnung: Groesse,
  fenster: Groesse,
  rest = SICHTBARER_REST,
): Ausschnitt {
  const achse = (verschiebung: number, laenge: number, platz: number) => {
    const sichtbar = Math.min(rest, laenge, platz);
    const kleinste = sichtbar - laenge;
    const groesste = platz - sichtbar;
    return Math.min(groesste, Math.max(kleinste, verschiebung));
  };
  return {
    x: achse(
      ausschnitt.x,
      zeichnung.breite * ausschnitt.massstab,
      fenster.breite,
    ),
    y: achse(
      ausschnitt.y,
      zeichnung.hoehe * ausschnitt.massstab,
      fenster.hoehe,
    ),
    massstab: ausschnitt.massstab,
  };
}

/**
 * Zwei Finger: Der Abstand der Finger bestimmt den Zoom, ihre Mitte die
 * Verschiebung. Die Stelle der Zeichnung unter der alten Mitte liegt danach
 * unter der neuen.
 */
export function zweiFinger(
  ausschnitt: Ausschnitt,
  vorher: readonly [Punkt, Punkt],
  nachher: readonly [Punkt, Punkt],
): Ausschnitt {
  const abstandVorher = abstand(...vorher);
  const abstandNachher = abstand(...nachher);
  const mitteVorher = mittelpunkt(...vorher);
  const mitteNachher = mittelpunkt(...nachher);
  const gezoomt =
    abstandVorher > 0
      ? zoomeAuf(
          ausschnitt,
          ausschnitt.massstab * (abstandNachher / abstandVorher),
          mitteVorher,
        )
      : ausschnitt;
  return verschiebe(
    gezoomt,
    mitteNachher.x - mitteVorher.x,
    mitteNachher.y - mitteVorher.y,
  );
}

/** Ein Ereignis des Mausrads oder der Gesten eines Touchpads. */
export interface Radbewegung {
  readonly deltaX: number;
  readonly deltaY: number;
  /** 0: Pixel, 1: Zeilen, 2: Seiten (wie `WheelEvent.deltaMode`). */
  readonly deltaMode: number;
  /** Strg oder ⌘ gedrückt; ein Touchpad meldet so auch das Spreizen. */
  readonly zoomen: boolean;
  readonly umschalt: boolean;
  /** Lage des Mauszeigers im Fenster. */
  readonly punkt: Punkt;
}

/** Pixel je Zeile, wenn das Mausrad in Zeilen meldet. */
const ZEILE = 16;
/** Wie stark eine Raddrehung zoomt: 100 Pixel ergeben etwa ein Fünftel. */
const RADZOOM = 0.002;

/**
 * Das Mausrad verschiebt die Zeichnung, mit Umschalt waagrecht; mit Strg
 * oder ⌘ (und beim Spreizen auf dem Touchpad) zoomt es um den Mauszeiger.
 */
export function rad(
  ausschnitt: Ausschnitt,
  bewegung: Radbewegung,
  fenster: Groesse,
): Ausschnitt {
  const einheit =
    bewegung.deltaMode === 1
      ? ZEILE
      : bewegung.deltaMode === 2
        ? fenster.hoehe
        : 1;
  const dx = bewegung.deltaX * einheit;
  const dy = bewegung.deltaY * einheit;
  if (bewegung.zoomen) {
    return zoomeAuf(
      ausschnitt,
      ausschnitt.massstab * Math.exp(-dy * RADZOOM),
      bewegung.punkt,
    );
  }
  if (bewegung.umschalt && dx === 0) {
    return verschiebe(ausschnitt, -dy, 0);
  }
  return verschiebe(ausschnitt, -dx, -dy);
}

export type Tastenaktion =
  | { readonly art: "verschieben"; readonly dx: number; readonly dy: number }
  | { readonly art: "zoomen"; readonly richtung: 1 | -1 };

/**
 * Tasten im Fenster: Pfeiltasten verschieben den Ausschnitt in ihre Richtung,
 * Plus und Minus zoomen. Mit Strg, Alt oder ⌘ bleibt die Taste dem Browser.
 */
export function tastenaktion(taste: {
  readonly key: string;
  readonly ctrlKey: boolean;
  readonly altKey: boolean;
  readonly metaKey: boolean;
}): Tastenaktion | undefined {
  if (taste.ctrlKey || taste.altKey || taste.metaKey) {
    return undefined;
  }
  switch (taste.key) {
    case "ArrowLeft":
      return { art: "verschieben", dx: TASTENSCHRITT, dy: 0 };
    case "ArrowRight":
      return { art: "verschieben", dx: -TASTENSCHRITT, dy: 0 };
    case "ArrowUp":
      return { art: "verschieben", dx: 0, dy: TASTENSCHRITT };
    case "ArrowDown":
      return { art: "verschieben", dx: 0, dy: -TASTENSCHRITT };
    case "+":
    case "=":
      return { art: "zoomen", richtung: 1 };
    case "-":
      return { art: "zoomen", richtung: -1 };
    default:
      return undefined;
  }
}

/** Größe der ganzen Zeichnung in Pixeln bei Maßstab 1. */
export function zeichnungsgroesse(
  anordnung: Anordnung,
  remPixel: number,
): Groesse {
  return {
    breite: anordnung.breite * remPixel,
    hoehe: anordnung.hoehe * remPixel,
  };
}

/** Die Box einer Person in Pixeln bei Maßstab 1; fehlt sie, `undefined`. */
export function boxRechteck(
  anordnung: Anordnung,
  personId: PersonId | string,
  remPixel: number,
): Rechteck | undefined {
  for (const zeile of anordnung.zeilen) {
    const box = zeile.boxen.find((kandidat) => kandidat.person.id === personId);
    if (box !== undefined) {
      return {
        x: box.x * remPixel,
        y: box.y * remPixel,
        breite: MASSE.boxBreite * remPixel,
        hoehe: MASSE.boxHoehe * remPixel,
      };
    }
  }
  return undefined;
}

/** Die Mitte eines Rechtecks. */
export function mitteVon(rechteck: Rechteck): Punkt {
  return {
    x: rechteck.x + rechteck.breite / 2,
    y: rechteck.y + rechteck.hoehe / 2,
  };
}

function abstand(a: Punkt, b: Punkt): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function mittelpunkt(a: Punkt, b: Punkt): Punkt {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}
