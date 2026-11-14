/**
 * Lebensereignis – eine zeitlich einordenbare biografische Tatsache, getrennt
 * von der Person festgehalten.
 *
 * Fachliche Grundlage: docs/DOMAIN_MODEL.md, Kapitel „Fachliche Konzepte“,
 * Abschnitt „Lebensereignis“.
 *
 * - Starterkatalog im MVP: Heirat, Scheidung, Trennung. Jedes dieser
 *   Ereignisse ist mit genau einer Partnerschaft verknüpft und trägt sein
 *   Datum als Teildatum. Das Datum lebt nur hier, nicht an der Partnerschaft.
 * - Geburt und Tod sind im MVP keine Ereignisse, sondern Personenfelder.
 * - Die Entität bleibt generisch: Weitere Ereignistypen, Beteiligungen, Orte,
 *   Quellen und Freitext können später additiv ergänzt werden. Der
 *   vollständige Ereigniskatalog ist bewusst offen.
 */

import { z } from "zod";

import { type PartnerschaftId, partnerschaftIdSchema } from "./partnerschaft";
import { auswahlSchema, idSchema, objektFehler } from "./schema-bausteine";
import { type Teildatum, teildatumSchema } from "./teildatum";

export const LEBENSEREIGNIS_TYPEN = [
  "Heirat",
  "Scheidung",
  "Trennung",
] as const;

export type LebensereignisTyp = (typeof LEBENSEREIGNIS_TYPEN)[number];

/** Schema für Lebensereignis-IDs. */
export function lebensereignisIdSchema(bezeichnung = "ID") {
  return idSchema<"LebensereignisId">(bezeichnung);
}

export type LebensereignisId = z.output<
  ReturnType<typeof lebensereignisIdSchema>
>;

export interface Lebensereignis {
  readonly id: LebensereignisId;
  readonly typ: LebensereignisTyp;
  /** Die eine Partnerschaft, zu der das Ereignis gehört. */
  readonly partnerschaftId: PartnerschaftId;
  readonly datum: Teildatum;
}

export const lebensereignisSchema = z.strictObject(
  {
    id: lebensereignisIdSchema(),
    typ: auswahlSchema(LEBENSEREIGNIS_TYPEN, "Typ"),
    partnerschaftId: partnerschaftIdSchema("Partnerschafts-ID"),
    datum: teildatumSchema,
  },
  { error: objektFehler("ein Lebensereignis") },
) satisfies z.ZodType<Lebensereignis>;
