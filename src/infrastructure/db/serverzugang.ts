/**
 * Zugang des Servers (API-Routen) zur Datenbank: ein Verbindungspool je
 * Prozess, geöffnet beim ersten Zugriff mit DATABASE_URL.
 *
 * Grundlage: docs/ARCHITECTURE.md („Datenhaltung“) und CLAUDE.md
 * (deployment-spezifische Werte kommen aus Umgebungsvariablen).
 *
 * - Next.js liest eine vorhandene .env selbst. DATABASE_URL wird erst beim
 *   ersten Zugriff gelesen, nicht schon beim Build. Fehlt sie oder ist sie
 *   ungültig, scheitert der Zugriff mit einem `Verbindungsfehler`; der nächste
 *   Zugriff versucht es erneut.
 * - Bis zu `SERVER_VERBINDUNGEN` Verbindungen: Eine laufende Transaktion hält
 *   eine davon, ohne andere Anfragen aufzuhalten.
 * - Der Fehler einer ruhenden Verbindung (etwa nach einem Neustart der
 *   Datenbank) wird protokolliert und beendet den Server nicht.
 * - `meldungZu` macht aus einem unerwarteten Fehler eine verständliche
 *   Meldung; sie enthält nie das Passwort.
 * - `serverzugang` überdauert im Entwicklungsmodus das Neuladen von Modulen
 *   (`globalThis`), damit keine Pools verwaisen.
 */

import { type Repositories, Speicherfehler } from "@/application/repositories";

import { erstelleRepositories } from "./repositories";
import {
  type Datenbankadresse,
  type Datenbankverbindung,
  leseDatenbankadresse,
  oeffneDatenbank,
  ohnePasswort,
  ursacheVon,
  Verbindungsfehler,
  verstaendlicheMeldung,
} from "./verbindung";

/** Höchstzahl gleichzeitiger Datenbankverbindungen des Servers. */
export const SERVER_VERBINDUNGEN = 5;

export interface Serverzugang {
  /**
   * Die Repositories über dem gemeinsamen Pool. Wirft einen
   * `Verbindungsfehler`, wenn DATABASE_URL fehlt oder ungültig ist.
   */
  repositories(): Repositories;
  /** Verständliche Meldung zu einem unerwarteten Fehler, ohne Passwort. */
  meldungZu(fehler: unknown): string;
  /** Schließt den Pool, falls er offen ist. */
  schliesse(): Promise<void>;
}

interface OffenerZugang {
  readonly adresse: Datenbankadresse;
  readonly verbindung: Datenbankverbindung;
  readonly repositories: Repositories;
}

/** Ein Zugang, der die Adresse beim ersten Zugriff über `leseDatenbankUrl` holt. */
export function erstelleServerzugang(
  leseDatenbankUrl: () => string | undefined,
): Serverzugang {
  let offen: OffenerZugang | undefined;

  function oeffne(): OffenerZugang {
    const adresse = leseDatenbankadresse(leseDatenbankUrl());
    const verbindung = oeffneDatenbank(adresse, {
      verbindungen: SERVER_VERBINDUNGEN,
      beiFehlerRuhenderVerbindung: (fehler) => {
        console.error(
          ohnePasswort(
            `Eine ruhende Datenbankverbindung ist abgebrochen und wird beim nächsten Zugriff ersetzt: ${fehler.message}`,
            adresse,
          ),
        );
      },
    });
    return {
      adresse,
      verbindung,
      repositories: erstelleRepositories(verbindung.db),
    };
  }

  return {
    repositories() {
      offen ??= oeffne();
      return offen.repositories;
    },

    meldungZu(fehler) {
      const meldung =
        fehler instanceof Verbindungsfehler || fehler instanceof Speicherfehler
          ? fehler.message
          : ((offen && verstaendlicheMeldung(fehler, offen.adresse)) ??
            `Unerwarteter Fehler: ${ursacheVon(fehler)}`);
      return offen ? ohnePasswort(meldung, offen.adresse) : meldung;
    },

    async schliesse() {
      const verbindung = offen?.verbindung;
      offen = undefined;
      await verbindung?.schliesse();
    },
  };
}

const speicher = globalThis as typeof globalThis & {
  __stammbaumServerzugang?: Serverzugang;
};

/** Der Datenbankzugang des laufenden Servers (DATABASE_URL). */
export const serverzugang: Serverzugang = (speicher.__stammbaumServerzugang ??=
  erstelleServerzugang(() => process.env.DATABASE_URL));
