/**
 * Textdateien für Sicherungen (`npm run db:export`, `npm run db:import`).
 *
 * Grundlage: docs/ARCHITECTURE.md, „Sichern und Wiederherstellen im MVP“.
 *
 * - Geschrieben wird nur in eine neue Datei: Eine vorhandene Datei wird nie
 *   überschrieben, fehlende Ordner werden angelegt. Scheitert das Schreiben,
 *   wird die angefangene Datei wieder entfernt.
 * - Gelesen wird genau als UTF-8: Ein BOM am Dateianfang wird entfernt,
 *   ungültige Bytefolgen werden abgelehnt statt still ersetzt, damit keine
 *   Angabe verfälscht ankommt.
 * - Fehler kommen als `Dateifehler` mit verständlicher Meldung.
 */

import { mkdir, open, readFile, rm } from "node:fs/promises";
import { dirname } from "node:path";

export type DateifehlerCode =
  /** Die Zieldatei gibt es bereits; sie bleibt unverändert. */
  | "datei-vorhanden"
  /** Die zu lesende Datei gibt es nicht. */
  | "datei-fehlt"
  /** Die Datei ist kein gültiges UTF-8. */
  | "kein-utf8"
  /** Lesen oder Schreiben ist aus einem anderen Grund gescheitert. */
  | "zugriff-gescheitert";

/** Ein Dateizugriff ist gescheitert; `message` ist verständlich. */
export class Dateifehler extends Error {
  readonly code: DateifehlerCode;

  constructor(code: DateifehlerCode, meldung: string, optionen?: ErrorOptions) {
    super(meldung, optionen);
    this.name = "Dateifehler";
    this.code = code;
  }
}

/**
 * Legt eine neue Textdatei mit dem Inhalt in UTF-8 an, samt fehlender
 * Ordner. Gibt es die Datei schon, bleibt sie unverändert, und es kommt der
 * Fehler „datei-vorhanden“.
 */
export async function schreibeNeueTextdatei(
  pfad: string,
  inhalt: string,
): Promise<void> {
  try {
    await mkdir(dirname(pfad), { recursive: true });
  } catch (fehler) {
    throw new Dateifehler(
      "zugriff-gescheitert",
      `Der Ordner für „${pfad}“ kann nicht angelegt werden: ${grund(fehler)}`,
      { cause: fehler },
    );
  }
  let datei;
  try {
    // „wx“: nur anlegen, nie eine vorhandene Datei öffnen.
    datei = await open(pfad, "wx");
  } catch (fehler) {
    throw systemcode(fehler) === "EEXIST"
      ? new Dateifehler(
          "datei-vorhanden",
          `Die Datei „${pfad}“ gibt es bereits; sie wird nicht überschrieben.`,
          { cause: fehler },
        )
      : new Dateifehler(
          "zugriff-gescheitert",
          `Die Datei „${pfad}“ kann nicht angelegt werden: ${grund(fehler)}`,
          { cause: fehler },
        );
  }
  try {
    await datei.writeFile(inhalt, "utf8");
    await datei.sync();
    await datei.close();
  } catch (fehler) {
    await datei.close().catch(() => undefined);
    await rm(pfad, { force: true }).catch(() => undefined);
    throw new Dateifehler(
      "zugriff-gescheitert",
      `Die Datei „${pfad}“ konnte nicht vollständig geschrieben werden und wurde wieder entfernt: ${grund(fehler)}`,
      { cause: fehler },
    );
  }
}

/**
 * Liest eine Textdatei als UTF-8. Ein BOM am Anfang wird entfernt;
 * ungültiges UTF-8 ergibt den Fehler „kein-utf8“.
 */
export async function leseTextdatei(pfad: string): Promise<string> {
  let bytes: Uint8Array;
  try {
    bytes = await readFile(pfad);
  } catch (fehler) {
    switch (systemcode(fehler)) {
      case "ENOENT":
        throw new Dateifehler(
          "datei-fehlt",
          `Die Datei „${pfad}“ wurde nicht gefunden.`,
          { cause: fehler },
        );
      case "EISDIR":
        throw new Dateifehler(
          "zugriff-gescheitert",
          `„${pfad}“ ist ein Ordner, keine Datei.`,
          { cause: fehler },
        );
      default:
        throw new Dateifehler(
          "zugriff-gescheitert",
          `Die Datei „${pfad}“ kann nicht gelesen werden: ${grund(fehler)}`,
          { cause: fehler },
        );
    }
  }
  try {
    // `fatal`: ungültige Bytefolgen werfen; ein BOM wird übersprungen.
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch (fehler) {
    throw new Dateifehler(
      "kein-utf8",
      `Die Datei „${pfad}“ ist nicht UTF-8-kodiert.`,
      { cause: fehler },
    );
  }
}

/** Fehlercode des Betriebssystems, z. B. „ENOENT“. */
function systemcode(fehler: unknown): string | undefined {
  const code = (fehler as { code?: unknown } | null)?.code;
  return typeof code === "string" ? code : undefined;
}

function grund(fehler: unknown): string {
  return fehler instanceof Error ? fehler.message : String(fehler);
}
