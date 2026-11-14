import { defineConfig } from "drizzle-kit";

// Erzeugt versionierte Migrationen aus dem Schema (`npm run db:generate`).
// Ausgeführt werden sie mit `npm run db:migrate` (scripts/db-migrate.mjs).
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/infrastructure/db/schema.ts",
  out: "./src/infrastructure/db/migrationen",
  strict: true,
  verbose: true,
});
