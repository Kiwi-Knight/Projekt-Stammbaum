/**
 * Die Verweise, die das Löschen einer Person blockieren, aufbereitet für die
 * Anzeige (geführtes Löschen, docs/ARCHITECTURE.md „Anwendungsfälle“).
 *
 * Der Fehler „verweise-bestehen“ enthält alle Verweise samt beteiligter
 * Personen; weitere Abfragen braucht die Anzeige nicht. Personen erscheinen
 * unter ihrem Anzeigenamen.
 */

import type { VerweiseAufPerson } from "@/application/personen";
import { anzeigename } from "@/domain/anzeigename";
import { beschreibeLebensereignis } from "@/domain/lebensereignis";

import {
  ELTERN_KIND_TYP_TEXT,
  PARTNERSCHAFT_ART_TEXT,
  PARTNERSCHAFT_STATUS_TEXT,
} from "../../_ui/darstellung";

export interface VerwiesenePerson {
  readonly id: string;
  readonly name: string;
}

export interface Beziehungsverweis {
  readonly id: string;
  /** Rolle der zu löschenden Person in der Beziehung. */
  readonly rolle: "Kind von" | "Elternteil von";
  readonly person: VerwiesenePerson;
  readonly typ: string;
}

export interface Partnerschaftsverweis {
  readonly id: string;
  readonly art: string;
  readonly person: VerwiesenePerson;
  readonly status: string;
  /** Die Lebensereignisse der Partnerschaft, z. B. „Heirat (Juni 1950)“. */
  readonly ereignisse: readonly {
    readonly id: string;
    readonly text: string;
  }[];
}

export interface Verweisanzeige {
  readonly beziehungen: readonly Beziehungsverweis[];
  readonly partnerschaften: readonly Partnerschaftsverweis[];
}

/** Die Verweise auf die Person `personId`, in Erfassungsreihenfolge. */
export function verweiseZurAnzeige(
  personId: string,
  verweise: VerweiseAufPerson,
): Verweisanzeige {
  const person = (id: string): VerwiesenePerson => {
    const gefunden = verweise.personen.find((andere) => andere.id === id);
    return {
      id,
      name:
        gefunden === undefined ? "unbekannte Person" : anzeigename(gefunden),
    };
  };

  return {
    beziehungen: verweise.elternKindBeziehungen.map((beziehung) => {
      const istKind = beziehung.kindId === personId;
      return {
        id: beziehung.id,
        rolle: istKind ? "Kind von" : "Elternteil von",
        person: person(istKind ? beziehung.elternteilId : beziehung.kindId),
        typ: ELTERN_KIND_TYP_TEXT[beziehung.typ],
      };
    }),
    partnerschaften: verweise.partnerschaften.map((partnerschaft) => {
      const [erste, zweite] = partnerschaft.personIds;
      return {
        id: partnerschaft.id,
        art: PARTNERSCHAFT_ART_TEXT[partnerschaft.art],
        person: person(erste === personId ? zweite : erste),
        status: PARTNERSCHAFT_STATUS_TEXT[partnerschaft.status],
        ereignisse: verweise.lebensereignisse
          .filter((ereignis) => ereignis.partnerschaftId === partnerschaft.id)
          .map((ereignis) => ({
            id: ereignis.id,
            text: beschreibeLebensereignis(ereignis),
          })),
      };
    }),
  };
}
