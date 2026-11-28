/**
 * Beispielstammbaum für Entwicklung und Tests (`npm run db:seed`).
 *
 * Grundlage: docs/MVP.md („Bestätigter MVP-Umfang“: nicht reale,
 * deterministische Beispieldaten) und CLAUDE.md („Daten, Datenschutz und
 * Portabilität“).
 *
 * - Alle Personen, Namen und Orte sind erfunden; es sind Platzhalter wie
 *   „Mustermann“ oder „Beispieldorf“. Reale Personendaten gehören nicht
 *   hierher.
 * - Deterministisch: feste IDs (sie beginnen mit „5eed“), feste Angaben und
 *   eine feste Reihenfolge. Jeder Lauf in eine leere Datenbank ergibt
 *   denselben Bestand in derselben Erfassungsreihenfolge.
 * - Angelegt wird ausschließlich über die Anwendungsfälle, mit derselben
 *   Prüfung und denselben Warnungen wie bei jeder anderen Eingabe.
 * - Der Bestand enthält, was die Ansichten darstellen müssen: alle
 *   Datumspräzisionen und Lebend-Kennzeichen, alle Arten von
 *   Eltern-Kind-Beziehung, Partnerschaft und Lebensereignis, eine
 *   Wiederheirat desselben Paares (zwei Partnerschaften), eine Adoption in
 *   der Familie (ein Kind mit drei Elternbeziehungen, das über zwei Wege von
 *   denselben Großeltern abstammt) und eine archivierte Person mit
 *   Beziehungen.
 * - Idempotent und ganz oder gar nicht, in einer Transaktion: In eine leere
 *   Datenbank wird der Beispielstammbaum geschrieben. Ist er bereits
 *   vollständig vorhanden, ändert ein weiterer Lauf nichts. Enthält die
 *   Datenbank andere Daten oder den Beispielstammbaum nur teilweise, wird
 *   nichts geschrieben (Fehler „bestand-nicht-leer“), damit sich
 *   Beispieldaten nicht mit eigenen Angaben mischen.
 */

import type { z } from "zod";

import type { neueElternKindBeziehungSchema } from "@/domain/eltern-kind-beziehung";
import type { neuesLebensereignisSchema } from "@/domain/lebensereignis";
import type { neuePartnerschaftSchema } from "@/domain/partnerschaft";
import type { neuePersonSchema } from "@/domain/person";
import type { Warnung } from "@/domain/warnungen";

import {
  type Anwendungsumgebung,
  erfolg,
  type Ergebnis,
  fehlschlag,
} from "./anwendungsfall";
import { erstelleElternKindVerwaltung } from "./eltern-kind-beziehungen";
import { erstelleEreignisverwaltung } from "./lebensereignisse";
import { erstellePartnerschaftsverwaltung } from "./partnerschaften";
import { erstellePersonenverwaltung } from "./personen";
import type { Repositories } from "./repositories";

/** Ein Beispieldatensatz: feste ID und die Angaben für den Anwendungsfall. */
interface Beispiel<Angaben> {
  readonly id: string;
  readonly angaben: Angaben;
}

/**
 * Feste ID eines Beispieldatensatzes, z. B.
 * „5eed0000-0000-4000-8000-000000000101“. Die vorletzte Hunderterstelle
 * nennt die Art: 1 Person, 2 Eltern-Kind-Beziehung, 3 Partnerschaft,
 * 4 Lebensereignis.
 */
function beispielId(art: 1 | 2 | 3 | 4, nummer: number): string {
  return `5eed0000-0000-4000-8000-${String(art * 100 + nummer).padStart(12, "0")}`;
}

const P = {
  karl: beispielId(1, 1),
  erika: beispielId(1, 2),
  hans: beispielId(1, 3),
  liese: beispielId(1, 4),
  erich: beispielId(1, 5),
  otto: beispielId(1, 6),
  grete: beispielId(1, 7),
  juergen: beispielId(1, 8),
  paula: beispielId(1, 9),
  sabine: beispielId(1, 10),
  tim: beispielId(1, 11),
  fritz: beispielId(1, 12),
} as const;

const PA = {
  karlErika: beispielId(3, 1),
  hansGrete: beispielId(3, 2),
  hansGreteWiederheirat: beispielId(3, 3),
  juergenSabine: beispielId(3, 4),
  sabineFritz: beispielId(3, 5),
} as const;

/** Personen in Erfassungsreihenfolge. Fehlt „lebend“, gilt „unbekannt“. */
const PERSONEN: readonly Beispiel<z.input<typeof neuePersonSchema>>[] = [
  {
    id: P.karl,
    angaben: {
      vorname: "Karl",
      nachname: "Mustermann",
      geschlecht: "männlich",
      geburtsdatum: { praezision: "jahr", jahr: 1890 },
      geburtsort: "Musterstadt",
      sterbedatum: { praezision: "tag", jahr: 1961, monat: 3, tag: 14 },
      sterbeort: "Musterstadt",
      begraebnisort: "Musterstadt",
      beruf: "Schmied",
      lebend: "nein",
    },
  },
  {
    id: P.erika,
    angaben: {
      vorname: "Erika",
      nachname: "Mustermann",
      geburtsname: "Beispiel",
      geschlecht: "weiblich",
      geburtsdatum: { praezision: "monat", jahr: 1895, monat: 6 },
      geburtsort: "Beispieldorf",
      sterbedatum: { praezision: "jahr", jahr: 1970 },
      sterbeort: "Musterstadt",
      beruf: "Näherin",
      lebend: "nein",
    },
  },
  {
    id: P.hans,
    angaben: {
      vorname: "Hans",
      nachname: "Mustermann",
      geschlecht: "männlich",
      geburtsdatum: { praezision: "tag", jahr: 1921, monat: 11, tag: 2 },
      geburtsort: "Musterstadt",
      beruf: "Lehrer",
      notizen: "Sterbedatum und Sterbeort sind nicht überliefert.",
      lebend: "nein",
    },
  },
  {
    id: P.liese,
    angaben: {
      vorname: "Liese",
      nachname: "Mustermann",
      geschlecht: "weiblich",
      geburtsdatum: { praezision: "jahr", jahr: 1923 },
      geburtsort: "Musterstadt",
    },
  },
  {
    id: P.erich,
    angaben: {
      vorname: "Erich",
      nachname: "Mustermann",
      geschlecht: "männlich",
      geburtsdatum: { praezision: "jahr", jahr: 1926 },
      notizen:
        "Archiviert, weil die Angaben zu dieser Person nicht gesichert sind.",
    },
  },
  {
    id: P.otto,
    angaben: {
      vorname: "Otto",
      nachname: "Übung",
      notizen: "Außer dem Namen ist nichts überliefert.",
    },
  },
  {
    id: P.grete,
    angaben: {
      vorname: "Grete",
      nachname: "Mustermann",
      geburtsname: "Übung",
      geschlecht: "weiblich",
      geburtsdatum: { praezision: "jahr", jahr: 1925 },
      geburtsort: "Übungsheim",
      sterbedatum: { praezision: "monat", jahr: 2001, monat: 3 },
      sterbeort: "Musterstadt",
      begraebnisort: "Musterstadt",
      lebend: "nein",
    },
  },
  {
    id: P.juergen,
    angaben: {
      vorname: "Jürgen",
      nachname: "Mustermann",
      geschlecht: "männlich",
      geburtsdatum: { praezision: "monat", jahr: 1950, monat: 3 },
      geburtsort: "Musterstadt",
      beruf: "Tischler",
      lebend: "ja",
    },
  },
  {
    id: P.paula,
    angaben: {
      vorname: "Paula",
      nachname: "Mustermann",
      geschlecht: "weiblich",
      geburtsdatum: { praezision: "jahr", jahr: 1958 },
      geburtsort: "Beispieldorf",
      notizen: "Tochter von Liese, adoptiert von Hans und Grete.",
      lebend: "ja",
    },
  },
  {
    id: P.sabine,
    angaben: {
      vorname: "Sabine",
      nachname: "Beispiel",
      geschlecht: "weiblich",
      geburtsdatum: { praezision: "tag", jahr: 1952, monat: 8, tag: 5 },
      geburtsort: "Beispieldorf",
      beruf: "Ärztin",
      lebend: "ja",
    },
  },
  {
    id: P.tim,
    angaben: {
      vorname: "Tim",
      nachname: "Beispiel",
      geschlecht: "männlich",
      geburtsdatum: { praezision: "tag", jahr: 1980, monat: 7, tag: 12 },
      geburtsort: "Musterstadt",
      lebend: "ja",
    },
  },
  {
    id: P.fritz,
    angaben: {
      vorname: "Fritz",
      nachname: "Probe",
      geschlecht: "männlich",
      geburtsdatum: { praezision: "jahr", jahr: 1949 },
      lebend: "ja",
    },
  },
];

/** Eltern-Kind-Beziehungen in Erfassungsreihenfolge. */
const ELTERN_KIND_BEZIEHUNGEN: readonly Beispiel<
  z.input<typeof neueElternKindBeziehungSchema>
>[] = (
  [
    [P.karl, P.hans, "biologisch"],
    [P.erika, P.hans, "biologisch"],
    [P.karl, P.liese, "biologisch"],
    [P.erika, P.liese, "biologisch"],
    [P.karl, P.erich, "biologisch"],
    [P.erika, P.erich, "biologisch"],
    [P.otto, P.grete, "unbekannt"],
    [P.hans, P.juergen, "biologisch"],
    [P.grete, P.juergen, "biologisch"],
    [P.liese, P.paula, "biologisch"],
    [P.hans, P.paula, "adoptiert"],
    [P.grete, P.paula, "adoptiert"],
    [P.juergen, P.tim, "biologisch"],
    [P.sabine, P.tim, "biologisch"],
    [P.fritz, P.tim, "sozial"],
  ] as const
).map(([elternteilId, kindId, typ], index) => ({
  id: beispielId(2, index + 1),
  angaben: { elternteilId, kindId, typ },
}));

/** Partnerschaften in Erfassungsreihenfolge. Fehlt Art oder Status, gilt „unbekannt“. */
const PARTNERSCHAFTEN: readonly Beispiel<
  z.input<typeof neuePartnerschaftSchema>
>[] = [
  { id: PA.karlErika, angaben: { personIds: [P.karl, P.erika], art: "Ehe" } },
  {
    id: PA.hansGrete,
    angaben: {
      personIds: [P.hans, P.grete],
      art: "Ehe",
      status: "beendet",
    },
  },
  // Wiederheirat desselben Paares: eine zweite, eigene Partnerschaft.
  {
    id: PA.hansGreteWiederheirat,
    angaben: { personIds: [P.hans, P.grete], art: "Ehe" },
  },
  {
    id: PA.juergenSabine,
    angaben: {
      personIds: [P.juergen, P.sabine],
      art: "Partnerschaft",
      status: "beendet",
    },
  },
  {
    id: PA.sabineFritz,
    angaben: { personIds: [P.sabine, P.fritz], status: "bestehend" },
  },
];

/** Lebensereignisse in Erfassungsreihenfolge; das Datum lebt nur hier. */
const LEBENSEREIGNISSE: readonly Beispiel<
  z.input<typeof neuesLebensereignisSchema>
>[] = (
  [
    {
      typ: "Heirat",
      partnerschaftId: PA.karlErika,
      datum: { praezision: "tag", jahr: 1919, monat: 5, tag: 24 },
    },
    {
      typ: "Heirat",
      partnerschaftId: PA.hansGrete,
      datum: { praezision: "jahr", jahr: 1948 },
    },
    {
      typ: "Scheidung",
      partnerschaftId: PA.hansGrete,
      datum: { praezision: "tag", jahr: 1955, monat: 6, tag: 15 },
    },
    {
      typ: "Heirat",
      partnerschaftId: PA.hansGreteWiederheirat,
      datum: { praezision: "monat", jahr: 1957, monat: 5 },
    },
    {
      typ: "Trennung",
      partnerschaftId: PA.juergenSabine,
      datum: { praezision: "jahr", jahr: 1985 },
    },
  ] as const
).map((angaben, index) => ({ id: beispielId(4, index + 1), angaben }));

/** Personen, die nach dem Anlegen aller Beziehungen archiviert werden. */
const ARCHIVIERTE_PERSONEN: readonly string[] = [P.erich];

/** Umfang des Beispielstammbaums. */
export const BEISPIELSTAMMBAUM_UMFANG = {
  personen: PERSONEN.length,
  archiviertePersonen: ARCHIVIERTE_PERSONEN.length,
  elternKindBeziehungen: ELTERN_KIND_BEZIEHUNGEN.length,
  partnerschaften: PARTNERSCHAFTEN.length,
  lebensereignisse: LEBENSEREIGNISSE.length,
} as const;

/** Ergebnis eines Laufs, bei dem nichts dagegen sprach. */
export interface Beispielstammbaum {
  /**
   * „angelegt“: Der Beispielstammbaum wurde geschrieben.
   * „bereits-vorhanden“: Er war schon vollständig da; es wurde nichts
   * geändert.
   */
  readonly ergebnis: "angelegt" | "bereits-vorhanden";
  /** Für Benutzer verständliche Zusammenfassung. */
  readonly meldung: string;
  /** Warnungen der Anwendungsfälle beim Anlegen; leer, wenn es keine gibt. */
  readonly warnungen: readonly Warnung[];
}

/**
 * Die Datenbank enthält andere Daten oder den Beispielstammbaum nur
 * teilweise. Es wurde nichts geändert.
 */
export interface BestandNichtLeer {
  readonly code: "bestand-nicht-leer";
  readonly meldung: string;
}

/**
 * Schreibt den Beispielstammbaum in eine leere Datenbank, in einer
 * Transaktion. Ist er bereits vollständig vorhanden, ändert sich nichts.
 * Enthält die Datenbank andere Daten oder ihn nur teilweise, kommt der
 * Fehler „bestand-nicht-leer“, und es wird nichts geschrieben.
 *
 * Lehnt ein Anwendungsfall eine Beispielangabe ab, ist der Beispielstammbaum
 * selbst fehlerhaft: Dann wird ein Fehler geworfen, und nichts bleibt
 * gespeichert.
 */
export function legeBeispielstammbaumAn(
  repositories: Repositories,
): Promise<Ergebnis<Beispielstammbaum, BestandNichtLeer>> {
  return repositories.transaktion(async (transaktion) => {
    const vorhanden = await vorhandenerBestand(transaktion);
    if (vorhanden.beispiele === "vollstaendig") {
      return erfolg({
        ergebnis: "bereits-vorhanden",
        meldung:
          "Der Beispielstammbaum ist bereits vorhanden; es wurde nichts geändert.",
        warnungen: [],
      });
    }
    if (vorhanden.beispiele === "teilweise") {
      return fehlschlag({
        code: "bestand-nicht-leer",
        meldung:
          "Die Datenbank enthält den Beispielstammbaum nur teilweise, etwa weil Beispieldaten entfernt wurden. " +
          "Er wird weder ergänzt noch überschrieben; es wurde nichts geändert. " +
          "Für einen vollständigen Beispielstammbaum bitte eine leere Datenbank verwenden.",
      });
    }
    if (!vorhanden.leer) {
      return fehlschlag({
        code: "bestand-nicht-leer",
        meldung:
          "Die Datenbank enthält bereits andere Daten. Der Beispielstammbaum wird nur in eine leere Datenbank geschrieben, " +
          "damit sich Beispieldaten nicht mit eigenen Angaben mischen; es wurde nichts geändert.",
      });
    }
    const warnungen = await schreibeBeispielstammbaum(transaktion);
    const umfang = BEISPIELSTAMMBAUM_UMFANG;
    return erfolg({
      ergebnis: "angelegt",
      meldung:
        `Beispielstammbaum angelegt: ${umfang.personen} Personen (davon ${umfang.archiviertePersonen} archiviert), ` +
        `${umfang.elternKindBeziehungen} Eltern-Kind-Beziehungen, ${umfang.partnerschaften} Partnerschaften ` +
        `und ${umfang.lebensereignisse} Lebensereignisse.`,
      warnungen,
    });
  });
}

interface VorhandenerBestand {
  /** Ob die Datenbank gar keine Datensätze enthält. */
  readonly leer: boolean;
  /** Wie viel vom Beispielstammbaum gespeichert ist. */
  readonly beispiele: "keine" | "teilweise" | "vollstaendig";
}

async function vorhandenerBestand(
  repositories: Repositories,
): Promise<VorhandenerBestand> {
  const ids = async (liste: Promise<readonly { readonly id: string }[]>) =>
    new Set((await liste).map((eintrag) => eintrag.id));
  // Nacheinander: Innerhalb einer Transaktion teilen sich alle Zugriffe eine
  // Verbindung.
  const gespeichert = [
    await ids(repositories.personen.alle()),
    await ids(repositories.elternKindBeziehungen.alle()),
    await ids(repositories.partnerschaften.alle()),
    await ids(repositories.lebensereignisse.alle()),
  ];
  const beispiele = [
    PERSONEN,
    ELTERN_KIND_BEZIEHUNGEN,
    PARTNERSCHAFTEN,
    LEBENSEREIGNISSE,
  ].flatMap((liste, index) =>
    liste.map((beispiel) => gespeichert[index]?.has(beispiel.id) ?? false),
  );
  return {
    leer: gespeichert.every((menge) => menge.size === 0),
    beispiele: beispiele.every(Boolean)
      ? "vollstaendig"
      : beispiele.some(Boolean)
        ? "teilweise"
        : "keine",
  };
}

/**
 * Legt alle Beispieldatensätze über die Anwendungsfälle an und liefert deren
 * Warnungen.
 */
async function schreibeBeispielstammbaum(
  repositories: Repositories,
): Promise<Warnung[]> {
  // Jeder Schritt gibt dem Anwendungsfall die ID seines Datensatzes vor.
  let vorgegebeneId: string | undefined;
  const umgebung: Anwendungsumgebung = {
    repositories,
    neueId: () => {
      const id = vorgegebeneId;
      vorgegebeneId = undefined;
      if (id === undefined) {
        throw new Error(
          "Der Beispielstammbaum ist fehlerhaft: Für diesen Schritt ist keine ID vorgegeben.",
        );
      }
      return id;
    },
  };
  const personen = erstellePersonenverwaltung(umgebung);
  const elternKind = erstelleElternKindVerwaltung(umgebung);
  const partnerschaften = erstellePartnerschaftsverwaltung(umgebung);
  const ereignisse = erstelleEreignisverwaltung(umgebung);

  const warnungen: Warnung[] = [];
  async function lege<T extends { readonly warnungen: readonly Warnung[] }>(
    id: string,
    anlegen: () => Promise<Ergebnis<T, { readonly meldung: string }>>,
  ): Promise<void> {
    vorgegebeneId = id;
    const ergebnis = await anlegen();
    if (!ergebnis.ok) {
      throw new Error(
        `Der Beispielstammbaum ist fehlerhaft: ${ergebnis.fehler.meldung}`,
      );
    }
    warnungen.push(...ergebnis.wert.warnungen);
  }

  for (const { id, angaben } of PERSONEN) {
    await lege(id, () => personen.legeAn(angaben));
  }
  for (const { id, angaben } of ELTERN_KIND_BEZIEHUNGEN) {
    await lege(id, () => elternKind.legeAn(angaben));
  }
  for (const { id, angaben } of PARTNERSCHAFTEN) {
    await lege(id, () => partnerschaften.legeAn(angaben));
  }
  for (const { id, angaben } of LEBENSEREIGNISSE) {
    await lege(id, () => ereignisse.legeAn(angaben));
  }
  for (const id of ARCHIVIERTE_PERSONEN) {
    const ergebnis = await personen.archiviere(id);
    if (!ergebnis.ok) {
      throw new Error(
        `Der Beispielstammbaum ist fehlerhaft: ${ergebnis.fehler.meldung}`,
      );
    }
  }
  return warnungen;
}
