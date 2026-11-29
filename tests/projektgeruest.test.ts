import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { formatiereTeildatum } from "@/domain/teildatum";

const lies = (datei: string) =>
  readFileSync(new URL(`../${datei}`, import.meta.url), "utf8");

/** Schlüssel-Wert-Paare einer .env-Datei ohne Kommentare und Leerzeilen. */
function envEintraege(inhalt: string): Map<string, string> {
  const eintraege = new Map<string, string>();
  for (const zeile of inhalt.split(/\r?\n/)) {
    const text = zeile.trim();
    if (text === "" || text.startsWith("#")) {
      continue;
    }
    const trenner = text.indexOf("=");
    eintraege.set(text.slice(0, trenner), text.slice(trenner + 1));
  }
  return eintraege;
}

describe("Projektgerüst", () => {
  const { scripts } = JSON.parse(lies("package.json")) as {
    scripts: Record<string, string>;
  };

  it.each(["dev", "start"])(
    "bindet den Server bei „npm run %s“ nur an localhost",
    (script) => {
      expect(scripts[script]).toMatch(
        /^next (dev|start) (.* )?(-H|--hostname) localhost( |$)/,
      );
    },
  );

  it("liest für db:migrate eine vorhandene .env, ohne sie vorauszusetzen", () => {
    expect(scripts["db:migrate"]).toBe(
      "node --env-file-if-exists=.env scripts/db-migrate.mjs",
    );
  });

  it("veröffentlicht PostgreSQL nur auf 127.0.0.1", () => {
    const portZeilen = lies("compose.yaml")
      .split(/\r?\n/)
      .filter((zeile) => /^\s*-\s.*:\d+"?\s*$/.test(zeile));

    expect(portZeilen.length).toBeGreaterThan(0);
    for (const zeile of portZeilen) {
      expect(zeile).toMatch(/^\s*-\s*"?127\.0\.0\.1:/);
    }
  });

  it("liefert in .env.example eine DATABASE_URL und keine absoluten Pfade", () => {
    const eintraege = envEintraege(lies(".env.example"));

    expect(eintraege.get("DATABASE_URL")).toMatch(
      /^postgresql:\/\/[^/]+@127\.0\.0\.1:\d+\/\w+$/,
    );
    for (const [schluessel, wert] of eintraege) {
      expect(wert, schluessel).not.toMatch(/^(\/|[A-Za-z]:[\\/]|\\\\)/);
    }
  });

  it("liefert ein schlichtes Favicon als SVG ohne Skripte und Verweise", () => {
    // Next.js bindet src/app/icon.svg selbst als Favicon ein.
    const icon = lies("src/app/icon.svg");

    expect(icon).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
    expect(icon).not.toMatch(/<script|href=|url\(/i);
  });

  it("löst den Pfad-Alias @/ im Test-Runner auf", () => {
    expect(formatiereTeildatum({ praezision: "jahr", jahr: 1920 })).toBe(
      "1920",
    );
  });
});
