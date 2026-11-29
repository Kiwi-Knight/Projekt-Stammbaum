/**
 * Die Beziehungen einer Person, geordnet für die Anzeige: ihre Eltern und
 * Kinder, ihre Partnerschaften mit deren Lebensereignissen und die übrigen
 * beteiligten Personen.
 *
 * Fachliche Grundlage: docs/DOMAIN_MODEL.md („Eltern-Kind-Beziehung“,
 * „Partnerschaft“, „Sortierung gemischter Präzision“).
 *
 * - Die Eltern stehen in der Reihenfolge, in der ihre Beziehungen erfasst
 *   wurden.
 * - Die Kinder stehen in Geburtsfolge nach der Regel für gemischte Präzision
 *   (`ordneKinder`); Kinder mit unbekanntem Geburtsdatum folgen am Ende in
 *   der Reihenfolge, in der ihre Beziehungen erfasst wurden.
 * - Mehrere Partnerschaften einer Person werden über ihre Ereignisdaten
 *   geordnet, und zwar nach dem frühestmöglichen Zeitpunkt ihres frühesten
 *   datierten Lebensereignisses (`ordnePartnerschaften`). Partnerschaften
 *   ohne datiertes Ereignis stehen am Ende, in Erfassungsreihenfolge; es wird
 *   keine Chronologie erfunden.
 * - Die Lebensereignisse einer Partnerschaft stehen nach ihrem Datum,
 *   undatierte am Ende in Erfassungsreihenfolge (`ordneNachTeildatum`).
 *
 * Die Reihenfolge ist reine Darstellung und gilt gleich für die Seite einer
 * Person und beide Stammbaumansichten (`src/domain/sanduhr.ts`). Die
 * Funktionen sind rein. Sie erwarten die Listen in Erfassungsreihenfolge, wie
 * die Repositories sie liefern.
 */

import type { ElternKindBeziehung } from "./eltern-kind-beziehung";
import type { Lebensereignis } from "./lebensereignis";
import type { Partnerschaft, PartnerschaftId } from "./partnerschaft";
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
  /** Beziehungen, in denen die Person Elternteil ist: ihre Kinder, in Geburtsfolge. */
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

const UNBEKANNT: Teildatum = { praezision: "unbekannt" };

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
  const partnerschaften = bestand.partnerschaften.filter((partnerschaft) =>
    partnerschaft.personIds.includes(personId),
  );

  const beteiligte = new Set<PersonId>([
    ...eltern.map((beziehung) => beziehung.elternteilId),
    ...kinder.map((beziehung) => beziehung.kindId),
    ...partnerschaften.flatMap((partnerschaft) => partnerschaft.personIds),
  ]);
  beteiligte.delete(personId);
  const personen = bestand.personen.filter((person) =>
    beteiligte.has(person.id),
  );

  return {
    eltern,
    kinder: ordneKinder(
      kinder,
      new Map(personen.map((person) => [person.id, person])),
    ),
    partnerschaften: ordnePartnerschaften(
      partnerschaften,
      bestand.lebensereignisse,
    ),
    personen,
  };
}

/**
 * Beziehungen zu Kindern in Geburtsfolge der Kinder, nach der Regel für
 * gemischte Präzision. Kinder mit unbekanntem Geburtsdatum – oder ohne Person
 * in `personen` – folgen am Ende in der Reihenfolge der Beziehungen.
 */
export function ordneKinder(
  beziehungen: readonly ElternKindBeziehung[],
  personen: ReadonlyMap<PersonId, Person>,
): ElternKindBeziehung[] {
  return ordneNachTeildatum(
    beziehungen,
    (beziehung) => personen.get(beziehung.kindId)?.geburtsdatum ?? UNBEKANNT,
  );
}

/**
 * Partnerschaften mit ihren Lebensereignissen aus `lebensereignisse`, nach
 * dem frühestmöglichen Zeitpunkt ihres frühesten datierten Ereignisses
 * geordnet; ohne datiertes Ereignis am Ende in der Reihenfolge der
 * Partnerschaften. Die Ereignisse jeder Partnerschaft stehen nach Datum,
 * undatierte am Ende.
 */
export function ordnePartnerschaften(
  partnerschaften: readonly Partnerschaft[],
  lebensereignisse: readonly Lebensereignis[],
): PartnerschaftMitEreignissen[] {
  const ereignisse = new Map<PartnerschaftId, Lebensereignis[]>();
  for (const ereignis of lebensereignisse) {
    const liste = ereignisse.get(ereignis.partnerschaftId);
    if (liste === undefined) {
      ereignisse.set(ereignis.partnerschaftId, [ereignis]);
    } else {
      liste.push(ereignis);
    }
  }
  return ordneNachTeildatum(
    partnerschaften.map((partnerschaft): PartnerschaftMitEreignissen => ({
      partnerschaft,
      lebensereignisse: ordneNachTeildatum(
        ereignisse.get(partnerschaft.id) ?? [],
        (ereignis) => ereignis.datum,
      ),
    })),
    fruehestesDatum,
  );
}

/**
 * Das Datum des frühesten datierten Ereignisses einer Partnerschaft; ohne
 * datiertes Ereignis „unbekannt“. Die Ereignisse sind bereits nach Datum
 * geordnet, undatierte stehen am Ende.
 */
function fruehestesDatum({
  lebensereignisse,
}: PartnerschaftMitEreignissen): Teildatum {
  return lebensereignisse[0]?.datum ?? UNBEKANNT;
}
