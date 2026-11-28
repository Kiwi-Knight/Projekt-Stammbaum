/**
 * Verbindung zur PostgreSQL aus der Umgebungsvariable DATABASE_URL, für
 * Skripte wie `npm run db:seed`.
 *
 * Grundlage: CLAUDE.md („Daten, Datenschutz und Portabilität“:
 * deployment-spezifische Werte kommen aus Umgebungsvariablen).
 *
 * - DATABASE_URL wird vor dem Verbinden geprüft. Fehlt sie oder ist sie keine
 *   PostgreSQL-Adresse, kommt ein `Verbindungsfehler` mit verständlicher
 *   Meldung; die Adresse selbst wird nicht ausgegeben.
 * - `verstaendlicheMeldung` übersetzt Verbindungs- und Datenbankfehler (Server
 *   nicht erreichbar, Anmeldung fehlgeschlagen, Datenbank fehlt, Schema nicht
 *   migriert) in eine Meldung für Benutzer. Die Texte entsprechen denen von
 *   `npm run db:migrate` (`scripts/db-migrate.mjs`).
 * - `ohnePasswort` entfernt das Passwort aus jeder Meldung, die ausgegeben
 *   wird.
 */

import { drizzle } from "drizzle-orm/node-postgres";

import type { Datenbank } from "./repositories";

const BEISPIEL_URL = "postgresql://benutzer:passwort@127.0.0.1:5432/datenbank";
const VERBINDUNGS_TIMEOUT_MS = 10_000;

/** DATABASE_URL fehlt oder ist ungültig; `message` ist verständlich. */
export class Verbindungsfehler extends Error {
  constructor(meldung: string) {
    super(meldung);
    this.name = "Verbindungsfehler";
  }
}

/** Eine geprüfte DATABASE_URL. */
export interface Datenbankadresse {
  /** Die Adresse, wie sie angegeben wurde; enthält das Passwort. */
  readonly url: string;
  readonly hostname: string;
  /** Server und Port für Meldungen, z. B. „127.0.0.1:5432“. */
  readonly ziel: string;
  /** Name der Datenbank für Meldungen. */
  readonly datenbank: string;
  /** Das Passwort, damit Meldungen es auslassen können; leer, wenn keins. */
  readonly passwort: string;
}

/** Eine offene Verbindung; `schliesse` gibt sie wieder frei. */
export interface Datenbankverbindung {
  readonly db: Datenbank;
  schliesse(): Promise<void>;
}

/** Dekodiert %-Kodierung; bei fehlerhafter Kodierung bleibt der Text, wie er ist. */
function dekodiert(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/** Prüft den Wert von DATABASE_URL. */
export function leseDatenbankadresse(
  wert: string | undefined,
): Datenbankadresse {
  const url = wert?.trim();
  if (!url) {
    throw new Verbindungsfehler(
      "DATABASE_URL fehlt. Bitte .env aus .env.example anlegen oder die Umgebungsvariable DATABASE_URL setzen.",
    );
  }
  let adresse: URL | undefined;
  try {
    adresse = new URL(url);
  } catch {
    adresse = undefined;
  }
  if (
    !adresse ||
    !["postgres:", "postgresql:"].includes(adresse.protocol) ||
    !adresse.hostname
  ) {
    throw new Verbindungsfehler(
      `DATABASE_URL ist keine gültige PostgreSQL-Adresse. Erwartet wird zum Beispiel ${BEISPIEL_URL}.`,
    );
  }
  return {
    url,
    hostname: adresse.hostname,
    ziel: `${adresse.hostname}:${adresse.port || "5432"}`,
    datenbank: dekodiert(adresse.pathname.replace(/^\//, "")),
    passwort: adresse.password,
  };
}

export interface Verbindungsoptionen {
  /** Höchstzahl gleichzeitiger Verbindungen; ohne Angabe eine (Skripte). */
  readonly verbindungen?: number;
  /**
   * Meldet den Fehler einer gerade ruhenden Verbindung, etwa nach einem
   * Neustart der Datenbank. Die Verbindung wird verworfen, der nächste
   * Zugriff baut eine neue auf; der Prozess läuft weiter.
   */
  readonly beiFehlerRuhenderVerbindung?: (fehler: Error) => void;
}

/**
 * Öffnet eine Verbindung (node-postgres) zur angegebenen Adresse. Verbunden
 * wird erst beim ersten Zugriff; Fehler zeigen sich dort.
 */
export function oeffneDatenbank(
  adresse: Datenbankadresse,
  optionen: Verbindungsoptionen = {},
): Datenbankverbindung {
  const db = drizzle({
    connection: {
      connectionString: adresse.url,
      max: optionen.verbindungen ?? 1,
      connectionTimeoutMillis: VERBINDUNGS_TIMEOUT_MS,
    },
  });
  // Ohne Empfänger würde node-postgres den Prozess an einem solchen Fehler
  // beenden.
  db.$client.on("error", optionen.beiFehlerRuhenderVerbindung ?? (() => {}));
  return { db, schliesse: () => db.$client.end() };
}

/** Ein Fehler samt seiner Ursachen (`cause`, `AggregateError`). */
function* fehlerkette(
  fehler: unknown,
  gesehen = new Set<object>(),
): Generator<{ readonly code?: unknown; readonly message?: unknown }> {
  if (!fehler || typeof fehler !== "object" || gesehen.has(fehler)) {
    return;
  }
  gesehen.add(fehler);
  yield fehler;
  yield* fehlerkette((fehler as { cause?: unknown }).cause, gesehen);
  const einzelfehler = (fehler as { errors?: unknown }).errors;
  if (Array.isArray(einzelfehler)) {
    for (const glied of einzelfehler) {
      yield* fehlerkette(glied, gesehen);
    }
  }
}

/**
 * Übersetzt einen Verbindungs- oder Datenbankfehler in eine verständliche
 * Meldung; `undefined`, wenn der Fehler keiner der bekannten ist.
 */
export function verstaendlicheMeldung(
  fehler: unknown,
  adresse: Datenbankadresse,
): string | undefined {
  const { ziel, datenbank, hostname } = adresse;
  for (const glied of fehlerkette(fehler)) {
    switch (glied.code) {
      case "ECONNREFUSED":
        return `Keine Verbindung zur Datenbank unter ${ziel}. Läuft PostgreSQL? Mit Docker startet „npm run db:up“ die Datenbank.`;
      case "ENOTFOUND":
      case "EAI_AGAIN":
        return `Der Datenbankserver „${hostname}“ wurde nicht gefunden. Bitte DATABASE_URL prüfen.`;
      case "28P01":
      case "28000":
        return `Die Anmeldung an der Datenbank unter ${ziel} ist fehlgeschlagen. Bitte Benutzer und Passwort in DATABASE_URL prüfen.`;
      case "3D000":
        return `Die Datenbank „${datenbank}“ gibt es unter ${ziel} nicht. Bitte DATABASE_URL prüfen.`;
      // Tabelle oder Spalte fehlt: Die Migrationen sind nicht ausgeführt.
      case "42P01":
      case "42703":
        return `Das Datenbankschema in „${datenbank}“ fehlt oder ist nicht auf dem aktuellen Stand. Bitte zuerst „npm run db:migrate“ ausführen.`;
    }
    if (typeof glied.message === "string" && /timeout/i.test(glied.message)) {
      return `Zeitüberschreitung beim Verbinden mit ${ziel}. Läuft PostgreSQL, und stimmt DATABASE_URL?`;
    }
  }
  return undefined;
}

/** Die Meldung der innersten Ursache eines Fehlers. */
export function ursacheVon(fehler: unknown): string {
  const letzte = [...fehlerkette(fehler)].at(-1)?.message;
  return typeof letzte === "string" ? letzte : String(fehler);
}

/** Entfernt das Passwort aus einer Meldung, falls es darin vorkommt. */
export function ohnePasswort(
  meldung: string,
  adresse: Pick<Datenbankadresse, "passwort">,
): string {
  if (!adresse.passwort) {
    return meldung;
  }
  return [adresse.passwort, dekodiert(adresse.passwort)].reduce(
    (text, passwort) => text.replaceAll(passwort, "***"),
    meldung,
  );
}
