/**
 * `npm run db:migrate` – führt die versionierten Datenbankmigrationen aus
 * src/infrastructure/db/migrationen aus (erzeugt mit `npm run db:generate`).
 *
 * - Die Verbindung kommt aus der Umgebungsvariable DATABASE_URL. Das
 *   npm-Script liest dazu eine vorhandene .env (Vorlage: .env.example);
 *   bereits gesetzte Umgebungsvariablen haben Vorrang.
 * - Bereits ausgeführte Migrationen werden übersprungen, ein erneuter Aufruf
 *   ist gefahrlos. Ausstehende Migrationen laufen gemeinsam in einer
 *   Transaktion: Scheitert eine, wird keine von ihnen übernommen.
 * - Fehler werden verständlich gemeldet (Exit-Code 1). Meldungen enthalten
 *   nie das Passwort aus DATABASE_URL.
 */

import { fileURLToPath } from "node:url";

import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

const MIGRATIONSORDNER = fileURLToPath(
  new URL("../src/infrastructure/db/migrationen", import.meta.url),
);
const BEISPIEL_URL = "postgresql://benutzer:passwort@127.0.0.1:5432/datenbank";
const VERBINDUNGS_TIMEOUT_MS = 10_000;

/** Abbruch mit einer bereits verständlichen Meldung. */
class Abbruch extends Error {}

/** Dekodiert %-Kodierung; bei fehlerhafter Kodierung bleibt der Text, wie er ist. */
function dekodiert(text) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/** Liest und prüft DATABASE_URL. */
function leseDatenbankUrl() {
  const wert = process.env.DATABASE_URL?.trim();
  if (!wert) {
    throw new Abbruch(
      "DATABASE_URL fehlt. Bitte .env aus .env.example anlegen oder die Umgebungsvariable DATABASE_URL setzen.",
    );
  }
  let adresse;
  try {
    adresse = new URL(wert);
  } catch {
    adresse = undefined;
  }
  if (
    !adresse ||
    !["postgres:", "postgresql:"].includes(adresse.protocol) ||
    !adresse.hostname
  ) {
    throw new Abbruch(
      `DATABASE_URL ist keine gültige PostgreSQL-Adresse. Erwartet wird zum Beispiel ${BEISPIEL_URL}.`,
    );
  }
  return {
    wert,
    adresse,
    ziel: `${adresse.hostname}:${adresse.port || "5432"}`,
    datenbank: dekodiert(adresse.pathname.replace(/^\//, "")),
  };
}

/** Durchläuft einen Fehler samt seiner Ursachen (cause, AggregateError). */
function* fehlerkette(fehler, gesehen = new Set()) {
  if (!fehler || typeof fehler !== "object" || gesehen.has(fehler)) {
    return;
  }
  gesehen.add(fehler);
  yield fehler;
  yield* fehlerkette(fehler.cause, gesehen);
  if (Array.isArray(fehler.errors)) {
    for (const einzelfehler of fehler.errors) {
      yield* fehlerkette(einzelfehler, gesehen);
    }
  }
}

/** Übersetzt Verbindungs- und Datenbankfehler in eine verständliche Meldung. */
function verstaendlicheMeldung(fehler, { ziel, datenbank, adresse }) {
  for (const glied of fehlerkette(fehler)) {
    switch (glied.code) {
      case "ECONNREFUSED":
        return `Keine Verbindung zur Datenbank unter ${ziel}. Läuft PostgreSQL? Mit Docker startet „npm run db:up“ die Datenbank.`;
      case "ENOTFOUND":
      case "EAI_AGAIN":
        return `Der Datenbankserver „${adresse.hostname}“ wurde nicht gefunden. Bitte DATABASE_URL prüfen.`;
      case "28P01":
      case "28000":
        return `Die Anmeldung an der Datenbank unter ${ziel} ist fehlgeschlagen. Bitte Benutzer und Passwort in DATABASE_URL prüfen.`;
      case "3D000":
        return `Die Datenbank „${datenbank}“ gibt es unter ${ziel} nicht. Bitte DATABASE_URL prüfen.`;
    }
    if (/timeout/i.test(glied.message ?? "")) {
      return `Zeitüberschreitung beim Verbinden mit ${ziel}. Läuft PostgreSQL, und stimmt DATABASE_URL?`;
    }
  }
  const ursache = [...fehlerkette(fehler)].at(-1)?.message ?? String(fehler);
  return `Die Migration ist fehlgeschlagen; ausstehende Migrationen wurden nicht übernommen. Ursache: ${ursache}`;
}

/** Entfernt das Passwort aus einer Meldung, falls es darin vorkommt. */
function ohnePasswort(meldung, adresse) {
  if (!adresse?.password) {
    return meldung;
  }
  return [adresse.password, dekodiert(adresse.password)].reduce(
    (text, passwort) => text.replaceAll(passwort, "***"),
    meldung,
  );
}

async function main() {
  const verbindung = leseDatenbankUrl();
  const pool = new pg.Pool({
    connectionString: verbindung.wert,
    max: 1,
    connectionTimeoutMillis: VERBINDUNGS_TIMEOUT_MS,
  });
  try {
    await migrate(drizzle(pool), { migrationsFolder: MIGRATIONSORDNER });
  } catch (fehler) {
    throw new Abbruch(
      ohnePasswort(
        verstaendlicheMeldung(fehler, verbindung),
        verbindung.adresse,
      ),
    );
  } finally {
    await pool.end();
  }
  console.log(
    `Datenbankmigrationen ausgeführt: „${verbindung.datenbank}“ unter ${verbindung.ziel} ist auf dem aktuellen Stand.`,
  );
}

try {
  await main();
} catch (fehler) {
  console.error(
    fehler instanceof Abbruch
      ? fehler.message
      : `Unerwarteter Fehler bei der Migration: ${fehler?.message ?? fehler}`,
  );
  process.exitCode = 1;
}
