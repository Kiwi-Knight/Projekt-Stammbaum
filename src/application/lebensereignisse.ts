/**
 * Anwendungsfälle für Lebensereignisse (Heirat, Scheidung, Trennung):
 * anlegen und dabei mit einer Partnerschaft verknüpfen, ändern und entfernen.
 *
 * Grundlage: docs/DOMAIN_MODEL.md („Lebensereignis“, „Partnerschaft“,
 * „Validierung und Warnungen“).
 *
 * - Eingaben werden mit den Domain-Schemas geprüft; ungültige ergeben den
 *   Fehler „ungueltige-eingabe“. Das Datum lebt nur im Ereignis, als
 *   Teildatum mit seiner Präzision; ohne Angabe ist es „unbekannt“.
 * - Ein Ereignis gehört zu genau einer erfassten Partnerschaft. Ist sie nicht
 *   erfasst, kommt der Fehler „nicht-gefunden“.
 * - Ändern übernimmt nur die angegebenen Angaben, Typ und Datum. Die
 *   Zuordnung zur Partnerschaft bleibt fest; ein falsch zugeordnetes Ereignis
 *   wird entfernt und bei der richtigen Partnerschaft neu angelegt.
 * - Anlegen und Ändern speichern immer und liefern die Warnungen zur
 *   Partnerschaft nach dem Stand der aktuell erfassten Ereignisse (z. B.
 *   Status „bestehend“ trotz Scheidung). Der Status wird nicht automatisch
 *   geändert.
 * - Entfernen ist jederzeit möglich, weil nichts auf ein Ereignis verweist.
 */

import {
  aendereLebensereignis,
  erstelleLebensereignis,
  type Lebensereignis,
  lebensereignisAenderungSchema,
  type LebensereignisId,
  lebensereignisIdSchema,
  neuesLebensereignisSchema,
} from "@/domain/lebensereignis";
import type { PartnerschaftId } from "@/domain/partnerschaft";
import { type Warnung, warnungenZurPartnerschaft } from "@/domain/warnungen";

import {
  type Anwendungsumgebung,
  erfolg,
  type Ergebnis,
  ladePersonenbestand,
  nichtErfasst,
  pruefeEingabe,
} from "./anwendungsfall";

/** Gespeichertes Lebensereignis mit den Warnungen zu seiner Partnerschaft. */
export interface GespeichertesLebensereignis {
  readonly lebensereignis: Lebensereignis;
  /** Nicht-blockierende Hinweise; leer, wenn es keine gibt. */
  readonly warnungen: readonly Warnung[];
}

export interface Ereignisverwaltung {
  /** Legt ein Ereignis zu einer Partnerschaft an; ohne Datum ist es „unbekannt“. */
  legeAn(angaben: unknown): Promise<Ergebnis<GespeichertesLebensereignis>>;
  /** Ändert Typ und/oder Datum eines Ereignisses; die übrigen Angaben bleiben. */
  aendere(
    id: unknown,
    aenderung: unknown,
  ): Promise<Ergebnis<GespeichertesLebensereignis>>;
  /** Entfernt ein Ereignis und liefert seinen letzten Stand. */
  entferne(id: unknown): Promise<Ergebnis<Lebensereignis>>;
}

const KEIN_EREIGNIS = "kein Lebensereignis";

/** Meldungen eines Teildatums sprechen nur von Tag, Monat oder Jahr. */
const BEZEICHNUNGEN = { datum: "Datum" };

export function erstelleEreignisverwaltung(
  umgebung: Anwendungsumgebung,
): Ereignisverwaltung {
  const { repositories } = umgebung;
  const neueId = umgebung.neueId ?? (() => crypto.randomUUID());

  function pruefeId(
    id: unknown,
    einleitung: string,
  ): Ergebnis<LebensereignisId> {
    return pruefeEingabe(lebensereignisIdSchema(), id, {
      einleitung,
      feld: "id",
    });
  }

  /**
   * Warnungen zur Partnerschaft des Ereignisses, wenn es so gespeichert ist;
   * `undefined`, wenn die Partnerschaft nicht erfasst ist.
   */
  async function warnungenZurPartnerschaftVon(
    ereignis: Lebensereignis,
  ): Promise<Warnung[] | undefined> {
    const [partnerschaft, bisherige, personen] = await Promise.all([
      repositories.partnerschaften.finde(ereignis.partnerschaftId),
      repositories.lebensereignisse.zuPartnerschaft(ereignis.partnerschaftId),
      ladePersonenbestand(repositories),
    ]);
    if (partnerschaft === undefined) {
      return undefined;
    }
    const lebensereignisse = bisherige.some(({ id }) => id === ereignis.id)
      ? bisherige.map((bisher) =>
          bisher.id === ereignis.id ? ereignis : bisher,
        )
      : [...bisherige, ereignis];
    return warnungenZurPartnerschaft(partnerschaft, {
      lebensereignisse,
      archiviertePersonIds: personen.archiviertePersonIds,
    });
  }

  function keinePartnerschaft(einleitung: string, id: PartnerschaftId) {
    return nichtErfasst(einleitung, "keine Partnerschaft", id);
  }

  return {
    async legeAn(angaben) {
      const einleitung = "Das Lebensereignis kann nicht angelegt werden.";
      const geprueft = pruefeEingabe(neuesLebensereignisSchema, angaben, {
        einleitung,
        bezeichnungen: BEZEICHNUNGEN,
      });
      if (!geprueft.ok) {
        return geprueft;
      }
      const ereignis = erstelleLebensereignis(
        lebensereignisIdSchema().parse(neueId()),
        geprueft.wert,
      );
      const warnungen = await warnungenZurPartnerschaftVon(ereignis);
      if (warnungen === undefined) {
        return keinePartnerschaft(einleitung, ereignis.partnerschaftId);
      }
      return erfolg({
        lebensereignis: await repositories.lebensereignisse.legeAn(ereignis),
        warnungen,
      });
    },

    async aendere(id, aenderung) {
      const einleitung = "Das Lebensereignis kann nicht geändert werden.";
      const geprueftId = pruefeId(id, einleitung);
      if (!geprueftId.ok) {
        return geprueftId;
      }
      const geprueft = pruefeEingabe(lebensereignisAenderungSchema, aenderung, {
        einleitung,
        bezeichnungen: BEZEICHNUNGEN,
      });
      if (!geprueft.ok) {
        return geprueft;
      }
      const vorhanden = await repositories.lebensereignisse.finde(
        geprueftId.wert,
      );
      if (vorhanden === undefined) {
        return nichtErfasst(einleitung, KEIN_EREIGNIS, geprueftId.wert);
      }
      const geaendert = aendereLebensereignis(vorhanden, geprueft.wert);
      const warnungen = await warnungenZurPartnerschaftVon(geaendert);
      const gespeichert =
        warnungen === undefined
          ? undefined
          : await repositories.lebensereignisse.aktualisiere(geaendert);
      // Ohne Partnerschaft wurde das Ereignis mit ihr entfernt.
      return gespeichert === undefined || warnungen === undefined
        ? nichtErfasst(einleitung, KEIN_EREIGNIS, geaendert.id)
        : erfolg({ lebensereignis: gespeichert, warnungen });
    },

    async entferne(id) {
      const einleitung = "Das Lebensereignis kann nicht entfernt werden.";
      const geprueft = pruefeId(id, einleitung);
      if (!geprueft.ok) {
        return geprueft;
      }
      const vorhanden = await repositories.lebensereignisse.finde(
        geprueft.wert,
      );
      if (
        vorhanden === undefined ||
        !(await repositories.lebensereignisse.loesche(vorhanden.id))
      ) {
        return nichtErfasst(einleitung, KEIN_EREIGNIS, geprueft.wert);
      }
      return erfolg(vorhanden);
    },
  };
}
