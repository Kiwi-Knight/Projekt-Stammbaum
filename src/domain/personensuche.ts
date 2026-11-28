/**
 * Personensuche – welche Personen zu einem Suchbegriff passen.
 *
 * Fachliche Grundlage: docs/DOMAIN_MODEL.md, Abschnitt „Person“ (Suche).
 *
 * - Jedes Wort des Suchbegriffs muss im Vor-, Nach- oder Geburtsnamen
 *   vorkommen, auch als Teil davon. Die Wörter dürfen sich auf verschiedene
 *   Namen verteilen: „erika muster“ findet „Erika Musterfrau“.
 * - Verglichen wird normalisiert wie beim Duplikatvergleich
 *   (`normalisiereName`): „Mueller“ findet „Müller“, „Rene“ findet „René“,
 *   und ein Bindestrich zählt wie ein Leerzeichen. Ähnlichkeit nach Klang
 *   (Meier/Meyer) wird nicht erkannt.
 * - Im MVP werden nur die Namen durchsucht, keine Orte, Berufe oder Notizen.
 * - Archivierte Personen bleiben in der Trefferliste; ihr Archiv-Kennzeichen
 *   macht sie erkennbar. Ein Suchbegriff ohne Wörter passt zu allen Personen.
 * - Die Reihenfolge der übergebenen Personen bleibt erhalten; aus dem
 *   Repository kommen sie in Erfassungsreihenfolge.
 */

import { z } from "zod";

import type { Person } from "./person";
import { feldFehler } from "./schema-bausteine";
import { normalisiereName } from "./warnungen";

/** Schema für einen Suchbegriff von außen (z. B. aus einem Suchfeld). */
export const suchbegriffSchema = z.string({
  error: feldFehler("Suchbegriff", "Der Suchbegriff muss ein Text sein."),
});

/** Die Personen, die zum Suchbegriff passen, in der übergebenen Reihenfolge. */
export function suchePersonen(
  personen: readonly Person[],
  suchbegriff: string,
): Person[] {
  const normalisiert = normalisiereName(suchbegriff);
  if (normalisiert === "") {
    return [...personen];
  }
  const woerter = normalisiert.split(" ");
  return personen.filter((person) => {
    const namen = [person.vorname, person.nachname, person.geburtsname]
      .filter((name): name is string => name !== null)
      .map(normalisiereName);
    return woerter.every((wort) => namen.some((name) => name.includes(wort)));
  });
}
