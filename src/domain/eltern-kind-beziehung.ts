/**
 * Eltern-Kind-Beziehung – ordnet eine Elternperson und eine Kindperson als
 * eigenständigen fachlichen Sachverhalt einander zu.
 *
 * Fachliche Grundlage: docs/DOMAIN_MODEL.md, Kapitel „Fachliche Konzepte“,
 * Abschnitt „Eltern-Kind-Beziehung“.
 *
 * - Keine leeren Beziehungen: Eine Beziehung verweist immer auf eine konkrete
 *   Elternperson. Ist die Elternperson unbekannt, gibt es keine Beziehung und
 *   keinen Platzhalter.
 * - Das Modell begrenzt die Zahl der Elternbeziehungen eines Kindes nicht,
 *   auch eine biologische und eine adoptierte gleichzeitig sind möglich. Die
 *   zwei Elternplätze der MVP-Oberfläche sind nur eine Darstellungsgrenze.
 * - Es gibt keine Rollen wie Vater oder Mutter; Geschlecht, Name oder
 *   Darstellung erzeugen oder beschränken keine Beziehung.
 * - Der Typ einer neuen Beziehung ist mit „unbekannt“ vorbelegt
 *   (`erstelleElternKindBeziehung`).
 * - Regeln über mehrere Angaben oder Datensätze hinweg (erfasste Eltern- und
 *   Kindperson, Selbstbezug, Zyklen, doppelte Beziehung gleichen Typs) prüft
 *   die Domain-Validierung (`pruefeElternKindBeziehung` in `validierung.ts`),
 *   nicht dieses Strukturschema.
 */

import { z } from "zod";

import { type PersonId, personIdSchema } from "./person";
import {
  angegebeneAngaben,
  auswahlSchema,
  idSchema,
  objektFehler,
} from "./schema-bausteine";

/**
 * Art der Beziehung. `adoptiert` deckt die rechtliche, `sozial` die soziale
 * Elternschaft (Stief-/Pflegeverhältnis) ab. `unbekannt` bedeutet: Die
 * Elternperson ist bekannt, die Art der Beziehung nicht.
 */
export const ELTERN_KIND_TYPEN = [
  "biologisch",
  "adoptiert",
  "sozial",
  "unbekannt",
] as const;

export type ElternKindTyp = (typeof ELTERN_KIND_TYPEN)[number];

/** Schema für IDs von Eltern-Kind-Beziehungen. */
export function elternKindBeziehungIdSchema(bezeichnung = "ID") {
  return idSchema<"ElternKindBeziehungId">(bezeichnung);
}

export type ElternKindBeziehungId = z.output<
  ReturnType<typeof elternKindBeziehungIdSchema>
>;

export interface ElternKindBeziehung {
  readonly id: ElternKindBeziehungId;
  readonly elternteilId: PersonId;
  readonly kindId: PersonId;
  readonly typ: ElternKindTyp;
}

export const elternKindBeziehungSchema = z.strictObject(
  {
    id: elternKindBeziehungIdSchema(),
    elternteilId: personIdSchema("Elternteil-ID"),
    kindId: personIdSchema("Kind-ID"),
    typ: auswahlSchema(ELTERN_KIND_TYPEN, "Typ"),
  },
  { error: objektFehler("eine Eltern-Kind-Beziehung") },
) satisfies z.ZodType<ElternKindBeziehung>;

/** Vorbelegung des Typs einer neuen Beziehung. */
export const ELTERN_KIND_TYP_STANDARD: ElternKindTyp = "unbekannt";

/** Angaben für eine neue Eltern-Kind-Beziehung; der Typ ist optional. */
export interface NeueElternKindBeziehungDaten {
  readonly elternteilId: PersonId;
  readonly kindId: PersonId;
  readonly typ?: ElternKindTyp;
}

/**
 * Schema für die Angaben einer neuen Eltern-Kind-Beziehung (z. B. aus einem
 * Formular). Eltern- und Kindperson sind Pflicht; der Typ ist optional, die
 * Vorbelegung setzt `erstelleElternKindBeziehung`.
 */
export const neueElternKindBeziehungSchema = z.strictObject(
  {
    elternteilId: personIdSchema("Elternteil-ID"),
    kindId: personIdSchema("Kind-ID"),
    typ: auswahlSchema(ELTERN_KIND_TYPEN, "Typ").optional(),
  },
  { error: objektFehler("eine neue Eltern-Kind-Beziehung") },
) satisfies z.ZodType<NeueElternKindBeziehungDaten>;

/**
 * Erstellt eine neue Eltern-Kind-Beziehung. Ohne Angabe ist der Typ
 * „unbekannt“: Die Elternperson ist bekannt, die Art der Beziehung offen.
 *
 * Erwartet geprüfte Angaben, z. B. aus `neueElternKindBeziehungSchema`. Die ID
 * wird von außen vergeben, damit die Funktion deterministisch bleibt. Regeln
 * über mehrere Datensätze prüft `pruefeElternKindBeziehung`.
 */
export function erstelleElternKindBeziehung(
  id: ElternKindBeziehungId,
  daten: NeueElternKindBeziehungDaten,
): ElternKindBeziehung {
  return {
    id,
    elternteilId: daten.elternteilId,
    kindId: daten.kindId,
    typ: daten.typ ?? ELTERN_KIND_TYP_STANDARD,
  };
}

/**
 * Änderungen an einer Eltern-Kind-Beziehung: Eltern- und Kindperson sowie der
 * Typ. Jede Angabe ist optional; die ID lässt sich nicht ändern.
 */
export type ElternKindBeziehungAenderung = Partial<
  Omit<ElternKindBeziehung, "id">
>;

/**
 * Schema für Änderungen an einer Eltern-Kind-Beziehung. Was fehlt, bleibt
 * unverändert (`aendereElternKindBeziehung`); eine ID ist nicht vorgesehen und
 * wird abgelehnt.
 */
export const elternKindBeziehungAenderungSchema = z
  .strictObject(
    {
      elternteilId: personIdSchema("Elternteil-ID"),
      kindId: personIdSchema("Kind-ID"),
      typ: auswahlSchema(ELTERN_KIND_TYPEN, "Typ"),
    },
    { error: objektFehler("die Änderung einer Eltern-Kind-Beziehung") },
  )
  .partial() satisfies z.ZodType<ElternKindBeziehungAenderung>;

/**
 * Wendet Änderungen auf eine Beziehung an: Angegebene Angaben ersetzen die
 * bisherigen, nicht angegebene bleiben unverändert; die ID bleibt erhalten.
 *
 * Erwartet geprüfte Angaben, z. B. aus `elternKindBeziehungAenderungSchema`.
 * Ob die geänderte Beziehung gültig ist, prüft `pruefeElternKindBeziehung`.
 */
export function aendereElternKindBeziehung(
  beziehung: ElternKindBeziehung,
  aenderung: ElternKindBeziehungAenderung,
): ElternKindBeziehung {
  return { ...beziehung, ...angegebeneAngaben(aenderung), id: beziehung.id };
}
