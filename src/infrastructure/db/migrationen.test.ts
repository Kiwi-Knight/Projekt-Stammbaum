import { fileURLToPath } from "node:url";

import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { getTableConfig, type PgTable } from "drizzle-orm/pg-core";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  type ElternKindBeziehung,
  elternKindBeziehungIdSchema,
  elternKindBeziehungSchema,
} from "@/domain/eltern-kind-beziehung";
import {
  type Lebensereignis,
  lebensereignisIdSchema,
  lebensereignisSchema,
} from "@/domain/lebensereignis";
import {
  type Partnerschaft,
  partnerschaftIdSchema,
  partnerschaftSchema,
} from "@/domain/partnerschaft";
import {
  erstellePerson,
  type Person,
  type PersonId,
  personIdSchema,
  personSchema,
} from "@/domain/person";
import type { Teildatum } from "@/domain/teildatum";

import journal from "./migrationen/meta/_journal.json";
import { elternKind, ereignis, partnerschaft, person } from "./schema";

// Die versionierte Migration wird gegen PostgreSQL in WebAssembly (PGlite)
// ausgeführt: ohne Docker und ohne Zugangsdaten, deterministisch im Speicher.
const MIGRATIONSORDNER = fileURLToPath(
  new URL("./migrationen", import.meta.url),
);
const TABELLEN: readonly PgTable[] = [
  person,
  elternKind,
  partnerschaft,
  ereignis,
];

const client = new PGlite();
const db = drizzle({ client });

beforeAll(async () => {
  await migrate(db, { migrationsFolder: MIGRATIONSORDNER });
}, 60_000);

afterAll(async () => {
  await client.close();
});

const uuid = (nummer: number) =>
  `00000000-0000-4000-8000-${String(nummer).padStart(12, "0")}`;
const personId = (nummer: number): PersonId =>
  personIdSchema().parse(uuid(nummer));

/** Fiktive Person mit allen Angaben; die Daten mit der angegebenen Präzision. */
function musterperson(nummer: number, datum: Teildatum): Person {
  return erstellePerson(personId(nummer), {
    vorname: "Erika",
    nachname: "Musterfrau",
    geburtsname: "Beispiel",
    geschlecht: "weiblich",
    geburtsdatum: datum,
    geburtsort: "Musterstadt",
    sterbedatum: datum,
    sterbeort: "Beispieldorf",
    begraebnisort: "Beispieldorf",
    beruf: "Lehrerin",
    notizen: "Fiktiver Testdatensatz.",
    lebend: "nein",
  });
}

function zeile(partner: Partnerschaft) {
  const { personIds, ...rest } = partner;
  return { ...rest, person1Id: personIds[0], person2Id: personIds[1] };
}

let letzteLaufnummer = 0;

/** Spaltenwerte mit der technischen Laufnummer (Erfassungsreihenfolge). */
function mitLaufnummer<T extends object>(werte: T) {
  letzteLaufnummer += 1;
  return { ...werte, laufnummer: letzteLaufnummer };
}

/** Gelesene Zeile ohne Laufnummer, damit das Domain-Schema sie prüfen kann. */
function ohneLaufnummer(gelesen: Record<string, unknown> | undefined) {
  return Object.fromEntries(
    Object.entries(gelesen ?? {}).filter(([feld]) => feld !== "laufnummer"),
  );
}

/** SQLSTATE eines fehlgeschlagenen Datenbankzugriffs (auch als Ursache). */
async function sqlstate(vorgang: PromiseLike<unknown>): Promise<string> {
  try {
    await vorgang;
  } catch (fehler) {
    for (let glied: unknown = fehler; glied;) {
      const { code, cause } = glied as { code?: unknown; cause?: unknown };
      if (typeof code === "string") {
        return code;
      }
      glied = cause;
    }
    throw fehler;
  }
  throw new Error("Der Datenbankzugriff wurde nicht abgelehnt.");
}

/** SQLSTATE foreign_key_violation: Verweis auf einen nicht vorhandenen Datensatz. */
const FREMDSCHLUESSEL_VERLETZT = "23503";
/** SQLSTATE restrict_violation: Löschen trotz bestehender Verweise (`restrict`). */
const LOESCHEN_EINGESCHRAENKT = "23001";

describe("Migrationen (PostgreSQL)", () => {
  it("legen die Tabellen mit Spalten, Typen und Pflichtangaben aus schema.ts an", async () => {
    for (const tabelle of TABELLEN) {
      const { name, columns } = getTableConfig(tabelle);
      const { rows } = await client.query(
        `select column_name, data_type, is_nullable
           from information_schema.columns
          where table_schema = 'public' and table_name = $1
          order by ordinal_position`,
        [name],
      );

      expect(rows, name).toEqual(
        columns.map((spalte) => ({
          column_name: spalte.name,
          data_type: spalte.getSQLType(),
          is_nullable: spalte.notNull ? "NO" : "YES",
        })),
      );
    }
  });

  it("legen die Fremdschlüssel aus schema.ts mit eingeschränktem Löschen an", async () => {
    const erwartet = TABELLEN.flatMap((tabelle) =>
      getTableConfig(tabelle).foreignKeys.map((fk) => {
        const { columns, foreignColumns, foreignTable } = fk.reference();
        return {
          name: fk.getName(),
          spalte: columns.map((spalte) => spalte.name).join(),
          ziel: `${getTableConfig(foreignTable).name}.${foreignColumns.map((spalte) => spalte.name).join()}`,
          loeschen: fk.onDelete,
        };
      }),
    );

    const { rows } = await client.query(
      `select c.conname as name,
              a.attname as spalte,
              t.relname || '.' || fa.attname as ziel,
              case c.confdeltype when 'r' then 'restrict' else c.confdeltype::text end as loeschen
         from pg_constraint c
         join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
         join pg_class t on t.oid = c.confrelid
         join pg_attribute fa on fa.attrelid = c.confrelid and fa.attnum = c.confkey[1]
        where c.contype = 'f'`,
    );

    expect(erwartet).toHaveLength(5);
    expect(rows).toEqual(expect.arrayContaining(erwartet));
    expect(rows).toHaveLength(erwartet.length);
  });

  it("sind wiederholbar: ein zweiter Lauf ändert nichts", async () => {
    await migrate(db, { migrationsFolder: MIGRATIONSORDNER });

    const { rows } = await client.query(
      "select count(*)::int as anzahl from drizzle.__drizzle_migrations",
    );
    expect(rows).toEqual([{ anzahl: journal.entries.length }]);
  });
});

describe("Speichern und Lesen mit dem Schema", () => {
  it.each<[string, number, Teildatum]>([
    ["tag", 11, { praezision: "tag", jahr: 1920, monat: 6, tag: 12 }],
    ["monat", 12, { praezision: "monat", jahr: 1920, monat: 6 }],
    ["jahr", 13, { praezision: "jahr", jahr: 1920 }],
    ["unbekannt", 14, { praezision: "unbekannt" }],
  ])(
    "erhält eine Person mit Teildaten der Präzision „%s“ unverändert",
    async (_praezision, nummer, datum) => {
      const original = musterperson(nummer, datum);

      await db.insert(person).values(mitLaufnummer(original));
      const [gelesen] = await db
        .select()
        .from(person)
        .where(eq(person.id, original.id));

      expect(personSchema.parse(ohneLaufnummer(gelesen))).toStrictEqual(
        original,
      );
    },
  );

  it("erhält Beziehung, Partnerschaft und Ereignis samt stabiler IDs", async () => {
    const mutter = musterperson(21, { praezision: "jahr", jahr: 1900 });
    const kind = musterperson(22, { praezision: "unbekannt" });
    const beziehung: ElternKindBeziehung = {
      id: elternKindBeziehungIdSchema().parse(uuid(121)),
      elternteilId: mutter.id,
      kindId: kind.id,
      typ: "adoptiert",
    };
    const ehe: Partnerschaft = {
      id: partnerschaftIdSchema().parse(uuid(221)),
      personIds: [kind.id, mutter.id],
      art: "Ehe",
      status: "beendet",
    };
    const heirat: Lebensereignis = {
      id: lebensereignisIdSchema().parse(uuid(321)),
      typ: "Heirat",
      partnerschaftId: ehe.id,
      datum: { praezision: "monat", jahr: 1925, monat: 5 },
    };

    await db
      .insert(person)
      .values([mitLaufnummer(mutter), mitLaufnummer(kind)]);
    await db.insert(elternKind).values(mitLaufnummer(beziehung));
    await db.insert(partnerschaft).values(mitLaufnummer(zeile(ehe)));
    await db.insert(ereignis).values(mitLaufnummer(heirat));

    const [beziehungGelesen] = await db
      .select()
      .from(elternKind)
      .where(eq(elternKind.id, beziehung.id));
    const [eheGelesen] = await db
      .select()
      .from(partnerschaft)
      .where(eq(partnerschaft.id, ehe.id));
    const [heiratGelesen] = await db
      .select()
      .from(ereignis)
      .where(eq(ereignis.id, heirat.id));

    expect(
      elternKindBeziehungSchema.parse(ohneLaufnummer(beziehungGelesen)),
    ).toStrictEqual(beziehung);
    expect(
      partnerschaftSchema.parse({
        id: eheGelesen?.id,
        personIds: [eheGelesen?.person1Id, eheGelesen?.person2Id],
        art: eheGelesen?.art,
        status: eheGelesen?.status,
      }),
    ).toStrictEqual(ehe);
    expect(
      lebensereignisSchema.parse(ohneLaufnummer(heiratGelesen)),
    ).toStrictEqual(heirat);
  });

  it("lehnt Verweise auf nicht vorhandene Datensätze ab", async () => {
    const vorhanden = musterperson(31, { praezision: "unbekannt" });
    await db.insert(person).values(mitLaufnummer(vorhanden));
    const fehlt = personId(39);

    await expect(
      sqlstate(
        db.insert(elternKind).values(
          mitLaufnummer({
            id: uuid(131),
            elternteilId: fehlt,
            kindId: vorhanden.id,
            typ: "biologisch",
          }),
        ),
      ),
    ).resolves.toBe(FREMDSCHLUESSEL_VERLETZT);
    await expect(
      sqlstate(
        db.insert(partnerschaft).values(
          mitLaufnummer({
            id: uuid(231),
            person1Id: vorhanden.id,
            person2Id: fehlt,
            art: "Partnerschaft",
            status: "unbekannt",
          }),
        ),
      ),
    ).resolves.toBe(FREMDSCHLUESSEL_VERLETZT);
    await expect(
      sqlstate(
        db.insert(ereignis).values(
          mitLaufnummer({
            id: uuid(331),
            typ: "Trennung",
            partnerschaftId: uuid(239),
            datum: { praezision: "unbekannt" },
          }),
        ),
      ),
    ).resolves.toBe(FREMDSCHLUESSEL_VERLETZT);
  });

  it("verhindert das Löschen, solange Verweise bestehen (kein Kaskadenlöschen)", async () => {
    const mutter = musterperson(41, { praezision: "unbekannt" });
    const kind = musterperson(42, { praezision: "unbekannt" });
    const partner = musterperson(43, { praezision: "unbekannt" });
    await db
      .insert(person)
      .values([mutter, kind, partner].map((eintrag) => mitLaufnummer(eintrag)));
    await db.insert(elternKind).values(
      mitLaufnummer({
        id: uuid(141),
        elternteilId: mutter.id,
        kindId: kind.id,
        typ: "biologisch",
      }),
    );
    await db.insert(partnerschaft).values(
      mitLaufnummer({
        id: uuid(241),
        person1Id: kind.id,
        person2Id: partner.id,
        art: "Ehe",
        status: "bestehend",
      }),
    );
    await db.insert(ereignis).values(
      mitLaufnummer({
        id: uuid(341),
        typ: "Heirat",
        partnerschaftId: uuid(241),
        datum: { praezision: "jahr", jahr: 1950 },
      }),
    );

    for (const id of [mutter.id, kind.id, partner.id]) {
      await expect(
        sqlstate(db.delete(person).where(eq(person.id, id))),
      ).resolves.toBe(LOESCHEN_EINGESCHRAENKT);
    }
    await expect(
      sqlstate(db.delete(partnerschaft).where(eq(partnerschaft.id, uuid(241)))),
    ).resolves.toBe(LOESCHEN_EINGESCHRAENKT);

    const { rows } = await client.query(
      "select count(*)::int as anzahl from person where id = any($1::uuid[])",
      [[mutter.id, kind.id, partner.id]],
    );
    expect(rows).toEqual([{ anzahl: 3 }]);
  });
});
