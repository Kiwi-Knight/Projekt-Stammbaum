/**
 * Die API-Routen für Eltern-Kind-Beziehungen, Partnerschaften und
 * Lebensereignisse für die Oberfläche (README, „API“). Jeder Aufruf liefert
 * das Ergebnis des Anwendungsfalls aus `src/application` oder einen
 * unerwarteten Fehler; geprüft wird in der Application-Schicht.
 */

import type {
  Anwendungsfehler,
  RegelVerletzt,
} from "@/application/anwendungsfall";
import type { GespeicherteElternKindBeziehung } from "@/application/eltern-kind-beziehungen";
import type { GespeichertesLebensereignis } from "@/application/lebensereignisse";
import type {
  BestaetigungErforderlich,
  EntferntePartnerschaft,
  GespeichertePartnerschaft,
} from "@/application/partnerschaften";
import type { ElternKindBeziehung } from "@/domain/eltern-kind-beziehung";
import type { Lebensereignis } from "@/domain/lebensereignis";

import { type Abruf, browserAbruf, rufeApi } from "../../_ui/api-client";

/** Angaben, wie ein Formular sie sendet. */
export type Angaben = Readonly<Record<string, unknown>>;

export function erstelleBeziehungenApi(abruf: Abruf = browserAbruf) {
  const pfad = (bereich: string, id?: string) =>
    id === undefined
      ? `/api/${bereich}`
      : `/api/${bereich}/${encodeURIComponent(id)}`;

  return {
    elternKind: {
      legeAn: (angaben: Angaben) =>
        rufeApi<
          GespeicherteElternKindBeziehung,
          Anwendungsfehler | RegelVerletzt
        >(abruf, "POST", pfad("eltern-kind-beziehungen"), angaben),
      /** Ändert nur die angegebenen Angaben (Teiländerung). */
      aendere: (id: string, aenderung: Angaben) =>
        rufeApi<
          GespeicherteElternKindBeziehung,
          Anwendungsfehler | RegelVerletzt
        >(abruf, "PATCH", pfad("eltern-kind-beziehungen", id), aenderung),
      entferne: (id: string) =>
        rufeApi<ElternKindBeziehung, Anwendungsfehler>(
          abruf,
          "DELETE",
          pfad("eltern-kind-beziehungen", id),
        ),
    },
    partnerschaft: {
      legeAn: (angaben: Angaben) =>
        rufeApi<GespeichertePartnerschaft, Anwendungsfehler | RegelVerletzt>(
          abruf,
          "POST",
          pfad("partnerschaften"),
          angaben,
        ),
      /** Ändert nur die angegebenen Angaben; die Personen immer als Paar. */
      aendere: (id: string, aenderung: Angaben) =>
        rufeApi<GespeichertePartnerschaft, Anwendungsfehler | RegelVerletzt>(
          abruf,
          "PATCH",
          pfad("partnerschaften", id),
          aenderung,
        ),
      /**
       * Entfernt eine Partnerschaft samt ihren Lebensereignissen, wenn
       * `bestaetigteLebensereignisIds` genau diese nennt; sonst bleibt alles
       * erhalten, und der Fehler nennt die aktuellen Ereignisse.
       */
      entferne: (id: string, bestaetigteLebensereignisIds: readonly string[]) =>
        rufeApi<
          EntferntePartnerschaft,
          Anwendungsfehler | BestaetigungErforderlich
        >(abruf, "DELETE", pfad("partnerschaften", id), {
          bestaetigteLebensereignisIds,
        }),
    },
    lebensereignis: {
      legeAn: (angaben: Angaben) =>
        rufeApi<GespeichertesLebensereignis, Anwendungsfehler>(
          abruf,
          "POST",
          pfad("lebensereignisse"),
          angaben,
        ),
      /** Ändert Typ und/oder Datum; die Partnerschaft bleibt. */
      aendere: (id: string, aenderung: Angaben) =>
        rufeApi<GespeichertesLebensereignis, Anwendungsfehler>(
          abruf,
          "PATCH",
          pfad("lebensereignisse", id),
          aenderung,
        ),
      entferne: (id: string) =>
        rufeApi<Lebensereignis, Anwendungsfehler>(
          abruf,
          "DELETE",
          pfad("lebensereignisse", id),
        ),
    },
  };
}

export type BeziehungenApi = ReturnType<typeof erstelleBeziehungenApi>;

/** Die API für die Seiten im Browser. */
export const beziehungenApi = erstelleBeziehungenApi();
