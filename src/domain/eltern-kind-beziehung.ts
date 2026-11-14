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
 * - Regeln über mehrere Angaben oder Datensätze hinweg (erfasste Eltern- und
 *   Kindperson, Selbstbezug, Zyklen) prüft die Domain-Validierung
 *   (`pruefeElternKindBeziehung` in `validierung.ts`), nicht dieses
 *   Strukturschema.
 */

import { z } from "zod";

import { type PersonId, personIdSchema } from "./person";
import { auswahlSchema, idSchema, objektFehler } from "./schema-bausteine";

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
