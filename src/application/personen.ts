/**
 * Anwendungsfälle für Personen: anlegen, bearbeiten, finden, suchen,
 * archivieren, wiederherstellen, löschen und ihre Beziehungen lesen.
 *
 * Grundlage: docs/MVP.md („Bestätigter MVP-Umfang“) und docs/DOMAIN_MODEL.md
 * („Person“, „Validierung und Warnungen“).
 *
 * - Eingaben werden mit den Domain-Schemas geprüft; ungültige ergeben den
 *   Fehler „ungueltige-eingabe“ mit einer Meldung je Angabe.
 * - Warnungen blockieren nie: Die Eingabe wird gespeichert, und die Warnungen
 *   (mögliches Duplikat, Lebend-Kennzeichen trotz Todesangaben) kommen mit dem
 *   Ergebnis zurück.
 * - Bearbeiten ändert nur die angegebenen Angaben (`aenderePerson`).
 *   Archivieren und Wiederherstellen sind eigene Schritte; sie lassen sich
 *   gefahrlos wiederholen.
 * - Die Suche folgt den Regeln der Domain (`suchePersonen`): Archivierte
 *   Personen sind enthalten und an `archiviert` erkennbar.
 * - Löschen ist ein eigener Schritt und nimmt nichts mit. Solange
 *   Eltern-Kind-Beziehungen oder Partnerschaften auf die Person verweisen,
 *   bleibt es blockiert. Das Ergebnis nennt dann diese Verweise, die
 *   Lebensereignisse der Partnerschaften und die übrigen beteiligten
 *   Personen; als Alternative bleibt das Archivieren.
 * - Die Beziehungen einer Person (Eltern, Kinder, Partnerschaften mit ihren
 *   Lebensereignissen und die übrigen beteiligten Personen) ordnet die Domain
 *   (`ordneBeziehungen`). Gelesen wird in einer nur lesenden Transaktion, also
 *   vom selben Stand, damit jeder Verweis seine Person findet.
 */

import {
  type BeziehungenEinerPerson,
  ordneBeziehungen,
} from "@/domain/beziehungen-einer-person";
import type { ElternKindBeziehung } from "@/domain/eltern-kind-beziehung";
import type { Lebensereignis } from "@/domain/lebensereignis";
import type { Partnerschaft } from "@/domain/partnerschaft";
import {
  aenderePerson,
  erstellePerson,
  neuePersonSchema,
  type Person,
  personAenderungSchema,
  type PersonId,
  personIdSchema,
} from "@/domain/person";
import { suchbegriffSchema } from "@/domain/personensuche";
import { type Warnung, warnungenZurPerson } from "@/domain/warnungen";

import {
  type Anwendungsfehler,
  type Anwendungsumgebung,
  erfolg,
  type Ergebnis,
  fehlschlag,
  pruefeEingabe,
} from "./anwendungsfall";
import { type Repositories, Speicherfehler } from "./repositories";

/** Gespeicherte Person mit den Warnungen zu ihren Angaben. */
export interface GespeichertePerson {
  readonly person: Person;
  /** Nicht-blockierende Hinweise; leer, wenn es keine gibt. */
  readonly warnungen: readonly Warnung[];
}

/** Was auf eine Person verweist, jeweils in Erfassungsreihenfolge. */
export interface VerweiseAufPerson {
  /** Beziehungen, in denen die Person Elternteil oder Kind ist. */
  readonly elternKindBeziehungen: readonly ElternKindBeziehung[];
  /** Partnerschaften, an denen die Person beteiligt ist. */
  readonly partnerschaften: readonly Partnerschaft[];
  /**
   * Lebensereignisse dieser Partnerschaften. Sie verweisen nicht auf die
   * Person, verschwinden aber mit dem Entfernen ihrer Partnerschaft.
   */
  readonly lebensereignisse: readonly Lebensereignis[];
  /** Die übrigen beteiligten Personen, für eine verständliche Anzeige. */
  readonly personen: readonly Person[];
}

/** Das Löschen ist blockiert, solange Verweise bestehen. */
export interface LoeschenBlockiert {
  readonly code: "verweise-bestehen";
  readonly meldung: string;
  readonly verweise: VerweiseAufPerson;
}

export interface Personenverwaltung {
  /** Legt eine Person an; nicht angegebene Angaben erhalten die Vorbelegung. */
  legeAn(angaben: unknown): Promise<Ergebnis<GespeichertePerson>>;
  /** Ändert die angegebenen Angaben einer Person; die übrigen bleiben. */
  bearbeite(
    id: unknown,
    aenderung: unknown,
  ): Promise<Ergebnis<GespeichertePerson>>;
  finde(id: unknown): Promise<Ergebnis<Person>>;
  /** Personen zum Suchbegriff, auch archivierte, in Erfassungsreihenfolge. */
  suche(suchbegriff: unknown): Promise<Ergebnis<Person[]>>;
  archiviere(id: unknown): Promise<Ergebnis<Person>>;
  stelleWiederHer(id: unknown): Promise<Ergebnis<Person>>;
  /** Löscht eine Person ohne Verweise und liefert ihren letzten Stand. */
  loesche(
    id: unknown,
  ): Promise<Ergebnis<Person, Anwendungsfehler | LoeschenBlockiert>>;
  /**
   * Die Beziehungen einer Person, geordnet für die Anzeige
   * (`ordneBeziehungen`): Eltern und Kinder mit Typ, Partnerschaften mit ihren
   * Lebensereignissen und die übrigen beteiligten Personen.
   */
  beziehungen(id: unknown): Promise<Ergebnis<BeziehungenEinerPerson>>;
}

/**
 * Angaben, deren Meldungen ihren Namen nicht selbst nennen: Die Meldungen
 * eines Teildatums sprechen nur von Tag, Monat oder Jahr.
 */
const BEZEICHNUNGEN = {
  geburtsdatum: "Geburtsdatum",
  sterbedatum: "Sterbedatum",
};

export function erstellePersonenverwaltung(
  umgebung: Anwendungsumgebung,
): Personenverwaltung {
  const { repositories } = umgebung;
  const neueId = umgebung.neueId ?? (() => crypto.randomUUID());

  function pruefeId(id: unknown, einleitung: string): Ergebnis<PersonId> {
    return pruefeEingabe(personIdSchema(), id, { einleitung, feld: "id" });
  }

  function nichtErfasst(
    id: PersonId,
    einleitung: string,
  ): { readonly ok: false; readonly fehler: Anwendungsfehler } {
    return fehlschlag({
      code: "nicht-gefunden",
      meldung: `${einleitung} Es ist keine Person mit der ID ${id} erfasst.`,
    });
  }

  /** Die erfasste Person zur ID oder der passende Fehler. */
  async function erfasstePerson(
    id: unknown,
    einleitung: string,
  ): Promise<Ergebnis<Person>> {
    const geprueft = pruefeId(id, einleitung);
    if (!geprueft.ok) {
      return geprueft;
    }
    const person = await repositories.personen.finde(geprueft.wert);
    return person === undefined
      ? nichtErfasst(geprueft.wert, einleitung)
      : erfolg(person);
  }

  /** Warnungen zu einer Person, geprüft gegen alle erfassten Personen. */
  async function warnungen(person: Person): Promise<Warnung[]> {
    const [personen, elternKindBeziehungen] = await Promise.all([
      repositories.personen.alle(),
      repositories.elternKindBeziehungen.alle(),
    ]);
    return warnungenZurPerson(person, { personen, elternKindBeziehungen });
  }

  async function setzeArchiviert(
    id: unknown,
    archiviert: boolean,
    einleitung: string,
  ): Promise<Ergebnis<Person>> {
    const geprueft = pruefeId(id, einleitung);
    if (!geprueft.ok) {
      return geprueft;
    }
    const person = await repositories.personen.setzeArchiviert(
      geprueft.wert,
      archiviert,
    );
    return person === undefined
      ? nichtErfasst(geprueft.wert, einleitung)
      : erfolg(person);
  }

  return {
    async legeAn(angaben) {
      const geprueft = pruefeEingabe(neuePersonSchema, angaben, {
        einleitung: "Die Person kann nicht angelegt werden.",
        bezeichnungen: BEZEICHNUNGEN,
      });
      if (!geprueft.ok) {
        return geprueft;
      }
      const person = erstellePerson(
        personIdSchema().parse(neueId()),
        geprueft.wert,
      );
      const hinweise = await warnungen(person);
      return erfolg({
        person: await repositories.personen.legeAn(person),
        warnungen: hinweise,
      });
    },

    async bearbeite(id, aenderung) {
      const einleitung = "Die Person kann nicht geändert werden.";
      const geprueftId = pruefeId(id, einleitung);
      if (!geprueftId.ok) {
        return geprueftId;
      }
      const geprueft = pruefeEingabe(personAenderungSchema, aenderung, {
        einleitung,
        bezeichnungen: BEZEICHNUNGEN,
      });
      if (!geprueft.ok) {
        return geprueft;
      }
      const vorhanden = await erfasstePerson(geprueftId.wert, einleitung);
      if (!vorhanden.ok) {
        return vorhanden;
      }
      const geaendert = aenderePerson(vorhanden.wert, geprueft.wert);
      const hinweise = await warnungen(geaendert);
      const gespeichert = await repositories.personen.aktualisiere(geaendert);
      return gespeichert === undefined
        ? nichtErfasst(geaendert.id, einleitung)
        : erfolg({ person: gespeichert, warnungen: hinweise });
    },

    finde: (id) => erfasstePerson(id, "Die Person kann nicht geladen werden."),

    async suche(suchbegriff) {
      const geprueft = pruefeEingabe(suchbegriffSchema, suchbegriff, {
        einleitung: "Die Suche ist nicht möglich.",
        feld: "suchbegriff",
      });
      if (!geprueft.ok) {
        return geprueft;
      }
      return erfolg(await repositories.personen.suche(geprueft.wert));
    },

    archiviere: (id) =>
      setzeArchiviert(id, true, "Die Person kann nicht archiviert werden."),

    stelleWiederHer: (id) =>
      setzeArchiviert(
        id,
        false,
        "Die Person kann nicht wiederhergestellt werden.",
      ),

    async loesche(id) {
      const einleitung = "Die Person kann nicht gelöscht werden.";
      const vorhanden = await erfasstePerson(id, einleitung);
      if (!vorhanden.ok) {
        return vorhanden;
      }
      const person = vorhanden.wert;
      const verweise = await verweiseAuf(repositories, person.id);
      if (
        verweise.elternKindBeziehungen.length > 0 ||
        verweise.partnerschaften.length > 0
      ) {
        return fehlschlag(blockiert(verweise));
      }
      try {
        return (await repositories.personen.loesche(person.id))
          ? erfolg(person)
          : nichtErfasst(person.id, einleitung);
      } catch (fehler) {
        // Zwischen Prüfung und Löschen ist ein Verweis hinzugekommen; die
        // Datenbank hat das Löschen verhindert.
        if (
          fehler instanceof Speicherfehler &&
          fehler.code === "verweise-bestehen"
        ) {
          return fehlschlag(
            blockiert(await verweiseAuf(repositories, person.id)),
          );
        }
        throw fehler;
      }
    },

    async beziehungen(id) {
      const einleitung =
        "Die Beziehungen der Person können nicht geladen werden.";
      const geprueft = pruefeId(id, einleitung);
      if (!geprueft.ok) {
        return geprueft;
      }
      return repositories.transaktion(
        async (tx): Promise<Ergebnis<BeziehungenEinerPerson>> => {
          const person = await tx.personen.finde(geprueft.wert);
          if (person === undefined) {
            return nichtErfasst(geprueft.wert, einleitung);
          }
          return erfolg(
            ordneBeziehungen(person.id, await verweiseAuf(tx, person.id)),
          );
        },
        { nurLesend: true },
      );
    },
  };
}

/**
 * Was auf die Person verweist, samt den Lebensereignissen ihrer
 * Partnerschaften und den übrigen beteiligten Personen, jeweils in
 * Erfassungsreihenfolge.
 */
async function verweiseAuf(
  repositories: Repositories,
  id: PersonId,
): Promise<VerweiseAufPerson> {
  const [elternKindBeziehungen, partnerschaften] = await Promise.all([
    repositories.elternKindBeziehungen.zuPerson(id),
    repositories.partnerschaften.zuPerson(id),
  ]);
  const lebensereignisse = (
    await Promise.all(
      partnerschaften.map((partnerschaft) =>
        repositories.lebensereignisse.zuPartnerschaft(partnerschaft.id),
      ),
    )
  ).flat();
  const beteiligte = new Set<PersonId>([
    ...elternKindBeziehungen.flatMap((beziehung) => [
      beziehung.elternteilId,
      beziehung.kindId,
    ]),
    ...partnerschaften.flatMap((partnerschaft) => partnerschaft.personIds),
  ]);
  beteiligte.delete(id);
  const personen =
    beteiligte.size === 0
      ? []
      : (await repositories.personen.alle()).filter((person) =>
          beteiligte.has(person.id),
        );
  return {
    elternKindBeziehungen,
    partnerschaften,
    lebensereignisse,
    personen,
  };
}

/** Meldung und Verweise eines blockierten Löschens. */
function blockiert(verweise: VerweiseAufPerson): LoeschenBlockiert {
  const beziehungen = verweise.elternKindBeziehungen.length;
  const partnerschaften = verweise.partnerschaften.length;
  const ereignisse = verweise.lebensereignisse.length;
  const teile: string[] = [];
  if (beziehungen > 0) {
    teile.push(
      `${beziehungen} ${beziehungen === 1 ? "Eltern-Kind-Beziehung" : "Eltern-Kind-Beziehungen"}`,
    );
  }
  if (partnerschaften > 0) {
    const mitEreignissen =
      ereignisse === 0
        ? ""
        : ` mit ${ereignisse} ${ereignisse === 1 ? "Lebensereignis" : "Lebensereignissen"}`;
    teile.push(
      `${partnerschaften} ${partnerschaften === 1 ? "Partnerschaft" : "Partnerschaften"}${mitEreignissen}`,
    );
  }
  return {
    code: "verweise-bestehen",
    meldung:
      `Die Person kann nicht gelöscht werden, solange Verweise auf sie bestehen: ${teile.join(" und ")}. ` +
      "Bitte zuerst diese Verweise entfernen oder die Person stattdessen archivieren; es wird nichts automatisch mitgelöscht.",
    verweise,
  };
}
