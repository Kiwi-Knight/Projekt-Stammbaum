/**
 * Gemeinsame Bausteine der Anwendungsfälle: Umgebung, Ergebnis und Fehler.
 *
 * Grundlage: docs/ARCHITECTURE.md, Abschnitt „Schichtengrenzen“
 * (Application).
 *
 * - Anwendungsfälle nehmen Eingaben ungeprüft entgegen, etwa aus einer API,
 *   und prüfen sie mit den Domain-Schemas.
 * - Erwartbare Fehler (ungültige Eingabe, nicht gefunden, blockiertes
 *   Löschen) sind Ergebnisse mit verständlicher Meldung, keine Ausnahmen.
 *   Unerwartete Fehler – Datenbank nicht erreichbar, beschädigte gespeicherte
 *   Daten (`Speicherfehler`) – werden weitergereicht.
 */

import type { z } from "zod";

import type { Repositories } from "./repositories";

/** Was die Anwendungsfälle von außen brauchen. */
export interface Anwendungsumgebung {
  readonly repositories: Repositories;
  /**
   * Erzeugt die ID eines neuen Datensatzes, eine UUID in Kleinbuchstaben.
   * Ohne Angabe: `crypto.randomUUID`. Tests geben feste IDs vor.
   */
  readonly neueId?: () => string;
}

/** Eine ungültige Angabe. */
export interface Eingabefehler {
  /**
   * Pfad der Angabe, z. B. „geburtsdatum.tag“; leer, wenn die Eingabe als
   * Ganzes betroffen ist.
   */
  readonly feld: string;
  /** Für Benutzer verständliche Meldung. */
  readonly meldung: string;
}

export type Anwendungsfehler =
  | {
      readonly code: "ungueltige-eingabe";
      /** Zusammenfassung mit allen Meldungen der einzelnen Angaben. */
      readonly meldung: string;
      readonly eingabefehler: readonly Eingabefehler[];
    }
  | { readonly code: "nicht-gefunden"; readonly meldung: string };

/** Ergebnis eines Anwendungsfalls: der Wert oder ein erwartbarer Fehler. */
export type Ergebnis<T, F = Anwendungsfehler> =
  | { readonly ok: true; readonly wert: T }
  | { readonly ok: false; readonly fehler: F };

export function erfolg<T>(wert: T): { readonly ok: true; readonly wert: T } {
  return { ok: true, wert };
}

export function fehlschlag<F>(fehler: F): {
  readonly ok: false;
  readonly fehler: F;
} {
  return { ok: false, fehler };
}

export interface Pruefkontext {
  /** Erster Satz der Meldung, z. B. „Die Person kann nicht angelegt werden.“ */
  readonly einleitung: string;
  /**
   * Namen von Angaben, deren Meldungen ihn nicht selbst nennen; er wird der
   * Meldung vorangestellt (z. B. „Geburtsdatum: Der Tag muss …“).
   */
  readonly bezeichnungen?: Readonly<Record<string, string>>;
  /** Pfad der geprüften Eingabe, wenn sie selbst ein Feld ist, z. B. „id“. */
  readonly feld?: string;
}

/**
 * Prüft eine Eingabe mit einem Schema. Ist sie ungültig, entsteht der Fehler
 * „ungueltige-eingabe“ mit einer Meldung je Angabe.
 */
export function pruefeEingabe<S extends z.ZodType>(
  schema: S,
  eingabe: unknown,
  kontext: Pruefkontext,
): Ergebnis<z.output<S>> {
  const ergebnis = schema.safeParse(eingabe);
  if (ergebnis.success) {
    return erfolg(ergebnis.data);
  }
  const eingabefehler = ergebnis.error.issues.map((issue): Eingabefehler => {
    const pfad = [
      ...(kontext.feld === undefined ? [] : [kontext.feld]),
      ...issue.path.map(String),
    ];
    const erste = issue.path[0];
    const bezeichnung =
      erste === undefined ? undefined : kontext.bezeichnungen?.[String(erste)];
    return {
      feld: pfad.join("."),
      meldung:
        bezeichnung === undefined
          ? issue.message
          : `${bezeichnung}: ${issue.message}`,
    };
  });
  return fehlschlag({
    code: "ungueltige-eingabe",
    meldung: [
      kontext.einleitung,
      ...eingabefehler.map((fehler) => fehler.meldung),
    ].join(" "),
    eingabefehler,
  });
}
