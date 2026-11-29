/**
 * Rückmeldung über einen Seitenwechsel hinweg, etwa „… ist angelegt.“ samt
 * Warnungen auf der Seite der neuen Person.
 *
 * Sie liegt nur im Arbeitsspeicher des Browsers und verschwindet, sobald die
 * Zielseite sie angezeigt hat, spätestens mit dem Neuladen der Seite.
 * Personendaten gelangen so weder in die Adresse noch in einen Speicher des
 * Browsers. Hinterlegt wird nur in Ereignissen des Browsers, nie beim Rendern
 * auf dem Server.
 */

import { useEffect, useState } from "react";

import type { Warnung } from "@/domain/warnungen";

export interface Rueckmeldung {
  readonly meldung: string;
  /** Warnungen des Anwendungsfalls; leer oder fehlend: kein Hinweis. */
  readonly warnungen?: readonly Warnung[];
}

const hinterlegt = new Map<string, Rueckmeldung>();

/** Hinterlegt eine Rückmeldung für die Seite unter `pfad`. */
export function hinterlegeRueckmeldung(
  pfad: string,
  rueckmeldung: Rueckmeldung,
): void {
  hinterlegt.set(pfad, rueckmeldung);
}

/** Die für `pfad` hinterlegte Rückmeldung; sie bleibt hinterlegt. */
export function hinterlegteRueckmeldung(
  pfad: string,
): Rueckmeldung | undefined {
  return hinterlegt.get(pfad);
}

export function verwirfRueckmeldung(pfad: string): void {
  hinterlegt.delete(pfad);
}

/**
 * Die Rückmeldung der Seite unter `pfad` als Zustand. Beim Rendern wird sie
 * nur gelesen und erst entfernt, wenn die Seite steht: So geht sie nicht
 * verloren, falls React ein Rendern verwirft und wiederholt.
 */
export function useRueckmeldung(pfad: string) {
  const zustand = useState(() => hinterlegteRueckmeldung(pfad));
  useEffect(() => {
    verwirfRueckmeldung(pfad);
  }, [pfad]);
  return zustand;
}
