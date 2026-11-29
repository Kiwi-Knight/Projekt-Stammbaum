import { describe, expect, it } from "vitest";

import { type Abruf, rufeApi, SERVER_NICHT_ERREICHBAR } from "./api-client";

/** Ein Abruf, der die Anfrage festhält und mit `antwort` antwortet. */
function abrufMit(antwort: () => Response) {
  const anfragen: { pfad: string; init: RequestInit }[] = [];
  const abruf: Abruf = (pfad, init) => {
    anfragen.push({ pfad, init });
    return Promise.resolve(antwort());
  };
  return { abruf, anfragen };
}

describe("rufeApi", () => {
  it("sendet einen Inhalt als JSON und gibt das Ergebnis unverändert zurück", async () => {
    const ergebnis = {
      ok: false,
      fehler: { code: "regel-verletzt", meldung: "…", verstoesse: [] },
    };
    const { abruf, anfragen } = abrufMit(() =>
      Response.json(ergebnis, { status: 422 }),
    );

    await expect(
      rufeApi(abruf, "POST", "/api/personen", { vorname: "Erika" }),
    ).resolves.toEqual(ergebnis);
    expect(anfragen).toEqual([
      {
        pfad: "/api/personen",
        init: {
          method: "POST",
          body: '{"vorname":"Erika"}',
          headers: { "Content-Type": "application/json" },
        },
      },
    ]);
  });

  it("sendet ohne Inhalt keinen Körper", async () => {
    const { abruf, anfragen } = abrufMit(() =>
      Response.json({ ok: true, wert: [] }),
    );

    await expect(rufeApi(abruf, "GET", "/api/personen")).resolves.toEqual({
      ok: true,
      wert: [],
    });
    expect(anfragen[0]?.init).toEqual({ method: "GET" });
  });

  it("meldet einen nicht erreichbaren Server verständlich", async () => {
    const abruf: Abruf = () => Promise.reject(new TypeError("fetch failed"));

    await expect(rufeApi(abruf, "GET", "/api/personen")).resolves.toEqual({
      ok: false,
      fehler: { code: "unerwarteter-fehler", meldung: SERVER_NICHT_ERREICHBAR },
    });
  });

  it.each([
    ["kein JSON", () => new Response("<html>Fehler</html>", { status: 502 })],
    ["kein Ergebnis", () => Response.json({ daten: 1 }, { status: 502 })],
    [
      "einen Fehler ohne Meldung",
      () =>
        Response.json({ ok: false, fehler: { code: "x" } }, { status: 502 }),
    ],
  ])(
    "meldet eine Antwort ohne Ergebnis (%s) mit ihrem Status",
    async (_, antwort) => {
      const { abruf } = abrufMit(antwort);

      await expect(rufeApi(abruf, "GET", "/api/personen")).resolves.toEqual({
        ok: false,
        fehler: {
          code: "unerwarteter-fehler",
          meldung:
            "Der Server hat unerwartet geantwortet (Status 502). Bitte es erneut versuchen.",
        },
      });
    },
  );
});
