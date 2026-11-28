/**
 * Warnungen – nicht-blockierende Hinweise der Domain-Validierung.
 *
 * Fachliche Grundlage: docs/DOMAIN_MODEL.md, Abschnitt „Validierung und
 * Warnungen“.
 *
 * - Eine Warnung blockiert nie: Die Eingabe gewinnt, und es wird nichts
 *   automatisch geändert, zusammengeführt oder wiederhergestellt. Der
 *   Benutzer entscheidet.
 * - Die Funktionen sind rein und liefern alle Warnungen als Liste; eine leere
 *   Liste bedeutet: kein Hinweis. Ein Quittieren einzelner Warnungen ist im
 *   MVP nicht vorgesehen, eine Warnung erscheint bei jeder Prüfung erneut.
 */

import type { ElternKindBeziehung } from "./eltern-kind-beziehung";
import {
  beschreibeLebensereignis,
  type Lebensereignis,
  type LebensereignisId,
  type LebensereignisTyp,
} from "./lebensereignis";
import type {
  Partnerschaft,
  PartnerschaftArt,
  PartnerschaftId,
} from "./partnerschaft";
import type { Person, PersonId } from "./person";
import {
  formatiereTeildatum,
  type Teildatum,
  vergleicheTeildaten,
} from "./teildatum";

export type Warnung =
  | {
      readonly code: "moegliches-duplikat";
      /** Für Benutzer verständliche Meldung. */
      readonly meldung: string;
      /** Die geprüfte Person und die möglicherweise gleiche Person. */
      readonly personIds: readonly [PersonId, PersonId];
      /**
       * Elternpersonen, die beide gemeinsam haben. Ist die Liste nicht leer,
       * ist der Verdacht verstärkt.
       */
      readonly gemeinsameElternIds: readonly PersonId[];
    }
  | {
      readonly code: "partnerschaftsstatus-widerspricht-ereignis";
      readonly meldung: string;
      readonly partnerschaftId: PartnerschaftId;
      /** Die Ereignisse, denen der Status widerspricht. */
      readonly ereignisIds: readonly LebensereignisId[];
    }
  | {
      readonly code: "partnerschaftsart-widerspricht-ereignis";
      readonly meldung: string;
      readonly partnerschaftId: PartnerschaftId;
      /** Die Ereignisse, denen die Art widerspricht. */
      readonly ereignisIds: readonly LebensereignisId[];
    }
  | {
      readonly code: "lebend-trotz-todesangaben";
      readonly meldung: string;
      readonly personId: PersonId;
    }
  | {
      readonly code: "verweis-auf-archivierte-person";
      readonly meldung: string;
      /** Die archivierten Personen, auf die verwiesen wird. */
      readonly personIds: readonly PersonId[];
    }
  | {
      readonly code: "person-einer-partnerschaft-ausgetauscht";
      readonly meldung: string;
      readonly partnerschaftId: PartnerschaftId;
      /** Bisher beteiligte Personen, die nicht mehr beteiligt sind. */
      readonly bisherigePersonIds: readonly PersonId[];
      /** Neu beteiligte Personen. */
      readonly neuePersonIds: readonly PersonId[];
      /** Die Ereignisse, die nun zum geänderten Paar gehören. */
      readonly ereignisIds: readonly LebensereignisId[];
    };

export type WarnungCode = Warnung["code"];

/** Datenbestand, gegen den eine neue oder geänderte Person geprüft wird. */
export interface PersonPruefbestand {
  /**
   * Die bereits erfassten Personen einschließlich der archivierten, mit denen
   * verglichen wird; archivierte werden in der Meldung gekennzeichnet. Die
   * geprüfte Person selbst (gleiche ID) wird übersprungen.
   */
  readonly personen: readonly Person[];
  /** Eltern-Kind-Beziehungen, aus denen gemeinsame Eltern ermittelt werden. */
  readonly elternKindBeziehungen: readonly ElternKindBeziehung[];
}

/** Datenbestand für die Warnungen zu einer Eltern-Kind-Beziehung. */
export interface ElternKindWarnbestand {
  /** IDs der archivierten Personen; es genügen Eltern- und Kindperson. */
  readonly archiviertePersonIds: ReadonlySet<PersonId>;
}

/** Datenbestand für die Warnungen zu einer Partnerschaft. */
export interface PartnerschaftWarnbestand {
  /**
   * Lebensereignisse; berücksichtigt werden nur die dieser Partnerschaft, die
   * übrigen dürfen mit übergeben werden.
   */
  readonly lebensereignisse: readonly Lebensereignis[];
  /** IDs der archivierten Personen; es genügen die beiden Beteiligten. */
  readonly archiviertePersonIds: ReadonlySet<PersonId>;
}

/** Schreibweisen, die im Namensvergleich als gleich gelten. */
const UMSCHREIBUNGEN: Readonly<Record<string, string>> = {
  ä: "ae",
  ö: "oe",
  ü: "ue",
  ß: "ss",
};

/**
 * Normalisiert einen Namen für den Vergleich: Unicode-Normalform NFKC und
 * Kleinschreibung; „ä“, „ö“, „ü“ und „ß“ werden zu „ae“, „oe“, „ue“ und „ss“,
 * übrige Akzente entfallen („é“ wird „e“), und ein Bindestrich zählt wie ein
 * Leerzeichen. Leerraum am Rand wird entfernt und innen zu einem Leerzeichen
 * zusammengefasst. Ähnlichkeit nach Klang (Meier/Meyer) wird nicht erkannt;
 * gespeichert wird immer der eingegebene Name.
 */
export function normalisiereName(name: string): string {
  return name
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[äöüß]/g, (zeichen) => UMSCHREIBUNGEN[zeichen] ?? zeichen)
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/\p{Pd}/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

/**
 * Warnungen zu einer neuen oder geänderten Person: Lebend-Kennzeichen „ja“
 * trotz Angaben zum Tod und mögliche Doppelerfassung.
 */
export function warnungenZurPerson(
  person: Person,
  bestand: PersonPruefbestand,
): Warnung[] {
  return [
    ...lebendTrotzTodesangaben(person),
    ...moeglicheDuplikate(person, bestand),
  ];
}

/**
 * Warnungen zu einer neuen oder geänderten Eltern-Kind-Beziehung: Sie
 * verweist auf eine archivierte Person. Das ist erlaubt, aber im Stammbaum
 * erst nach dem Wiederherstellen sichtbar.
 */
export function warnungenZurElternKindBeziehung(
  beziehung: ElternKindBeziehung,
  bestand: ElternKindWarnbestand,
): Warnung[] {
  const archiviert = bestand.archiviertePersonIds;
  const elternteil = archiviert.has(beziehung.elternteilId);
  const kind = archiviert.has(beziehung.kindId);
  if (!elternteil && !kind) {
    return [];
  }
  const beschreibung =
    elternteil && kind
      ? "Eltern- und Kindperson sind archiviert."
      : elternteil
        ? "Die Elternperson ist archiviert."
        : "Die Kindperson ist archiviert.";
  const personIds = [beziehung.elternteilId, beziehung.kindId].filter((id) =>
    archiviert.has(id),
  );
  return [archivWarnung(beschreibung, "diese Beziehung", personIds)];
}

/**
 * Warnungen zu einer Partnerschaft: Der manuell gesetzte Status oder die Art
 * widerspricht den erfassten Ereignissen (z. B. „bestehend“ trotz Scheidung,
 * nicht ehelich trotz Heirat), oder eine beteiligte Person ist archiviert.
 * Status und Art werden nicht aus Ereignissen abgeleitet.
 */
export function warnungenZurPartnerschaft(
  partnerschaft: Partnerschaft,
  bestand: PartnerschaftWarnbestand,
): Warnung[] {
  return [
    ...statusWiderspruch(partnerschaft, bestand.lebensereignisse),
    ...artWiderspruch(partnerschaft, bestand.lebensereignisse),
    ...archivierteBeteiligte(partnerschaft, bestand.archiviertePersonIds),
  ];
}

/**
 * Warnungen zu einer geänderten Partnerschaft: die von
 * `warnungenZurPartnerschaft` und zusätzlich ein Hinweis, wenn bei einer
 * Partnerschaft mit Lebensereignissen eine der beiden Personen ausgetauscht
 * wurde. Die Ereignisse gehören dann zum geänderten Paar; so fällt auf, wenn
 * eigentlich eine neue Partnerschaft gemeint war. Ein bloßes Vertauschen der
 * Reihenfolge ist kein Austausch.
 *
 * `bisherig` ist der gespeicherte Stand, `geaendert` der neue Stand derselben
 * Partnerschaft (gleiche ID).
 */
export function warnungenZurPartnerschaftsaenderung(
  bisherig: Partnerschaft,
  geaendert: Partnerschaft,
  bestand: PartnerschaftWarnbestand,
): Warnung[] {
  return [
    ...personAusgetauscht(bisherig, geaendert, bestand.lebensereignisse),
    ...warnungenZurPartnerschaft(geaendert, bestand),
  ];
}

// ---------------------------------------------------------------------------
// Einzelne Prüfungen
// ---------------------------------------------------------------------------

/**
 * Lebend-Kennzeichen „ja“, obwohl ein Sterbedatum (jede Genauigkeit außer
 * „unbekannt“), ein Sterbeort oder ein Begräbnisort erfasst ist.
 */
function lebendTrotzTodesangaben(person: Person): Warnung[] {
  if (person.lebend !== "ja") {
    return [];
  }
  const angaben: string[] = [];
  if (person.sterbedatum.praezision !== "unbekannt") {
    angaben.push(
      `ein Sterbedatum (${formatiereTeildatum(person.sterbedatum)})`,
    );
  }
  if (erfasst(person.sterbeort)) {
    angaben.push(`ein Sterbeort (${person.sterbeort})`);
  }
  if (erfasst(person.begraebnisort)) {
    angaben.push(`ein Begräbnisort (${person.begraebnisort})`);
  }
  if (angaben.length === 0) {
    return [];
  }
  return [
    {
      code: "lebend-trotz-todesangaben",
      meldung:
        `Das Lebend-Kennzeichen steht auf „ja“, obwohl ${aufzaehlen(angaben)} erfasst ${angaben.length === 1 ? "ist" : "sind"}. ` +
        "Bitte prüfen; das Kennzeichen wird nicht automatisch geändert.",
      personId: person.id,
    },
  ];
}

/** Abgleich zweier Geburtsangaben, der einen Duplikatverdacht trägt. */
type Geburtsabgleich = "ueberlappend" | "beide-unbekannt";

interface Duplikattreffer {
  readonly andere: Person;
  readonly gleicherNachname: boolean;
  readonly geburt: Geburtsabgleich;
}

/**
 * Mögliche Doppelerfassung: gleicher Vorname, ein übereinstimmender Nach-
 * oder Geburtsname und eine überlappende oder bei beiden unbekannte
 * Geburtsangabe. Gemeinsame Eltern verstärken den Verdacht, lösen ihn aber
 * nicht allein aus.
 */
function moeglicheDuplikate(
  person: Person,
  bestand: PersonPruefbestand,
): Warnung[] {
  const namen = vergleichsnamen(person);
  if (namen === undefined) {
    return [];
  }
  const treffer = bestand.personen.flatMap((andere): Duplikattreffer[] => {
    if (andere.id === person.id) {
      return [];
    }
    const andereNamen = vergleichsnamen(andere);
    if (
      andereNamen === undefined ||
      andereNamen.vorname !== namen.vorname ||
      !namen.familiennamen.some((name) =>
        andereNamen.familiennamen.includes(name),
      )
    ) {
      return [];
    }
    const geburt = geburtsabgleich(person.geburtsdatum, andere.geburtsdatum);
    if (geburt === undefined) {
      return [];
    }
    const gleicherNachname =
      namen.nachname !== undefined && namen.nachname === andereNamen.nachname;
    return [{ andere, gleicherNachname, geburt }];
  });
  if (treffer.length === 0) {
    return [];
  }

  const elternVon = elternNachKind(bestand.elternKindBeziehungen);
  const eigeneEltern = elternVon.get(person.id) ?? new Set<PersonId>();
  return treffer.map((befund) => {
    const gemeinsameElternIds = [
      ...(elternVon.get(befund.andere.id) ?? []),
    ].filter((elternteilId) => eigeneEltern.has(elternteilId));
    return {
      code: "moegliches-duplikat",
      meldung: duplikatMeldung(befund, gemeinsameElternIds.length),
      personIds: [person.id, befund.andere.id],
      gemeinsameElternIds,
    };
  });
}

interface Vergleichsnamen {
  readonly vorname: string;
  readonly nachname: string | undefined;
  /** Normalisierter Nach- und Geburtsname, soweit erfasst. */
  readonly familiennamen: readonly string[];
}

/**
 * Normalisierte Namen einer Person für den Duplikatvergleich. Ohne Vornamen
 * oder ohne Nach- und Geburtsnamen gibt es keinen Vergleichswert: Nicht
 * erfasste Namen gelten nicht als gleich.
 */
function vergleichsnamen(person: Person): Vergleichsnamen | undefined {
  const vorname = normalisiert(person.vorname);
  const nachname = normalisiert(person.nachname);
  const familiennamen = [nachname, normalisiert(person.geburtsname)].filter(
    (name): name is string => name !== undefined,
  );
  if (vorname === undefined || familiennamen.length === 0) {
    return undefined;
  }
  return { vorname, nachname, familiennamen };
}

/** Normalisierter Name; ein nicht erfasster oder leerer Name ergibt nichts. */
function normalisiert(name: string | null): string | undefined {
  if (name === null) {
    return undefined;
  }
  const ergebnis = normalisiereName(name);
  return ergebnis === "" ? undefined : ergebnis;
}

/**
 * Zwei Geburtsangaben passen, wenn sich ihre möglichen Zeiträume
 * überschneiden oder wenn bei beiden das Datum unbekannt ist. Ist es nur bei
 * einer unbekannt, passen sie nicht.
 */
function geburtsabgleich(
  a: Teildatum,
  b: Teildatum,
): Geburtsabgleich | undefined {
  const aUnbekannt = a.praezision === "unbekannt";
  const bUnbekannt = b.praezision === "unbekannt";
  if (aUnbekannt || bUnbekannt) {
    return aUnbekannt && bUnbekannt ? "beide-unbekannt" : undefined;
  }
  const vergleich = vergleicheTeildaten(a, b);
  return vergleich === "gleich" || vergleich === "unbestimmt"
    ? "ueberlappend"
    : undefined;
}

function elternNachKind(
  beziehungen: readonly ElternKindBeziehung[],
): Map<PersonId, Set<PersonId>> {
  const elternVon = new Map<PersonId, Set<PersonId>>();
  for (const { elternteilId, kindId } of beziehungen) {
    const eltern = elternVon.get(kindId);
    if (eltern) {
      eltern.add(elternteilId);
    } else {
      elternVon.set(kindId, new Set([elternteilId]));
    }
  }
  return elternVon;
}

/**
 * Der Status „bestehend“ widerspricht einer Scheidung (bei jeder Art) und
 * einer Trennung bei der Art „Partnerschaft“. Berücksichtigt werden nur
 * Ereignisse dieser Partnerschaft.
 */
function statusWiderspruch(
  partnerschaft: Partnerschaft,
  lebensereignisse: readonly Lebensereignis[],
): Warnung[] {
  if (partnerschaft.status !== "bestehend") {
    return [];
  }
  const widersprechende = lebensereignisse.filter(
    (ereignis) =>
      ereignis.partnerschaftId === partnerschaft.id &&
      widersprichtBestehend(ereignis.typ, partnerschaft.art),
  );
  if (widersprechende.length === 0) {
    return [];
  }
  const einzahl = widersprechende.length === 1;
  return [
    {
      code: "partnerschaftsstatus-widerspricht-ereignis",
      meldung:
        `Der Status „bestehend“ widerspricht ${einzahl ? "dem erfassten Ereignis" : "den erfassten Ereignissen"} ` +
        `${aufzaehlen(widersprechende.map(beschreibeLebensereignis))}. Bitte prüfen; der Status wird nicht automatisch geändert.`,
      partnerschaftId: partnerschaft.id,
      ereignisIds: widersprechende.map((ereignis) => ereignis.id),
    },
  ];
}

/**
 * Ob ein Ereignis dem Status „bestehend“ widerspricht. Getrennt lebende
 * Eheleute sind weiterhin verheiratet, und bei unbekannter Art wird keine Art
 * unterstellt; eine Trennung widerspricht daher nur einer nicht ehelichen
 * Partnerschaft.
 */
function widersprichtBestehend(
  typ: LebensereignisTyp,
  art: PartnerschaftArt,
): boolean {
  switch (typ) {
    case "Scheidung":
      return true;
    case "Trennung":
      return art === "Partnerschaft";
    case "Heirat":
      return false;
  }
}

/**
 * Die Art „Partnerschaft“ (nicht ehelich) widerspricht einer Heirat und einer
 * Scheidung, etwa weil die Art nach der Heirat nicht angepasst wurde. Bei
 * unbekannter Art wird keine Art unterstellt. Berücksichtigt werden nur
 * Ereignisse dieser Partnerschaft.
 */
function artWiderspruch(
  partnerschaft: Partnerschaft,
  lebensereignisse: readonly Lebensereignis[],
): Warnung[] {
  if (partnerschaft.art !== "Partnerschaft") {
    return [];
  }
  const widersprechende = lebensereignisse.filter(
    (ereignis) =>
      ereignis.partnerschaftId === partnerschaft.id &&
      setztEheVoraus(ereignis.typ),
  );
  if (widersprechende.length === 0) {
    return [];
  }
  const einzahl = widersprechende.length === 1;
  return [
    {
      code: "partnerschaftsart-widerspricht-ereignis",
      meldung:
        `Die Art „Partnerschaft“ (nicht ehelich) widerspricht ${einzahl ? "dem erfassten Ereignis" : "den erfassten Ereignissen"} ` +
        `${aufzaehlen(widersprechende.map(beschreibeLebensereignis))}. Bitte prüfen; die Art wird nicht automatisch geändert.`,
      partnerschaftId: partnerschaft.id,
      ereignisIds: widersprechende.map((ereignis) => ereignis.id),
    },
  ];
}

/** Ob ein Ereignis eine Ehe voraussetzt; eine Trennung gibt es in jeder Art. */
function setztEheVoraus(typ: LebensereignisTyp): boolean {
  switch (typ) {
    case "Heirat":
    case "Scheidung":
      return true;
    case "Trennung":
      return false;
  }
}

/**
 * Eine oder beide Personen einer Partnerschaft mit Lebensereignissen wurden
 * ausgetauscht. Verglichen werden die Personen ohne Reihenfolge.
 */
function personAusgetauscht(
  bisherig: Partnerschaft,
  geaendert: Partnerschaft,
  lebensereignisse: readonly Lebensereignis[],
): Warnung[] {
  const bisherige = new Set(bisherig.personIds);
  const neue = new Set(geaendert.personIds);
  const bisherigePersonIds = [...bisherige].filter((id) => !neue.has(id));
  const neuePersonIds = [...neue].filter((id) => !bisherige.has(id));
  const ereignisse = lebensereignisse.filter(
    (ereignis) => ereignis.partnerschaftId === geaendert.id,
  );
  if (
    ereignisse.length === 0 ||
    (bisherigePersonIds.length === 0 && neuePersonIds.length === 0)
  ) {
    return [];
  }
  const beide = Math.max(bisherigePersonIds.length, neuePersonIds.length) > 1;
  const einzahl = ereignisse.length === 1;
  return [
    {
      code: "person-einer-partnerschaft-ausgetauscht",
      meldung:
        `${beide ? "Beide Personen der Partnerschaft wurden" : "Eine Person der Partnerschaft wurde"} ausgetauscht. ` +
        `${einzahl ? "Das erfasste Ereignis" : "Die erfassten Ereignisse"} ${aufzaehlen(ereignisse.map(beschreibeLebensereignis))} ` +
        `${einzahl ? "gehört" : "gehören"} nun zum geänderten Paar. ` +
        "Bitte prüfen, ob stattdessen eine neue Partnerschaft gemeint war; es wird nichts automatisch geändert.",
      partnerschaftId: geaendert.id,
      bisherigePersonIds,
      neuePersonIds,
      ereignisIds: ereignisse.map((ereignis) => ereignis.id),
    },
  ];
}

function archivierteBeteiligte(
  partnerschaft: Partnerschaft,
  archiviert: ReadonlySet<PersonId>,
): Warnung[] {
  const personIds = [...new Set(partnerschaft.personIds)].filter((id) =>
    archiviert.has(id),
  );
  if (personIds.length === 0) {
    return [];
  }
  const beschreibung =
    personIds.length === 1
      ? "Eine der beiden Personen ist archiviert."
      : "Beide Personen sind archiviert.";
  return [archivWarnung(beschreibung, "diese Partnerschaft", personIds)];
}

// ---------------------------------------------------------------------------
// Meldungstexte
// ---------------------------------------------------------------------------

function archivWarnung(
  beschreibung: string,
  gegenstand: string,
  personIds: readonly PersonId[],
): Warnung {
  return {
    code: "verweis-auf-archivierte-person",
    meldung:
      `${beschreibung} Sie und ${gegenstand} erscheinen erst nach dem Wiederherstellen im Stammbaum. ` +
      "Bitte prüfen; es wird nichts automatisch wiederhergestellt.",
    personIds,
  };
}

function duplikatMeldung(
  befund: Duplikattreffer,
  gemeinsameEltern: number,
): string {
  const { andere } = befund;
  const name = [andere.vorname, andere.nachname]
    .filter((teil): teil is string => teil !== null)
    .join(" ");
  const angaben = [
    andere.geburtsname !== null && andere.geburtsname !== andere.nachname
      ? `Geburtsname ${andere.geburtsname}`
      : undefined,
    andere.geburtsdatum.praezision === "unbekannt"
      ? undefined
      : `geboren ${formatiereTeildatum(andere.geburtsdatum)}`,
    andere.archiviert ? "archiviert" : undefined,
  ].filter((angabe): angabe is string => angabe !== undefined);
  const zusatz = angaben.length === 0 ? "" : ` (${angaben.join(", ")})`;

  const namensgleichheit = befund.gleicherNachname
    ? ["denselben Vor- und Nachnamen"]
    : ["denselben Vornamen", "einen übereinstimmenden Nach- oder Geburtsnamen"];
  const gemeinsamkeiten =
    befund.geburt === "ueberlappend"
      ? aufzaehlen([...namensgleichheit, "ein überlappendes Geburtsdatum"])
      : `${aufzaehlen(namensgleichheit)}; bei beiden ist das Geburtsdatum unbekannt`;

  let meldung = `Möglicherweise doppelt erfasst: „${name}“${zusatz} hat ${gemeinsamkeiten}.`;
  if (gemeinsameEltern === 1) {
    meldung +=
      " Beide haben eine gemeinsame Elternperson; das verstärkt den Verdacht.";
  } else if (gemeinsameEltern > 1) {
    meldung += ` Beide haben ${gemeinsameEltern} gemeinsame Elternpersonen; das verstärkt den Verdacht.`;
  }
  if (andere.archiviert) {
    meldung +=
      " Die vorhandene Person ist archiviert und lässt sich wiederherstellen.";
  }
  return `${meldung} Bitte prüfen; es wird nichts automatisch zusammengeführt.`;
}

/** Verbindet Texte zu „a“, „a und b“ bzw. „a, b und c“. */
function aufzaehlen(texte: readonly string[]): string {
  const vorne = texte.slice(0, -1);
  const letzter = texte.at(-1) ?? "";
  return vorne.length === 0 ? letzter : `${vorne.join(", ")} und ${letzter}`;
}

/** Ein Text gilt als erfasst, wenn er sichtbaren Inhalt hat. */
function erfasst(text: string | null): boolean {
  return text !== null && text.trim() !== "";
}
