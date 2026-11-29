/**
 * Texte für die Anzeige fachlicher Werte, gemeinsam für alle Seiten.
 *
 * Grundlage: docs/UI_SPEC.md, „Umgang mit Personen- und Beziehungsdaten“.
 * Namen kommen immer aus `anzeigename` (Domain), Daten aus
 * `formatiereTeildatum`: Es wird nur angezeigt, was bekannt ist.
 */

import type { ElternKindTyp } from "@/domain/eltern-kind-beziehung";
import type {
  PartnerschaftArt,
  PartnerschaftStatus,
} from "@/domain/partnerschaft";
import type { Person } from "@/domain/person";
import {
  formatiereTeildatum,
  type TeildatumPraezision,
} from "@/domain/teildatum";

/** Wie genau ein Datum bekannt ist. */
export const PRAEZISION_TEXT: Readonly<Record<TeildatumPraezision, string>> = {
  tag: "genauer Tag",
  monat: "nur Monat und Jahr",
  jahr: "nur Jahr",
  unbekannt: "Datum unbekannt",
};

export const ELTERN_KIND_TYP_TEXT: Readonly<Record<ElternKindTyp, string>> = {
  biologisch: "biologisch",
  adoptiert: "adoptiert",
  sozial: "sozial",
  unbekannt: "Art der Beziehung unbekannt",
};

export const PARTNERSCHAFT_ART_TEXT: Readonly<
  Record<PartnerschaftArt, string>
> = {
  Ehe: "Ehe",
  Partnerschaft: "Partnerschaft",
  unbekannt: "Partnerschaft unbekannter Art",
};

export const PARTNERSCHAFT_STATUS_TEXT: Readonly<
  Record<PartnerschaftStatus, string>
> = {
  bestehend: "bestehend",
  beendet: "beendet",
  unbekannt: "Status unbekannt",
};

/**
 * Geburts- und Sterbedatum in Kurzform, z. B. „* 12. Juni 1920 · † 1990“.
 * Unbekannte Daten entfallen; sind beide unbekannt, ist der Text leer.
 */
export function lebensdaten(
  person: Pick<Person, "geburtsdatum" | "sterbedatum">,
): string {
  const teile: string[] = [];
  if (person.geburtsdatum.praezision !== "unbekannt") {
    teile.push(`* ${formatiereTeildatum(person.geburtsdatum)}`);
  }
  if (person.sterbedatum.praezision !== "unbekannt") {
    teile.push(`† ${formatiereTeildatum(person.sterbedatum)}`);
  }
  return teile.join(" · ");
}
