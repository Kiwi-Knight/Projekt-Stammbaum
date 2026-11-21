import { getTableColumns } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import type { z } from "zod";

import { elternKindBeziehungSchema } from "@/domain/eltern-kind-beziehung";
import { lebensereignisSchema } from "@/domain/lebensereignis";
import { partnerschaftSchema } from "@/domain/partnerschaft";
import { personSchema } from "@/domain/person";
import { teildatumSchema } from "@/domain/teildatum";

import { elternKind, ereignis, partnerschaft, person } from "./schema";

/**
 * Spaltentyp, den ein Domain-Feld braucht – abgeleitet aus dem Verhalten
 * seines Zod-Schemas, nicht aus schema.ts.
 */
function erwarteterSpaltentyp(feld: z.ZodType): string {
  if (feld === teildatumSchema) {
    return "jsonb";
  }
  if (feld.safeParse(true).success) {
    return "boolean";
  }
  const istId =
    feld.safeParse("00000000-0000-4000-8000-000000000001").success &&
    !feld.safeParse("keine-uuid").success;
  return istId ? "uuid" : "text";
}

/** Typ und Pflichtangabe der Spalte bzw. des Domain-Felds. */
function spaltenEigenschaften(tabelle: PgTable) {
  return Object.fromEntries(
    Object.entries(getTableColumns(tabelle)).map(([feld, spalte]) => [
      feld,
      { typ: spalte.getSQLType(), pflicht: spalte.notNull },
    ]),
  );
}

function feldEigenschaften(shape: Record<string, z.ZodType>) {
  return Object.fromEntries(
    Object.entries(shape).map(([feld, feldSchema]) => [
      feld,
      {
        typ: erwarteterSpaltentyp(feldSchema),
        pflicht: !feldSchema.safeParse(null).success,
      },
    ]),
  );
}

/** Technische Spalte jeder Tabelle ohne Gegenstück in der Domain. */
const TECHNISCHE_SPALTEN = { laufnummer: { typ: "bigint", pflicht: true } };

describe("Datenbankschema deckt die Domain-Typen ab", () => {
  it.each<[string, PgTable, Record<string, z.ZodType>]>([
    ["person", person, personSchema.shape],
    ["eltern_kind", elternKind, elternKindBeziehungSchema.shape],
    ["ereignis", ereignis, lebensereignisSchema.shape],
  ])(
    "Tabelle „%s“ hat für jedes Feld der Entität genau eine passende Spalte, dazu die Laufnummer",
    (_tabelle, tabelle, shape) => {
      expect(spaltenEigenschaften(tabelle)).toEqual({
        ...feldEigenschaften(shape),
        ...TECHNISCHE_SPALTEN,
      });
    },
  );

  it("Tabelle „partnerschaft“ hält die beiden Personen in zwei Pflichtspalten", () => {
    const uebrigeFelder = Object.fromEntries(
      Object.entries(partnerschaftSchema.shape).filter(
        ([feld]) => feld !== "personIds",
      ),
    );
    const personSpalte = { typ: "uuid", pflicht: true };

    expect(spaltenEigenschaften(partnerschaft)).toEqual({
      ...feldEigenschaften(uebrigeFelder),
      person1Id: personSpalte,
      person2Id: personSpalte,
      ...TECHNISCHE_SPALTEN,
    });
  });

  it("speichert Teildaten als JSON-Objekt, damit die Präzision erhalten bleibt", () => {
    expect(getTableColumns(person).geburtsdatum.getSQLType()).toBe("jsonb");
    expect(getTableColumns(person).sterbedatum.getSQLType()).toBe("jsonb");
    expect(getTableColumns(ereignis).datum.getSQLType()).toBe("jsonb");
  });
});
