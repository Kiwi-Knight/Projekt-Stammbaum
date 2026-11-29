/**
 * `npm run db:export [-- <datei>]` – sichert den gesamten Bestand der
 * Datenbank aus DATABASE_URL als Voll-Backup in eine Datei.
 *
 * Grundlage: docs/ARCHITECTURE.md, „Sichern und Wiederherstellen im MVP“.
 *
 * - Ohne Angabe eines Ziels: `sicherungen/stammbaum-JJJJ-MM-TT-HHMMSS.json`
 *   im Projektordner (Ortszeit). Der Ordner steht in .gitignore, damit echte
 *   Personendaten nicht ins Repository gelangen. Ein angegebener relativer
 *   Pfad gilt ab dem Ordner, in dem der Befehl aufgerufen wurde.
 * - Im Projektordner schreibt der Befehl nur unter `sicherungen/`; ein Ziel
 *   an anderer Stelle im Projektordner lehnt er vor jedem Datenbankzugriff
 *   ab. Verknüpfungen werden dabei aufgelöst: Es zählt, wo die Datei
 *   tatsächlich landen würde.
 * - Eine vorhandene Datei wird nie überschrieben; nach einem Fehler bleibt
 *   keine unvollständige Datei zurück.
 * - Inhalt: das Voll-Backup als UTF-8-JSON (`vollBackupAlsText`); derselbe
 *   Bestand ergibt dieselbe Datei.
 * - Danach weist der Befehl darauf hin, dass die Datei alle Angaben
 *   unmaskiert enthält, auch zu lebenden Personen.
 * - Fehler werden verständlich gemeldet (Exit-Code 1); Meldungen enthalten nie
 *   das Passwort aus DATABASE_URL.
 *
 * Läuft mit `node --import tsx`, damit TypeScript und der Pfad-Alias `@/`
 * funktionieren.
 */

import { access, realpath } from "node:fs/promises";
import {
  basename,
  dirname,
  isAbsolute,
  join,
  relative,
  resolve,
  sep,
} from "node:path";
import { fileURLToPath } from "node:url";

import {
  beschreibeUmfang,
  exportiereVollBackup,
  umfangVon,
  type VollBackup,
  vollBackupAlsText,
  vollBackupDateiname,
} from "@/application/voll-backup";
import {
  Dateifehler,
  schreibeNeueTextdatei,
} from "@/infrastructure/dateien/textdatei";
import { erstelleRepositories } from "@/infrastructure/db/repositories";
import {
  leseDatenbankadresse,
  oeffneDatenbank,
  ohnePasswort,
  ursacheVon,
  Verbindungsfehler,
  verstaendlicheMeldung,
} from "@/infrastructure/db/verbindung";

const AUFRUF = "Aufruf: npm run db:export [-- <datei>]";
const PROJEKTORDNER = fileURLToPath(new URL("../", import.meta.url));
const SICHERUNGEN = fileURLToPath(new URL("../sicherungen/", import.meta.url));

/** Abbruch mit einer bereits verständlichen Meldung. */
class Abbruch extends Error {}

/** Der Zielpfad: angegeben (ab dem Aufrufordner) oder vorgegeben. */
function zielpfad(argumente: readonly string[]): string {
  if (argumente.length > 1) {
    throw new Abbruch(`Bitte höchstens einen Zielpfad angeben. ${AUFRUF}`);
  }
  const [angabe] = argumente;
  return angabe === undefined
    ? resolve(SICHERUNGEN, vollBackupDateiname(new Date()))
    : resolve(process.env.INIT_CWD ?? process.cwd(), angabe);
}

async function gibtEs(pfad: string): Promise<boolean> {
  return access(pfad).then(
    () => true,
    () => false,
  );
}

/**
 * Wo ein Pfad tatsächlich hinführt: Der nächste vorhandene Ordner wird samt
 * Verknüpfungen und Schreibweise aufgelöst, der noch fehlende Rest angehängt.
 */
async function tatsaechlicherPfad(pfad: string): Promise<string> {
  const rest: string[] = [];
  let vorhanden = resolve(pfad);
  for (;;) {
    try {
      return join(await realpath(vorhanden), ...rest);
    } catch {
      const darueber = dirname(vorhanden);
      if (darueber === vorhanden) {
        return resolve(pfad);
      }
      rest.unshift(basename(vorhanden));
      vorhanden = darueber;
    }
  }
}

/**
 * Liegt `pfad` in `ordner`? Unter Windows ohne Rücksicht auf Groß- und
 * Kleinschreibung (`relative`). Der Ordner selbst zählt nur mit `einschliesslich`.
 */
function liegtIn(
  pfad: string,
  ordner: string,
  einschliesslich = false,
): boolean {
  const weg = relative(ordner, pfad);
  if (weg === "") {
    return einschliesslich;
  }
  return !isAbsolute(weg) && weg.split(sep)[0] !== "..";
}

/**
 * Im Projektordner nur unter `sicherungen/`, damit keine Sicherung
 * versehentlich ins Repository gelangt (docs/ARCHITECTURE.md, „Sichern und
 * Wiederherstellen im MVP“).
 */
async function pruefeZielort(ziel: string): Promise<void> {
  const [tatsaechlich, projekt, sicherungen] = await Promise.all([
    tatsaechlicherPfad(ziel),
    tatsaechlicherPfad(PROJEKTORDNER),
    tatsaechlicherPfad(SICHERUNGEN),
  ]);
  if (
    liegtIn(tatsaechlich, projekt, true) &&
    !liegtIn(tatsaechlich, sicherungen)
  ) {
    throw new Abbruch(
      `Das Ziel „${ziel}“ liegt im Projektordner, aber nicht unter „sicherungen/“. ` +
        "Damit keine Sicherung versehentlich ins Repository gelangt, schreibt der Befehl im Projektordner nur dorthin. " +
        "Bitte den Zielpfad weglassen, ein Ziel unter „sicherungen/“ oder eines außerhalb des Projektordners angeben.",
    );
  }
}

async function main(): Promise<void> {
  const ziel = zielpfad(process.argv.slice(2));
  // Vor dem Lesen der Datenbank prüfen; das Anlegen der Datei selbst
  // überschreibt ebenfalls nie.
  await pruefeZielort(ziel);
  if (await gibtEs(ziel)) {
    throw new Abbruch(
      `Die Datei „${ziel}“ gibt es bereits; ein Voll-Backup überschreibt keine vorhandene Datei. Bitte einen anderen Zielpfad angeben.`,
    );
  }

  const adresse = leseDatenbankadresse(process.env.DATABASE_URL);
  const verbindung = oeffneDatenbank(adresse);
  let backup: VollBackup;
  try {
    backup = await exportiereVollBackup(erstelleRepositories(verbindung.db));
  } catch (fehler) {
    throw new Abbruch(
      ohnePasswort(
        verstaendlicheMeldung(fehler, adresse) ??
          `Das Voll-Backup konnte nicht erstellt werden; es wurde keine Datei geschrieben. Ursache: ${ursacheVon(fehler)}`,
        adresse,
      ),
    );
  } finally {
    await verbindung.schliesse();
  }

  try {
    await schreibeNeueTextdatei(ziel, vollBackupAlsText(backup));
  } catch (fehler) {
    throw fehler instanceof Dateifehler ? new Abbruch(fehler.message) : fehler;
  }
  console.log(`Voll-Backup gespeichert: ${ziel}`);
  console.log(`Inhalt: ${beschreibeUmfang(umfangVon(backup))}.`);
  console.log(
    "Hinweis: Die Datei enthält alle Angaben unmaskiert, auch zu lebenden Personen. " +
      "Bitte wie die Datenbank schützen und nicht unbedacht weitergeben.",
  );
}

main().catch((fehler: unknown) => {
  console.error(
    fehler instanceof Abbruch || fehler instanceof Verbindungsfehler
      ? fehler.message
      : `Unerwarteter Fehler beim Sichern: ${ursacheVon(fehler)}`,
  );
  process.exitCode = 1;
});
