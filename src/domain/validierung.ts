/**
 * Domain-Validierung – fachliche Regeln, die eine neue oder geänderte
 * Beziehung im Zusammenhang mit dem übrigen Datenbestand prüfen und bei einem
 * Verstoß blockieren.
 *
 * Fachliche Grundlage: docs/DOMAIN_MODEL.md, Kapitel „Fachliche Konzepte“,
 * Abschnitte „Eltern-Kind-Beziehung“ und „Partnerschaft“.
 *
 * - Keine leeren Elternbeziehungen: Eine Eltern-Kind-Beziehung verweist auf
 *   eine konkrete, erfasste Elternperson (kein Platzhalter); ebenso muss die
 *   Kindperson erfasst sein.
 * - Keine Person ist ihr eigener Elternteil (Selbstbezug).
 * - Eltern-Kind-Beziehungen bilden keine Zyklen, gleich welchen Typs. Mehrere
 *   Abstammungslinien zu denselben Vorfahren (Ahnenschwund) sind erlaubt.
 * - Eine Partnerschaft umfasst genau zwei verschiedene, erfasste Personen.
 *
 * Die Funktionen sind rein: Sie erhalten den benötigten Ausschnitt des
 * Datenbestands als Werte, ändern nichts und liefern alle gefundenen Verstöße;
 * eine leere Liste bedeutet gültig. Die Struktur einzelner Datensätze prüfen
 * die Zod-Schemas, nicht-blockierende Hinweise liefert `warnungen.ts`.
 */

import type { ElternKindBeziehung } from "./eltern-kind-beziehung";
import type { Partnerschaft } from "./partnerschaft";
import type { PersonId } from "./person";

export type ValidierungsfehlerCode =
  | "elternperson-nicht-erfasst"
  | "kindperson-nicht-erfasst"
  | "selbstbezug"
  | "zyklus"
  | "partnerschaft-person-nicht-erfasst"
  | "partnerschaft-gleiche-person";

export interface Validierungsfehler {
  readonly code: ValidierungsfehlerCode;
  /** Für Benutzer verständliche Meldung. */
  readonly meldung: string;
  /**
   * Betroffene Personen. Beim Zyklus ist das die bestehende Abstammungslinie
   * von der Kindperson bis zur Elternperson der geprüften Beziehung.
   */
  readonly personIds: readonly PersonId[];
}

/** Datenbestand, gegen den eine Eltern-Kind-Beziehung geprüft wird. */
export interface ElternKindPruefbestand {
  /**
   * IDs der erfassten Personen; es genügen die beiden Personen der Beziehung.
   * Ob archivierte Personen dazugehören, entscheidet der Aufrufer (offene
   * Fachentscheidung, siehe docs/OFFENE_PUNKTE.md).
   */
  readonly personIds: ReadonlySet<PersonId>;
  /**
   * Die bestehenden Eltern-Kind-Beziehungen, mindestens alle, über die
   * Nachkommen der Kindperson erreichbar sind. Eine Beziehung mit derselben ID
   * wie die geprüfte gilt als deren bisheriger Stand und bleibt
   * unberücksichtigt (Ändern einer Beziehung).
   */
  readonly elternKindBeziehungen: readonly ElternKindBeziehung[];
}

/** Datenbestand, gegen den eine Partnerschaft geprüft wird. */
export interface PartnerschaftPruefbestand {
  /** IDs der erfassten Personen; es genügen die beiden Beteiligten. */
  readonly personIds: ReadonlySet<PersonId>;
}

const MELDUNGEN: Readonly<Record<ValidierungsfehlerCode, string>> = {
  "elternperson-nicht-erfasst":
    "Die Elternperson ist nicht erfasst. Eine Eltern-Kind-Beziehung ist nur mit einer konkreten Elternperson möglich; ist sie unbekannt, wird keine Beziehung angelegt.",
  "kindperson-nicht-erfasst": "Die Kindperson ist nicht erfasst.",
  selbstbezug: "Eine Person kann nicht ihr eigener Elternteil sein.",
  zyklus:
    "Diese Beziehung würde einen Kreis in der Abstammung erzeugen: Die Elternperson ist bereits ein Nachkomme der Kindperson.",
  "partnerschaft-person-nicht-erfasst":
    "Eine an der Partnerschaft beteiligte Person ist nicht erfasst.",
  "partnerschaft-gleiche-person":
    "Eine Partnerschaft braucht zwei verschiedene Personen.",
};

function fehler(
  code: ValidierungsfehlerCode,
  personIds: readonly PersonId[],
): Validierungsfehler {
  return { code, meldung: MELDUNGEN[code], personIds };
}

/**
 * Prüft eine neue oder geänderte Eltern-Kind-Beziehung: Eltern- und
 * Kindperson müssen erfasst und verschieden sein, und die Beziehung darf
 * keinen Kreis in der Abstammung schließen.
 */
export function pruefeElternKindBeziehung(
  beziehung: ElternKindBeziehung,
  bestand: ElternKindPruefbestand,
): Validierungsfehler[] {
  const { elternteilId, kindId } = beziehung;
  const ergebnis: Validierungsfehler[] = [];

  if (!bestand.personIds.has(elternteilId)) {
    ergebnis.push(fehler("elternperson-nicht-erfasst", [elternteilId]));
  }
  if (elternteilId === kindId) {
    ergebnis.push(fehler("selbstbezug", [kindId]));
    return ergebnis;
  }
  if (!bestand.personIds.has(kindId)) {
    ergebnis.push(fehler("kindperson-nicht-erfasst", [kindId]));
  }

  const uebrige = bestand.elternKindBeziehungen.filter(
    (bestehende) => bestehende.id !== beziehung.id,
  );
  const linie = abstammungslinie(kindId, elternteilId, uebrige);
  if (linie) {
    ergebnis.push(fehler("zyklus", linie));
  }
  return ergebnis;
}

/**
 * Prüft eine neue oder geänderte Partnerschaft: Beide Personen müssen erfasst
 * und voneinander verschieden sein. Weitere Partnerschaften derselben Personen
 * (Wiederheirat) sind erlaubt und werden nicht betrachtet.
 */
export function pruefePartnerschaft(
  partnerschaft: Partnerschaft,
  bestand: PartnerschaftPruefbestand,
): Validierungsfehler[] {
  const [erste, zweite] = partnerschaft.personIds;
  const beteiligte = erste === zweite ? [erste] : [erste, zweite];

  const ergebnis = beteiligte
    .filter((personId) => !bestand.personIds.has(personId))
    .map((personId) =>
      fehler("partnerschaft-person-nicht-erfasst", [personId]),
    );
  if (erste === zweite) {
    ergebnis.push(fehler("partnerschaft-gleiche-person", [erste]));
  }
  return ergebnis;
}

/**
 * Sucht über die angegebenen Beziehungen die kürzeste Abstammungslinie vom
 * `vorfahren` zum `nachkommen` (Elternteil → Kind → …) und liefert ihre
 * Personen in dieser Reihenfolge, sonst `undefined`. Breitensuche; jede
 * Person wird höchstens einmal besucht, sodass sich wieder treffende Linien
 * (Ahnenschwund) keinen Kreis vortäuschen.
 */
function abstammungslinie(
  vorfahre: PersonId,
  nachkomme: PersonId,
  beziehungen: readonly ElternKindBeziehung[],
): PersonId[] | undefined {
  const kinderVon = new Map<PersonId, PersonId[]>();
  for (const { elternteilId, kindId } of beziehungen) {
    const kinder = kinderVon.get(elternteilId);
    if (kinder) {
      kinder.push(kindId);
    } else {
      kinderVon.set(elternteilId, [kindId]);
    }
  }

  // Für jede erreichte Person: über welchen Elternteil sie erreicht wurde.
  const erreichtUeber = new Map<PersonId, PersonId | null>([[vorfahre, null]]);
  const warteschlange = [vorfahre];
  // for…of besucht auch die während der Schleife angehängten Personen.
  for (const person of warteschlange) {
    if (person === nachkomme) {
      const linie: PersonId[] = [];
      for (
        let schritt: PersonId | null | undefined = person;
        schritt;
        schritt = erreichtUeber.get(schritt)
      ) {
        linie.push(schritt);
      }
      return linie.reverse();
    }
    for (const kind of kinderVon.get(person) ?? []) {
      if (!erreichtUeber.has(kind)) {
        erreichtUeber.set(kind, person);
        warteschlange.push(kind);
      }
    }
  }
  return undefined;
}
