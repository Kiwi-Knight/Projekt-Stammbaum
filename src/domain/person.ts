/**
 * Person – eine identifizierbare Person im Stammbaum.
 *
 * Fachliche Grundlage: docs/DOMAIN_MODEL.md, Kapitel „Fachliche Konzepte“,
 * Abschnitt „Person“.
 *
 * - Felderkatalog ist der erweiterte Kern aus Einzelwert-Feldern. Mehrfache
 *   oder zeitabhängige Angaben (Wohnorte, Berufe, Namensvarianten, Quellen)
 *   gehören nicht zum MVP; sie kommen später als eigene Datensätze hinzu,
 *   ohne diesen Kern zu ändern.
 * - Geburt und Tod sind Personenfelder mit Teildatum, keine Lebensereignisse.
 * - Das Lebend-Kennzeichen wird manuell gesetzt und ist bei einer neuen Person
 *   „unbekannt“. Im MVP steuert es nur Anzeige und Warnungen.
 * - Archivieren blendet eine Person aus; Verweise auf sie bleiben erhalten.
 * - Nicht erfasste Texte sind `null`, nicht erfasste Daten das Teildatum
 *   „unbekannt“. Jede Person hat damit stets alle Felder, und es wird keine
 *   Angabe erfunden. Texte werden ohne Leerraum am Rand gespeichert, Notizen
 *   dagegen Zeichen für Zeichen.
 * - Außer der ID ist keine Angabe Pflicht; eine Person kann auch ohne Namen
 *   erfasst werden.
 */

import { z } from "zod";

import {
  auswahlSchema,
  idSchema,
  notizSchema,
  objektFehler,
  textSchema,
  wahrheitswertSchema,
} from "./schema-bausteine";
import { type Teildatum, teildatumSchema } from "./teildatum";

export const LEBEND_STATUS = ["ja", "nein", "unbekannt"] as const;

export type LebendStatus = (typeof LEBEND_STATUS)[number];

/** Lebend-Kennzeichen einer neuen Person. */
export const LEBEND_STATUS_STANDARD: LebendStatus = "unbekannt";

/** Schema für Personen-IDs; `bezeichnung` benennt das Feld in Meldungen. */
export function personIdSchema(bezeichnung = "ID") {
  return idSchema<"PersonId">(bezeichnung);
}

export type PersonId = z.output<ReturnType<typeof personIdSchema>>;

export interface Person {
  /** Stabile fachliche Identität, unabhängig von Anzeige und Speicherung. */
  readonly id: PersonId;
  readonly vorname: string | null;
  readonly nachname: string | null;
  readonly geburtsname: string | null;
  /** Optionale, freie Angabe ohne vorgegebene Werteliste. */
  readonly geschlecht: string | null;
  readonly geburtsdatum: Teildatum;
  readonly geburtsort: string | null;
  readonly sterbedatum: Teildatum;
  readonly sterbeort: string | null;
  readonly begraebnisort: string | null;
  /** Ein einzelnes Freitextfeld. */
  readonly beruf: string | null;
  readonly notizen: string | null;
  readonly lebend: LebendStatus;
  readonly archiviert: boolean;
}

/**
 * Angaben für eine neue Person. Jede Angabe ist optional; ID und
 * Archiv-Kennzeichen werden nicht von außen vorgegeben.
 */
export type NeuePersonDaten = Partial<Omit<Person, "id" | "archiviert">>;

const personDatenFelder = {
  vorname: textSchema("Vorname"),
  nachname: textSchema("Nachname"),
  geburtsname: textSchema("Geburtsname"),
  geschlecht: textSchema("Geschlecht"),
  geburtsdatum: teildatumSchema,
  geburtsort: textSchema("Geburtsort"),
  sterbedatum: teildatumSchema,
  sterbeort: textSchema("Sterbeort"),
  begraebnisort: textSchema("Begräbnisort"),
  beruf: textSchema("Beruf"),
  notizen: notizSchema("Notizen"),
  lebend: auswahlSchema(LEBEND_STATUS, "Lebend-Kennzeichen"),
};

/**
 * Schema für eine vollständige Person, z. B. beim Import oder beim Lesen aus
 * der Speicherung. Jedes Feld muss angegeben sein (nicht Erfasstes als `null`
 * bzw. Teildatum „unbekannt“), damit unvollständige Datensätze auffallen
 * statt still ergänzt zu werden.
 */
export const personSchema = z.strictObject(
  {
    id: personIdSchema(),
    ...personDatenFelder,
    archiviert: wahrheitswertSchema("Archiv-Kennzeichen"),
  },
  { error: objektFehler("eine Person") },
) satisfies z.ZodType<Person>;

/**
 * Schema für die Angaben einer neuen Person (z. B. aus einem Formular). Jede
 * Angabe ist optional; die Standardwerte setzt `erstellePerson`.
 */
export const neuePersonSchema = z
  .strictObject(personDatenFelder, { error: objektFehler("eine neue Person") })
  .partial() satisfies z.ZodType<NeuePersonDaten>;

/**
 * Änderungen an einer Person. Jede Angabe ist optional; ID und
 * Archiv-Kennzeichen lassen sich so nicht ändern.
 */
export type PersonAenderung = Partial<Omit<Person, "id" | "archiviert">>;

/**
 * Schema für Änderungen an einer Person (z. B. aus einem Bearbeitungsformular).
 * Jede Angabe ist optional; was fehlt, bleibt unverändert (`aenderePerson`).
 * ID und Archiv-Kennzeichen sind nicht vorgesehen und werden abgelehnt.
 */
export const personAenderungSchema = z
  .strictObject(personDatenFelder, {
    error: objektFehler("die Änderung einer Person"),
  })
  .partial() satisfies z.ZodType<PersonAenderung>;

/**
 * Erstellt eine neue Person. Nicht angegebene Felder erhalten Standardwerte:
 * Lebend-Kennzeichen „unbekannt“, Daten „unbekannt“, Texte `null`; eine neue
 * Person ist nicht archiviert.
 *
 * Erwartet geprüfte Angaben, z. B. aus `neuePersonSchema`. Die ID wird von
 * außen vergeben, damit die Funktion deterministisch bleibt.
 */
export function erstellePerson(
  id: PersonId,
  daten: NeuePersonDaten = {},
): Person {
  return {
    id,
    vorname: daten.vorname ?? null,
    nachname: daten.nachname ?? null,
    geburtsname: daten.geburtsname ?? null,
    geschlecht: daten.geschlecht ?? null,
    geburtsdatum: daten.geburtsdatum ?? { praezision: "unbekannt" },
    geburtsort: daten.geburtsort ?? null,
    sterbedatum: daten.sterbedatum ?? { praezision: "unbekannt" },
    sterbeort: daten.sterbeort ?? null,
    begraebnisort: daten.begraebnisort ?? null,
    beruf: daten.beruf ?? null,
    notizen: daten.notizen ?? null,
    lebend: daten.lebend ?? LEBEND_STATUS_STANDARD,
    archiviert: false,
  };
}

/**
 * Wendet Änderungen auf eine Person an: Angegebene Angaben ersetzen die
 * bisherigen, nicht angegebene bleiben unverändert. Geleert wird eine Angabe
 * mit `null` bzw. dem Teildatum „unbekannt“. ID und Archiv-Kennzeichen
 * bleiben erhalten.
 *
 * Erwartet geprüfte Angaben, z. B. aus `personAenderungSchema`.
 */
export function aenderePerson(
  person: Person,
  aenderung: PersonAenderung,
): Person {
  const angegeben: PersonAenderung = Object.fromEntries(
    Object.entries(aenderung).filter(([, wert]) => wert !== undefined),
  );
  return {
    ...person,
    ...angegeben,
    id: person.id,
    archiviert: person.archiviert,
  };
}
