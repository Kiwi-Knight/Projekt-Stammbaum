/**
 * Die Beziehungen einer Person für die Anzeige und die Angaben ihrer
 * Formulare.
 *
 * Grundlage: docs/UI_SPEC.md („Umgang mit Personen- und Beziehungsdaten“) und
 * docs/DOMAIN_MODEL.md („Eltern-Kind-Beziehung“, „Partnerschaft“,
 * „Lebensereignis“).
 *
 * - Geordnet hat die Domain (`ordneBeziehungen`); hier entstehen nur Texte:
 *   Anzeigenamen, Lebensdaten, Typ, Art, Status und Ereignisse.
 * - Die Oberfläche bietet im MVP zwei Elternplätze. Sind mehr
 *   Elternbeziehungen erfasst, erscheinen trotzdem alle; keine geht verloren
 *   oder wird unsichtbar.
 * - Beim Ändern gehen nur geänderte Angaben an die API (Teiländerung). Ob eine
 *   Beziehung zulässig ist, prüft allein die Application-Schicht.
 */

import { anzeigename } from "@/domain/anzeigename";
import type { BeziehungenEinerPerson } from "@/domain/beziehungen-einer-person";
import type {
  ElternKindBeziehung,
  ElternKindTyp,
} from "@/domain/eltern-kind-beziehung";
import {
  beschreibeLebensereignis,
  type Lebensereignis,
} from "@/domain/lebensereignis";
import type {
  Partnerschaft,
  PartnerschaftArt,
  PartnerschaftStatus,
} from "@/domain/partnerschaft";
import type { Person } from "@/domain/person";
import { parseTeildatum } from "@/domain/teildatum";
import type { Validierungsfehler } from "@/domain/validierung";

import {
  ELTERN_KIND_TYP_TEXT,
  lebensdaten,
  PARTNERSCHAFT_ART_TEXT,
  PARTNERSCHAFT_STATUS_TEXT,
} from "../../_ui/darstellung";
import type { Angaben } from "./beziehungen-api";
import { datumAlsEingabe } from "./formular";

/**
 * Elternplätze der Oberfläche im MVP. Das Modell erlaubt beliebig viele
 * Elternbeziehungen; weitere Plätze sind eine spätere Erweiterung.
 */
export const ELTERNPLAETZE = 2;

/** Eine beteiligte Person, wie die Oberfläche sie nennt. */
export interface BeteiligtePerson {
  readonly id: string;
  /** Der Anzeigename. */
  readonly name: string;
  /** Die bekannten Lebensdaten, z. B. „* 1920 · † 1990“; sonst leer. */
  readonly lebensdaten: string;
  readonly archiviert: boolean;
}

export function beteiligtePerson(person: Person): BeteiligtePerson {
  return {
    id: person.id,
    name: anzeigename(person),
    lebensdaten: lebensdaten(person),
    archiviert: person.archiviert,
  };
}

export interface ElternKindEintrag {
  readonly beziehung: ElternKindBeziehung;
  /** Die andere Person der Beziehung: der Elternteil bzw. das Kind. */
  readonly person: BeteiligtePerson;
  /** Der Typ als Text, z. B. „adoptiert“. */
  readonly typ: string;
}

export interface EreignisEintrag {
  readonly ereignis: Lebensereignis;
  /** Typ und Datum, z. B. „Heirat (Juni 1950)“. */
  readonly text: string;
}

export interface PartnerschaftEintrag {
  readonly partnerschaft: Partnerschaft;
  /** Die andere Person der Partnerschaft. */
  readonly person: BeteiligtePerson;
  readonly art: string;
  readonly status: string;
  /** Die Lebensereignisse nach Datum, undatierte am Ende. */
  readonly ereignisse: readonly EreignisEintrag[];
}

export interface Beziehungsanzeige {
  readonly eltern: readonly ElternKindEintrag[];
  readonly kinder: readonly ElternKindEintrag[];
  readonly partnerschaften: readonly PartnerschaftEintrag[];
  /** Ob noch ein Elternplatz frei ist, ein Elternteil also hinzukommen kann. */
  readonly elternplatzFrei: boolean;
  /** Hinweis zu den Elternplätzen, etwa wenn mehr als zwei erfasst sind. */
  readonly elternhinweis?: string;
}

/** Die Beziehungen der Person `personId` für die Anzeige, in der Ordnung der Domain. */
export function beziehungenZurAnzeige(
  personId: string,
  beziehungen: BeziehungenEinerPerson,
): Beziehungsanzeige {
  const person = (id: string): BeteiligtePerson => {
    const gefunden = beziehungen.personen.find((andere) => andere.id === id);
    return gefunden === undefined
      ? { id, name: "unbekannte Person", lebensdaten: "", archiviert: false }
      : beteiligtePerson(gefunden);
  };
  const eintrag =
    (rolle: AndereRolle) =>
    (beziehung: ElternKindBeziehung): ElternKindEintrag => ({
      beziehung,
      person: person(
        rolle === "elternteil" ? beziehung.elternteilId : beziehung.kindId,
      ),
      typ: ELTERN_KIND_TYP_TEXT[beziehung.typ],
    });

  return {
    eltern: beziehungen.eltern.map(eintrag("elternteil")),
    kinder: beziehungen.kinder.map(eintrag("kind")),
    partnerschaften: beziehungen.partnerschaften.map(
      ({ partnerschaft, lebensereignisse }) => ({
        partnerschaft,
        person: person(partnerVon(partnerschaft, personId)),
        art: PARTNERSCHAFT_ART_TEXT[partnerschaft.art],
        status: PARTNERSCHAFT_STATUS_TEXT[partnerschaft.status],
        ereignisse: lebensereignisse.map((ereignis) => ({
          ereignis,
          text: beschreibeLebensereignis(ereignis),
        })),
      }),
    ),
    elternplatzFrei: beziehungen.eltern.length < ELTERNPLAETZE,
    elternhinweis: elternhinweis(beziehungen.eltern.length),
  };
}

function elternhinweis(anzahl: number): string | undefined {
  if (anzahl > ELTERNPLAETZE) {
    return (
      `Erfasst sind ${anzahl} Elternbeziehungen. Die Oberfläche bietet im MVP zwei Elternplätze; ` +
      "alle Beziehungen bleiben sichtbar und lassen sich ändern oder entfernen."
    );
  }
  return anzahl === ELTERNPLAETZE
    ? "Beide Elternplätze sind belegt; ein Elternteil lässt sich ändern oder entfernen."
    : undefined;
}

/** Die andere Person einer Partnerschaft, aus Sicht der Person `personId`. */
function partnerVon(partnerschaft: Partnerschaft, personId: string): string {
  const [erste, zweite] = partnerschaft.personIds;
  return erste === personId ? zweite : erste;
}

// ---------------------------------------------------------------------------
// Formulare
// ---------------------------------------------------------------------------

/** Die Felder der Beziehungsformulare. */
export type Beziehungsfeld = "person" | "typ" | "art" | "status" | "datum";

/** Das Formularfeld zu einem Feldpfad der Anwendungsfälle. */
export function beziehungsfeldZu(pfad: string): Beziehungsfeld | undefined {
  const erstes = pfad.split(".")[0];
  switch (erstes) {
    case "elternteilId":
    case "kindId":
    case "personIds":
      return "person";
    case "typ":
    case "art":
    case "status":
    case "datum":
      return erstes;
    default:
      return undefined;
  }
}

/** Welche Rolle die andere Person in einer Eltern-Kind-Beziehung hat. */
export type AndereRolle = "elternteil" | "kind";

/** Die Angaben einer neuen Eltern-Kind-Beziehung von der Seite der Person aus. */
export function neueElternKindBeziehung(
  personId: string,
  rolle: AndereRolle,
  andereId: string,
  typ: ElternKindTyp,
): Angaben {
  return rolle === "elternteil"
    ? { elternteilId: andereId, kindId: personId, typ }
    : { elternteilId: personId, kindId: andereId, typ };
}

/**
 * Die geänderten Angaben einer Eltern-Kind-Beziehung: der Typ und die andere
 * Person, soweit sie sich geändert haben. Die Person der Seite bleibt.
 */
export function elternKindAenderung(
  beziehung: ElternKindBeziehung,
  rolle: AndereRolle,
  andereId: string,
  typ: ElternKindTyp,
): Angaben {
  const feld = rolle === "elternteil" ? "elternteilId" : "kindId";
  return {
    ...(beziehung[feld] === andereId ? {} : { [feld]: andereId }),
    ...(beziehung.typ === typ ? {} : { typ }),
  };
}

/** Die Angaben einer neuen Partnerschaft der Person mit `partnerId`. */
export function neuePartnerschaft(
  personId: string,
  partnerId: string,
  art: PartnerschaftArt,
  status: PartnerschaftStatus,
): Angaben {
  return { personIds: [personId, partnerId], art, status };
}

/**
 * Die geänderten Angaben einer Partnerschaft. Wird die andere Person
 * ausgetauscht, gehen beide Personen als Paar an die API, die Person der
 * Seite an ihrer bisherigen Stelle.
 */
export function partnerschaftAenderung(
  partnerschaft: Partnerschaft,
  personId: string,
  partnerId: string,
  art: PartnerschaftArt,
  status: PartnerschaftStatus,
): Angaben {
  const [erste, zweite] = partnerschaft.personIds;
  const personIds =
    erste === personId ? [erste, partnerId] : [partnerId, zweite];
  return {
    ...(partnerVon(partnerschaft, personId) === partnerId ? {} : { personIds }),
    ...(partnerschaft.art === art ? {} : { art }),
    ...(partnerschaft.status === status ? {} : { status }),
  };
}

/** Die Eingaben des Formulars für ein Lebensereignis. */
export interface Ereigniswerte {
  /** Der Typ; leer, solange keiner gewählt ist. */
  readonly typ: string;
  /** Das Datum, wie eingegeben; leer heißt unbekannt. */
  readonly datum: string;
}

export const LEERE_EREIGNISWERTE: Ereigniswerte = { typ: "", datum: "" };

export function ereigniswerteAus(ereignis: Lebensereignis): Ereigniswerte {
  return { typ: ereignis.typ, datum: datumAlsEingabe(ereignis.datum) };
}

export type Ereignisangaben =
  | { readonly ok: true; readonly angaben: Angaben }
  | { readonly ok: false; readonly datum: string };

/**
 * Die Angaben eines Lebensereignisses für die API: alle Angaben (`anfang`
 * fehlt) oder nur die gegenüber `anfang` geänderten. Ein Datum liest
 * `parseTeildatum` mit genau der eingegebenen Genauigkeit; ist es unlesbar,
 * kommt die Meldung der Domain. Ohne gewählten Typ geht keiner an die API,
 * die Application-Schicht meldet dann, dass er fehlt.
 */
export function ereignisangaben(
  werte: Ereigniswerte,
  anfang?: Ereigniswerte,
): Ereignisangaben {
  const angaben: Record<string, unknown> = {};
  if (werte.typ !== "" && werte.typ !== anfang?.typ) {
    angaben.typ = werte.typ;
  }
  if (werte.datum !== anfang?.datum) {
    const datum = parseTeildatum(werte.datum);
    if (!datum.ok) {
      return { ok: false, datum: datum.fehler.meldung };
    }
    angaben.datum = datum.wert;
  }
  return { ok: true, angaben };
}

// ---------------------------------------------------------------------------
// Meldungen
// ---------------------------------------------------------------------------

/**
 * Die Linie eines Kreises in der Abstammung, falls der Fehler einen nennt:
 * Personen-IDs von der Kind- bis zur Elternperson der geprüften Beziehung,
 * jeweils Elternteil vor Kind.
 */
export function kreislinie(fehler: {
  readonly code: string;
  readonly verstoesse?: readonly Validierungsfehler[];
}): readonly string[] | undefined {
  if (fehler.code !== "regel-verletzt") {
    return undefined;
  }
  return fehler.verstoesse?.find((verstoss) => verstoss.code === "zyklus")
    ?.personIds;
}

/** Die Linie eines Kreises mit Anzeigenamen. */
export function linientext(namen: readonly string[]): string {
  return `Bestehende Abstammungslinie, jeweils Elternteil → Kind: ${namen.join(" → ")}.`;
}

/** Zählt Texte auf: „a“, „a und b“ bzw. „a, b und c“. */
export function aufzaehlung(texte: readonly string[]): string {
  const vorne = texte.slice(0, -1);
  const letzter = texte.at(-1) ?? "";
  return vorne.length === 0 ? letzter : `${vorne.join(", ")} und ${letzter}`;
}
