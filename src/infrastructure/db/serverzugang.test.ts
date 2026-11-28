import { describe, expect, it } from "vitest";

import { Speicherfehler } from "@/application/repositories";

import { erstelleServerzugang } from "./serverzugang";
import { Verbindungsfehler } from "./verbindung";

// Der Zugang bekommt die Adresse vom Test, nie aus DATABASE_URL. Eine echte
// Datenbank braucht er nicht: Port 1 ist nicht erreichbar.
const NICHT_ERREICHBAR = "postgresql://nutzer:geheim-123@127.0.0.1:1/x";

/** Der Fehler, mit dem `vorgang` scheitert. */
async function fehlerVon(vorgang: () => unknown): Promise<unknown> {
  try {
    await vorgang();
  } catch (fehler) {
    return fehler;
  }
  throw new Error("Erwartet wurde ein Fehler.");
}

describe("Serverzugang", () => {
  it("meldet eine fehlende DATABASE_URL verständlich und versucht es beim nächsten Zugriff erneut", async () => {
    // Zuerst ohne Adresse, dann mit.
    let url: string | undefined = undefined;
    const zugang = erstelleServerzugang(() => url);

    const fehler = await fehlerVon(() => zugang.repositories());

    expect(fehler).toBeInstanceOf(Verbindungsfehler);
    expect(zugang.meldungZu(fehler)).toBe(
      "DATABASE_URL fehlt. Bitte .env aus .env.example anlegen oder die Umgebungsvariable DATABASE_URL setzen.",
    );
    url = NICHT_ERREICHBAR;
    expect(zugang.repositories()).toBe(zugang.repositories());
    await zugang.schliesse();
  });

  it("öffnet einen Pool für alle Zugriffe und meldet einen nicht erreichbaren Server ohne Passwort", async () => {
    const zugang = erstelleServerzugang(() => NICHT_ERREICHBAR);
    try {
      const repositories = zugang.repositories();

      const fehler = await fehlerVon(() => repositories.personen.alle());

      expect(zugang.repositories()).toBe(repositories);
      expect(zugang.meldungZu(fehler)).toBe(
        "Keine Verbindung zur Datenbank unter 127.0.0.1:1. Läuft PostgreSQL? Mit Docker startet „npm run db:up“ die Datenbank.",
      );
    } finally {
      await zugang.schliesse();
    }
  });

  it("übernimmt verständliche Meldungen und entfernt das Passwort aus allen übrigen", async () => {
    const zugang = erstelleServerzugang(() => NICHT_ERREICHBAR);
    try {
      zugang.repositories();

      expect(
        zugang.meldungZu(
          new Speicherfehler(
            "verweis-fehlt",
            "Die Partnerschaft kann nicht gespeichert werden.",
          ),
        ),
      ).toBe("Die Partnerschaft kann nicht gespeichert werden.");
      expect(zugang.meldungZu(new Error("Abbruch bei geheim-123"))).toBe(
        "Unerwarteter Fehler: Abbruch bei ***",
      );
    } finally {
      await zugang.schliesse();
    }
  });
});
