/**
 * Abfragen für die Stammbaumansichten: die Sanduhr um eine gewählte Person.
 *
 * Grundlage: docs/UI_SPEC.md („Gemeinsame fachliche Datenbasis“, „Klassische
 * Stammbaumansicht“) und docs/MVP.md.
 *
 * - Die klassische und die interaktive Ansicht beziehen ihre Daten über diesen
 *   Anwendungsfall. Wer zur Sanduhr gehört und in welcher Reihenfolge,
 *   bestimmt die Domain (`bildeSanduhr`); die Ansichten wählen nur die
 *   Darstellung.
 * - Gelesen wird der ganze Bestand in einer nur lesenden Transaktion, also vom
 *   selben Stand, damit jede Beziehung ihre Personen findet.
 * - Archivierte Personen sind in den Stammbaumansichten ausgeblendet. Um eine
 *   archivierte Person lässt sich daher keine Sanduhr zeigen; das ergibt den
 *   Fehler „archiviert“ mit verständlicher Meldung.
 */

import { anzeigename } from "@/domain/anzeigename";
import { personIdSchema } from "@/domain/person";
import { bildeSanduhr, type Sanduhr } from "@/domain/sanduhr";

import {
  type Anwendungsfehler,
  type Anwendungsumgebung,
  erfolg,
  type Ergebnis,
  fehlschlag,
  nichtErfasst,
  pruefeEingabe,
} from "./anwendungsfall";

/** Die gewählte Person ist archiviert und erscheint in keiner Stammbaumansicht. */
export interface MitteArchiviert {
  readonly code: "archiviert";
  readonly meldung: string;
}

export interface Stammbaumabfragen {
  /**
   * Die Sanduhr um die Person: ihre Vorfahren und Nachkommen über alle
   * Generationen, ihre Partner und Geschwister, jede Person genau einmal und
   * ohne archivierte Personen, samt den Beziehungen zwischen ihnen.
   */
  sanduhr(
    id: unknown,
  ): Promise<Ergebnis<Sanduhr, Anwendungsfehler | MitteArchiviert>>;
}

export function erstelleStammbaumabfragen(
  umgebung: Anwendungsumgebung,
): Stammbaumabfragen {
  const { repositories } = umgebung;

  return {
    async sanduhr(id) {
      const einleitung = "Die Sanduhr kann nicht gezeigt werden.";
      const geprueft = pruefeEingabe(personIdSchema(), id, {
        einleitung,
        feld: "id",
      });
      if (!geprueft.ok) {
        return geprueft;
      }
      return repositories.transaktion(
        async (
          tx,
        ): Promise<Ergebnis<Sanduhr, Anwendungsfehler | MitteArchiviert>> => {
          const [
            personen,
            elternKindBeziehungen,
            partnerschaften,
            lebensereignisse,
          ] = await Promise.all([
            tx.personen.alle(),
            tx.elternKindBeziehungen.alle(),
            tx.partnerschaften.alle(),
            tx.lebensereignisse.alle(),
          ]);
          const sanduhr = bildeSanduhr(geprueft.wert, {
            personen,
            elternKindBeziehungen,
            partnerschaften,
            lebensereignisse,
          });
          if (sanduhr !== undefined) {
            return erfolg(sanduhr);
          }
          const person = personen.find(
            (erfasst) => erfasst.id === geprueft.wert,
          );
          if (person === undefined) {
            return nichtErfasst(einleitung, "keine Person", geprueft.wert);
          }
          return fehlschlag({
            code: "archiviert",
            meldung: `${einleitung} „${anzeigename(person)}“ ist archiviert und deshalb in den Stammbaumansichten ausgeblendet. Nach dem Wiederherstellen erscheint die Person dort wieder.`,
          });
        },
        { nurLesend: true },
      );
    },
  };
}
