/**
 * Bausteine der API-Routen: Anfragen lesen und Ergebnisse als HTTP-Antworten
 * liefern.
 *
 * Grundlage: docs/ARCHITECTURE.md, „Anwendungsfälle“ (die API-Routen geben die
 * Ergebnisse der Anwendungsfälle unverändert weiter).
 *
 * - Der Inhalt einer Antwort ist das Ergebnis des Anwendungsfalls als JSON:
 *   `{ "ok": true, "wert": … }` oder `{ "ok": false, "fehler": … }`. Der
 *   HTTP-Status folgt aus dem Fehlercode (`HTTP_STATUS`).
 * - Ein unerwarteter Fehler ergibt Status 500 mit dem Code
 *   „unerwarteter-fehler“ und einer verständlichen Meldung.
 * - Fehlendes oder ungültiges JSON und nicht vorgesehene Suchparameter ergeben
 *   „ungueltige-eingabe“: Unbekannte Angaben werden abgelehnt statt still
 *   übergangen, wie bei den Domain-Schemas.
 * - Antworten enthalten Personendaten und werden nicht zwischengespeichert
 *   (`Cache-Control: no-store`).
 */

import { z } from "zod";

import {
  erfolg,
  type Ergebnis,
  pruefeEingabe,
  type UngueltigeEingabe,
  ungueltigeEingabe,
} from "@/application/anwendungsfall";

/** HTTP-Status zu den Fehlercodes der Anwendungsfälle. */
export const HTTP_STATUS = {
  "ungueltige-eingabe": 400,
  "nicht-gefunden": 404,
  "verweise-bestehen": 409,
  "bestaetigung-erforderlich": 409,
  archiviert: 409,
  "regel-verletzt": 422,
} as const;

export type Fehlercode = keyof typeof HTTP_STATUS;

const KEIN_ZWISCHENSPEICHER = { "Cache-Control": "no-store" } as const;

const EINLEITUNG = "Die Anfrage kann nicht verarbeitet werden.";

/**
 * Das Ergebnis eines Anwendungsfalls als Antwort. `erfolgsstatus` ist etwa
 * 201 nach dem Anlegen.
 */
export function ergebnisAntwort(
  ergebnis: Ergebnis<unknown, { readonly code: Fehlercode }>,
  erfolgsstatus = 200,
): Response {
  return Response.json(ergebnis, {
    status: ergebnis.ok ? erfolgsstatus : HTTP_STATUS[ergebnis.fehler.code],
    headers: KEIN_ZWISCHENSPEICHER,
  });
}

/** Die Antwort auf einen unerwarteten Fehler. */
export function unerwarteterFehlerAntwort(meldung: string): Response {
  return Response.json(
    { ok: false, fehler: { code: "unerwarteter-fehler", meldung } },
    { status: 500, headers: KEIN_ZWISCHENSPEICHER },
  );
}

/** Ein Text zum Herunterladen als Datei mit dem angegebenen Namen. */
export function dateiAntwort(
  inhalt: string,
  dateiname: string,
  typ: string,
): Response {
  return new Response(inhalt, {
    status: 200,
    headers: {
      ...KEIN_ZWISCHENSPEICHER,
      "Content-Type": typ,
      "Content-Disposition": `attachment; filename="${dateiname}"`,
    },
  });
}

/**
 * Der Inhalt der Anfrage als JSON-Wert. Fehlt er, ist das nur bei
 * `optional` erlaubt (Ergebnis `undefined`); ungültiges JSON ergibt immer
 * „ungueltige-eingabe“.
 */
export async function leseJson(
  request: Request,
  { optional = false }: { readonly optional?: boolean } = {},
): Promise<Ergebnis<unknown, UngueltigeEingabe>> {
  const text = await request.text();
  if (text.trim() === "") {
    return optional
      ? erfolg(undefined)
      : ungueltigeEingabe(EINLEITUNG, [
          {
            feld: "",
            meldung: "Die Anfrage enthält keine Angaben; erwartet wird JSON.",
          },
        ]);
  }
  try {
    return erfolg(JSON.parse(text) as unknown);
  } catch {
    return ungueltigeEingabe(EINLEITUNG, [
      { feld: "", meldung: "Der Inhalt der Anfrage ist kein gültiges JSON." },
    ]);
  }
}

/** Schema für Suchparameter: Nur die angegebenen sind erlaubt. */
export function suchparameter<Form extends z.ZodRawShape>(form: Form) {
  return z.strictObject(form, {
    error: (issue) =>
      issue.code === "unrecognized_keys"
        ? `Nicht vorgesehene Suchparameter: ${issue.keys.join(", ")}.`
        : "Die Suchparameter sind ungültig.",
  });
}

/** Für Routen, die keine Suchparameter vorsehen. */
export const KEINE_SUCHPARAMETER = suchparameter({});

/** Prüft die Suchparameter der Anfrage mit dem Schema. */
export function pruefeSuchparameter<S extends z.ZodType>(
  request: Request,
  schema: S,
): Ergebnis<z.output<S>, UngueltigeEingabe> {
  const parameter = Object.fromEntries(new URL(request.url).searchParams);
  return pruefeEingabe(schema, parameter, { einleitung: EINLEITUNG });
}
