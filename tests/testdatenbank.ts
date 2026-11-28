/**
 * Testdatenbank für Tests über mehrere Schichten (Anwendungsfälle mit
 * PostgreSQL): PostgreSQL in WebAssembly (PGlite) mit allen Migrationen, im
 * Arbeitsspeicher. Braucht weder Docker noch Zugangsdaten und berührt keine
 * echten Daten. Liegt in `tests/`, weil die Application-Schicht die
 * Infrastructure nicht importieren darf (docs/ARCHITECTURE.md).
 */

import { fileURLToPath } from "node:url";

import { PGlite } from "@electric-sql/pglite";
import { getTableConfig } from "drizzle-orm/pg-core";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

import type { Repositories } from "@/application/repositories";
import { erstelleRepositories } from "@/infrastructure/db/repositories";
import {
  elternKind,
  ereignis,
  partnerschaft,
  person,
} from "@/infrastructure/db/schema";

const MIGRATIONSORDNER = fileURLToPath(
  new URL("../src/infrastructure/db/migrationen", import.meta.url),
);
const TABELLEN = [person, elternKind, partnerschaft, ereignis]
  .map((tabelle) => getTableConfig(tabelle).name)
  .join(", ");

export interface Testdatenbank {
  readonly repositories: Repositories;
  /** Leert alle Tabellen, etwa vor jedem Test. */
  leere(): Promise<void>;
  schliesse(): Promise<void>;
}

export async function erstelleTestdatenbank(): Promise<Testdatenbank> {
  const client = new PGlite();
  const db = drizzle({ client });
  await migrate(db, { migrationsFolder: MIGRATIONSORDNER });
  return {
    repositories: erstelleRepositories(db),
    leere: async () => {
      await client.exec(`truncate ${TABELLEN}`);
    },
    schliesse: () => client.close(),
  };
}
