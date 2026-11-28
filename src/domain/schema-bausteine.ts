/**
 * Gemeinsame Bausteine für die Zod-Schemas der Domain-Entitäten.
 *
 * Die Schemas prüfen Werte an Systemgrenzen (API, Import, Speicherung) und
 * liefern für Benutzer verständliche Meldungen. Jede Meldung nennt die
 * betroffene Angabe; der Pfad der Zod-Meldung verweist auf das Feld.
 */

import { z } from "zod";

/**
 * Stabile IDs sind UUIDs in kanonischer Schreibweise (Kleinbuchstaben, mit
 * Bindestrichen), wie `crypto.randomUUID()` sie erzeugt. Andere Schreibweisen
 * werden abgelehnt statt umgeschrieben, damit eine ID über Speicherung, Export
 * und Import hinweg zeichengleich bleibt (docs/DOMAIN_MODEL.md, „Person“).
 */
const UUID_MUSTER =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Bildet ein Zod-Problem auf eine für Benutzer verständliche Meldung ab. */
export type Fehlerfunktion = (issue: z.core.$ZodRawIssue) => string;

/**
 * Meldung „fehlt“ für eine nicht angegebene Angabe, sonst die Meldung für
 * einen ungültigen Wert.
 */
export function feldFehler(
  bezeichnung: string,
  ungueltig: string,
): Fehlerfunktion {
  return (issue) =>
    issue.input === undefined
      ? `Die Angabe „${bezeichnung}“ fehlt.`
      : ungueltig;
}

/** Zählt erlaubte Werte auf, z. B. „„ja“, „nein“ oder „unbekannt““. */
function aufzaehlung(werte: readonly string[]): string {
  const zitiert = werte.map((wert) => `„${wert}“`);
  const letzter = zitiert.pop() ?? "";
  return zitiert.length === 0
    ? letzter
    : `${zitiert.join(", ")} oder ${letzter}`;
}

/**
 * Schema für eine stabile ID. Die `Marke` unterscheidet die ID-Arten beim
 * Kompilieren (eine Partnerschafts-ID ist keine Personen-ID); zur Laufzeit
 * bleibt eine ID ein unveränderter Text.
 */
export function idSchema<Marke extends string>(bezeichnung: string) {
  const ungueltig = `Die Angabe „${bezeichnung}“ muss eine UUID in Kleinbuchstaben sein (Format xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx).`;
  return z
    .string({ error: feldFehler(bezeichnung, ungueltig) })
    .regex(UUID_MUSTER, { error: ungueltig })
    .brand<Marke>();
}

/**
 * Schema für eine optionale Freitextangabe. Leerraum am Rand wird entfernt;
 * eine leere Angabe wird als `null` („nicht erfasst“) gespeichert, damit es
 * dafür genau eine Darstellung gibt.
 */
export function textSchema(bezeichnung: string) {
  return z
    .string({
      error: feldFehler(
        bezeichnung,
        `Die Angabe „${bezeichnung}“ muss ein Text sein.`,
      ),
    })
    .trim()
    .nullable()
    .transform((text) => (text === "" ? null : text));
}

/**
 * Schema für eine Notiz. Anders als bei `textSchema` bleibt der Text Zeichen
 * für Zeichen erhalten, auch Leerraum und Zeilenumbrüche am Rand. Nur eine
 * Notiz ohne sichtbaren Inhalt (leer oder nur Leerraum) gilt als nicht erfasst
 * und wird als `null` gespeichert.
 */
export function notizSchema(bezeichnung: string) {
  return z
    .string({
      error: feldFehler(
        bezeichnung,
        `Die Angabe „${bezeichnung}“ muss ein Text sein.`,
      ),
    })
    .nullable()
    .transform((text) => (text === null || text.trim() === "" ? null : text));
}

/**
 * Schema für eine Angabe aus einer festen Werteliste. Die Werte gelten exakt,
 * einschließlich Groß- und Kleinschreibung.
 */
export function auswahlSchema<
  const Werte extends readonly [string, ...string[]],
>(werte: Werte, bezeichnung: string) {
  return z.enum(werte, {
    error: feldFehler(
      bezeichnung,
      `Die Angabe „${bezeichnung}“ muss ${aufzaehlung(werte)} sein.`,
    ),
  });
}

/** Schema für ein Kennzeichen mit den Werten `true` und `false`. */
export function wahrheitswertSchema(bezeichnung: string) {
  return z.boolean({
    error: feldFehler(
      bezeichnung,
      `Die Angabe „${bezeichnung}“ muss true oder false sein.`,
    ),
  });
}

/**
 * Die tatsächlich angegebenen Angaben einer Änderung: Einträge mit dem Wert
 * `undefined` entfallen, damit sie beim Übernehmen nichts überschreiben.
 */
export function angegebeneAngaben<T extends object>(aenderung: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(aenderung).filter(([, wert]) => wert !== undefined),
  ) as Partial<T>;
}

/**
 * Meldungen für das Objekt einer Entität. Unbekannte Felder werden abgelehnt
 * statt verworfen, damit keine Angabe stillschweigend verloren geht.
 */
export function objektFehler(entitaet: string): Fehlerfunktion {
  return (issue) =>
    issue.code === "unrecognized_keys"
      ? `Für ${entitaet} nicht vorgesehene Angabe(n): ${issue.keys.join(", ")}.`
      : `Erwartet wird ${entitaet} als Objekt.`;
}
