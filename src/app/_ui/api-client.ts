/**
 * Zugriff der Oberfläche auf die API-Routen (docs/ARCHITECTURE.md,
 * „API-Routen“).
 *
 * - Jede Antwort der API ist das Ergebnis eines Anwendungsfalls als JSON; es
 *   wird unverändert zurückgegeben. Die Oberfläche prüft keine Fachregeln
 *   selbst, sie zeigt die Meldungen der Anwendungsfälle an.
 * - Ist der Server nicht erreichbar oder die Antwort kein solches Ergebnis,
 *   entsteht der Fehler „unerwarteter-fehler“ mit verständlicher Meldung, wie
 *   ihn die API bei unerwarteten Fehlern selbst liefert.
 */

import type { Ergebnis } from "@/application/anwendungsfall";

/** Ein Abruf wie `fetch`; Tests leiten ihn direkt an die Routen weiter. */
export type Abruf = (pfad: string, init: RequestInit) => Promise<Response>;

export interface UnerwarteterFehler {
  readonly code: "unerwarteter-fehler";
  readonly meldung: string;
}

/** Das Ergebnis eines API-Aufrufs: das des Anwendungsfalls oder ein unerwarteter Fehler. */
export type Antwort<T, F> = Ergebnis<T, F | UnerwarteterFehler>;

export type Methode = "GET" | "POST" | "PATCH" | "DELETE";

/** Der Abruf des Browsers. */
export const browserAbruf: Abruf = (pfad, init) => fetch(pfad, init);

export const SERVER_NICHT_ERREICHBAR =
  "Der Server ist nicht erreichbar. Bitte prüfen, ob die Anwendung noch läuft (npm run dev oder npm start), und es dann erneut versuchen.";

/** Ruft eine API-Route auf; ein Inhalt wird als JSON gesendet. */
export async function rufeApi<T, F>(
  abruf: Abruf,
  methode: Methode,
  pfad: string,
  inhalt?: unknown,
): Promise<Antwort<T, F>> {
  let antwort: Response;
  try {
    antwort = await abruf(pfad, {
      method: methode,
      ...(inhalt === undefined
        ? {}
        : {
            body: JSON.stringify(inhalt),
            headers: { "Content-Type": "application/json" },
          }),
    });
  } catch {
    return unerwartet(SERVER_NICHT_ERREICHBAR);
  }
  const ergebnis: unknown = await antwort.json().catch(() => undefined);
  return istErgebnis(ergebnis)
    ? (ergebnis as Antwort<T, F>)
    : unerwartet(
        `Der Server hat unerwartet geantwortet (Status ${antwort.status}). Bitte es erneut versuchen.`,
      );
}

function unerwartet(meldung: string): {
  readonly ok: false;
  readonly fehler: UnerwarteterFehler;
} {
  return { ok: false, fehler: { code: "unerwarteter-fehler", meldung } };
}

/** Hat der Inhalt die Form eines Ergebnisses? Mehr prüft die Oberfläche nicht. */
function istErgebnis(wert: unknown): boolean {
  if (typeof wert !== "object" || wert === null || !("ok" in wert)) {
    return false;
  }
  if (wert.ok === true) {
    return "wert" in wert;
  }
  if (wert.ok !== false || !("fehler" in wert)) {
    return false;
  }
  const { fehler } = wert;
  return (
    typeof fehler === "object" &&
    fehler !== null &&
    "code" in fehler &&
    typeof fehler.code === "string" &&
    "meldung" in fehler &&
    typeof fehler.meldung === "string"
  );
}
