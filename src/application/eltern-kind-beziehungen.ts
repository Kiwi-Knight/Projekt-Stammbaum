/**
 * Anwendungsfälle für Eltern-Kind-Beziehungen: anlegen, ändern und entfernen.
 *
 * Grundlage: docs/DOMAIN_MODEL.md („Eltern-Kind-Beziehung“, „Validierung und
 * Warnungen“).
 *
 * - Eingaben werden mit den Domain-Schemas geprüft; ungültige ergeben den
 *   Fehler „ungueltige-eingabe“.
 * - Die blockierenden Regeln prüft die Domain (`pruefeElternKindBeziehung`):
 *   erfasste Eltern- und Kindperson, kein Selbstbezug, kein Kreis in der
 *   Abstammung, keine doppelte Beziehung gleichen Typs. Ein Verstoß ergibt den
 *   Fehler „regel-verletzt“, und es wird nichts gespeichert.
 * - Warnungen blockieren nie: Die Beziehung wird gespeichert, und die
 *   Warnungen (Verweis auf eine archivierte Person) kommen mit dem Ergebnis
 *   zurück.
 * - Ändern übernimmt nur die angegebenen Angaben; Personen und Typ sind
 *   änderbar, die ID bleibt. Die bisherige Fassung meldet sich bei der Prüfung
 *   nicht selbst als Konflikt.
 * - Entfernen ist jederzeit möglich, weil nichts auf eine Beziehung verweist.
 */

import {
  aendereElternKindBeziehung,
  type ElternKindBeziehung,
  elternKindBeziehungAenderungSchema,
  type ElternKindBeziehungId,
  elternKindBeziehungIdSchema,
  erstelleElternKindBeziehung,
  neueElternKindBeziehungSchema,
} from "@/domain/eltern-kind-beziehung";
import { pruefeElternKindBeziehung } from "@/domain/validierung";
import {
  type Warnung,
  warnungenZurElternKindBeziehung,
} from "@/domain/warnungen";

import {
  type Anwendungsfehler,
  type Anwendungsumgebung,
  erfolg,
  type Ergebnis,
  ladePersonenbestand,
  nichtErfasst,
  pruefeEingabe,
  type RegelVerletzt,
  regelVerletzt,
} from "./anwendungsfall";

/** Gespeicherte Beziehung mit den Warnungen dazu. */
export interface GespeicherteElternKindBeziehung {
  readonly elternKindBeziehung: ElternKindBeziehung;
  /** Nicht-blockierende Hinweise; leer, wenn es keine gibt. */
  readonly warnungen: readonly Warnung[];
}

export interface ElternKindVerwaltung {
  /** Legt eine Beziehung an; ohne Typ ist er „unbekannt“. */
  legeAn(
    angaben: unknown,
  ): Promise<
    Ergebnis<GespeicherteElternKindBeziehung, Anwendungsfehler | RegelVerletzt>
  >;
  /** Ändert die angegebenen Angaben einer Beziehung; die übrigen bleiben. */
  aendere(
    id: unknown,
    aenderung: unknown,
  ): Promise<
    Ergebnis<GespeicherteElternKindBeziehung, Anwendungsfehler | RegelVerletzt>
  >;
  /** Entfernt eine Beziehung und liefert ihren letzten Stand. */
  entferne(id: unknown): Promise<Ergebnis<ElternKindBeziehung>>;
}

const KEINE_BEZIEHUNG = "keine Eltern-Kind-Beziehung";

export function erstelleElternKindVerwaltung(
  umgebung: Anwendungsumgebung,
): ElternKindVerwaltung {
  const { repositories } = umgebung;
  const neueId = umgebung.neueId ?? (() => crypto.randomUUID());

  function pruefeId(
    id: unknown,
    einleitung: string,
  ): Ergebnis<ElternKindBeziehungId> {
    return pruefeEingabe(elternKindBeziehungIdSchema(), id, {
      einleitung,
      feld: "id",
    });
  }

  /**
   * Prüft die Beziehung gegen den Bestand und speichert sie, wenn keine
   * blockierende Regel verletzt ist.
   */
  async function pruefeUndSpeichere(
    beziehung: ElternKindBeziehung,
    einleitung: string,
    speichere: (
      beziehung: ElternKindBeziehung,
    ) => Promise<ElternKindBeziehung | undefined>,
  ): Promise<
    Ergebnis<GespeicherteElternKindBeziehung, Anwendungsfehler | RegelVerletzt>
  > {
    const [personen, elternKindBeziehungen] = await Promise.all([
      ladePersonenbestand(repositories),
      repositories.elternKindBeziehungen.alle(),
    ]);
    const verstoesse = pruefeElternKindBeziehung(beziehung, {
      personIds: personen.personIds,
      elternKindBeziehungen,
    });
    if (verstoesse.length > 0) {
      return regelVerletzt(einleitung, verstoesse);
    }
    const warnungen = warnungenZurElternKindBeziehung(beziehung, {
      archiviertePersonIds: personen.archiviertePersonIds,
    });
    const gespeichert = await speichere(beziehung);
    return gespeichert === undefined
      ? nichtErfasst(einleitung, KEINE_BEZIEHUNG, beziehung.id)
      : erfolg({ elternKindBeziehung: gespeichert, warnungen });
  }

  return {
    async legeAn(angaben) {
      const einleitung =
        "Die Eltern-Kind-Beziehung kann nicht angelegt werden.";
      const geprueft = pruefeEingabe(neueElternKindBeziehungSchema, angaben, {
        einleitung,
      });
      if (!geprueft.ok) {
        return geprueft;
      }
      const beziehung = erstelleElternKindBeziehung(
        elternKindBeziehungIdSchema().parse(neueId()),
        geprueft.wert,
      );
      return pruefeUndSpeichere(beziehung, einleitung, (neu) =>
        repositories.elternKindBeziehungen.legeAn(neu),
      );
    },

    async aendere(id, aenderung) {
      const einleitung =
        "Die Eltern-Kind-Beziehung kann nicht geändert werden.";
      const geprueftId = pruefeId(id, einleitung);
      if (!geprueftId.ok) {
        return geprueftId;
      }
      const geprueft = pruefeEingabe(
        elternKindBeziehungAenderungSchema,
        aenderung,
        { einleitung },
      );
      if (!geprueft.ok) {
        return geprueft;
      }
      const vorhanden = await repositories.elternKindBeziehungen.finde(
        geprueftId.wert,
      );
      if (vorhanden === undefined) {
        return nichtErfasst(einleitung, KEINE_BEZIEHUNG, geprueftId.wert);
      }
      return pruefeUndSpeichere(
        aendereElternKindBeziehung(vorhanden, geprueft.wert),
        einleitung,
        (geaendert) =>
          repositories.elternKindBeziehungen.aktualisiere(geaendert),
      );
    },

    async entferne(id) {
      const einleitung =
        "Die Eltern-Kind-Beziehung kann nicht entfernt werden.";
      const geprueft = pruefeId(id, einleitung);
      if (!geprueft.ok) {
        return geprueft;
      }
      const vorhanden = await repositories.elternKindBeziehungen.finde(
        geprueft.wert,
      );
      if (
        vorhanden === undefined ||
        !(await repositories.elternKindBeziehungen.loesche(vorhanden.id))
      ) {
        return nichtErfasst(einleitung, KEINE_BEZIEHUNG, geprueft.wert);
      }
      return erfolg(vorhanden);
    },
  };
}
