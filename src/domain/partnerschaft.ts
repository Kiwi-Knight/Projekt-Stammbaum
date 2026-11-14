/**
 * Partnerschaft – eigenständiger Bezug zwischen genau zwei Personen.
 *
 * Fachliche Grundlage: docs/DOMAIN_MODEL.md, Kapitel „Fachliche Konzepte“,
 * Abschnitt „Partnerschaft“.
 *
 * - Schlank modelliert: zwei beteiligte Personen, Art und Status. Eine
 *   Partnerschaft impliziert keine Elternschaft und umgekehrt.
 * - Keine Annahme über Geschlecht oder Familienstand: Die beiden Personen
 *   haben keine Rollen, ihre Reihenfolge hat keine fachliche Bedeutung.
 * - Der Status wird manuell gesetzt und nicht aus Ereignissen abgeleitet.
 * - Art und Status einer neuen Partnerschaft sind mit „unbekannt“ vorbelegt
 *   (`erstellePartnerschaft`).
 * - Keine eigenen Datumsfelder: Heirat, Scheidung und Trennung leben
 *   ausschließlich als verknüpfte Lebensereignisse.
 * - Mehrere Partnerschaften zwischen denselben Personen sind erlaubt
 *   (Wiederheirat = zwei Partnerschaften mit je eigener ID).
 * - Dass die beiden Personen erfasst und verschieden sind, prüft die
 *   Domain-Validierung (`pruefePartnerschaft` in `validierung.ts`), nicht
 *   dieses Strukturschema.
 */

import { z } from "zod";

import { type PersonId, personIdSchema } from "./person";
import {
  auswahlSchema,
  feldFehler,
  idSchema,
  objektFehler,
} from "./schema-bausteine";

export const PARTNERSCHAFT_ARTEN = [
  "Ehe",
  "Partnerschaft",
  "unbekannt",
] as const;

export type PartnerschaftArt = (typeof PARTNERSCHAFT_ARTEN)[number];

export const PARTNERSCHAFT_STATUS = [
  "bestehend",
  "beendet",
  "unbekannt",
] as const;

export type PartnerschaftStatus = (typeof PARTNERSCHAFT_STATUS)[number];

/** Schema für Partnerschafts-IDs; `bezeichnung` benennt das Feld in Meldungen. */
export function partnerschaftIdSchema(bezeichnung = "ID") {
  return idSchema<"PartnerschaftId">(bezeichnung);
}

export type PartnerschaftId = z.output<
  ReturnType<typeof partnerschaftIdSchema>
>;

export interface Partnerschaft {
  readonly id: PartnerschaftId;
  /** Die beiden beteiligten Personen, ohne Rollen. */
  readonly personIds: readonly [PersonId, PersonId];
  readonly art: PartnerschaftArt;
  readonly status: PartnerschaftStatus;
}

/** Schema für die beiden beteiligten Personen, ohne Rollen. */
function personenPaarSchema() {
  return z.tuple(
    [personIdSchema("Personen-ID"), personIdSchema("Personen-ID")],
    {
      error: feldFehler(
        "Personen",
        "Die Angabe „Personen“ muss genau zwei Personen-IDs enthalten.",
      ),
    },
  );
}

export const partnerschaftSchema = z.strictObject(
  {
    id: partnerschaftIdSchema(),
    personIds: personenPaarSchema(),
    art: auswahlSchema(PARTNERSCHAFT_ARTEN, "Art"),
    status: auswahlSchema(PARTNERSCHAFT_STATUS, "Status"),
  },
  { error: objektFehler("eine Partnerschaft") },
) satisfies z.ZodType<Partnerschaft>;

/** Vorbelegung der Art einer neuen Partnerschaft. */
export const PARTNERSCHAFT_ART_STANDARD: PartnerschaftArt = "unbekannt";

/** Vorbelegung des Status einer neuen Partnerschaft. */
export const PARTNERSCHAFT_STATUS_STANDARD: PartnerschaftStatus = "unbekannt";

/** Angaben für eine neue Partnerschaft; Art und Status sind optional. */
export interface NeuePartnerschaftDaten {
  readonly personIds: readonly [PersonId, PersonId];
  readonly art?: PartnerschaftArt;
  readonly status?: PartnerschaftStatus;
}

/**
 * Schema für die Angaben einer neuen Partnerschaft (z. B. aus einem
 * Formular). Die beiden Personen sind Pflicht; Art und Status sind optional,
 * die Vorbelegung setzt `erstellePartnerschaft`.
 */
export const neuePartnerschaftSchema = z.strictObject(
  {
    personIds: personenPaarSchema(),
    art: auswahlSchema(PARTNERSCHAFT_ARTEN, "Art").optional(),
    status: auswahlSchema(PARTNERSCHAFT_STATUS, "Status").optional(),
  },
  { error: objektFehler("eine neue Partnerschaft") },
) satisfies z.ZodType<NeuePartnerschaftDaten>;

/**
 * Erstellt eine neue Partnerschaft. Ohne Angabe sind Art und Status
 * „unbekannt“.
 *
 * Erwartet geprüfte Angaben, z. B. aus `neuePartnerschaftSchema`. Die ID wird
 * von außen vergeben, damit die Funktion deterministisch bleibt. Dass die
 * beiden Personen erfasst und verschieden sind, prüft `pruefePartnerschaft`.
 */
export function erstellePartnerschaft(
  id: PartnerschaftId,
  daten: NeuePartnerschaftDaten,
): Partnerschaft {
  const [erste, zweite] = daten.personIds;
  return {
    id,
    personIds: [erste, zweite],
    art: daten.art ?? PARTNERSCHAFT_ART_STANDARD,
    status: daten.status ?? PARTNERSCHAFT_STATUS_STANDARD,
  };
}
