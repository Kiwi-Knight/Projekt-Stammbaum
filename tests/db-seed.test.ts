import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Fehlerpfade von `npm run db:seed`. Das Skript selbst liest keine .env
// (das übernimmt das npm-Script), daher steuert der Test DATABASE_URL allein.
// Den Beispielstammbaum selbst prüft tests/beispielstammbaum.test.ts.
const PROJEKT = fileURLToPath(new URL("..", import.meta.url));

interface Lauf {
  readonly exitCode: number | null;
  readonly ausgabe: string;
}

function seede(databaseUrl: string | undefined): Promise<Lauf> {
  const env = { ...process.env };
  delete env.DATABASE_URL;
  if (databaseUrl !== undefined) {
    env.DATABASE_URL = databaseUrl;
  }
  return new Promise((resolve) => {
    execFile(
      process.execPath,
      ["--import", "tsx", "scripts/db-seed.ts"],
      { cwd: PROJEKT, env, timeout: 30_000 },
      (fehler, stdout, stderr) => {
        resolve({
          exitCode: fehler ? (fehler.code as number | null) : 0,
          ausgabe: `${stdout}${stderr}`,
        });
      },
    );
  });
}

describe("npm run db:seed – Fehlerpfade", { timeout: 40_000 }, () => {
  it("meldet eine fehlende DATABASE_URL verständlich", async () => {
    const lauf = await seede(undefined);

    expect(lauf.exitCode).toBe(1);
    expect(lauf.ausgabe.trim()).toBe(
      "DATABASE_URL fehlt. Bitte .env aus .env.example anlegen oder die Umgebungsvariable DATABASE_URL setzen.",
    );
  });

  it("lehnt eine ungültige Adresse ab, ohne sie auszugeben", async () => {
    const lauf = await seede("mysql://nutzer:geheim@127.0.0.1:3306/stammbaum");

    expect(lauf.exitCode).toBe(1);
    expect(lauf.ausgabe).toContain(
      "DATABASE_URL ist keine gültige PostgreSQL-Adresse.",
    );
    expect(lauf.ausgabe).not.toContain("geheim");
  });

  it("meldet einen nicht erreichbaren Server, ohne das Passwort preiszugeben", async () => {
    const lauf = await seede("postgresql://nutzer:geheim-123@127.0.0.1:1/x");

    expect(lauf.exitCode).toBe(1);
    expect(lauf.ausgabe).toContain(
      "Keine Verbindung zur Datenbank unter 127.0.0.1:1. Läuft PostgreSQL?",
    );
    expect(lauf.ausgabe).not.toContain("geheim-123");
  });
});
