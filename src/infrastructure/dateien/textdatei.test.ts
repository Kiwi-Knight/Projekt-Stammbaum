import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { Dateifehler, leseTextdatei, schreibeNeueTextdatei } from "./textdatei";

// Dateien liegen in einem eigenen, danach gelöschten Ordner im temporären
// Verzeichnis, nie im Projekt.
let ordner: string;

beforeEach(async () => {
  ordner = await mkdtemp(join(tmpdir(), "stammbaum-textdatei-"));
});

afterEach(async () => {
  await rm(ordner, { recursive: true, force: true });
});

/** Erwartet einen `Dateifehler` und liefert Code und Meldung. */
async function dateifehler(vorgang: Promise<unknown>) {
  const fehler: unknown = await vorgang.then(
    () => undefined,
    (grund: unknown) => grund,
  );
  if (!(fehler instanceof Dateifehler)) {
    throw new Error(
      `Erwartet wurde ein Dateifehler, erhalten: ${String(fehler)}`,
    );
  }
  return { code: fehler.code, meldung: fehler.message };
}

const INHALT = 'Größe „Ödegård“ 🌳\n\t"zweite Zeile"\n';

describe("schreibeNeueTextdatei", () => {
  it("legt die Datei samt fehlender Ordner an und schreibt UTF-8 Zeichen für Zeichen", async () => {
    const pfad = join(ordner, "neu", "unter", "sicherung.json");

    await schreibeNeueTextdatei(pfad, INHALT);

    expect(await readFile(pfad, "utf8")).toBe(INHALT);
    expect([...(await readFile(pfad)).subarray(0, 2)]).toEqual([0x47, 0x72]);
  });

  it("überschreibt keine vorhandene Datei", async () => {
    const pfad = join(ordner, "vorhanden.json");
    await writeFile(pfad, "bisheriger Inhalt", "utf8");

    await expect(
      dateifehler(schreibeNeueTextdatei(pfad, INHALT)),
    ).resolves.toEqual({
      code: "datei-vorhanden",
      meldung: `Die Datei „${pfad}“ gibt es bereits; sie wird nicht überschrieben.`,
    });
    expect(await readFile(pfad, "utf8")).toBe("bisheriger Inhalt");
  });
});

describe("leseTextdatei", () => {
  it("liest UTF-8 und entfernt ein BOM am Anfang", async () => {
    const pfad = join(ordner, "mit-bom.json");
    await writeFile(pfad, `﻿${INHALT}`, "utf8");

    await expect(leseTextdatei(pfad)).resolves.toBe(INHALT);
  });

  it("lehnt ungültiges UTF-8 ab, statt Zeichen still zu ersetzen", async () => {
    const pfad = join(ordner, "latin1.json");
    // „Größe“ in ISO-8859-1: ö und ß sind dort einzelne Bytes.
    await writeFile(pfad, Buffer.from([0x47, 0x72, 0xf6, 0xdf, 0x65]));

    await expect(dateifehler(leseTextdatei(pfad))).resolves.toEqual({
      code: "kein-utf8",
      meldung: `Die Datei „${pfad}“ ist nicht UTF-8-kodiert.`,
    });
  });

  it("meldet eine fehlende Datei und einen Ordner verständlich", async () => {
    const fehlt = join(ordner, "gibt-es-nicht.json");

    await expect(dateifehler(leseTextdatei(fehlt))).resolves.toEqual({
      code: "datei-fehlt",
      meldung: `Die Datei „${fehlt}“ wurde nicht gefunden.`,
    });
    await expect(dateifehler(leseTextdatei(ordner))).resolves.toEqual({
      code: "zugriff-gescheitert",
      meldung: `„${ordner}“ ist ein Ordner, keine Datei.`,
    });
  });
});
