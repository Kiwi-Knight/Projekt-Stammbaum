/**
 * Das Formular für die Angaben einer Person: Eingabetexte und die Angaben,
 * die an die API gehen.
 *
 * Grundlage: docs/UI_SPEC.md („Umgang mit Personen- und Beziehungsdaten“) und
 * docs/ARCHITECTURE.md („Anwendungsfälle“).
 *
 * - Jede Eingabe ist ein Text. Ein Datum liest `parseTeildatum` aus der
 *   Domain, mit genau der eingegebenen Genauigkeit: Aus „1920“ wird nie ein
 *   Tagesdatum. Ein leeres Datumsfeld bedeutet „unbekannt“.
 * - Texte gehen unverändert an die API; Leerraum am Rand und „leer heißt nicht
 *   erfasst“ regeln die Domain-Schemas, Notizen bleiben Zeichen für Zeichen.
 * - Beim Bearbeiten gehen nur die geänderten Angaben an die API
 *   (Teiländerung). Unberührte Angaben bleiben so genau, wie sie gespeichert
 *   sind.
 * - Meldungen der Anwendungsfälle werden über ihren Feldpfad (z. B.
 *   „geburtsdatum.tag“) den Feldern zugeordnet.
 */

import type { Eingabefehler } from "@/application/anwendungsfall";
import {
  LEBEND_STATUS,
  LEBEND_STATUS_STANDARD,
  type Person,
} from "@/domain/person";
import {
  formatiereTeildatum,
  parseTeildatum,
  type Teildatum,
} from "@/domain/teildatum";

import { PRAEZISION_TEXT } from "../../_ui/darstellung";

/** Die Angaben einer Person, die das Formular bearbeitet. */
export type Feldname = Exclude<keyof Person, "id" | "archiviert">;

export type Feldart = "text" | "datum" | "auswahl" | "notiz";

export interface Feld {
  readonly bezeichnung: string;
  readonly art: Feldart;
  /** Die erlaubten Werte einer Auswahl, aus der Domain. */
  readonly optionen?: readonly string[];
}

/** Alle Felder; die Bezeichnungen entsprechen denen in den Meldungen der Domain. */
export const FELDER: Readonly<Record<Feldname, Feld>> = {
  vorname: { bezeichnung: "Vorname", art: "text" },
  nachname: { bezeichnung: "Nachname", art: "text" },
  geburtsname: { bezeichnung: "Geburtsname", art: "text" },
  geschlecht: { bezeichnung: "Geschlecht", art: "text" },
  lebend: {
    bezeichnung: "Lebend-Kennzeichen",
    art: "auswahl",
    optionen: LEBEND_STATUS,
  },
  beruf: { bezeichnung: "Beruf", art: "text" },
  geburtsdatum: { bezeichnung: "Geburtsdatum", art: "datum" },
  geburtsort: { bezeichnung: "Geburtsort", art: "text" },
  sterbedatum: { bezeichnung: "Sterbedatum", art: "datum" },
  sterbeort: { bezeichnung: "Sterbeort", art: "text" },
  begraebnisort: { bezeichnung: "Begräbnisort", art: "text" },
  notizen: { bezeichnung: "Notizen", art: "notiz" },
};

export const FELDNAMEN = Object.keys(FELDER) as readonly Feldname[];

/** Gliederung des Formulars; jedes Feld steht in genau einer Gruppe. */
export const FELDGRUPPEN: readonly {
  readonly titel: string;
  readonly felder: readonly Feldname[];
}[] = [
  { titel: "Name", felder: ["vorname", "nachname", "geburtsname"] },
  { titel: "Zur Person", felder: ["geschlecht", "lebend", "beruf"] },
  { titel: "Geburt", felder: ["geburtsdatum", "geburtsort"] },
  {
    titel: "Tod und Begräbnis",
    felder: ["sterbedatum", "sterbeort", "begraebnisort"],
  },
  { titel: "Notizen", felder: ["notizen"] },
];

/** Die Eingaben des Formulars, je Feld ein Text. */
export type Formularwerte = Readonly<Record<Feldname, string>>;

/** Meldungen je Feld. */
export type Feldfehler = Readonly<Partial<Record<Feldname, string>>>;

export interface Formularfehler {
  readonly felder: Feldfehler;
  /** Meldung für das Formular als Ganzes. */
  readonly allgemein?: string;
}

/** Das Formular einer neuen Person: alles leer, Lebend-Kennzeichen „unbekannt“. */
export function leereFormularwerte(): Formularwerte {
  return {
    vorname: "",
    nachname: "",
    geburtsname: "",
    geschlecht: "",
    lebend: LEBEND_STATUS_STANDARD,
    beruf: "",
    geburtsdatum: "",
    geburtsort: "",
    sterbedatum: "",
    sterbeort: "",
    begraebnisort: "",
    notizen: "",
  };
}

/** Die gespeicherten Angaben einer Person als Eingaben. */
export function formularwerteAus(person: Person): Formularwerte {
  return {
    vorname: person.vorname ?? "",
    nachname: person.nachname ?? "",
    geburtsname: person.geburtsname ?? "",
    geschlecht: person.geschlecht ?? "",
    lebend: person.lebend,
    beruf: person.beruf ?? "",
    geburtsdatum: datumAlsEingabe(person.geburtsdatum),
    geburtsort: person.geburtsort ?? "",
    sterbedatum: datumAlsEingabe(person.sterbedatum),
    sterbeort: person.sterbeort ?? "",
    begraebnisort: person.begraebnisort ?? "",
    notizen: person.notizen ?? "",
  };
}

/** Ein unbekanntes Datum ist ein leeres Feld, sonst steht es mit seiner Genauigkeit da. */
function datumAlsEingabe(datum: Teildatum): string {
  return datum.praezision === "unbekannt" ? "" : formatiereTeildatum(datum);
}

/** Die Felder, deren Eingabe sich gegenüber `anfang` geändert hat. */
export function geaenderteFelder(
  anfang: Formularwerte,
  werte: Formularwerte,
): Feldname[] {
  return FELDNAMEN.filter((name) => anfang[name] !== werte[name]);
}

export type Angabenpruefung =
  | { readonly ok: true; readonly angaben: Readonly<Record<string, unknown>> }
  | { readonly ok: false; readonly fehler: Feldfehler };

/**
 * Die Angaben der genannten Felder für die API. Ein Datum, das sich nicht
 * lesen lässt, ergibt die Meldung der Domain an seinem Feld.
 */
export function angabenAus(
  werte: Formularwerte,
  felder: readonly Feldname[],
): Angabenpruefung {
  const angaben: Record<string, unknown> = {};
  const fehler: Partial<Record<Feldname, string>> = {};
  for (const name of felder) {
    if (FELDER[name].art === "datum") {
      const datum = parseTeildatum(werte[name]);
      if (datum.ok) {
        angaben[name] = datum.wert;
      } else {
        fehler[name] = datum.fehler.meldung;
      }
    } else {
      angaben[name] = werte[name];
    }
  }
  return Object.keys(fehler).length === 0
    ? { ok: true, angaben }
    : { ok: false, fehler };
}

/**
 * Wie ein Datum gespeichert würde, etwa „Wird gespeichert als „Juni 1920“
 * (nur Monat und Jahr).“; bei leerer oder unlesbarer Eingabe nichts.
 */
export function datumsvorschau(eingabe: string): string | undefined {
  if (eingabe.trim() === "") {
    return undefined;
  }
  const datum = parseTeildatum(eingabe);
  return datum.ok
    ? `Wird gespeichert als „${formatiereTeildatum(datum.wert)}“ (${PRAEZISION_TEXT[datum.wert.praezision]}).`
    : undefined;
}

/** Die Meldung zu einem Datumsfeld, sofern sich die Eingabe nicht lesen lässt. */
export function datumsfehler(eingabe: string): string | undefined {
  const datum = parseTeildatum(eingabe);
  return datum.ok ? undefined : datum.fehler.meldung;
}

function istFeldname(name: string | undefined): name is Feldname {
  return name !== undefined && Object.hasOwn(FELDER, name);
}

/**
 * Ein Fehler der API für das Formular: Bei ungültigen Angaben stehen die
 * Meldungen an ihren Feldern, alle übrigen Fehler als Meldung für das
 * Formular.
 */
export function formularfehlerAus(fehler: {
  readonly code: string;
  readonly meldung: string;
  readonly eingabefehler?: readonly Eingabefehler[];
}): Formularfehler {
  if (fehler.code !== "ungueltige-eingabe" || !fehler.eingabefehler) {
    return { felder: {}, allgemein: fehler.meldung };
  }
  const felder: Partial<Record<Feldname, string>> = {};
  const uebrige: string[] = [];
  for (const { feld, meldung } of fehler.eingabefehler) {
    const name = feld.split(".")[0];
    if (istFeldname(name)) {
      const bisher = felder[name];
      felder[name] = bisher === undefined ? meldung : `${bisher} ${meldung}`;
    } else {
      uebrige.push(meldung);
    }
  }
  return {
    felder,
    allgemein:
      Object.keys(felder).length === 0
        ? fehler.meldung
        : ["Bitte die markierten Angaben prüfen.", ...uebrige].join(" "),
  };
}
