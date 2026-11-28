/**
 * `npm run db:import -- <datei>` – stellt ein Voll-Backup in der leeren
 * Datenbank aus DATABASE_URL wieder her.
 *
 * Grundlage: docs/ARCHITECTURE.md, „Sichern und Wiederherstellen im MVP“, und
 * docs/DOMAIN_MODEL.md, „Gemeinsame Datenbasis und Darstellung“.
 *
 * - Der Pfad ist Pflicht; ein relativer Pfad gilt ab dem Ordner, in dem der
 *   Befehl aufgerufen wurde.
 * - Die Datei muss UTF-8 sein (ein BOM am Anfang wird ignoriert) und gültiges
 *   JSON enthalten; beides wird vor dem Zugriff auf die Datenbank geprüft.
 * - Importiert wird über den Anwendungsfall `importiereVollBackup`: nur in
 *   eine leere Datenbank, nach vollständiger Prüfung, ganz oder gar nicht.
 *   Jeder Mangel des Voll-Backups wird mit Fundstelle gemeldet.
 * - Fehler werden verständlich gemeldet (Exit-Code 1); es wird dann nichts
 *   geschrieben. Meldungen enthalten nie das Passwort aus DATABASE_URL.
 *
 * Läuft mit `node --import tsx`, damit TypeScript und der Pfad-Alias `@/`
 * funktionieren.
 */

import { resolve } from "node:path";

import { importiereVollBackup } from "@/application/voll-backup";
import { Dateifehler, leseTextdatei } from "@/infrastructure/dateien/textdatei";
import { erstelleRepositories } from "@/infrastructure/db/repositories";
import {
  leseDatenbankadresse,
  oeffneDatenbank,
  ohnePasswort,
  ursacheVon,
  Verbindungsfehler,
  verstaendlicheMeldung,
} from "@/infrastructure/db/verbindung";

const AUFRUF = "Aufruf: npm run db:import -- <datei>";

/** Abbruch mit einer bereits verständlichen Meldung. */
class Abbruch extends Error {}

function quellpfad(argumente: readonly string[]): string {
  const [angabe, ...weitere] = argumente;
  if (angabe === undefined) {
    throw new Abbruch(`Bitte den Pfad des Voll-Backups angeben. ${AUFRUF}`);
  }
  if (weitere.length > 0) {
    throw new Abbruch(`Bitte genau einen Pfad angeben. ${AUFRUF}`);
  }
  return resolve(process.env.INIT_CWD ?? process.cwd(), angabe);
}

/** Der Inhalt der Datei als JSON-Wert. */
async function leseInhalt(pfad: string): Promise<unknown> {
  let text: string;
  try {
    text = await leseTextdatei(pfad);
  } catch (fehler) {
    throw fehler instanceof Dateifehler ? new Abbruch(fehler.message) : fehler;
  }
  try {
    return JSON.parse(text);
  } catch (fehler) {
    throw new Abbruch(
      `Die Datei „${pfad}“ enthält kein gültiges JSON (${ursacheVon(fehler)}); es wurde nichts importiert.`,
    );
  }
}

async function main(): Promise<void> {
  const pfad = quellpfad(process.argv.slice(2));
  const inhalt = await leseInhalt(pfad);

  const adresse = leseDatenbankadresse(process.env.DATABASE_URL);
  const verbindung = oeffneDatenbank(adresse);
  try {
    const ergebnis = await importiereVollBackup(
      erstelleRepositories(verbindung.db),
      inhalt,
    );
    if (!ergebnis.ok) {
      const { fehler } = ergebnis;
      throw new Abbruch(
        fehler.code === "ungueltige-eingabe"
          ? [
              `Das Voll-Backup „${pfad}“ kann nicht importiert werden; es wurde nichts geändert. Gefundene Mängel:`,
              ...fehler.eingabefehler.map((mangel) => `- ${mangel.meldung}`),
            ].join("\n")
          : fehler.meldung,
      );
    }
    console.log(ergebnis.wert.meldung);
  } catch (fehler) {
    if (fehler instanceof Abbruch) {
      throw fehler;
    }
    throw new Abbruch(
      ohnePasswort(
        verstaendlicheMeldung(fehler, adresse) ??
          `Das Voll-Backup konnte nicht importiert werden; es wurde nichts geändert. Ursache: ${ursacheVon(fehler)}`,
        adresse,
      ),
    );
  } finally {
    await verbindung.schliesse();
  }
}

main().catch((fehler: unknown) => {
  console.error(
    fehler instanceof Abbruch || fehler instanceof Verbindungsfehler
      ? fehler.message
      : `Unerwarteter Fehler beim Wiederherstellen: ${ursacheVon(fehler)}`,
  );
  process.exitCode = 1;
});
