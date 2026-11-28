/**
 * Gemeinsame Bausteine der Anwendungsfälle: Umgebung, Ergebnis und Fehler.
 *
 * Grundlage: docs/ARCHITECTURE.md, Abschnitt „Schichtengrenzen“
 * (Application).
 *
 * - Anwendungsfälle nehmen Eingaben ungeprüft entgegen, etwa aus einer API,
 *   und prüfen sie mit den Domain-Schemas.
 * - Erwartbare Fehler (ungültige Eingabe, nicht gefunden, verletzte
 *   Fachregel, blockiertes Löschen) sind Ergebnisse mit verständlicher
 *   Meldung, keine Ausnahmen.
 *   Unerwartete Fehler – Datenbank nicht erreichbar, beschädigte gespeicherte
 *   Daten (`Speicherfehler`) – werden weitergereicht.
 */

import type { z } from "zod";

import type { PersonId } from "@/domain/person";
import type { Validierungsfehler } from "@/domain/validierung";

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

/** Ungültige Angaben, mit einer Meldung je Angabe. */
export interface UngueltigeEingabe {
  readonly code: "ungueltige-eingabe";
  /** Zusammenfassung mit allen Meldungen der einzelnen Angaben. */
  readonly meldung: string;
  readonly eingabefehler: readonly Eingabefehler[];
}

export type Anwendungsfehler =
  | UngueltigeEingabe
  | { readonly code: "nicht-gefunden"; readonly meldung: string };

/**
 * Die Datenbank enthält bereits Daten, der Anwendungsfall schreibt aber nur
 * in eine leere (Beispielstammbaum, Import eines Voll-Backups). Es wurde
 * nichts geändert.
 */
export interface BestandNichtLeer {
  readonly code: "bestand-nicht-leer";
  readonly meldung: string;
}

/** Ergebnis eines Anwendungsfalls: der Wert oder ein erwartbarer Fehler. */
export type Ergebnis<T, F = Anwendungsfehler> =
  | { readonly ok: true; readonly wert: T }
  | { readonly ok: false; readonly fehler: F };

/**
 * Eine blockierende Fachregel verbietet das Speichern (docs/DOMAIN_MODEL.md,
 * „Blockierende Regeln“), z. B. Selbstbezug oder ein Kreis in der Abstammung.
 */
export interface RegelVerletzt {
  readonly code: "regel-verletzt";
  /** Einleitung und die Meldungen aller Verstöße. */
  readonly meldung: string;
  /** Die einzelnen Verstöße mit Code und betroffenen Personen. */
  readonly verstoesse: readonly Validierungsfehler[];
}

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
): Ergebnis<z.output<S>, UngueltigeEingabe> {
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
  return ungueltigeEingabe(kontext.einleitung, eingabefehler);
}

/** Der Fehler „ungueltige-eingabe“: die Einleitung und je Angabe eine Meldung. */
export function ungueltigeEingabe(
  einleitung: string,
  eingabefehler: readonly Eingabefehler[],
): { readonly ok: false; readonly fehler: UngueltigeEingabe } {
  return fehlschlag({
    code: "ungueltige-eingabe",
    meldung: [
      einleitung,
      ...eingabefehler.map((fehler) => fehler.meldung),
    ].join(" "),
    eingabefehler,
  });
}

/** Der Fehler „nicht-gefunden“, z. B. „… Es ist keine Partnerschaft mit der ID … erfasst.“ */
export function nichtErfasst(
  einleitung: string,
  gegenstand: string,
  id: string,
): { readonly ok: false; readonly fehler: Anwendungsfehler } {
  return fehlschlag({
    code: "nicht-gefunden",
    meldung: `${einleitung} Es ist ${gegenstand} mit der ID ${id} erfasst.`,
  });
}

/** Der Fehler „regel-verletzt“ mit den Meldungen aller Verstöße. */
export function regelVerletzt(
  einleitung: string,
  verstoesse: readonly Validierungsfehler[],
): { readonly ok: false; readonly fehler: RegelVerletzt } {
  return fehlschlag({
    code: "regel-verletzt",
    meldung: [einleitung, ...verstoesse.map((fehler) => fehler.meldung)].join(
      " ",
    ),
    verstoesse,
  });
}

/** Erfasste und archivierte Personen, für Validierung und Warnungen. */
export interface Personenbestand {
  /** IDs aller erfassten Personen einschließlich der archivierten. */
  readonly personIds: ReadonlySet<PersonId>;
  readonly archiviertePersonIds: ReadonlySet<PersonId>;
}

export async function ladePersonenbestand(
  repositories: Repositories,
): Promise<Personenbestand> {
  const personen = await repositories.personen.alle();
  return {
    personIds: new Set(personen.map((person) => person.id)),
    archiviertePersonIds: new Set(
      personen.filter((person) => person.archiviert).map((person) => person.id),
    ),
  };
}
