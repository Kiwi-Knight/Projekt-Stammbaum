/**
 * Fehler der API für ein Formular (docs/ARCHITECTURE.md, „Anwendungsfälle“):
 * Meldungen zu ungültigen Angaben stehen an ihren Feldern, alle übrigen
 * Fehler als Meldung für das Formular als Ganzes.
 */

import type { Eingabefehler } from "@/application/anwendungsfall";

export interface Formularfehler<F extends string = string> {
  /** Meldungen je Feld. */
  readonly felder: Readonly<Partial<Record<F, string>>>;
  /** Meldung für das Formular als Ganzes. */
  readonly allgemein?: string;
}

/** Ein Fehler, wie die API ihn liefert. */
export interface Apifehler {
  readonly code: string;
  readonly meldung: string;
  readonly eingabefehler?: readonly Eingabefehler[];
}

/**
 * Ordnet einen Fehler der API den Feldern zu. `feldZu` bestimmt das Feld zu
 * einem Feldpfad der Anwendungsfälle (z. B. „geburtsdatum.tag“) oder
 * `undefined`, wenn die Angabe kein Feld des Formulars ist. Bei ungültigen
 * Angaben stehen die Meldungen an ihren Feldern, die übrigen als Meldung für
 * das Formular; jeder andere Fehler ist eine Meldung für das Formular.
 */
export function formularfehlerZu<F extends string>(
  fehler: Apifehler,
  feldZu: (pfad: string) => F | undefined,
): Formularfehler<F> {
  const felder: Partial<Record<F, string>> = {};
  if (fehler.code !== "ungueltige-eingabe" || !fehler.eingabefehler) {
    return { felder, allgemein: fehler.meldung };
  }
  const uebrige: string[] = [];
  for (const { feld, meldung } of fehler.eingabefehler) {
    const name = feldZu(feld);
    if (name === undefined) {
      uebrige.push(meldung);
    } else {
      const bisher = felder[name];
      felder[name] = bisher === undefined ? meldung : `${bisher} ${meldung}`;
    }
  }
  return {
    felder,
    allgemein:
      Object.keys(felder).length === 0
        ? fehler.meldung
        : ["Bitte die markierten Angaben prüfen.", ...uebrige].join(" "),
  };
}
