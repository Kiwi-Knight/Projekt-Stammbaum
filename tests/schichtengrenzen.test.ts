import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

const eslint = new ESLint({
  cwd: fileURLToPath(new URL("..", import.meta.url)),
});

/** Meldungen der Schichtenregel für einen Quelltext an der angegebenen Stelle. */
async function schichtverletzungen(
  datei: string,
  importZeile: string,
): Promise<string[]> {
  const [ergebnis] = await eslint.lintText(`${importZeile}\n`, {
    filePath: datei,
  });
  return (ergebnis?.messages ?? [])
    .filter((meldung) => meldung.ruleId === "no-restricted-imports")
    .map((meldung) => meldung.message);
}

describe("Schichtengrenzen (docs/ARCHITECTURE.md)", { timeout: 30_000 }, () => {
  it.each([
    [
      "src/domain/beispiel.ts",
      'import { useState } from "react";',
      "weder React noch Next.js",
    ],
    [
      "src/domain/beispiel.ts",
      'import { drizzle } from "drizzle-orm/node-postgres";',
      "keinen Datenbankcode",
    ],
    [
      "src/domain/beispiel.ts",
      'import { db } from "@/infrastructure/db";',
      "keiner anderen Schicht",
    ],
    [
      "src/domain/unter/beispiel.ts",
      'import { x } from "../../application/personen";',
      "keiner anderen Schicht",
    ],
    [
      "src/application/beispiel.ts",
      'import Link from "next/link";',
      "weder React noch Next.js",
    ],
    [
      "src/application/beispiel.ts",
      'import { Pool } from "pg";',
      "Infrastructure-Schicht",
    ],
    [
      "src/application/beispiel.ts",
      'import { PGlite } from "@electric-sql/pglite";',
      "Infrastructure-Schicht",
    ],
    [
      "src/application/beispiel.ts",
      'import { db } from "@/infrastructure/db";',
      "weder von Infrastructure",
    ],
  ])("verbietet in %s: %s", async (datei, importZeile, erwartet) => {
    const meldungen = await schichtverletzungen(datei, importZeile);

    expect(meldungen).toHaveLength(1);
    expect(meldungen[0]).toContain(erwartet);
  });

  it.each([
    ["src/domain/beispiel.ts", 'import { z } from "zod";'],
    ["src/domain/beispiel.ts", 'import { parseTeildatum } from "./teildatum";'],
    [
      "src/application/beispiel.ts",
      'import { parseTeildatum } from "@/domain/teildatum";',
    ],
    [
      "src/infrastructure/beispiel.ts",
      'import { personen } from "@/application/personen";',
    ],
    [
      "src/app/beispiel.ts",
      'import { personen } from "@/application/personen";',
    ],
  ])("erlaubt in %s: %s", async (datei, importZeile) => {
    expect(await schichtverletzungen(datei, importZeile)).toEqual([]);
  });
});
