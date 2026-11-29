/**
 * Die Beziehungen einer Person, geordnet für die Anzeige: ihre Eltern und
 * Kinder, ihre Partnerschaften mit deren Lebensereignissen und die übrigen
 * beteiligten Personen.
 *
 * Fachliche Grundlage: docs/DOMAIN_MODEL.md („Eltern-Kind-Beziehung“,
 * „Partnerschaft“, „Sortierung gemischter Präzision“).
 *
 * - Eltern und Kinder stehen in der Reihenfolge, in der ihre Beziehungen
 *   erfasst wurden.
 * - Mehrere Partnerschaften einer Person werden über ihre Ereignisdaten
 *   geordnet, und zwar nach dem frühestmöglichen Zeitpunkt ihres frühesten
 *   datierten Lebensereignisses. Partnerschaften ohne datiertes Ereignis
 *   stehen am Ende, in Erfassungsreihenfolge; es wird keine Chronologie
 *   erfunden.
 * - Die Lebensereignisse einer Partnerschaft stehen nach ihrem Datum,
 *   undatierte am Ende in Erfassungsreihenfolge (`ordneNachTeildatum`).
 *
 * Die Funktion ist rein. Sie erwartet die Listen in Erfassungsreihenfolge, wie
 * die Repositories sie liefern.
 */

import type { ElternKindBeziehung } from "./eltern-kind-beziehung";
import type { Lebensereignis } from "./lebensereignis";
import type { Partnerschaft } from "./partnerschaft";
import type { Person, PersonId } from "./person";
import { ordneNachTeildatum, type Teildatum } from "./teildatum";

/** Eine Partnerschaft mit ihren Lebensereignissen. */
export interface PartnerschaftMitEreignissen {
  readonly partnerschaft: Partnerschaft;
  /** Ihre Lebensereignisse nach Datum, undatierte am Ende. */
  readonly lebensereignisse: readonly Lebensereignis[];
}

/** Die Beziehungen einer Person; die Person selbst gehört nicht dazu. */
export interface BeziehungenEinerPerson {
  /** Beziehungen, in denen die Person Kind ist: ihre Eltern. */
  readonly eltern: readonly ElternKindBeziehung[];
  /** Beziehungen, in denen die Person Elternteil ist: ihre Kinder. */
  readonly kinder: readonly ElternKindBeziehung[];
  /** Ihre Partnerschaften, geordnet nach ihren Ereignisdaten. */
  readonly partnerschaften: readonly PartnerschaftMitEreignissen[];
  /** Die übrigen beteiligten Personen, in Erfassungsreihenfolge. */
  readonly personen: readonly Person[];
}

/**
 * Datenbestand für `ordneBeziehungen`. Es genügen die Datensätze, an denen
 * die Person beteiligt ist, samt den Ereignissen ihrer Partnerschaften und
 * den übrigen beteiligten Personen; weitere werden übergangen.
 */
export interface Beziehungsbestand {
  readonly personen: readonly Person[];
  readonly elternKindBeziehungen: readonly ElternKindBeziehung[];
  readonly partnerschaften: readonly Partnerschaft[];
  readonly lebensereignisse: readonly Lebensereignis[];
}

/** Die Beziehungen der Person `personId`, geordnet für die Anzeige. */
export function ordneBeziehungen(
  personId: PersonId,
  bestand: Beziehungsbestand,
): BeziehungenEinerPerson {
  const eltern = bestand.elternKindBeziehungen.filter(
    (beziehung) => beziehung.kindId === personId,
  );
  const kinder = bestand.elternKindBeziehungen.filter(
    (beziehung) => beziehung.elternteilId === personId,
  );
  const partnerschaften = bestand.partnerschaften
    .filter((partnerschaft) => partnerschaft.personIds.includes(personId))
    .map((partnerschaft): PartnerschaftMitEreignissen => ({
      partnerschaft,
      lebensereignisse: ordneNachTeildatum(
        bestand.lebensereignisse.filter(
          (ereignis) => ereignis.partnerschaftId === partnerschaft.id,
        ),
        (ereignis) => ereignis.datum,
      ),
    }));

  const beteiligte = new Set<PersonId>([
    ...eltern.map((beziehung) => beziehung.elternteilId),
    ...kinder.map((beziehung) => beziehung.kindId),
    ...partnerschaften.flatMap(({ partnerschaft }) => partnerschaft.personIds),
  ]);
  beteiligte.delete(personId);

  return {
    eltern,
    kinder,
    partnerschaften: ordneNachTeildatum(partnerschaften, fruehestesDatum),
    personen: bestand.personen.filter((person) => beteiligte.has(person.id)),
  };
}

/**
 * Das Datum des frühesten datierten Ereignisses einer Partnerschaft; ohne
 * datiertes Ereignis „unbekannt“. Die Ereignisse sind bereits nach Datum
 * geordnet, undatierte stehen am Ende.
 */
function fruehestesDatum({
  lebensereignisse,
}: PartnerschaftMitEreignissen): Teildatum {
  return lebensereignisse[0]?.datum ?? { praezision: "unbekannt" };
}
