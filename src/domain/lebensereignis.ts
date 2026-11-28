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
 * - Änderbar sind Typ und Datum; die Zuordnung zur Partnerschaft bleibt fest.
 *   Ein falsch zugeordnetes Ereignis wird entfernt und bei der richtigen
 *   Partnerschaft neu angelegt.
 * - Die Entität bleibt generisch: Weitere Ereignistypen, Beteiligungen, Orte,
 *   Quellen und Freitext können später additiv ergänzt werden. Der
 *   vollständige Ereigniskatalog ist bewusst offen.
 */

import { z } from "zod";

import { type PartnerschaftId, partnerschaftIdSchema } from "./partnerschaft";
import {
  angegebeneAngaben,
  auswahlSchema,
  type Fehlerfunktion,
  feldFehler,
  idSchema,
  objektFehler,
} from "./schema-bausteine";
import {
  formatiereTeildatum,
  type Teildatum,
  teildatumSchema,
} from "./teildatum";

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

/**
 * Schema für eine Liste von Lebensereignis-IDs, etwa die beim Entfernen einer
 * Partnerschaft bestätigten Ereignisse. `bezeichnung` benennt die Liste,
 * `eintrag` einen einzelnen Eintrag; eine ungültige ID wird mit ihrer
 * Position im Pfad gemeldet.
 */
export function lebensereignisIdListeSchema(
  bezeichnung: string,
  eintrag: string,
) {
  return z.array(lebensereignisIdSchema(eintrag), {
    error: feldFehler(
      bezeichnung,
      `Die Angabe „${bezeichnung}“ muss eine Liste von Lebensereignis-IDs sein.`,
    ),
  });
}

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

/** Angaben für ein neues Lebensereignis; das Datum ist optional. */
export interface NeueLebensereignisDaten {
  readonly typ: LebensereignisTyp;
  readonly partnerschaftId: PartnerschaftId;
  readonly datum?: Teildatum;
}

/**
 * Schema für die Angaben eines neuen Lebensereignisses (z. B. aus einem
 * Formular). Typ und Partnerschaft sind Pflicht; ohne Datum gilt es als
 * „unbekannt“ (`erstelleLebensereignis`).
 */
export const neuesLebensereignisSchema = z.strictObject(
  {
    typ: auswahlSchema(LEBENSEREIGNIS_TYPEN, "Typ"),
    partnerschaftId: partnerschaftIdSchema("Partnerschafts-ID"),
    datum: teildatumSchema.optional(),
  },
  { error: objektFehler("ein neues Lebensereignis") },
) satisfies z.ZodType<NeueLebensereignisDaten>;

/**
 * Erstellt ein neues Lebensereignis. Ohne Angabe ist das Datum „unbekannt“;
 * es wird keine Genauigkeit erfunden.
 *
 * Erwartet geprüfte Angaben, z. B. aus `neuesLebensereignisSchema`. Die ID
 * wird von außen vergeben, damit die Funktion deterministisch bleibt. Dass die
 * Partnerschaft erfasst ist, prüft der Anwendungsfall.
 */
export function erstelleLebensereignis(
  id: LebensereignisId,
  daten: NeueLebensereignisDaten,
): Lebensereignis {
  return {
    id,
    typ: daten.typ,
    partnerschaftId: daten.partnerschaftId,
    datum: daten.datum ?? { praezision: "unbekannt" },
  };
}

/**
 * Änderungen an einem Lebensereignis: Typ und Datum. Jede Angabe ist
 * optional; ID und Zuordnung zur Partnerschaft lassen sich nicht ändern.
 */
export type LebensereignisAenderung = Partial<
  Pick<Lebensereignis, "typ" | "datum">
>;

const ZUORDNUNG_FEST =
  "Die Zuordnung zur Partnerschaft lässt sich nicht ändern; ein falsch zugeordnetes Ereignis wird entfernt und bei der richtigen Partnerschaft neu angelegt.";

/** Wie `objektFehler`, mit Hinweis, wenn die Zuordnung geändert werden soll. */
const aenderungFehler: Fehlerfunktion = (issue) => {
  const meldung = objektFehler("die Änderung eines Lebensereignisses")(issue);
  return issue.code === "unrecognized_keys" &&
    issue.keys.includes("partnerschaftId")
    ? `${meldung} ${ZUORDNUNG_FEST}`
    : meldung;
};

/**
 * Schema für Änderungen an einem Lebensereignis. Was fehlt, bleibt
 * unverändert (`aendereLebensereignis`); ID und Partnerschaft sind nicht
 * vorgesehen und werden abgelehnt.
 */
export const lebensereignisAenderungSchema = z
  .strictObject(
    {
      typ: auswahlSchema(LEBENSEREIGNIS_TYPEN, "Typ"),
      datum: teildatumSchema,
    },
    { error: aenderungFehler },
  )
  .partial() satisfies z.ZodType<LebensereignisAenderung>;

/**
 * Wendet Änderungen auf ein Lebensereignis an: Angegebene Angaben ersetzen die
 * bisherigen, nicht angegebene bleiben unverändert. ID und Zuordnung zur
 * Partnerschaft bleiben erhalten.
 *
 * Erwartet geprüfte Angaben, z. B. aus `lebensereignisAenderungSchema`.
 */
export function aendereLebensereignis(
  ereignis: Lebensereignis,
  aenderung: LebensereignisAenderung,
): Lebensereignis {
  return {
    ...ereignis,
    ...angegebeneAngaben(aenderung),
    id: ereignis.id,
    partnerschaftId: ereignis.partnerschaftId,
  };
}

/**
 * Kurzbeschreibung für Meldungen, z. B. „Heirat (Juni 1950)“ oder
 * „Scheidung (Datum unbekannt)“.
 */
export function beschreibeLebensereignis(ereignis: Lebensereignis): string {
  const datum =
    ereignis.datum.praezision === "unbekannt"
      ? "Datum unbekannt"
      : formatiereTeildatum(ereignis.datum);
  return `${ereignis.typ} (${datum})`;
}
