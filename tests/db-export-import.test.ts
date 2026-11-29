import { execFile } from "node:child_process";
import {
  access,
  mkdtemp,
  readdir,
  readFile,
  rm,
  symlink,
  unlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, it } from "vitest";

// Fehlerpfade von `npm run db:export` und `npm run db:import`. Die Scripts
// lesen selbst keine .env (das übernimmt das npm-Script), daher steuert der
// Test DATABASE_URL allein; eine echte Datenbank braucht er nicht. Jeder Test
// arbeitet in einem eigenen temporären Ordner; Ziele im Projekt kommen nur in
// Tests vor, die vor jedem Schreiben scheitern. Export und Import selbst
// prüft tests/voll-backup.test.ts.
const PROJEKT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const NICHT_ERREICHBAR = "postgresql://nutzer:geheim-123@127.0.0.1:1/x";
const DATABASE_URL_FEHLT =
  "DATABASE_URL fehlt. Bitte .env aus .env.example anlegen oder die Umgebungsvariable DATABASE_URL setzen.";

interface Lauf {
  readonly exitCode: number | null;
  readonly ausgabe: string;
}

/**
 * Führt ein Script aus. Relative Pfade gelten ab `aufrufordner` (INIT_CWD,
 * wie bei `npm run`), ohne Angabe ab dem Projektordner.
 */
function fuehreAus(
  script: "db-export" | "db-import",
  argumente: readonly string[],
  databaseUrl?: string,
  aufrufordner?: string,
): Promise<Lauf> {
  const env = { ...process.env };
  delete env.DATABASE_URL;
  delete env.INIT_CWD;
  if (databaseUrl !== undefined) {
    env.DATABASE_URL = databaseUrl;
  }
  if (aufrufordner !== undefined) {
    env.INIT_CWD = aufrufordner;
  }
  return new Promise((resolve) => {
    execFile(
      process.execPath,
      ["--import", "tsx", `scripts/${script}.ts`, ...argumente],
      { cwd: PROJEKT, env, timeout: 30_000 },
      (fehler, stdout, stderr) => {
        resolve({
          exitCode: fehler ? (fehler.code as number | null) : 0,
          ausgabe: `${stdout}${stderr}`.trim(),
        });
      },
    );
  });
}

/** Führt `arbeit` mit einem eigenen, danach gelöschten temporären Ordner aus. */
async function mitOrdner(arbeit: (ordner: string) => Promise<void>) {
  const ordner = await mkdtemp(join(tmpdir(), "stammbaum-sicherung-"));
  try {
    await arbeit(ordner);
  } finally {
    await rm(ordner, { recursive: true, force: true });
  }
}

async function gibtEs(pfad: string): Promise<boolean> {
  return access(pfad).then(
    () => true,
    () => false,
  );
}

/** Meldung für ein Ziel im Projektordner außerhalb von `sicherungen/`. */
function nichtImProjekt(ziel: string): string {
  return (
    `Das Ziel „${ziel}“ liegt im Projektordner, aber nicht unter „sicherungen/“. ` +
    "Damit keine Sicherung versehentlich ins Repository gelangt, schreibt der Befehl im Projektordner nur dorthin. " +
    "Bitte den Zielpfad weglassen, ein Ziel unter „sicherungen/“ oder eines außerhalb des Projektordners angeben."
  );
}

/** Ein Dateiname, den es im Projekt sicher nicht gibt. */
function unbenutzterName(): string {
  return `pruefziel-${crypto.randomUUID()}.json`;
}

describe.concurrent(
  "npm run db:export – Fehlerpfade",
  { timeout: 40_000 },
  () => {
    it("überschreibt keine vorhandene Datei und prüft das vor jedem Datenbankzugriff", ({
      expect,
    }) =>
      mitOrdner(async (ordner) => {
        const ziel = join(ordner, "vorhanden.json");
        await writeFile(ziel, "bisheriger Inhalt", "utf8");

        // Ohne DATABASE_URL: Käme zuerst die Datenbank, lautete die Meldung anders.
        const lauf = await fuehreAus("db-export", [ziel]);

        expect(lauf.exitCode).toBe(1);
        expect(lauf.ausgabe).toBe(
          `Die Datei „${ziel}“ gibt es bereits; ein Voll-Backup überschreibt keine vorhandene Datei. Bitte einen anderen Zielpfad angeben.`,
        );
        expect(await readFile(ziel, "utf8")).toBe("bisheriger Inhalt");
      }));

    it("lehnt mehr als einen Zielpfad ab", async ({ expect }) => {
      const lauf = await fuehreAus("db-export", ["a.json", "b.json"]);

      expect(lauf.exitCode).toBe(1);
      expect(lauf.ausgabe).toBe(
        "Bitte höchstens einen Zielpfad angeben. Aufruf: npm run db:export [-- <datei>]",
      );
    });

    it("meldet eine fehlende DATABASE_URL verständlich und schreibt keine Datei", ({
      expect,
    }) =>
      mitOrdner(async (ordner) => {
        const lauf = await fuehreAus("db-export", [join(ordner, "neu.json")]);

        expect(lauf.exitCode).toBe(1);
        expect(lauf.ausgabe).toBe(DATABASE_URL_FEHLT);
        expect(await readdir(ordner)).toEqual([]);
      }));

    // Ohne DATABASE_URL: Erst nach der Prüfung des Ziels käme die Meldung,
    // dass sie fehlt. Geschrieben wird in keinem dieser Fälle etwas.
    it("lehnt ein Ziel im Projektordner außerhalb von sicherungen/ ab, vor jedem Datenbankzugriff", async ({
      expect,
    }) => {
      const name = unbenutzterName();

      const lauf = await fuehreAus("db-export", [name], undefined, PROJEKT);

      expect(lauf.exitCode).toBe(1);
      expect(lauf.ausgabe).toBe(nichtImProjekt(join(PROJEKT, name)));
      expect(await gibtEs(join(PROJEKT, name))).toBe(false);
    });

    it("lehnt auch Unterordner des Projekts und den Ordner sicherungen/ selbst als Ziel ab", async ({
      expect,
    }) => {
      for (const ziel of [
        join(PROJEKT, "docs", unbenutzterName()),
        join(PROJEKT, "sicherungen"),
      ]) {
        const lauf = await fuehreAus("db-export", [ziel]);

        expect(lauf.exitCode).toBe(1);
        expect(lauf.ausgabe).toBe(nichtImProjekt(ziel));
      }
    });

    it.runIf(process.platform === "win32")(
      "erkennt den Projektordner unter Windows auch in anderer Schreibweise",
      async ({ expect }) => {
        const ziel = join(PROJEKT.toUpperCase(), unbenutzterName());

        const lauf = await fuehreAus("db-export", [ziel]);

        expect(lauf.exitCode).toBe(1);
        expect(lauf.ausgabe).toBe(nichtImProjekt(ziel));
      },
    );

    it("erkennt den Projektordner auch über eine Verknüpfung", ({ expect }) =>
      mitOrdner(async (ordner) => {
        // Eine Junction braucht unter Windows keine besonderen Rechte; auf
        // anderen Systemen entsteht eine gewöhnliche Verknüpfung. Sie wird
        // vor dem Aufräumen gelöst, damit nichts im Projekt berührt wird.
        const verknuepfung = join(ordner, "projekt");
        await symlink(PROJEKT, verknuepfung, "junction");
        try {
          const ziel = join(verknuepfung, unbenutzterName());

          const lauf = await fuehreAus("db-export", [ziel]);

          expect(lauf.exitCode).toBe(1);
          expect(lauf.ausgabe).toBe(nichtImProjekt(ziel));
        } finally {
          await unlink(verknuepfung);
        }
      }));

    it("lässt das Standardziel unter sicherungen/ zu", async ({ expect }) => {
      const lauf = await fuehreAus("db-export", []);

      expect(lauf.exitCode).toBe(1);
      expect(lauf.ausgabe).toBe(DATABASE_URL_FEHLT);
    });

    it("lässt ein Ziel unter sicherungen/ zu", async ({ expect }) => {
      const ziel = join("sicherungen", "unterordner", unbenutzterName());

      const lauf = await fuehreAus("db-export", [ziel], undefined, PROJEKT);

      expect(lauf.exitCode).toBe(1);
      expect(lauf.ausgabe).toBe(DATABASE_URL_FEHLT);
      expect(await gibtEs(join(PROJEKT, ziel))).toBe(false);
    });

    it("meldet einen nicht erreichbaren Server ohne Passwort und schreibt keine Datei", ({
      expect,
    }) =>
      mitOrdner(async (ordner) => {
        const lauf = await fuehreAus(
          "db-export",
          [join(ordner, "neu.json")],
          NICHT_ERREICHBAR,
        );

        expect(lauf.exitCode).toBe(1);
        expect(lauf.ausgabe).toContain(
          "Keine Verbindung zur Datenbank unter 127.0.0.1:1. Läuft PostgreSQL?",
        );
        expect(lauf.ausgabe).not.toContain("geheim-123");
        expect(await readdir(ordner)).toEqual([]);
      }));
  },
);

describe.concurrent(
  "npm run db:import – Fehlerpfade",
  { timeout: 40_000 },
  () => {
    it("verlangt den Pfad des Voll-Backups", async ({ expect }) => {
      const lauf = await fuehreAus("db-import", []);

      expect(lauf.exitCode).toBe(1);
      expect(lauf.ausgabe).toBe(
        "Bitte den Pfad des Voll-Backups angeben. Aufruf: npm run db:import -- <datei>",
      );
    });

    it("meldet eine fehlende Datei", ({ expect }) =>
      mitOrdner(async (ordner) => {
        const fehlt = join(ordner, "fehlt.json");

        const lauf = await fuehreAus("db-import", [fehlt], NICHT_ERREICHBAR);

        expect(lauf.exitCode).toBe(1);
        expect(lauf.ausgabe).toBe(`Die Datei „${fehlt}“ wurde nicht gefunden.`);
      }));

    it("meldet ungültiges JSON, bevor es die Datenbank berührt", ({ expect }) =>
      mitOrdner(async (ordner) => {
        const datei = join(ordner, "kaputt.json");
        await writeFile(datei, '{ "schemaVersion": 1, ', "utf8");

        // Ohne DATABASE_URL: Käme zuerst die Datenbank, lautete die Meldung anders.
        const lauf = await fuehreAus("db-import", [datei]);

        expect(lauf.exitCode).toBe(1);
        // Dazwischen steht die Fundstelle, die Node.js zum Syntaxfehler meldet.
        expect(
          lauf.ausgabe.startsWith(
            `Die Datei „${datei}“ enthält kein gültiges JSON (`,
          ),
        ).toBe(true);
        expect(lauf.ausgabe.endsWith("); es wurde nichts importiert.")).toBe(
          true,
        );
      }));

    it("meldet einen nicht erreichbaren Server ohne Passwort", ({ expect }) =>
      mitOrdner(async (ordner) => {
        const datei = join(ordner, "leer.json");
        await writeFile(
          datei,
          '{ "schemaVersion": 1, "personen": [], "elternKindBeziehungen": [], "partnerschaften": [], "lebensereignisse": [] }',
          "utf8",
        );

        const lauf = await fuehreAus("db-import", [datei], NICHT_ERREICHBAR);

        expect(lauf.exitCode).toBe(1);
        expect(lauf.ausgabe).toContain(
          "Keine Verbindung zur Datenbank unter 127.0.0.1:1. Läuft PostgreSQL?",
        );
        expect(lauf.ausgabe).not.toContain("geheim-123");
      }));
  },
);
