import { describe, expect, it } from "vitest";

import {
  hinterlegeRueckmeldung,
  hinterlegteRueckmeldung,
  verwirfRueckmeldung,
} from "./rueckmeldung";

describe("Rückmeldung über einen Seitenwechsel", () => {
  it("gilt nur für ihre Seite und bleibt beim Lesen hinterlegt", () => {
    hinterlegeRueckmeldung("/personen/a", { meldung: "„A“ ist angelegt." });

    expect(hinterlegteRueckmeldung("/personen/b")).toBeUndefined();
    expect(hinterlegteRueckmeldung("/personen/a")).toEqual({
      meldung: "„A“ ist angelegt.",
    });
    // Ein verworfenes Rendern darf sie nicht verbrauchen.
    expect(hinterlegteRueckmeldung("/personen/a")).toEqual({
      meldung: "„A“ ist angelegt.",
    });
  });

  it("verschwindet, sobald die Seite sie angezeigt hat", () => {
    hinterlegeRueckmeldung("/personen/a", { meldung: "„A“ ist angelegt." });

    verwirfRueckmeldung("/personen/a");

    expect(hinterlegteRueckmeldung("/personen/a")).toBeUndefined();
  });

  it("behält je Seite nur die letzte Rückmeldung", () => {
    hinterlegeRueckmeldung("/personen", { meldung: "erste" });
    hinterlegeRueckmeldung("/personen", { meldung: "zweite" });

    expect(hinterlegteRueckmeldung("/personen")).toEqual({
      meldung: "zweite",
    });
    verwirfRueckmeldung("/personen");
  });
});
