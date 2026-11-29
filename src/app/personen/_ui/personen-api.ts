/**
 * Die API-Routen der Personenverwaltung für die Oberfläche (README, „API“).
 * Jeder Aufruf liefert das Ergebnis des Anwendungsfalls aus
 * `src/application/personen.ts` oder einen unerwarteten Fehler.
 */

import type { Anwendungsfehler } from "@/application/anwendungsfall";
import type {
  GespeichertePerson,
  LoeschenBlockiert,
} from "@/application/personen";
import type { BeziehungenEinerPerson } from "@/domain/beziehungen-einer-person";
import type { Person } from "@/domain/person";

import { type Abruf, browserAbruf, rufeApi } from "../../_ui/api-client";

/** Angaben einer Person, wie das Formular sie sendet; geprüft wird in der Application-Schicht. */
export type Personenangaben = Readonly<Record<string, unknown>>;

export function erstellePersonenApi(abruf: Abruf = browserAbruf) {
  const zurPerson = (id: string, zusatz = "") =>
    `/api/personen/${encodeURIComponent(id)}${zusatz}`;

  return {
    /** Personen zum Suchbegriff; ein leerer Begriff liefert alle, auch archivierte. */
    suche: (suchbegriff: string) =>
      rufeApi<Person[], Anwendungsfehler>(
        abruf,
        "GET",
        suchbegriff === ""
          ? "/api/personen"
          : `/api/personen?${new URLSearchParams({ suche: suchbegriff })}`,
      ),
    finde: (id: string) =>
      rufeApi<Person, Anwendungsfehler>(abruf, "GET", zurPerson(id)),
    legeAn: (angaben: Personenangaben) =>
      rufeApi<GespeichertePerson, Anwendungsfehler>(
        abruf,
        "POST",
        "/api/personen",
        angaben,
      ),
    /** Ändert nur die angegebenen Angaben (Teiländerung). */
    bearbeite: (id: string, aenderung: Personenangaben) =>
      rufeApi<GespeichertePerson, Anwendungsfehler>(
        abruf,
        "PATCH",
        zurPerson(id),
        aenderung,
      ),
    archiviere: (id: string) =>
      rufeApi<Person, Anwendungsfehler>(
        abruf,
        "POST",
        zurPerson(id, "/archivieren"),
      ),
    stelleWiederHer: (id: string) =>
      rufeApi<Person, Anwendungsfehler>(
        abruf,
        "POST",
        zurPerson(id, "/wiederherstellen"),
      ),
    /** Löscht eine Person ohne Verweise; sonst nennt der Fehler die Verweise. */
    loesche: (id: string) =>
      rufeApi<Person, Anwendungsfehler | LoeschenBlockiert>(
        abruf,
        "DELETE",
        zurPerson(id),
      ),
    /**
     * Eltern, Kinder und Partnerschaften der Person samt Lebensereignissen
     * und den übrigen beteiligten Personen, geordnet für die Anzeige.
     */
    beziehungen: (id: string) =>
      rufeApi<BeziehungenEinerPerson, Anwendungsfehler>(
        abruf,
        "GET",
        zurPerson(id, "/beziehungen"),
      ),
  };
}

export type PersonenApi = ReturnType<typeof erstellePersonenApi>;

/** Die API für die Seiten im Browser. */
export const personenApi = erstellePersonenApi();
