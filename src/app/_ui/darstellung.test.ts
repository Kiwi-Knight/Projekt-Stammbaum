import { describe, expect, it } from "vitest";

import { lebensdaten } from "./darstellung";

describe("lebensdaten", () => {
  it("zeigt Geburt und Tod mit genau ihrer Genauigkeit", () => {
    expect(
      lebensdaten({
        geburtsdatum: { praezision: "tag", jahr: 1920, monat: 6, tag: 12 },
        sterbedatum: { praezision: "jahr", jahr: 1990 },
      }),
    ).toBe("* 12. Juni 1920 · † 1990");
  });

  it("lässt unbekannte Daten weg", () => {
    expect(
      lebensdaten({
        geburtsdatum: { praezision: "unbekannt" },
        sterbedatum: { praezision: "monat", jahr: 1990, monat: 3 },
      }),
    ).toBe("† März 1990");
    expect(
      lebensdaten({
        geburtsdatum: { praezision: "unbekannt" },
        sterbedatum: { praezision: "unbekannt" },
      }),
    ).toBe("");
  });
});
