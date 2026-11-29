/**
 * Die Sanduhr um eine gewählte Person – die gemeinsame Datenbasis der
 * klassischen und der interaktiven Stammbaumansicht.
 *
 * Fachliche Grundlage: docs/UI_SPEC.md („Klassische Stammbaumansicht“,
 * „Interaktive Stammbaumansicht“), docs/MVP.md und docs/DOMAIN_MODEL.md
 * („Eltern-Kind-Beziehung“, „Partnerschaft“, „Gemeinsame Datenbasis und
 * Darstellung“).
 *
 * - Zur Sanduhr gehören die gewählte Person (die Mitte), ihre Vorfahren und
 *   ihre Nachkommen über alle Generationen, ihre Partner und ihre Geschwister,
 *   also die übrigen Kinder ihrer Eltern. Jede Art von Eltern-Kind-Beziehung
 *   zählt dabei gleich.
 * - Jede Person erscheint genau einmal. Führen mehrere Wege zu ihr, zählt der
 *   kürzeste, bei gleich langen der erste in der unten genannten Reihenfolge;
 *   `ueber` nennt die Person, über die sie so erreicht wurde. Die übrigen Wege
 *   bleiben als Beziehungen erhalten, die Ansichten verbinden sie mit
 *   demselben Knoten.
 * - Archivierte Personen sind ausgeblendet, und mit ihnen, was nur über sie
 *   erreichbar wäre. Die Mitte selbst darf nicht archiviert sein.
 * - Generation: Vorfahren negativ (−1 Eltern, −2 Großeltern …), Nachkommen
 *   positiv (1 Kinder, 2 Enkel …), die Mitte, ihre Partner und Geschwister 0.
 * - Reihenfolge wie auf der Seite einer Person (`ordneBeziehungen`): Eltern in
 *   Erfassungsreihenfolge, Kinder in Geburtsfolge, Partner nach ihren
 *   Partnerschaften; Geschwister ebenfalls in Geburtsfolge.
 * - Zu den Beziehungen gehören alle Eltern-Kind-Beziehungen und
 *   Partnerschaften zwischen Personen der Sanduhr, auch die weiteren Wege.
 *
 * Die Funktion ist rein. Sie erwartet die Listen in Erfassungsreihenfolge, wie
 * die Repositories sie liefern.
 */

import {
  type Beziehungsbestand,
  ordneKinder,
  ordnePartnerschaften,
  type PartnerschaftMitEreignissen,
} from "./beziehungen-einer-person";
import type { ElternKindBeziehung } from "./eltern-kind-beziehung";
import type { Person, PersonId } from "./person";
import { ordneNachTeildatum } from "./teildatum";

/** Wie eine Person zur Mitte der Sanduhr steht. */
export type SanduhrRolle =
  "mitte" | "vorfahr" | "nachkomme" | "partner" | "geschwister";

/** Eine Person der Sanduhr, genau einmal je Person. */
export interface SanduhrKnoten {
  readonly person: Person;
  readonly rolle: SanduhrRolle;
  /** Abstand zur Mitte in Generationen: Vorfahren negativ, Nachkommen positiv. */
  readonly generation: number;
  /** Die Person, über die dieser Knoten zuerst erreicht wurde; bei der Mitte `null`. */
  readonly ueber: PersonId | null;
}

/** Die Sanduhr um eine Person. */
export interface Sanduhr {
  readonly mitteId: PersonId;
  /**
   * Jede Person der Sanduhr genau einmal: zuerst die Mitte, dann die
   * Vorfahren und die Nachkommen Generation für Generation, dann die Partner
   * und die Geschwister.
   */
  readonly knoten: readonly SanduhrKnoten[];
  /** Eltern-Kind-Beziehungen zwischen Personen der Sanduhr, in Erfassungsreihenfolge. */
  readonly elternKindBeziehungen: readonly ElternKindBeziehung[];
  /** Partnerschaften zwischen Personen der Sanduhr mit ihren Lebensereignissen, nach Ereignisdaten geordnet. */
  readonly partnerschaften: readonly PartnerschaftMitEreignissen[];
}

/**
 * Die Sanduhr um die Person `mitteId`; `undefined`, wenn die Person nicht im
 * Bestand oder archiviert ist.
 */
export function bildeSanduhr(
  mitteId: PersonId,
  bestand: Beziehungsbestand,
): Sanduhr | undefined {
  const sichtbar = new Map(
    bestand.personen
      .filter((person) => !person.archiviert)
      .map((person) => [person.id, person]),
  );
  const mitte = sichtbar.get(mitteId);
  if (mitte === undefined) {
    return undefined;
  }
  const elternVon = gruppiere(
    bestand.elternKindBeziehungen,
    (beziehung) => beziehung.kindId,
  );
  const kinderVon = gruppiere(
    bestand.elternKindBeziehungen,
    (beziehung) => beziehung.elternteilId,
  );

  const knoten: SanduhrKnoten[] = [
    { person: mitte, rolle: "mitte", generation: 0, ueber: null },
  ];
  const aufgenommen = new Set<PersonId>([mitte.id]);
  /** Nimmt eine Person auf, wenn sie noch keinen Knoten hat. */
  function nimmAuf(
    person: Person,
    rolle: SanduhrRolle,
    generation: number,
    ueber: PersonId,
  ): boolean {
    if (aufgenommen.has(person.id)) {
      return false;
    }
    aufgenommen.add(person.id);
    knoten.push({ person, rolle, generation, ueber });
    return true;
  }

  // Vorfahren und Nachkommen Generation für Generation: So zählt der kürzeste
  // Weg, und archivierte Personen unterbrechen ihn.
  let ebene = [mitte];
  for (let generation = -1; ebene.length > 0; generation -= 1) {
    const naechste: Person[] = [];
    for (const kind of ebene) {
      for (const beziehung of elternVon.get(kind.id) ?? []) {
        const elternteil = sichtbar.get(beziehung.elternteilId);
        if (
          elternteil !== undefined &&
          nimmAuf(elternteil, "vorfahr", generation, kind.id)
        ) {
          naechste.push(elternteil);
        }
      }
    }
    ebene = naechste;
  }
  ebene = [mitte];
  for (let generation = 1; ebene.length > 0; generation += 1) {
    const naechste: Person[] = [];
    for (const elternteil of ebene) {
      const kinder = ordneKinder(kinderVon.get(elternteil.id) ?? [], sichtbar);
      for (const beziehung of kinder) {
        const kind = sichtbar.get(beziehung.kindId);
        if (
          kind !== undefined &&
          nimmAuf(kind, "nachkomme", generation, elternteil.id)
        ) {
          naechste.push(kind);
        }
      }
    }
    ebene = naechste;
  }

  const eigenePartnerschaften = ordnePartnerschaften(
    bestand.partnerschaften.filter((partnerschaft) =>
      partnerschaft.personIds.includes(mitte.id),
    ),
    bestand.lebensereignisse,
  );
  for (const { partnerschaft } of eigenePartnerschaften) {
    for (const id of partnerschaft.personIds) {
      const partner = sichtbar.get(id);
      if (partner !== undefined) {
        nimmAuf(partner, "partner", 0, mitte.id);
      }
    }
  }

  // Geschwister: die übrigen Kinder der sichtbaren Eltern, zuerst gefunden
  // über den ersten gemeinsamen Elternteil, dann in Geburtsfolge.
  const geschwister: { readonly person: Person; readonly ueber: PersonId }[] =
    [];
  const gefunden = new Set<PersonId>([mitte.id]);
  for (const zumElternteil of elternVon.get(mitte.id) ?? []) {
    const elternteil = sichtbar.get(zumElternteil.elternteilId);
    if (elternteil === undefined) {
      continue;
    }
    for (const zumKind of kinderVon.get(elternteil.id) ?? []) {
      const kind = sichtbar.get(zumKind.kindId);
      if (kind !== undefined && !gefunden.has(kind.id)) {
        gefunden.add(kind.id);
        geschwister.push({ person: kind, ueber: elternteil.id });
      }
    }
  }
  for (const { person, ueber } of ordneNachTeildatum(
    geschwister,
    (eintrag) => eintrag.person.geburtsdatum,
  )) {
    nimmAuf(person, "geschwister", 0, ueber);
  }

  return {
    mitteId: mitte.id,
    knoten,
    elternKindBeziehungen: bestand.elternKindBeziehungen.filter(
      (beziehung) =>
        aufgenommen.has(beziehung.elternteilId) &&
        aufgenommen.has(beziehung.kindId),
    ),
    partnerschaften: ordnePartnerschaften(
      bestand.partnerschaften.filter((partnerschaft) =>
        partnerschaft.personIds.every((id) => aufgenommen.has(id)),
      ),
      bestand.lebensereignisse,
    ),
  };
}

/** Gruppiert Einträge nach einem Schlüssel; jede Gruppe in der Reihenfolge der Einträge. */
function gruppiere<T, S>(
  eintraege: readonly T[],
  schluessel: (eintrag: T) => S,
): Map<S, T[]> {
  const gruppen = new Map<S, T[]>();
  for (const eintrag of eintraege) {
    const gruppe = gruppen.get(schluessel(eintrag));
    if (gruppe === undefined) {
      gruppen.set(schluessel(eintrag), [eintrag]);
    } else {
      gruppe.push(eintrag);
    }
  }
  return gruppen;
}
