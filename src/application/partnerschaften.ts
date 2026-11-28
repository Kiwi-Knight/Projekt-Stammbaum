/**
 * Anwendungsfälle für Partnerschaften: anlegen, ändern und entfernen.
 *
 * Grundlage: docs/DOMAIN_MODEL.md („Partnerschaft“, „Validierung und
 * Warnungen“) und docs/ARCHITECTURE.md („Datenhaltung“, Löschen).
 *
 * - Eingaben werden mit den Domain-Schemas geprüft; ungültige ergeben den
 *   Fehler „ungueltige-eingabe“. Eine Partnerschaft trägt kein Datum: Heirat,
 *   Scheidung und Trennung sind Lebensereignisse.
 * - Die blockierenden Regeln prüft die Domain (`pruefePartnerschaft`): zwei
 *   verschiedene, erfasste Personen. Ein Verstoß ergibt den Fehler
 *   „regel-verletzt“, und es wird nichts gespeichert. Weitere
 *   Partnerschaften derselben Personen sind erlaubt (Wiederheirat = eine neue
 *   Partnerschaft).
 * - Warnungen blockieren nie: Die Partnerschaft wird gespeichert, und die
 *   Warnungen (Status oder Art im Widerspruch zu Ereignissen, Verweis auf
 *   eine archivierte Person, beim Ändern zusätzlich eine ausgetauschte
 *   Person) kommen mit dem Ergebnis zurück. Status und Art werden nur manuell
 *   gesetzt.
 * - Ändern übernimmt nur die angegebenen Angaben: Art, Status und die beiden
 *   Personen. ID und verknüpfte Lebensereignisse bleiben erhalten.
 * - Entfernen nimmt die Lebensereignisse der Partnerschaft nur nach
 *   ausdrücklicher Bestätigung mit, und zwar ganz oder gar nicht: Erst werden
 *   die Ereignisse, dann die Partnerschaft entfernt, in einer Transaktion.
 *   Bestätigt wird mit der Liste der IDs der Ereignisse, die mitentfernt
 *   werden dürfen. Fehlt sie oder weicht sie vom aktuellen Stand ab, bleibt
 *   alles erhalten, und das Ergebnis nennt die aktuellen Ereignisse. Ohne
 *   Ereignisse braucht das Entfernen keine Bestätigung.
 */

import {
  beschreibeLebensereignis,
  type Lebensereignis,
  type LebensereignisId,
  lebensereignisIdListeSchema,
} from "@/domain/lebensereignis";
import {
  aenderePartnerschaft,
  erstellePartnerschaft,
  neuePartnerschaftSchema,
  type Partnerschaft,
  partnerschaftAenderungSchema,
  type PartnerschaftId,
  partnerschaftIdSchema,
} from "@/domain/partnerschaft";
import { pruefePartnerschaft } from "@/domain/validierung";
import {
  type Warnung,
  warnungenZurPartnerschaft,
  warnungenZurPartnerschaftsaenderung,
} from "@/domain/warnungen";

import {
  type Anwendungsfehler,
  type Anwendungsumgebung,
  erfolg,
  type Ergebnis,
  fehlschlag,
  ladePersonenbestand,
  nichtErfasst,
  pruefeEingabe,
  type RegelVerletzt,
  regelVerletzt,
} from "./anwendungsfall";

/** Gespeicherte Partnerschaft mit den Warnungen dazu. */
export interface GespeichertePartnerschaft {
  readonly partnerschaft: Partnerschaft;
  /** Nicht-blockierende Hinweise; leer, wenn es keine gibt. */
  readonly warnungen: readonly Warnung[];
}

/** Was mit einer Partnerschaft entfernt wurde. */
export interface EntferntePartnerschaft {
  readonly partnerschaft: Partnerschaft;
  /** Die mitentfernten Lebensereignisse in Erfassungsreihenfolge. */
  readonly lebensereignisse: readonly Lebensereignis[];
}

/**
 * An der Partnerschaft hängen Lebensereignisse, und ihr Mitentfernen ist
 * nicht bestätigt, oder die Bestätigung passt nicht zum aktuellen Stand. Es
 * wurde nichts entfernt.
 */
export interface BestaetigungErforderlich {
  readonly code: "bestaetigung-erforderlich";
  readonly meldung: string;
  /**
   * Die Ereignisse, die mitentfernt würden, in Erfassungsreihenfolge. Ihre
   * IDs sind die Bestätigung für einen erneuten Aufruf.
   */
  readonly lebensereignisse: readonly Lebensereignis[];
}

export interface Partnerschaftsverwaltung {
  /** Legt eine Partnerschaft an; ohne Angabe sind Art und Status „unbekannt“. */
  legeAn(
    angaben: unknown,
  ): Promise<
    Ergebnis<GespeichertePartnerschaft, Anwendungsfehler | RegelVerletzt>
  >;
  /** Ändert die angegebenen Angaben einer Partnerschaft; die übrigen bleiben. */
  aendere(
    id: unknown,
    aenderung: unknown,
  ): Promise<
    Ergebnis<GespeichertePartnerschaft, Anwendungsfehler | RegelVerletzt>
  >;
  /**
   * Entfernt eine Partnerschaft. Hängen Lebensereignisse an ihr, werden sie
   * nur mitentfernt, wenn `bestaetigteLebensereignisIds` genau ihre IDs nennt
   * (Reihenfolge beliebig); sonst bleibt alles erhalten, und es kommt der
   * Fehler „bestaetigung-erforderlich“ mit den aktuellen Ereignissen.
   */
  entferne(
    id: unknown,
    bestaetigteLebensereignisIds?: unknown,
  ): Promise<
    Ergebnis<
      EntferntePartnerschaft,
      Anwendungsfehler | BestaetigungErforderlich
    >
  >;
}

const KEINE_PARTNERSCHAFT = "keine Partnerschaft";

export function erstellePartnerschaftsverwaltung(
  umgebung: Anwendungsumgebung,
): Partnerschaftsverwaltung {
  const { repositories } = umgebung;
  const neueId = umgebung.neueId ?? (() => crypto.randomUUID());

  function pruefeId(
    id: unknown,
    einleitung: string,
  ): Ergebnis<PartnerschaftId> {
    return pruefeEingabe(partnerschaftIdSchema(), id, {
      einleitung,
      feld: "id",
    });
  }

  return {
    async legeAn(angaben) {
      const einleitung = "Die Partnerschaft kann nicht angelegt werden.";
      const geprueft = pruefeEingabe(neuePartnerschaftSchema, angaben, {
        einleitung,
      });
      if (!geprueft.ok) {
        return geprueft;
      }
      const partnerschaft = erstellePartnerschaft(
        partnerschaftIdSchema().parse(neueId()),
        geprueft.wert,
      );
      const personen = await ladePersonenbestand(repositories);
      const verstoesse = pruefePartnerschaft(partnerschaft, personen);
      if (verstoesse.length > 0) {
        return regelVerletzt(einleitung, verstoesse);
      }
      const warnungen = warnungenZurPartnerschaft(partnerschaft, {
        lebensereignisse: [],
        archiviertePersonIds: personen.archiviertePersonIds,
      });
      return erfolg({
        partnerschaft: await repositories.partnerschaften.legeAn(partnerschaft),
        warnungen,
      });
    },

    async aendere(id, aenderung) {
      const einleitung = "Die Partnerschaft kann nicht geändert werden.";
      const geprueftId = pruefeId(id, einleitung);
      if (!geprueftId.ok) {
        return geprueftId;
      }
      const geprueft = pruefeEingabe(partnerschaftAenderungSchema, aenderung, {
        einleitung,
      });
      if (!geprueft.ok) {
        return geprueft;
      }
      const vorhanden = await repositories.partnerschaften.finde(
        geprueftId.wert,
      );
      if (vorhanden === undefined) {
        return nichtErfasst(einleitung, KEINE_PARTNERSCHAFT, geprueftId.wert);
      }
      const geaendert = aenderePartnerschaft(vorhanden, geprueft.wert);
      const [personen, lebensereignisse] = await Promise.all([
        ladePersonenbestand(repositories),
        repositories.lebensereignisse.zuPartnerschaft(geaendert.id),
      ]);
      const verstoesse = pruefePartnerschaft(geaendert, personen);
      if (verstoesse.length > 0) {
        return regelVerletzt(einleitung, verstoesse);
      }
      const warnungen = warnungenZurPartnerschaftsaenderung(
        vorhanden,
        geaendert,
        {
          lebensereignisse,
          archiviertePersonIds: personen.archiviertePersonIds,
        },
      );
      const gespeichert =
        await repositories.partnerschaften.aktualisiere(geaendert);
      return gespeichert === undefined
        ? nichtErfasst(einleitung, KEINE_PARTNERSCHAFT, geaendert.id)
        : erfolg({ partnerschaft: gespeichert, warnungen });
    },

    async entferne(id, bestaetigteLebensereignisIds) {
      const einleitung = "Die Partnerschaft kann nicht entfernt werden.";
      const geprueftId = pruefeId(id, einleitung);
      if (!geprueftId.ok) {
        return geprueftId;
      }
      let bestaetigt: ReadonlySet<LebensereignisId> | undefined;
      if (bestaetigteLebensereignisIds !== undefined) {
        const geprueft = pruefeEingabe(
          lebensereignisIdListeSchema(
            "bestätigte Lebensereignisse",
            "ID eines bestätigten Lebensereignisses",
          ),
          bestaetigteLebensereignisIds,
          { einleitung, feld: "bestaetigteLebensereignisIds" },
        );
        if (!geprueft.ok) {
          return geprueft;
        }
        bestaetigt = new Set(geprueft.wert);
      }
      return repositories.transaktion(
        async (
          tx,
        ): Promise<
          Ergebnis<
            EntferntePartnerschaft,
            Anwendungsfehler | BestaetigungErforderlich
          >
        > => {
          const partnerschaft = await tx.partnerschaften.finde(geprueftId.wert);
          if (partnerschaft === undefined) {
            return nichtErfasst(
              einleitung,
              KEINE_PARTNERSCHAFT,
              geprueftId.wert,
            );
          }
          const lebensereignisse = await tx.lebensereignisse.zuPartnerschaft(
            partnerschaft.id,
          );
          if (
            lebensereignisse.length > 0 &&
            !genauDiese(bestaetigt, lebensereignisse)
          ) {
            return fehlschlag(
              bestaetigungErforderlich(
                lebensereignisse,
                bestaetigt !== undefined,
              ),
            );
          }
          for (const ereignis of lebensereignisse) {
            await tx.lebensereignisse.loesche(ereignis.id);
          }
          await tx.partnerschaften.loesche(partnerschaft.id);
          return erfolg({ partnerschaft, lebensereignisse });
        },
      );
    },
  };
}

/**
 * Ob die Bestätigung genau die erfassten Ereignisse nennt, nicht mehr und
 * nicht weniger. Ein Ereignis, das seit der Rückfrage hinzugekommen oder
 * weggefallen ist, verlangt eine erneute Bestätigung.
 */
function genauDiese(
  bestaetigt: ReadonlySet<LebensereignisId> | undefined,
  lebensereignisse: readonly Lebensereignis[],
): boolean {
  return (
    bestaetigt !== undefined &&
    bestaetigt.size === lebensereignisse.length &&
    lebensereignisse.every((ereignis) => bestaetigt.has(ereignis.id))
  );
}

function bestaetigungErforderlich(
  lebensereignisse: readonly Lebensereignis[],
  bestaetigungVeraltet: boolean,
): BestaetigungErforderlich {
  const einzahl = lebensereignisse.length === 1;
  const texte = lebensereignisse.map(beschreibeLebensereignis);
  const aufzaehlung = einzahl
    ? texte[0]
    : `${texte.slice(0, -1).join(", ")} und ${texte.at(-1)}`;
  const ereignisse = einzahl
    ? "1 Lebensereignis"
    : `${lebensereignisse.length} Lebensereignisse`;
  const haengt = einzahl ? "hängt" : "hängen";
  const wird = einzahl ? "Es wird" : "Sie werden";
  return {
    code: "bestaetigung-erforderlich",
    meldung: bestaetigungVeraltet
      ? "Die Bestätigung passt nicht zum aktuellen Stand; bisher wurde nichts entfernt. " +
        `An der Partnerschaft ${haengt} ${ereignisse}: ${aufzaehlung}. ` +
        `${wird} beim Entfernen mitentfernt und ${einzahl ? "muss" : "müssen"} dafür neu bestätigt werden.`
      : `Die Partnerschaft wird nur nach ausdrücklicher Bestätigung entfernt, weil an ihr ${ereignisse} ${haengt}: ${aufzaehlung}. ` +
        `${wird} dabei mitentfernt; bisher wurde nichts entfernt.`,
    lebensereignisse,
  };
}
