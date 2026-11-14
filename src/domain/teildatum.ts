/**
 * Teildatum – Wertobjekt für Datumsangaben mit der tatsächlich bekannten
 * Genauigkeit.
 *
 * Fachliche Grundlage: docs/DOMAIN_MODEL.md, Kapitel „Datumsangaben und
 * historische Unsicherheit“.
 *
 * - Genau vier Präzisionsstufen: exakter Tag, Monat und Jahr, nur Jahr,
 *   unbekannt.
 * - Es wird nie Genauigkeit erfunden: Aus „1920“ wird weder beim Parsen noch
 *   beim Formatieren, Vergleichen oder Sortieren ein Tagesdatum. Das Modul
 *   verwendet deshalb bewusst keine `Date`-Objekte.
 * - Erweiterbarkeit: Ein Teildatum ist ein Objekt mit dem Diskriminator
 *   `praezision`. Ein späterer Qualifizierer (ca./vor/nach/zwischen) kann als
 *   zusätzliches, optionales Feld ergänzt werden; bestehende Werte bleiben
 *   unverändert gültig (keine Migration). Vergleich und Sortierung arbeiten
 *   intern mit der Spanne vom frühest- bis zum spätestmöglichen Tag; ein
 *   Qualifizierer müsste später nur diese Spanne anpassen.
 *
 * Werte von außen (API, Import, Formulare) werden über `teildatumSchema` oder
 * `parseTeildatum` geprüft. Die übrigen Funktionen setzen gültige Werte voraus.
 */

import { z } from "zod";

export type Teildatum =
  | {
      readonly praezision: "tag";
      readonly jahr: number;
      readonly monat: number;
      readonly tag: number;
    }
  | {
      readonly praezision: "monat";
      readonly jahr: number;
      readonly monat: number;
    }
  | { readonly praezision: "jahr"; readonly jahr: number }
  | { readonly praezision: "unbekannt" };

export type TeildatumPraezision = Teildatum["praezision"];

/**
 * Wertebereich für Jahre; im MVP werden Jahre immer vierstellig eingegeben und
 * angezeigt. Eine fachliche Plausibilitätsprüfung (z. B. Daten in der Zukunft)
 * gibt es im MVP nicht (docs/DOMAIN_MODEL.md, „Datumsangaben und historische
 * Unsicherheit“).
 */
export const TEILDATUM_JAHR_MIN = 1;
export const TEILDATUM_JAHR_MAX = 9999;

export type TeildatumFehlerCode = "format" | "jahr" | "monat" | "tag";

export interface TeildatumFehler {
  readonly code: TeildatumFehlerCode;
  /** Für Benutzer verständliche Meldung. */
  readonly meldung: string;
}

export type TeildatumErgebnis =
  | { readonly ok: true; readonly wert: Teildatum }
  | { readonly ok: false; readonly fehler: TeildatumFehler };

/** Ergebnis eines zeitlichen Vergleichs aus Sicht der ersten Angabe. */
export type Zeitvergleich = "vorher" | "gleich" | "nachher" | "unbestimmt";

export interface NachTeildatumSortiert<T> {
  /** Einträge mit bekanntem Datum, stabil nach frühestmöglichem Tag sortiert. */
  readonly datiert: T[];
  /**
   * Einträge mit unbekanntem Datum in Eingabereihenfolge. Für sie gibt es
   * keinen frühestmöglichen Zeitpunkt. In der Anzeige stehen sie nach allen
   * datierten Einträgen (`ordneNachTeildatum`).
   */
  readonly undatiert: T[];
}

// ---------------------------------------------------------------------------
// Kalender und Darstellung
// ---------------------------------------------------------------------------

const MONATSNAMEN = [
  "Januar",
  "Februar",
  "März",
  "April",
  "Mai",
  "Juni",
  "Juli",
  "August",
  "September",
  "Oktober",
  "November",
  "Dezember",
] as const;

function istSchaltjahr(jahr: number): boolean {
  return (jahr % 4 === 0 && jahr % 100 !== 0) || jahr % 400 === 0;
}

/** Tage eines Monats im gregorianischen Kalender. */
function tageImMonat(jahr: number, monat: number): number {
  if (monat === 2) {
    return istSchaltjahr(jahr) ? 29 : 28;
  }
  return monat === 4 || monat === 6 || monat === 9 || monat === 11 ? 30 : 31;
}

function monatsname(monat: number): string {
  return MONATSNAMEN[monat - 1] ?? `Monat ${monat}`;
}

function monatAusName(name: string): number | undefined {
  const gesucht = name.toLowerCase();
  const index = MONATSNAMEN.findIndex((n) => n.toLowerCase() === gesucht);
  return index === -1 ? undefined : index + 1;
}

/** Jahre werden vierstellig dargestellt, damit Formatieren und Parsen zusammenpassen. */
function jahrText(jahr: number): string {
  return String(jahr).padStart(4, "0");
}

// ---------------------------------------------------------------------------
// Prüfung
// ---------------------------------------------------------------------------

const MELDUNG_JAHR = `Das Jahr muss eine ganze Zahl zwischen ${TEILDATUM_JAHR_MIN} und ${TEILDATUM_JAHR_MAX} sein.`;
const MELDUNG_MONAT = "Der Monat muss eine ganze Zahl zwischen 1 und 12 sein.";
const MELDUNG_TAG = "Der Tag muss eine ganze Zahl zwischen 1 und 31 sein.";
const MELDUNG_PRAEZISION =
  "Ungültiges Teildatum: erwartet wird ein Objekt mit „praezision“ = „tag“, „monat“, „jahr“ oder „unbekannt“.";

function istGanzzahlZwischen(wert: number, min: number, max: number): boolean {
  return Number.isInteger(wert) && wert >= min && wert <= max;
}

/** Liefert den ersten fachlichen Fehler eines Teildatums oder `undefined`. */
function pruefeTeildatum(datum: Teildatum): TeildatumFehler | undefined {
  if (datum.praezision === "unbekannt") {
    return undefined;
  }
  if (
    !istGanzzahlZwischen(datum.jahr, TEILDATUM_JAHR_MIN, TEILDATUM_JAHR_MAX)
  ) {
    return { code: "jahr", meldung: MELDUNG_JAHR };
  }
  if (datum.praezision === "jahr") {
    return undefined;
  }
  if (!istGanzzahlZwischen(datum.monat, 1, 12)) {
    return { code: "monat", meldung: MELDUNG_MONAT };
  }
  if (datum.praezision === "monat") {
    return undefined;
  }
  const letzterTag = tageImMonat(datum.jahr, datum.monat);
  if (!istGanzzahlZwischen(datum.tag, 1, letzterTag)) {
    return {
      code: "tag",
      meldung: `Der Tag muss im ${monatsname(datum.monat)} ${jahrText(datum.jahr)} zwischen 1 und ${letzterTag} liegen.`,
    };
  }
  return undefined;
}

function alsErgebnis(wert: Teildatum): TeildatumErgebnis {
  const fehler = pruefeTeildatum(wert);
  return fehler ? { ok: false, fehler } : { ok: true, wert };
}

// ---------------------------------------------------------------------------
// Zod-Schema
// ---------------------------------------------------------------------------

function meldungFuerObjekt(issue: z.core.$ZodRawIssue): string | undefined {
  return issue.code === "unrecognized_keys"
    ? `Für diese Präzision nicht zulässige Angabe(n): ${issue.keys.join(", ")}.`
    : undefined;
}

function zahl(meldung: string) {
  return z.number({ error: meldung });
}

/**
 * Schema für Teildaten an Systemgrenzen (API, Import, Speicherung).
 * Unbekannte Felder werden abgelehnt statt verworfen, damit keine Angabe
 * stillschweigend verloren geht.
 */
export const teildatumSchema = z
  .discriminatedUnion(
    "praezision",
    [
      z.strictObject(
        {
          praezision: z.literal("tag"),
          jahr: zahl(MELDUNG_JAHR),
          monat: zahl(MELDUNG_MONAT),
          tag: zahl(MELDUNG_TAG),
        },
        { error: meldungFuerObjekt },
      ),
      z.strictObject(
        {
          praezision: z.literal("monat"),
          jahr: zahl(MELDUNG_JAHR),
          monat: zahl(MELDUNG_MONAT),
        },
        { error: meldungFuerObjekt },
      ),
      z.strictObject(
        { praezision: z.literal("jahr"), jahr: zahl(MELDUNG_JAHR) },
        { error: meldungFuerObjekt },
      ),
      z.strictObject(
        { praezision: z.literal("unbekannt") },
        { error: meldungFuerObjekt },
      ),
    ],
    { error: MELDUNG_PRAEZISION },
  )
  .superRefine((datum, ctx) => {
    const fehler = pruefeTeildatum(datum);
    if (fehler) {
      ctx.addIssue({
        code: "custom",
        message: fehler.meldung,
        path: [fehler.code],
        input: datum,
      });
    }
  }) satisfies z.ZodType<Teildatum>;

// ---------------------------------------------------------------------------
// Parsen und Formatieren
// ---------------------------------------------------------------------------

const MUSTER_JAHR = /^(\d{4})$/;
const MUSTER_MONAT_ZAHL = /^(\d{1,2})\.(\d{4})$/;
const MUSTER_TAG_ZAHL = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/;
const MUSTER_MONAT_NAME = /^(\p{L}+) (\d{4})$/u;
const MUSTER_TAG_NAME = /^(\d{1,2})\. ?(\p{L}+) (\d{4})$/u;

function unbekannterMonatsname(name: string): TeildatumErgebnis {
  return {
    ok: false,
    fehler: {
      code: "monat",
      meldung: `„${name}“ ist kein bekannter Monatsname. Bitte den Monat ausschreiben (z. B. „Juni“) oder als Zahl angeben.`,
    },
  };
}

/**
 * Liest eine Datumseingabe mit genau der angegebenen Genauigkeit.
 *
 * Erlaubt: „12.06.1920“, „06.1920“, „1920“, „12. Juni 1920“, „Juni 1920“ sowie
 * „unbekannt“ oder eine leere Eingabe. Jahre sind immer vierstellig, damit
 * zweistellige Jahreszahlen nicht stillschweigend fehlgedeutet werden.
 */
export function parseTeildatum(eingabe: string): TeildatumErgebnis {
  const text = eingabe.trim().replace(/\s+/g, " ");

  if (text === "" || text.toLowerCase() === "unbekannt") {
    return { ok: true, wert: { praezision: "unbekannt" } };
  }

  let treffer = MUSTER_JAHR.exec(text);
  if (treffer) {
    return alsErgebnis({ praezision: "jahr", jahr: Number(treffer[1]) });
  }

  treffer = MUSTER_MONAT_ZAHL.exec(text);
  if (treffer) {
    return alsErgebnis({
      praezision: "monat",
      jahr: Number(treffer[2]),
      monat: Number(treffer[1]),
    });
  }

  treffer = MUSTER_TAG_ZAHL.exec(text);
  if (treffer) {
    return alsErgebnis({
      praezision: "tag",
      jahr: Number(treffer[3]),
      monat: Number(treffer[2]),
      tag: Number(treffer[1]),
    });
  }

  treffer = MUSTER_MONAT_NAME.exec(text);
  if (treffer) {
    const name = treffer[1] ?? "";
    const monat = monatAusName(name);
    return monat === undefined
      ? unbekannterMonatsname(name)
      : alsErgebnis({ praezision: "monat", jahr: Number(treffer[2]), monat });
  }

  treffer = MUSTER_TAG_NAME.exec(text);
  if (treffer) {
    const name = treffer[2] ?? "";
    const monat = monatAusName(name);
    return monat === undefined
      ? unbekannterMonatsname(name)
      : alsErgebnis({
          praezision: "tag",
          jahr: Number(treffer[3]),
          monat,
          tag: Number(treffer[1]),
        });
  }

  return {
    ok: false,
    fehler: {
      code: "format",
      meldung:
        `„${text}“ ist kein gültiges Datum. Möglich sind z. B. „12.06.1920“, „06.1920“, „1920“, ` +
        "„12. Juni 1920“, „Juni 1920“ oder „unbekannt“ (Jahr immer vierstellig).",
    },
  };
}

/**
 * Anzeige mit genau der bekannten Genauigkeit, z. B. „1920“, „Juni 1920“,
 * „12. Juni 1920“ oder „unbekannt“. Die Ausgabe ist mit `parseTeildatum`
 * wieder einlesbar.
 */
export function formatiereTeildatum(datum: Teildatum): string {
  switch (datum.praezision) {
    case "tag":
      return `${datum.tag}. ${monatsname(datum.monat)} ${jahrText(datum.jahr)}`;
    case "monat":
      return `${monatsname(datum.monat)} ${jahrText(datum.jahr)}`;
    case "jahr":
      return jahrText(datum.jahr);
    case "unbekannt":
      return "unbekannt";
  }
}

// ---------------------------------------------------------------------------
// Vergleichen und Sortieren
// ---------------------------------------------------------------------------

/**
 * Ordnungsschlüssel JJJJMMTT. Er dient nur dem Vergleichen und wird nie als
 * Datum ausgegeben oder gespeichert.
 */
function ordnungsschluessel(jahr: number, monat: number, tag: number): number {
  return jahr * 10_000 + monat * 100 + tag;
}

interface Spanne {
  readonly fruehestens: number;
  readonly spaetestens: number;
}

/** Frühest- und spätestmöglicher Tag einer Angabe; kein Mittelwert. */
function spanne(datum: Teildatum): Spanne {
  switch (datum.praezision) {
    case "tag": {
      const tag = ordnungsschluessel(datum.jahr, datum.monat, datum.tag);
      return { fruehestens: tag, spaetestens: tag };
    }
    case "monat":
      return {
        fruehestens: ordnungsschluessel(datum.jahr, datum.monat, 1),
        spaetestens: ordnungsschluessel(
          datum.jahr,
          datum.monat,
          tageImMonat(datum.jahr, datum.monat),
        ),
      };
    case "jahr":
      return {
        fruehestens: ordnungsschluessel(datum.jahr, 1, 1),
        spaetestens: ordnungsschluessel(datum.jahr, 12, 31),
      };
    case "unbekannt":
      return {
        fruehestens: Number.NEGATIVE_INFINITY,
        spaetestens: Number.POSITIVE_INFINITY,
      };
  }
}

/**
 * Zeitlicher Vergleich ohne erfundene Ordnung: „vorher“ bzw. „nachher“ nur,
 * wenn sich die möglichen Zeiträume nicht überlappen; „gleich“ nur für
 * denselben exakten Tag. Überlappende oder unbekannte Angaben ergeben
 * „unbestimmt“.
 */
export function vergleicheTeildaten(a: Teildatum, b: Teildatum): Zeitvergleich {
  const spanneA = spanne(a);
  const spanneB = spanne(b);

  if (spanneA.spaetestens < spanneB.fruehestens) {
    return "vorher";
  }
  if (spanneA.fruehestens > spanneB.spaetestens) {
    return "nachher";
  }
  const beideEinTag =
    spanneA.fruehestens === spanneA.spaetestens &&
    spanneB.fruehestens === spanneB.spaetestens;
  if (beideEinTag && spanneA.fruehestens === spanneB.fruehestens) {
    return "gleich";
  }
  return "unbestimmt";
}

/**
 * Sortiert stabil nach dem frühestmöglichen Tag der jeweiligen Angabe. Bei
 * gleichem frühestmöglichem Tag bleibt die Eingabereihenfolge erhalten; es
 * wird kein Mittelwert gebildet. Einträge mit unbekanntem Datum werden
 * getrennt zurückgegeben (siehe `NachTeildatumSortiert.undatiert`); die
 * Reihenfolge für die Anzeige liefert `ordneNachTeildatum`.
 */
export function sortiereNachTeildatum<T>(
  eintraege: readonly T[],
  datumVon: (eintrag: T) => Teildatum,
): NachTeildatumSortiert<T> {
  const datiert: { eintrag: T; fruehestens: number; index: number }[] = [];
  const undatiert: T[] = [];

  eintraege.forEach((eintrag, index) => {
    const datum = datumVon(eintrag);
    if (datum.praezision === "unbekannt") {
      undatiert.push(eintrag);
    } else {
      datiert.push({ eintrag, fruehestens: spanne(datum).fruehestens, index });
    }
  });

  datiert.sort((x, y) => x.fruehestens - y.fruehestens || x.index - y.index);
  return { datiert: datiert.map((x) => x.eintrag), undatiert };
}

/**
 * Reihenfolge für die Anzeige, einheitlich für beide Stammbaumansichten:
 * zuerst die datierten Einträge wie bei `sortiereNachTeildatum`, danach die
 * Einträge mit unbekanntem Datum in Eingabereihenfolge. Ihre Position am Ende
 * ist reine Darstellung und behauptet keine zeitliche Abfolge. Damit sie der
 * Erfassungsreihenfolge entspricht, übergibt der Aufrufer die Einträge in
 * dieser Reihenfolge.
 */
export function ordneNachTeildatum<T>(
  eintraege: readonly T[],
  datumVon: (eintrag: T) => Teildatum,
): T[] {
  const { datiert, undatiert } = sortiereNachTeildatum(eintraege, datumVon);
  return [...datiert, ...undatiert];
}
