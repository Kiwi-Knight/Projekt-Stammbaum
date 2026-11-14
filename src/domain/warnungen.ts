/**
 * Warnungen – nicht-blockierende Hinweise der Domain-Validierung.
 *
 * Fachliche Grundlage: docs/DOMAIN_MODEL.md, Kapitel „Fachliche Konzepte“
 * (Eltern-Kind-Beziehung: Duplikat-Warnung; Partnerschaft: Status im
 * Widerspruch zu Ereignissen) sowie „Datumsangaben und historische
 * Unsicherheit“ (Lebend-Status).
 *
 * - Eine Warnung blockiert nie: Die Eingabe gewinnt, und es wird nichts
 *   automatisch geändert oder zusammengeführt. Der Benutzer entscheidet.
 * - Die Funktionen sind rein und liefern alle Warnungen als Liste; eine leere
 *   Liste bedeutet: kein Hinweis.
 */

import type { ElternKindBeziehung } from "./eltern-kind-beziehung";
import type {
  Lebensereignis,
  LebensereignisId,
  LebensereignisTyp,
} from "./lebensereignis";
import type { Partnerschaft, PartnerschaftId } from "./partnerschaft";
import type { Person, PersonId } from "./person";
import {
  formatiereTeildatum,
  type Teildatum,
  vergleicheTeildaten,
} from "./teildatum";

export type Warnung =
  | {
      readonly code: "moegliches-duplikat";
      /** Für Benutzer verständliche Meldung. */
      readonly meldung: string;
      /** Die geprüfte Person und die möglicherweise gleiche Person. */
      readonly personIds: readonly [PersonId, PersonId];
      /**
       * Elternpersonen, die beide gemeinsam haben. Ist die Liste nicht leer,
       * ist der Verdacht verstärkt.
       */
      readonly gemeinsameElternIds: readonly PersonId[];
    }
  | {
      readonly code: "partnerschaftsstatus-widerspricht-ereignis";
      readonly meldung: string;
      readonly partnerschaftId: PartnerschaftId;
      /** Die Ereignisse, denen der Status widerspricht. */
      readonly ereignisIds: readonly LebensereignisId[];
    }
  | {
      readonly code: "lebend-trotz-sterbedatum";
      readonly meldung: string;
      readonly personId: PersonId;
    };

export type WarnungCode = Warnung["code"];

/** Datenbestand, gegen den eine neue oder geänderte Person geprüft wird. */
export interface PersonPruefbestand {
  /**
   * Die bereits erfassten Personen, mit denen verglichen wird. Die geprüfte
   * Person selbst (gleiche ID) wird übersprungen. Ob archivierte Personen
   * dazugehören, entscheidet der Aufrufer (offene Fachentscheidung, siehe
   * docs/OFFENE_PUNKTE.md).
   */
  readonly personen: readonly Person[];
  /** Eltern-Kind-Beziehungen, aus denen gemeinsame Eltern ermittelt werden. */
  readonly elternKindBeziehungen: readonly ElternKindBeziehung[];
}

/**
 * Ereignistypen, denen der Status „bestehend“ widerspricht. Fachlich
 * bestätigt ist nur die Scheidung; ob auch eine Trennung widerspricht, ist
 * offen (docs/OFFENE_PUNKTE.md).
 */
const WIDERSPRECHEN_BESTEHEND: ReadonlySet<LebensereignisTyp> = new Set([
  "Scheidung",
]);

/**
 * Normalisiert einen Namen für den Vergleich: Unicode-Normalform NFKC,
 * Kleinschreibung, Leerraum am Rand entfernt und innen zu einem Leerzeichen
 * zusammengefasst. Schreibvarianten wie „ü“/„ue“, „ß“/„ss“ oder Bindestriche
 * bleiben verschieden (offene Fachentscheidung, siehe docs/OFFENE_PUNKTE.md).
 */
export function normalisiereName(name: string): string {
  return name.normalize("NFKC").toLowerCase().trim().replace(/\s+/g, " ");
}

/**
 * Warnungen zu einer neuen oder geänderten Person: Lebend-Kennzeichen „ja“
 * trotz Sterbedatum und mögliche Doppelerfassung.
 */
export function warnungenZurPerson(
  person: Person,
  bestand: PersonPruefbestand,
): Warnung[] {
  return [
    ...lebendTrotzSterbedatum(person),
    ...moeglicheDuplikate(person, bestand),
  ];
}

/**
 * Warnungen zu einer Partnerschaft: Der manuell gesetzte Status widerspricht
 * den erfassten Ereignissen (z. B. „bestehend“ trotz Scheidung). Der Status
 * wird nicht aus Ereignissen abgeleitet. Berücksichtigt werden nur Ereignisse
 * dieser Partnerschaft; die übrigen dürfen mit übergeben werden.
 */
export function warnungenZurPartnerschaft(
  partnerschaft: Partnerschaft,
  lebensereignisse: readonly Lebensereignis[],
): Warnung[] {
  if (partnerschaft.status !== "bestehend") {
    return [];
  }
  const widersprechende = lebensereignisse.filter(
    (ereignis) =>
      ereignis.partnerschaftId === partnerschaft.id &&
      WIDERSPRECHEN_BESTEHEND.has(ereignis.typ),
  );
  if (widersprechende.length === 0) {
    return [];
  }
  const einzahl = widersprechende.length === 1;
  return [
    {
      code: "partnerschaftsstatus-widerspricht-ereignis",
      meldung:
        `Der Status „bestehend“ widerspricht ${einzahl ? "dem erfassten Ereignis" : "den erfassten Ereignissen"} ` +
        `${aufzaehlen(widersprechende.map(ereignisText))}. Bitte prüfen; der Status wird nicht automatisch geändert.`,
      partnerschaftId: partnerschaft.id,
      ereignisIds: widersprechende.map((ereignis) => ereignis.id),
    },
  ];
}

// ---------------------------------------------------------------------------
// Einzelne Prüfungen
// ---------------------------------------------------------------------------

function lebendTrotzSterbedatum(person: Person): Warnung[] {
  if (person.lebend !== "ja" || person.sterbedatum.praezision === "unbekannt") {
    return [];
  }
  return [
    {
      code: "lebend-trotz-sterbedatum",
      meldung:
        `Das Lebend-Kennzeichen steht auf „ja“, obwohl ein Sterbedatum (${formatiereTeildatum(person.sterbedatum)}) erfasst ist. ` +
        "Bitte prüfen; das Kennzeichen wird nicht automatisch geändert.",
      personId: person.id,
    },
  ];
}

/**
 * Mögliche Doppelerfassung: gleicher normalisierter Vor- und Nachname und
 * überlappende Geburtsangabe. Gemeinsame Eltern verstärken den Verdacht,
 * lösen ihn aber nicht allein aus.
 */
function moeglicheDuplikate(
  person: Person,
  bestand: PersonPruefbestand,
): Warnung[] {
  const name = vergleichsname(person);
  if (name === undefined) {
    return [];
  }
  const kandidaten = bestand.personen.filter(
    (andere) =>
      andere.id !== person.id &&
      vergleichsname(andere) === name &&
      geburtUeberlappt(person.geburtsdatum, andere.geburtsdatum),
  );
  if (kandidaten.length === 0) {
    return [];
  }

  const elternVon = elternNachKind(bestand.elternKindBeziehungen);
  const eigeneEltern = elternVon.get(person.id) ?? new Set<PersonId>();
  return kandidaten.map((andere) => {
    const gemeinsameElternIds = [...(elternVon.get(andere.id) ?? [])].filter(
      (elternteilId) => eigeneEltern.has(elternteilId),
    );
    return {
      code: "moegliches-duplikat",
      meldung: duplikatMeldung(andere, gemeinsameElternIds.length),
      personIds: [person.id, andere.id],
      gemeinsameElternIds,
    };
  });
}

/**
 * Vor- und Nachname normalisiert als ein Vergleichswert. Fehlt einer der
 * beiden Namen, gibt es keinen Vergleichswert: Nicht erfasste Namen gelten
 * nicht als gleich.
 */
function vergleichsname(person: Person): string | undefined {
  if (person.vorname === null || person.nachname === null) {
    return undefined;
  }
  const vorname = normalisiereName(person.vorname);
  const nachname = normalisiereName(person.nachname);
  // Normalisierte Namen enthalten keinen Zeilenumbruch; er trennt eindeutig.
  return vorname && nachname ? `${vorname}\n${nachname}` : undefined;
}

/**
 * Zwei Geburtsangaben überlappen, wenn sich ihre möglichen Zeiträume
 * überschneiden. Ein unbekanntes Datum ist keine Geburtsangabe und überlappt
 * daher nicht (offene Fachentscheidung, siehe docs/OFFENE_PUNKTE.md).
 */
function geburtUeberlappt(a: Teildatum, b: Teildatum): boolean {
  if (a.praezision === "unbekannt" || b.praezision === "unbekannt") {
    return false;
  }
  const vergleich = vergleicheTeildaten(a, b);
  return vergleich === "gleich" || vergleich === "unbestimmt";
}

function elternNachKind(
  beziehungen: readonly ElternKindBeziehung[],
): Map<PersonId, Set<PersonId>> {
  const elternVon = new Map<PersonId, Set<PersonId>>();
  for (const { elternteilId, kindId } of beziehungen) {
    const eltern = elternVon.get(kindId);
    if (eltern) {
      eltern.add(elternteilId);
    } else {
      elternVon.set(kindId, new Set([elternteilId]));
    }
  }
  return elternVon;
}

// ---------------------------------------------------------------------------
// Meldungstexte
// ---------------------------------------------------------------------------

function duplikatMeldung(andere: Person, gemeinsameEltern: number): string {
  const name = `${andere.vorname ?? ""} ${andere.nachname ?? ""}`.trim();
  const geboren = formatiereTeildatum(andere.geburtsdatum);
  let meldung = `Möglicherweise doppelt erfasst: „${name}“ (geboren ${geboren}) hat denselben Vor- und Nachnamen und ein überlappendes Geburtsdatum.`;
  if (gemeinsameEltern === 1) {
    meldung +=
      " Beide haben eine gemeinsame Elternperson; das verstärkt den Verdacht.";
  } else if (gemeinsameEltern > 1) {
    meldung += ` Beide haben ${gemeinsameEltern} gemeinsame Elternpersonen; das verstärkt den Verdacht.`;
  }
  return `${meldung} Bitte prüfen; es wird nichts automatisch zusammengeführt.`;
}

function ereignisText(ereignis: Lebensereignis): string {
  const datum =
    ereignis.datum.praezision === "unbekannt"
      ? "Datum unbekannt"
      : formatiereTeildatum(ereignis.datum);
  return `${ereignis.typ} (${datum})`;
}

/** Verbindet Texte zu „a“, „a und b“ bzw. „a, b und c“. */
function aufzaehlen(texte: readonly string[]): string {
  const vorne = texte.slice(0, -1);
  const letzter = texte.at(-1) ?? "";
  return vorne.length === 0 ? letzter : `${vorne.join(", ")} und ${letzter}`;
}
