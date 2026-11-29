/**
 * Die API-Routen der Anwendung als Funktionen, unabhängig vom
 * Datenbankzugang des Servers und daher testbar.
 *
 * Grundlage: docs/ARCHITECTURE.md („Schichtengrenzen“, „Anwendungsfälle“) und
 * docs/ROADMAP.md (P10).
 *
 * - Jede Route ruft genau einen Anwendungsfall auf und gibt sein Ergebnis
 *   unverändert weiter (`antworten.ts`). Prüfung und Fachregeln bleiben in
 *   Application und Domain; eine Route liest nur Pfad, Suchparameter und
 *   JSON-Inhalt der Anfrage.
 * - Die Dateien `route.ts` unter `src/app/api` verbinden diese Funktionen mit
 *   dem Datenbankzugang des Servers (`server.ts`), die Tests mit einer
 *   Testdatenbank.
 *
 * Routen (Status bei Erfolg 200, nach dem Anlegen 201):
 *
 * - `GET /api/personen?suche=…`: Personensuche; ohne Suchbegriff alle
 *   Personen, auch archivierte. `POST /api/personen`: Person anlegen.
 * - `GET`, `PATCH`, `DELETE /api/personen/{id}`: finden, bearbeiten,
 *   geführt löschen; `POST /api/personen/{id}/archivieren` und
 *   `…/wiederherstellen`; `GET /api/personen/{id}/beziehungen`: Eltern,
 *   Kinder und Partnerschaften der Person samt Lebensereignissen und den
 *   übrigen beteiligten Personen; `GET /api/personen/{id}/sanduhr`: die
 *   Sanduhr um die Person für die Stammbaumansichten (409 „archiviert“ für
 *   eine archivierte Person).
 * - `POST /api/eltern-kind-beziehungen`, `POST /api/partnerschaften`,
 *   `POST /api/lebensereignisse`: anlegen; `PATCH` und `DELETE` unter
 *   `…/{id}`: ändern und entfernen. Beim Entfernen einer Partnerschaft
 *   bestätigt der Inhalt `{ "bestaetigteLebensereignisIds": […] }` das
 *   Mitentfernen ihrer Lebensereignisse.
 * - `GET /api/export`: das Voll-Backup als Datei, mit demselben Inhalt wie
 *   `npm run db:export`. Einen Import über die API gibt es im MVP nicht
 *   (docs/NACH_MVP.md).
 */

import { z } from "zod";

import {
  type Anwendungsumgebung,
  type Ergebnis,
  pruefeEingabe,
} from "@/application/anwendungsfall";
import { erstelleElternKindVerwaltung } from "@/application/eltern-kind-beziehungen";
import { erstelleEreignisverwaltung } from "@/application/lebensereignisse";
import { erstellePartnerschaftsverwaltung } from "@/application/partnerschaften";
import { erstellePersonenverwaltung } from "@/application/personen";
import type { Repositories } from "@/application/repositories";
import { erstelleStammbaumabfragen } from "@/application/stammbaum";
import {
  exportiereVollBackup,
  vollBackupAlsText,
  vollBackupDateiname,
} from "@/application/voll-backup";

import {
  dateiAntwort,
  ergebnisAntwort,
  type Fehlercode,
  KEINE_SUCHPARAMETER,
  leseJson,
  pruefeSuchparameter,
  suchparameter,
  unerwarteterFehlerAntwort,
} from "./antworten";

/** Was die API von außen braucht. */
export interface ApiUmgebung {
  /** Die Repositories für eine Anfrage; darf werfen, etwa ohne DATABASE_URL. */
  repositories(): Repositories;
  /** Verständliche Meldung zu einem unerwarteten Fehler, ohne Zugangsdaten. */
  meldungZu(fehler: unknown): string;
  /** IDs neuer Datensätze; ohne Angabe `crypto.randomUUID`. */
  readonly neueId?: () => string;
  /** Die aktuelle Zeit, für den Dateinamen des Exports; ohne Angabe die Uhr. */
  readonly jetzt?: () => Date;
}

/** Zweiter Parameter einer Route mit ID im Pfad, etwa `/api/personen/[id]`. */
export interface MitId {
  readonly params: Promise<{ id: string }>;
}

/** Ein Ergebnis, das sich als Antwort weitergeben lässt. */
type Antwortergebnis = Ergebnis<unknown, { readonly code: Fehlercode }>;

const PERSONENSUCHE = suchparameter({ suche: z.string().optional() });

const PARTNERSCHAFT_ENTFERNEN = z.strictObject(
  { bestaetigteLebensereignisIds: z.unknown().optional() },
  {
    error: (issue) =>
      issue.code === "unrecognized_keys"
        ? `Für das Entfernen einer Partnerschaft nicht vorgesehene Angabe(n): ${issue.keys.join(", ")}.`
        : "Erwartet wird ein Objekt, etwa mit „bestaetigteLebensereignisIds“.",
  },
);

export function erstelleApi(umgebung: ApiUmgebung) {
  const jetzt = umgebung.jetzt ?? (() => new Date());

  /** Die Anwendungsfälle für eine Anfrage. */
  function anwendungsfaelle() {
    const fall: Anwendungsumgebung = {
      repositories: umgebung.repositories(),
      neueId: umgebung.neueId,
    };
    return {
      personen: erstellePersonenverwaltung(fall),
      elternKind: erstelleElternKindVerwaltung(fall),
      partnerschaften: erstellePartnerschaftsverwaltung(fall),
      ereignisse: erstelleEreignisverwaltung(fall),
      stammbaum: erstelleStammbaumabfragen(fall),
    };
  }
  type Anwendungsfaelle = ReturnType<typeof anwendungsfaelle>;

  /**
   * Fängt unerwartete Fehler ab, etwa eine nicht erreichbare Datenbank:
   * Status 500 mit verständlicher Meldung, Einzelheiten im Protokoll des
   * Servers.
   */
  function abgesichert<A extends unknown[]>(
    route: (...argumente: A) => Promise<Response>,
  ): (...argumente: A) => Promise<Response> {
    return async (...argumente) => {
      try {
        return await route(...argumente);
      } catch (fehler) {
        console.error("Unerwarteter Fehler in einer API-Route:", fehler);
        return unerwarteterFehlerAntwort(umgebung.meldungZu(fehler));
      }
    };
  }

  /** Anlegen: ohne Suchparameter, mit JSON-Inhalt; Status 201. */
  function anlegen(
    aufruf: (
      faelle: Anwendungsfaelle,
      inhalt: unknown,
    ) => Promise<Antwortergebnis>,
  ) {
    return abgesichert(async (request: Request) => {
      const parameter = pruefeSuchparameter(request, KEINE_SUCHPARAMETER);
      if (!parameter.ok) {
        return ergebnisAntwort(parameter);
      }
      const inhalt = await leseJson(request);
      if (!inhalt.ok) {
        return ergebnisAntwort(inhalt);
      }
      return ergebnisAntwort(
        await aufruf(anwendungsfaelle(), inhalt.wert),
        201,
      );
    });
  }

  /** Zugriff auf einen Datensatz: ID aus dem Pfad, ohne Suchparameter und Inhalt. */
  function mitId(
    aufruf: (faelle: Anwendungsfaelle, id: string) => Promise<Antwortergebnis>,
  ) {
    return abgesichert(async (request: Request, { params }: MitId) => {
      const parameter = pruefeSuchparameter(request, KEINE_SUCHPARAMETER);
      if (!parameter.ok) {
        return ergebnisAntwort(parameter);
      }
      const { id } = await params;
      return ergebnisAntwort(await aufruf(anwendungsfaelle(), id));
    });
  }

  /** Ändern: ID aus dem Pfad und JSON-Inhalt, ohne Suchparameter. */
  function aendern(
    aufruf: (
      faelle: Anwendungsfaelle,
      id: string,
      inhalt: unknown,
    ) => Promise<Antwortergebnis>,
  ) {
    return abgesichert(async (request: Request, { params }: MitId) => {
      const parameter = pruefeSuchparameter(request, KEINE_SUCHPARAMETER);
      if (!parameter.ok) {
        return ergebnisAntwort(parameter);
      }
      const inhalt = await leseJson(request);
      if (!inhalt.ok) {
        return ergebnisAntwort(inhalt);
      }
      const { id } = await params;
      return ergebnisAntwort(await aufruf(anwendungsfaelle(), id, inhalt.wert));
    });
  }

  return {
    personen: {
      GET: abgesichert(async (request: Request) => {
        const parameter = pruefeSuchparameter(request, PERSONENSUCHE);
        if (!parameter.ok) {
          return ergebnisAntwort(parameter);
        }
        return ergebnisAntwort(
          await anwendungsfaelle().personen.suche(parameter.wert.suche ?? ""),
        );
      }),
      POST: anlegen((faelle, angaben) => faelle.personen.legeAn(angaben)),
    },
    person: {
      GET: mitId((faelle, id) => faelle.personen.finde(id)),
      PATCH: aendern((faelle, id, aenderung) =>
        faelle.personen.bearbeite(id, aenderung),
      ),
      DELETE: mitId((faelle, id) => faelle.personen.loesche(id)),
    },
    personArchivieren: {
      POST: mitId((faelle, id) => faelle.personen.archiviere(id)),
    },
    personWiederherstellen: {
      POST: mitId((faelle, id) => faelle.personen.stelleWiederHer(id)),
    },
    personBeziehungen: {
      GET: mitId((faelle, id) => faelle.personen.beziehungen(id)),
    },
    personSanduhr: {
      GET: mitId((faelle, id) => faelle.stammbaum.sanduhr(id)),
    },
    elternKindBeziehungen: {
      POST: anlegen((faelle, angaben) => faelle.elternKind.legeAn(angaben)),
    },
    elternKindBeziehung: {
      PATCH: aendern((faelle, id, aenderung) =>
        faelle.elternKind.aendere(id, aenderung),
      ),
      DELETE: mitId((faelle, id) => faelle.elternKind.entferne(id)),
    },
    partnerschaften: {
      POST: anlegen((faelle, angaben) =>
        faelle.partnerschaften.legeAn(angaben),
      ),
    },
    partnerschaft: {
      PATCH: aendern((faelle, id, aenderung) =>
        faelle.partnerschaften.aendere(id, aenderung),
      ),
      // Der Inhalt ist freigestellt: Ohne ihn ist nichts bestätigt.
      DELETE: abgesichert(async (request: Request, { params }: MitId) => {
        const parameter = pruefeSuchparameter(request, KEINE_SUCHPARAMETER);
        if (!parameter.ok) {
          return ergebnisAntwort(parameter);
        }
        const inhalt = await leseJson(request, { optional: true });
        if (!inhalt.ok) {
          return ergebnisAntwort(inhalt);
        }
        let bestaetigt: unknown;
        if (inhalt.wert !== undefined) {
          const geprueft = pruefeEingabe(PARTNERSCHAFT_ENTFERNEN, inhalt.wert, {
            einleitung: "Die Partnerschaft kann nicht entfernt werden.",
          });
          if (!geprueft.ok) {
            return ergebnisAntwort(geprueft);
          }
          bestaetigt = geprueft.wert.bestaetigteLebensereignisIds;
        }
        const { id } = await params;
        return ergebnisAntwort(
          await anwendungsfaelle().partnerschaften.entferne(id, bestaetigt),
        );
      }),
    },
    lebensereignisse: {
      POST: anlegen((faelle, angaben) => faelle.ereignisse.legeAn(angaben)),
    },
    lebensereignis: {
      PATCH: aendern((faelle, id, aenderung) =>
        faelle.ereignisse.aendere(id, aenderung),
      ),
      DELETE: mitId((faelle, id) => faelle.ereignisse.entferne(id)),
    },
    export: {
      GET: abgesichert(async (request: Request) => {
        const parameter = pruefeSuchparameter(request, KEINE_SUCHPARAMETER);
        if (!parameter.ok) {
          return ergebnisAntwort(parameter);
        }
        const backup = await exportiereVollBackup(umgebung.repositories());
        return dateiAntwort(
          vollBackupAlsText(backup),
          vollBackupDateiname(jetzt()),
          "application/json; charset=utf-8",
        );
      }),
    },
  };
}

export type Api = ReturnType<typeof erstelleApi>;
