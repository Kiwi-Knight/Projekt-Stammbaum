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
 * - Die Personensuche filtert im Speicher nach der Domain-Regel
 *   `suchePersonen`, weil der Namensvergleich fachlich ist.
 * - Läuft mit jedem Drizzle-Treiber für PostgreSQL (node-postgres im Betrieb,
 *   PGlite in den Tests) und innerhalb von Transaktionen.
 * - In einer Transaktion teilen sich alle Zugriffe eine Verbindung. Die
 *   Repositories reihen ihre Zugriffe dort deshalb selbst ein: Auch parallel
 *   angestoßene Zugriffe gehen nacheinander, in der Reihenfolge ihres Aufrufs,
 *   an die Verbindung (docs/ARCHITECTURE.md, „Zugriffe in einer
 *   Transaktion“).
 */

import { asc, eq, getTableColumns, or, type SQL, sql } from "drizzle-orm";
import type {
  PgColumn,
  PgDatabase,
  PgQueryResultHKT,
  PgTable,
  PgTransactionConfig,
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
import { suchePersonen } from "@/domain/personensuche";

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
  // Außerhalb einer Transaktion verteilt der Treiber die Zugriffe selbst
  // (node-postgres über seinen Pool); sie laufen sofort.
  return repositoriesUeber(db, (zugriff) => zugriff());
}

/**
 * Nur lesend auf einem einheitlichen Stand: „repeatable read“ hält den Stand
 * vom ersten Zugriff an fest.
 */
const NUR_LESEND: PgTransactionConfig = {
  isolationLevel: "repeatable read",
  accessMode: "read only",
};

/** Die Repositories über `db`; jeder Zugriff läuft über `einreihen`. */
function repositoriesUeber(db: Datenbank, einreihen: Einreihen): Repositories {
  return {
    personen: eingereiht(personRepository(db), einreihen),
    elternKindBeziehungen: eingereiht(
      elternKindBeziehungRepository(db),
      einreihen,
    ),
    partnerschaften: eingereiht(partnerschaftRepository(db), einreihen),
    lebensereignisse: eingereiht(lebensereignisRepository(db), einreihen),
    // Eine verschachtelte Transaktion ist ein einziger Zugriff der äußeren:
    // Bis sie endet, wartet der Rest der äußeren Reihe. Ihre eigenen Zugriffe
    // reiht sie in einer neuen Reihe ein. Die Optionen gelten nur für eine
    // neue Transaktion; eine verschachtelte behält die Art der äußeren.
    transaktion: (arbeit, optionen) =>
      einreihen(() =>
        db.transaction(
          (tx) => arbeit(repositoriesUeber(tx, erstelleReihe())),
          optionen?.nurLesend ? NUR_LESEND : undefined,
        ),
      ),
  };
}

// ---------------------------------------------------------------------------
// Einreihen der Zugriffe
// ---------------------------------------------------------------------------

/** Führt einen Zugriff aus, sofort oder nach den zuvor eingereihten. */
type Einreihen = <T>(zugriff: () => Promise<T>) => Promise<T>;

/**
 * Eine Reihe: Jeder Zugriff beginnt erst, wenn der zuvor eingereihte beendet
 * ist, gleich ob erfolgreich oder gescheitert.
 */
function erstelleReihe(): Einreihen {
  let ende: Promise<unknown> = Promise.resolve();
  return (zugriff) => {
    const ergebnis = ende.then(zugriff);
    ende = ergebnis.catch(() => undefined);
    return ergebnis;
  };
}

/**
 * Das Repository, dessen Zugriffe über `einreihen` laufen. Ein Zugriff ruft
 * deshalb nie einen anderen Zugriff desselben Repositories auf, sondern die
 * Bausteine aus `gemeinsameZugriffe`; sonst wartete er auf sich selbst.
 */
function eingereiht<R extends object>(repository: R, einreihen: Einreihen): R {
  return Object.fromEntries(
    Object.entries(repository).map(([name, zugriff]: [string, unknown]) => [
      name,
      typeof zugriff === "function"
        ? (...argumente: unknown[]) =>
            einreihen(
              () =>
                Reflect.apply(
                  zugriff,
                  repository,
                  argumente,
                ) as Promise<unknown>,
            )
        : zugriff,
    ]),
  ) as R;
}

// ---------------------------------------------------------------------------
// Repositories der vier Entitäten
// ---------------------------------------------------------------------------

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
    // Der Namensvergleich ist eine Domain-Regel; gefiltert wird deshalb im
    // Speicher (docs/ARCHITECTURE.md, „Datenhaltung“).
    suche: async (suchbegriff) =>
      suchePersonen(await zugriff.lies(), suchbegriff),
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
