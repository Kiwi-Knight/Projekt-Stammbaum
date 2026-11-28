/**
 * `npm run db:seed` – schreibt den Beispielstammbaum aus
 * src/application/beispielstammbaum.ts in die Datenbank aus DATABASE_URL.
 *
 * - Nicht reale, deterministische Beispieldaten für Entwicklung und Tests,
 *   angelegt über die Anwendungsfälle.
 * - Idempotent: In eine leere Datenbank wird der Beispielstammbaum
 *   geschrieben, ein weiterer Lauf ändert nichts. Enthält die Datenbank
 *   andere Daten, wird nichts geschrieben (Exit-Code 1).
 * - Die Verbindung kommt aus DATABASE_URL; das npm-Script liest dazu eine
 *   vorhandene .env (Vorlage: .env.example), bereits gesetzte
 *   Umgebungsvariablen haben Vorrang. Das Datenbankschema muss mit
 *   `npm run db:migrate` angelegt sein.
 * - Fehler werden verständlich gemeldet (Exit-Code 1); es bleibt nichts halb
 *   geschrieben. Meldungen enthalten nie das Passwort aus DATABASE_URL.
 *
 * Läuft mit `node --import tsx`, damit TypeScript und der Pfad-Alias `@/`
 * funktionieren.
 */

import { legeBeispielstammbaumAn } from "@/application/beispielstammbaum";
import { erstelleRepositories } from "@/infrastructure/db/repositories";
import {
  leseDatenbankadresse,
  oeffneDatenbank,
  ohnePasswort,
  ursacheVon,
  Verbindungsfehler,
  verstaendlicheMeldung,
} from "@/infrastructure/db/verbindung";

/** Abbruch mit einer bereits verständlichen Meldung. */
class Abbruch extends Error {}

async function main(): Promise<void> {
  const adresse = leseDatenbankadresse(process.env.DATABASE_URL);
  const verbindung = oeffneDatenbank(adresse);
  try {
    const ergebnis = await legeBeispielstammbaumAn(
      erstelleRepositories(verbindung.db),
    );
    if (!ergebnis.ok) {
      throw new Abbruch(ergebnis.fehler.meldung);
    }
    console.log(ergebnis.wert.meldung);
    for (const warnung of ergebnis.wert.warnungen) {
      console.log(`Warnung: ${warnung.meldung}`);
    }
  } catch (fehler) {
    if (fehler instanceof Abbruch) {
      throw fehler;
    }
    throw new Abbruch(
      ohnePasswort(
        verstaendlicheMeldung(fehler, adresse) ??
          `Der Beispielstammbaum konnte nicht angelegt werden; es wurde nichts geändert. Ursache: ${ursacheVon(fehler)}`,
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
      : `Unerwarteter Fehler beim Anlegen der Beispieldaten: ${ursacheVon(fehler)}`,
  );
  process.exitCode = 1;
});
