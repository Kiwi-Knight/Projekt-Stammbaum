/**
 * PostgreSQL-Repositories (Drizzle ORM) – setzen die Schnittstellen aus
 * `src/application/repositories.ts` um.
 *
 * Grundlage: docs/ARCHITECTURE.md, Abschnitte „Schichtengrenzen“ und
 * „Datenhaltung“; das Schema steht in `schema.ts`.
 *
 * - Abbildung: Spalten und Domain-Felder heißen gleich, nur die beiden
 *   Personen einer Partnerschaft liegen in `person_1_id` und `person_2_id`
 *   (Reihenfolge wie in `personIds`). Teildaten liegen unverändert als JSON,
 *   ihre Präzision bleibt erhalten.
 * - Jeder zu schreibende und jeder gelesene Datensatz wird mit dem
 *   Domain-Schema geprüft. Geliefert wird stets der gespeicherte Stand.
 * - Beim Anlegen zieht das Repository die Laufnummer aus `laufnummerFolge`;
 *   Listen sind nach ihr sortiert (Erfassungsreihenfolge). Die Laufnummer
 *   verlässt diese Datei nicht.
 * - Datenbankfehler (SQLSTATE) werden in einen `Speicherfehler` mit
 *   verständlicher Meldung übersetzt; andere Fehler bleiben unverändert.
 * - Läuft mit jedem Drizzle-Treiber für PostgreSQL (node-postgres im Betrieb,
 *   PGlite in den Tests) und innerhalb von Transaktionen.
 */

import { and, asc, eq, getTableColumns, or, type SQL, sql } from "drizzle-orm";
import type {
  PgColumn,
  PgDatabase,
  PgQueryResultHKT,
  PgTable,
} from "drizzle-orm/pg-core";
import type { z } from "zod";

import {
  type ElternKindBeziehungRepository,
  type EntitaetRepository,
  type LebensereignisRepository,
  type PartnerschaftRepository,
  type PersonRepository,
  type Repositories,
  Speicherfehler,
} from "@/application/repositories";
import { elternKindBeziehungSchema } from "@/domain/eltern-kind-beziehung";
import { lebensereignisSchema } from "@/domain/lebensereignis";
import { partnerschaftSchema } from "@/domain/partnerschaft";
import { personSchema } from "@/domain/person";

import {
  elternKind,
  ereignis,
  laufnummerFolge,
  partnerschaft,
  person,
} from "./schema";

/**
 * Drizzle-Verbindung zu PostgreSQL, gleich über welchen Treiber, oder eine
 * laufende Transaktion.
 */
export type Datenbank = PgDatabase<PgQueryResultHKT>;

/** Die Repositories über der angegebenen Verbindung. */
export function erstelleRepositories(db: Datenbank): Repositories {
  return {
    personen: personRepository(db),
    elternKindBeziehungen: elternKindBeziehungRepository(db),
    partnerschaften: partnerschaftRepository(db),
    lebensereignisse: lebensereignisRepository(db),
    transaktion: (arbeit) =>
      db.transaction((tx) => arbeit(erstelleRepositories(tx))),
  };
}

// ---------------------------------------------------------------------------
// Repositories der vier Entitäten
// ---------------------------------------------------------------------------

/**
 * Die Namen, die die Personensuche durchsucht. Vorläufig, siehe
 * `PersonRepository.suche`.
 */
const NAMENSSPALTEN = [person.vorname, person.nachname, person.geburtsname];

function personRepository(db: Datenbank): PersonRepository {
  const zugriff = gemeinsameZugriffe(db, {
    tabelle: person,
    id: person.id,
    laufnummer: person.laufnummer,
    schema: personSchema,
    zuZeile: (eintrag) => ({ ...eintrag }),
    ausZeile: (zeile) => zeile,
    texte: {
      entitaet: "Die Person",
      art: "Person",
      verweiseBestehen:
        "Die Person kann nicht gelöscht werden, solange Eltern-Kind-Beziehungen oder Partnerschaften auf sie verweisen.",
    },
  });
  return {
    ...zugriff.repository,
    suche: (suchbegriff) => zugriff.lies(namenEnthalten(suchbegriff)),
    async setzeArchiviert(id, archiviert) {
      const zeilen = await db
        .update(person)
        .set({ archiviert })
        .where(eq(person.id, id))
        .returning(zugriff.spalten);
      return zeilen.map(zugriff.pruefeGelesen)[0];
    },
  };
}

/**
 * Jedes Wort des Suchbegriffs muss in einem der Namen vorkommen, ohne
 * Rücksicht auf Groß- und Kleinschreibung. `strpos` statt `LIKE`, damit „%“
 * und „_“ im Suchbegriff keine Platzhalter sind. Ohne Wörter gibt es keine
 * Bedingung, also alle Personen.
 */
function namenEnthalten(suchbegriff: string): SQL | undefined {
  const woerter = suchbegriff.split(/\s+/u).filter((wort) => wort !== "");
  return and(
    ...woerter.map((wort) =>
      or(
        ...NAMENSSPALTEN.map(
          (spalte) => sql`strpos(lower(${spalte}), lower(${wort}::text)) > 0`,
        ),
      ),
    ),
  );
}

function elternKindBeziehungRepository(
  db: Datenbank,
): ElternKindBeziehungRepository {
  const zugriff = gemeinsameZugriffe(db, {
    tabelle: elternKind,
    id: elternKind.id,
    laufnummer: elternKind.laufnummer,
    schema: elternKindBeziehungSchema,
    zuZeile: (beziehung) => ({ ...beziehung }),
    ausZeile: (zeile) => zeile,
    texte: {
      entitaet: "Die Eltern-Kind-Beziehung",
      art: "Eltern-Kind-Beziehung",
      verweisFehlt:
        "Die Eltern-Kind-Beziehung kann nicht gespeichert werden: Die Eltern- oder die Kindperson ist nicht erfasst.",
    },
  });
  return {
    ...zugriff.repository,
    zuPerson: (personId) =>
      zugriff.lies(
        or(
          eq(elternKind.elternteilId, personId),
          eq(elternKind.kindId, personId),
        ),
      ),
  };
}

function partnerschaftRepository(db: Datenbank): PartnerschaftRepository {
  const zugriff = gemeinsameZugriffe(db, {
    tabelle: partnerschaft,
    id: partnerschaft.id,
    laufnummer: partnerschaft.laufnummer,
    schema: partnerschaftSchema,
    zuZeile: ({ personIds: [person1Id, person2Id], ...rest }) => ({
      ...rest,
      person1Id,
      person2Id,
    }),
    ausZeile: ({ person1Id, person2Id, ...rest }) => ({
      ...rest,
      personIds: [person1Id, person2Id],
    }),
    texte: {
      entitaet: "Die Partnerschaft",
      art: "Partnerschaft",
      verweisFehlt:
        "Die Partnerschaft kann nicht gespeichert werden: Mindestens eine der beiden Personen ist nicht erfasst.",
      verweiseBestehen:
        "Die Partnerschaft kann nicht gelöscht werden, solange Lebensereignisse auf sie verweisen.",
    },
  });
  return {
    ...zugriff.repository,
    zuPerson: (personId) =>
      zugriff.lies(
        or(
          eq(partnerschaft.person1Id, personId),
          eq(partnerschaft.person2Id, personId),
        ),
      ),
  };
}

function lebensereignisRepository(db: Datenbank): LebensereignisRepository {
  const zugriff = gemeinsameZugriffe(db, {
    tabelle: ereignis,
    id: ereignis.id,
    laufnummer: ereignis.laufnummer,
    schema: lebensereignisSchema,
    zuZeile: (eintrag) => ({ ...eintrag }),
    ausZeile: (zeile) => zeile,
    texte: {
      entitaet: "Das Lebensereignis",
      art: "Lebensereignis",
      verweisFehlt:
        "Das Lebensereignis kann nicht gespeichert werden: Seine Partnerschaft ist nicht erfasst.",
    },
  });
  return {
    ...zugriff.repository,
    zuPartnerschaft: (partnerschaftId) =>
      zugriff.lies(eq(ereignis.partnerschaftId, partnerschaftId)),
  };
}

// ---------------------------------------------------------------------------
// Gemeinsame Zugriffe
// ---------------------------------------------------------------------------

type Zeile = Record<string, unknown>;

/** Bezeichnungen und Meldungen für eine Entität. */
interface Texte {
  /** Mit bestimmtem Artikel, am Satzanfang, z. B. „Die Person“. */
  readonly entitaet: string;
  /** Ohne Artikel, z. B. „Person“. */
  readonly art: string;
  /** Ein Verweis zeigt auf einen Datensatz, der nicht gespeichert ist. */
  readonly verweisFehlt?: string;
  /** Andere Datensätze verweisen noch auf den zu löschenden. */
  readonly verweiseBestehen?: string;
}

/** Was die gemeinsamen Zugriffe über eine Tabelle wissen müssen. */
interface Tabellenbeschreibung<E extends { readonly id: string }> {
  readonly tabelle: PgTable;
  readonly id: PgColumn;
  readonly laufnummer: PgColumn;
  /** Prüft zu schreibende und gelesene Werte. */
  readonly schema: z.ZodType<E>;
  /** Spaltenwerte zu einem geprüften Domain-Wert, ohne Laufnummer. */
  readonly zuZeile: (entitaet: E) => Zeile;
  /** Domain-Rohwert zu einer gelesenen Zeile, vor der Prüfung. */
  readonly ausZeile: (zeile: Zeile) => unknown;
  readonly texte: Texte;
}

/** SQLSTATE unique_violation: Der Primärschlüssel ist schon vergeben. */
const ID_BEREITS_VERGEBEN = "23505";
/** SQLSTATE foreign_key_violation: Ein Verweis zeigt ins Leere. */
const VERWEIS_FEHLT = "23503";
/** SQLSTATE restrict_violation: Löschen trotz Verweisen (`ON DELETE RESTRICT`). */
const LOESCHEN_EINGESCHRAENKT = "23001";

/** Der nächste Wert der Laufnummer, ausgewertet beim Schreiben. */
const naechsteLaufnummer = () =>
  sql`nextval(${laufnummerFolge.seqName}::regclass)`;

/**
 * Anlegen, Lesen, Aktualisieren und Löschen über eine Tabelle, dazu die
 * Bausteine für die Abfragen der einzelnen Repositories.
 */
function gemeinsameZugriffe<E extends { readonly id: string }>(
  db: Datenbank,
  beschreibung: Tabellenbeschreibung<E>,
) {
  const { tabelle, id, laufnummer, schema, zuZeile, ausZeile, texte } =
    beschreibung;
  /** Alle Spalten außer der Laufnummer. */
  const spalten = Object.fromEntries(
    Object.entries(getTableColumns(tabelle)).filter(
      ([, spalte]) => spalte !== laufnummer,
    ),
  );

  /** Prüft eine gelesene Zeile mit dem Domain-Schema. */
  function pruefeGelesen(zeile: Zeile): E {
    const ergebnis = schema.safeParse(ausZeile(zeile));
    if (!ergebnis.success) {
      throw new Speicherfehler(
        "ungueltiger-datensatz",
        `Ein gespeicherter Datensatz (${texte.art}, ID ${String(zeile.id)}) ist ungültig: ${meldungen(ergebnis.error)}`,
        { cause: ergebnis.error },
      );
    }
    return ergebnis.data;
  }

  /** Prüft einen zu schreibenden Wert und liefert seine Spaltenwerte. */
  function zuSchreiben(entitaet: E): Zeile {
    const ergebnis = schema.safeParse(entitaet);
    if (!ergebnis.success) {
      throw new Speicherfehler(
        "ungueltige-angaben",
        `${texte.entitaet} kann nicht gespeichert werden: ${meldungen(ergebnis.error)}`,
        { cause: ergebnis.error },
      );
    }
    return zuZeile(ergebnis.data);
  }

  /** Übersetzt Datenbankfehler beim Anlegen und Aktualisieren. */
  async function schreibe(
    vorgang: PromiseLike<Zeile[]>,
    entitaet: E,
  ): Promise<E | undefined> {
    let zeilen: Zeile[];
    try {
      zeilen = await vorgang;
    } catch (fehler) {
      switch (sqlstate(fehler)) {
        case ID_BEREITS_VERGEBEN:
          throw new Speicherfehler(
            "id-bereits-vergeben",
            `${texte.entitaet} kann nicht angelegt werden: Die ID ${entitaet.id} ist bereits vergeben.`,
            { cause: fehler },
          );
        case VERWEIS_FEHLT:
          throw new Speicherfehler(
            "verweis-fehlt",
            texte.verweisFehlt ??
              `${texte.entitaet} kann nicht gespeichert werden, weil ein Verweis auf einen nicht erfassten Datensatz zeigt.`,
            { cause: fehler },
          );
        default:
          throw fehler;
      }
    }
    return zeilen.map(pruefeGelesen)[0];
  }

  async function lies(bedingung?: SQL): Promise<E[]> {
    const zeilen = await db
      .select(spalten)
      .from(tabelle)
      .where(bedingung)
      .orderBy(asc(laufnummer));
    return zeilen.map(pruefeGelesen);
  }

  const repository: EntitaetRepository<E> = {
    async legeAn(entitaet) {
      const werte = zuSchreiben(entitaet);
      const gespeichert = await schreibe(
        db
          .insert(tabelle)
          .values({ ...werte, laufnummer: naechsteLaufnummer() })
          .returning(spalten),
        entitaet,
      );
      if (gespeichert === undefined) {
        throw new Error(
          `${texte.entitaet} wurde nicht angelegt: Die Datenbank hat das Speichern nicht bestätigt.`,
        );
      }
      return gespeichert;
    },

    finde: async (gesucht) => (await lies(eq(id, gesucht)))[0],

    alle: () => lies(),

    async aktualisiere(entitaet) {
      const werte = zuSchreiben(entitaet);
      return schreibe(
        db
          .update(tabelle)
          .set(werte)
          .where(eq(id, entitaet.id))
          .returning(spalten),
        entitaet,
      );
    },

    async loesche(geloescht) {
      try {
        const zeilen = await db
          .delete(tabelle)
          .where(eq(id, geloescht))
          .returning({ id });
        return zeilen.length > 0;
      } catch (fehler) {
        const code = sqlstate(fehler);
        if (code === LOESCHEN_EINGESCHRAENKT || code === VERWEIS_FEHLT) {
          throw new Speicherfehler(
            "verweise-bestehen",
            texte.verweiseBestehen ??
              `${texte.entitaet} kann nicht gelöscht werden, solange andere Datensätze darauf verweisen.`,
            { cause: fehler },
          );
        }
        throw fehler;
      }
    },
  };

  return { repository, spalten, lies, pruefeGelesen };
}

/** Die Meldungen eines Schemafehlers, jeweils mit dem betroffenen Feld. */
function meldungen(fehler: z.ZodError): string {
  return fehler.issues
    .map((issue) =>
      issue.path.length === 0
        ? issue.message
        : `${issue.path.map(String).join(".")}: ${issue.message}`,
    )
    .join(" ");
}

/**
 * SQLSTATE eines Datenbankfehlers. Drizzle hüllt den Fehler des Treibers ein,
 * deshalb wird die Kette der Ursachen durchsucht.
 */
function sqlstate(fehler: unknown): string | undefined {
  const gesehen = new Set<unknown>();
  let glied = fehler;
  while (typeof glied === "object" && glied !== null && !gesehen.has(glied)) {
    gesehen.add(glied);
    const { code, cause } = glied as { code?: unknown; cause?: unknown };
    if (typeof code === "string") {
      return code;
    }
    glied = cause;
  }
  return undefined;
}
