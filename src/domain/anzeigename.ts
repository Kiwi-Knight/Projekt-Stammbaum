/**
 * Anzeigename – unter diesem Namen erscheint eine Person überall: in den
 * Boxen beider Stammbaumansichten, in Suchtreffern, Listen und Meldungen.
 *
 * Fachliche Grundlage: docs/UI_SPEC.md, „Umgang mit Personen- und
 * Beziehungsdaten“ (Anzeigename).
 *
 * - Gebildet aus Vor-, Nach- und Geburtsname, z. B. „Maria Schmidt, geb.
 *   Müller“. Das Geschlecht spielt keine Rolle.
 * - Der Geburtsname folgt mit „geb.“, wenn er erfasst ist und vom Nachnamen
 *   abweicht; verglichen wird Zeichen für Zeichen („Mueller“ weicht von
 *   „Müller“ ab).
 * - „N. N.“ steht für einen fehlenden Vornamen und für einen fehlenden
 *   Nachnamen, wenn auch kein Geburtsname erfasst ist. Ohne jeden Namen
 *   erscheint nur „N. N.“.
 * - „N. N.“ und „geb.“ sind reine Darstellung und werden nie gespeichert.
 */

import type { Person } from "./person";

/** Steht für einen nicht erfassten Namen (genealogisch „Name unbekannt“). */
export const NAME_UNBEKANNT = "N. N.";

/** Die Namen, aus denen der Anzeigename entsteht. */
export type Namensangaben = Pick<
  Person,
  "vorname" | "nachname" | "geburtsname"
>;

export function anzeigename(person: Namensangaben): string {
  const { vorname, nachname, geburtsname } = person;
  const geborene =
    geburtsname !== null && geburtsname !== nachname
      ? `, geb. ${geburtsname}`
      : "";
  if (vorname === null && nachname === null) {
    return `${NAME_UNBEKANNT}${geborene}`;
  }
  const familienname =
    nachname ?? (geburtsname === null ? NAME_UNBEKANNT : undefined);
  return [vorname ?? NAME_UNBEKANNT, familienname]
    .filter((teil) => teil !== undefined)
    .join(" ")
    .concat(geborene);
}
