/**
 * Datenbankschema (PostgreSQL, Drizzle ORM) für die vier fachlichen Konzepte
 * Person, Eltern-Kind-Beziehung, Partnerschaft und Lebensereignis.
 *
 * Grundlage: docs/DOMAIN_MODEL.md (Fachmodell) und docs/ARCHITECTURE.md
 * (Infrastructure). Änderungen hier brauchen eine neue Migration:
 * `npm run db:generate`, danach `npm run db:migrate` (siehe README.md).
 *
 * - Die Tabellen bilden die Domain-Typen aus `src/domain` vollständig ab; die
 *   Spaltennamen sind die Feldnamen in snake_case. Nur die beiden Personen
 *   einer Partnerschaft (`personIds`) liegen in zwei Spalten; ihre
 *   Reihenfolge hat keine fachliche Bedeutung.
 * - Die Datenbank sichert Struktur und Verweise: Spaltentypen,
 *   Pflichtspalten, Primär- und Fremdschlüssel. Fachliche Regeln (Wertelisten,
 *   Kalenderprüfung, Selbstbezug, Zyklen) prüft die Domain; sie werden hier
 *   nicht dupliziert. Ein neuer Wert einer Auswahlliste (z. B. ein weiterer
 *   Ereignistyp) braucht deshalb keine Schema-Migration.
 * - IDs sind die stabilen fachlichen UUIDs. Die Datenbank vergibt sie nicht,
 *   damit Export und Import sie unverändert erhalten.
 * - Teildaten liegen als JSON-Objekt (`jsonb`) in genau der Form des
 *   Domain-Werts, z. B. {"praezision":"jahr","jahr":1920}. So bleibt die
 *   Präzision erhalten, es entsteht kein erfundenes Tagesdatum, und ein
 *   späterer Qualifizierer (ca./vor/nach/zwischen) lässt sich ohne
 *   Schema-Migration ergänzen. Ein unbekanntes Datum ist der Wert
 *   {"praezision":"unbekannt"}, nicht NULL.
 * - Löschen ist eingeschränkt (`restrict`), solange Verweise bestehen: kein
 *   Kaskadenlöschen, Verweise werden nie stillschweigend zerstört.
 * - Einzige technische Spalte ohne Gegenstück in der Domain ist die
 *   `laufnummer` (siehe `laufnummerFolge`).
 */

import {
  bigint,
  boolean,
  index,
  jsonb,
  pgSequence,
  pgTable,
  text,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Erfassungsreihenfolge: Jede Zeile trägt eine `laufnummer`, die das
 * Repository beim Anlegen aus dieser Sequenz zieht. Die Spalte hat keinen
 * Standardwert, Aktualisieren ändert sie nicht. Die Repositories liefern
 * Listen nach ihr sortiert, damit undatierte Einträge in der Reihenfolge ihrer
 * Erfassung erscheinen (docs/DOMAIN_MODEL.md, „Sortierung gemischter
 * Präzision“). Sie gehört nicht zu den Domain-Typen; maßgeblich ist nur die
 * Reihenfolge innerhalb einer Tabelle, nicht der Wert.
 */
export const laufnummerFolge = pgSequence("laufnummer_seq");

/** Spalte für die Erfassungsreihenfolge, in jeder Tabelle die letzte. */
const laufnummer = () => bigint("laufnummer", { mode: "number" }).notNull();

export const person = pgTable("person", {
  id: uuid("id").primaryKey(),
  vorname: text("vorname"),
  nachname: text("nachname"),
  geburtsname: text("geburtsname"),
  geschlecht: text("geschlecht"),
  geburtsdatum: jsonb("geburtsdatum").notNull(),
  geburtsort: text("geburtsort"),
  sterbedatum: jsonb("sterbedatum").notNull(),
  sterbeort: text("sterbeort"),
  begraebnisort: text("begraebnisort"),
  beruf: text("beruf"),
  notizen: text("notizen"),
  lebend: text("lebend").notNull(),
  archiviert: boolean("archiviert").notNull(),
  laufnummer: laufnummer(),
});

export const elternKind = pgTable(
  "eltern_kind",
  {
    id: uuid("id").primaryKey(),
    elternteilId: uuid("elternteil_id")
      .notNull()
      .references(() => person.id, { onDelete: "restrict" }),
    kindId: uuid("kind_id")
      .notNull()
      .references(() => person.id, { onDelete: "restrict" }),
    typ: text("typ").notNull(),
    laufnummer: laufnummer(),
  },
  (tabelle) => [
    index("eltern_kind_elternteil_id_idx").on(tabelle.elternteilId),
    index("eltern_kind_kind_id_idx").on(tabelle.kindId),
  ],
);

export const partnerschaft = pgTable(
  "partnerschaft",
  {
    id: uuid("id").primaryKey(),
    person1Id: uuid("person_1_id")
      .notNull()
      .references(() => person.id, { onDelete: "restrict" }),
    person2Id: uuid("person_2_id")
      .notNull()
      .references(() => person.id, { onDelete: "restrict" }),
    art: text("art").notNull(),
    status: text("status").notNull(),
    laufnummer: laufnummer(),
  },
  (tabelle) => [
    index("partnerschaft_person_1_id_idx").on(tabelle.person1Id),
    index("partnerschaft_person_2_id_idx").on(tabelle.person2Id),
  ],
);

/** Lebensereignisse; im MVP Heirat, Scheidung und Trennung einer Partnerschaft. */
export const ereignis = pgTable(
  "ereignis",
  {
    id: uuid("id").primaryKey(),
    typ: text("typ").notNull(),
    partnerschaftId: uuid("partnerschaft_id")
      .notNull()
      .references(() => partnerschaft.id, { onDelete: "restrict" }),
    datum: jsonb("datum").notNull(),
    laufnummer: laufnummer(),
  },
  (tabelle) => [
    index("ereignis_partnerschaft_id_idx").on(tabelle.partnerschaftId),
  ],
);
