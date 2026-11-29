import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { describe, expect, it } from "vitest";

import { erstelleRepositories } from "./repositories";
import {
  leseDatenbankadresse,
  ohnePasswort,
  Verbindungsfehler,
  verstaendlicheMeldung,
} from "./verbindung";

const ADRESSE = leseDatenbankadresse(
  "postgresql://nutzer:geheim%2F1@127.0.0.1:5433/stammbaum",
);

describe("leseDatenbankadresse", () => {
  it("liest Server, Port, Datenbank und Passwort aus DATABASE_URL", () => {
    expect(ADRESSE).toEqual({
      url: "postgresql://nutzer:geheim%2F1@127.0.0.1:5433/stammbaum",
      hostname: "127.0.0.1",
      ziel: "127.0.0.1:5433",
      datenbank: "stammbaum",
      passwort: "geheim%2F1",
    });
    expect(leseDatenbankadresse(" postgres://localhost/db ").ziel).toBe(
      "localhost:5432",
    );
  });

  it.each([undefined, "", "   "])(
    "meldet eine fehlende DATABASE_URL (%j)",
    (wert) => {
      expect(() => leseDatenbankadresse(wert)).toThrow(
        new Verbindungsfehler(
          "DATABASE_URL fehlt. Bitte .env aus .env.example anlegen oder die Umgebungsvariable DATABASE_URL setzen.",
        ),
      );
    },
  );

  it.each([
    "kein-url",
    "mysql://nutzer:geheim@127.0.0.1:3306/stammbaum",
    "postgresql:///ohne-server",
  ])("lehnt „%s“ ab, ohne die Adresse zu nennen", (wert) => {
    let meldung = "";
    try {
      leseDatenbankadresse(wert);
    } catch (fehler) {
      expect(fehler).toBeInstanceOf(Verbindungsfehler);
      meldung = (fehler as Error).message;
    }
    expect(meldung).toContain(
      "DATABASE_URL ist keine gültige PostgreSQL-Adresse.",
    );
    expect(meldung).not.toContain("geheim");
  });
});

describe("verstaendlicheMeldung", () => {
  // Der Start von PGlite dauert, wenn viele Testdateien parallel laufen, auch
  // länger als die üblichen 5 Sekunden; wie bei den übrigen PGlite-Tests.
  it(
    "verweist auf „npm run db:migrate“, wenn das Schema fehlt",
    { timeout: 60_000 },
    async () => {
      const client = new PGlite();
      try {
        const repositories = erstelleRepositories(drizzle({ client }));
        const fehler = await repositories.personen.alle().then(
          () => undefined,
          (grund: unknown) => grund,
        );

        expect(verstaendlicheMeldung(fehler, ADRESSE)).toBe(
          "Das Datenbankschema in „stammbaum“ fehlt oder ist nicht auf dem aktuellen Stand. Bitte zuerst „npm run db:migrate“ ausführen.",
        );
      } finally {
        await client.close();
      }
    },
  );

  it.each([
    ["ECONNREFUSED", "Keine Verbindung zur Datenbank unter 127.0.0.1:5433."],
    ["ENOTFOUND", "Der Datenbankserver „127.0.0.1“ wurde nicht gefunden."],
    [
      "28P01",
      "Die Anmeldung an der Datenbank unter 127.0.0.1:5433 ist fehlgeschlagen.",
    ],
    ["3D000", "Die Datenbank „stammbaum“ gibt es unter 127.0.0.1:5433 nicht."],
  ])("übersetzt %s, auch als Ursache eines anderen Fehlers", (code, text) => {
    const ursache = Object.assign(new Error("intern"), { code });
    const fehler = new AggregateError(
      [new Error("Abfrage fehlgeschlagen", { cause: ursache })],
      "außen",
    );

    expect(verstaendlicheMeldung(fehler, ADRESSE)).toContain(text);
  });

  it("liefert nichts für unbekannte Fehler", () => {
    expect(verstaendlicheMeldung(new Error("etwas anderes"), ADRESSE)).toBe(
      undefined,
    );
  });
});

describe("ohnePasswort", () => {
  it("ersetzt das Passwort, kodiert wie dekodiert", () => {
    expect(ohnePasswort("Fehler bei geheim%2F1 und geheim/1", ADRESSE)).toBe(
      "Fehler bei *** und ***",
    );
  });

  it("lässt die Meldung ohne Passwort unverändert", () => {
    expect(ohnePasswort("geheim", { passwort: "" })).toBe("geheim");
  });
});
