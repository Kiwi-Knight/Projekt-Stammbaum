import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Fehlerpfade von `npm run db:migrate`. Das Skript selbst liest keine .env
// (das übernimmt das npm-Script), daher steuert der Test DATABASE_URL allein.
const SKRIPT = fileURLToPath(
  new URL("../scripts/db-migrate.mjs", import.meta.url),
);

interface Lauf {
  readonly exitCode: number | null;
  readonly ausgabe: string;
}

function migriere(databaseUrl: string | undefined): Promise<Lauf> {
  const env = { ...process.env };
  delete env.DATABASE_URL;
  if (databaseUrl !== undefined) {
    env.DATABASE_URL = databaseUrl;
  }
  return new Promise((resolve) => {
    execFile(
      process.execPath,
      [SKRIPT],
      { env, timeout: 30_000 },
      (fehler, stdout, stderr) => {
        resolve({
          exitCode: fehler ? (fehler.code as number | null) : 0,
          ausgabe: `${stdout}${stderr}`,
        });
      },
    );
  });
}

describe("npm run db:migrate – Fehlerpfade", { timeout: 40_000 }, () => {
  it("meldet eine fehlende DATABASE_URL verständlich", async () => {
    const lauf = await migriere(undefined);

    expect(lauf.exitCode).toBe(1);
    expect(lauf.ausgabe).toContain(
      "DATABASE_URL fehlt. Bitte .env aus .env.example anlegen",
    );
  });

  it.each(["kein-url", "mysql://nutzer:geheim@127.0.0.1:3306/stammbaum"])(
    "lehnt die ungültige Adresse „%s“ ab, ohne sie auszugeben",
    async (adresse) => {
      const lauf = await migriere(adresse);

      expect(lauf.exitCode).toBe(1);
      expect(lauf.ausgabe).toContain(
        "DATABASE_URL ist keine gültige PostgreSQL-Adresse.",
      );
      expect(lauf.ausgabe).not.toContain("geheim");
    },
  );

  it.each([
    ["geheim-123", "geheim-123"],
    ["mit fehlerhafter %-Kodierung", "geheim%zz"],
  ])(
    "meldet einen nicht erreichbaren Server ohne das Passwort preiszugeben (%s)",
    async (_fall, passwort) => {
      const lauf = await migriere(
        `postgresql://nutzer:${passwort}@127.0.0.1:1/stammbaum`,
      );

      expect(lauf.exitCode).toBe(1);
      expect(lauf.ausgabe).toContain(
        "Keine Verbindung zur Datenbank unter 127.0.0.1:1. Läuft PostgreSQL?",
      );
      expect(lauf.ausgabe).not.toContain(passwort);
    },
  );
});
