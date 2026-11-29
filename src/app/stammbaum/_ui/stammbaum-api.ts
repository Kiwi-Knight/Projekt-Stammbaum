/**
 * Die API-Route der Stammbaumansichten für die Oberfläche (README, „API“).
 * Der Aufruf liefert das Ergebnis des Anwendungsfalls aus
 * `src/application/stammbaum.ts` oder einen unerwarteten Fehler.
 */

import type { Anwendungsfehler } from "@/application/anwendungsfall";
import type { MitteArchiviert } from "@/application/stammbaum";
import type { Sanduhr } from "@/domain/sanduhr";

import { type Abruf, browserAbruf, rufeApi } from "../../_ui/api-client";

export function erstelleStammbaumApi(abruf: Abruf = browserAbruf) {
  return {
    /** Die Sanduhr um eine Person; für eine archivierte Person der Fehler „archiviert“. */
    sanduhr: (id: string) =>
      rufeApi<Sanduhr, Anwendungsfehler | MitteArchiviert>(
        abruf,
        "GET",
        `/api/personen/${encodeURIComponent(id)}/sanduhr`,
      ),
  };
}

export type StammbaumApi = ReturnType<typeof erstelleStammbaumApi>;

export const stammbaumApi = erstelleStammbaumApi();
