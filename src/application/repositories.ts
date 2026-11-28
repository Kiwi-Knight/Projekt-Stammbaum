/**
 * Repository-Schnittstellen – die Grenze zwischen den Anwendungsfällen und der
 * Datenhaltung.
 *
 * Grundlage: docs/ARCHITECTURE.md, Abschnitte „Schichtengrenzen“ und
 * „Datenhaltung“.
 *
 * - Die Application-Schicht definiert die Schnittstellen, die
 *   Infrastructure-Schicht setzt sie um (PostgreSQL:
 *   `src/infrastructure/db/repositories.ts`). Anwendungsfälle kennen nur diese
 *   Schnittstellen.
 * - Repositories speichern und liefern Domain-Werte unverändert, samt stabiler
 *   IDs und Teildatum-Präzision. Jeden zu schreibenden und jeden gelesenen
 *   Datensatz prüfen sie mit dem Domain-Schema. Regeln über mehrere Datensätze
 *   (Validierung, Warnungen) prüfen die Anwendungsfälle mit der Domain.
 * - Listen kommen in Erfassungsreihenfolge, also in der Reihenfolge, in der
 *   die Einträge angelegt wurden; Aktualisieren ändert sie nicht. Damit stehen
 *   undatierte Einträge nach `ordneNachTeildatum` in der Reihenfolge ihrer
 *   Erfassung (docs/DOMAIN_MODEL.md, „Sortierung gemischter Präzision“).
 * - „Nicht gefunden“ ist ein Rückgabewert. Verstößt ein Zugriff gegen die
 *   Datenhaltung, wirft das Repository einen `Speicherfehler` mit
 *   verständlicher Meldung.
 */

import type { ElternKindBeziehung } from "@/domain/eltern-kind-beziehung";
import type { Lebensereignis } from "@/domain/lebensereignis";
import type { Partnerschaft, PartnerschaftId } from "@/domain/partnerschaft";
import type { Person, PersonId } from "@/domain/person";

/** Gemeinsame Zugriffe auf eine Entität mit stabiler ID. */
export interface EntitaetRepository<E extends { readonly id: string }> {
  /**
   * Speichert eine neue Entität und liefert sie so, wie sie gespeichert ist.
   * Wirft einen `Speicherfehler`, wenn die ID schon vergeben ist, ein Verweis
   * ins Leere zeigt oder die Angaben gegen das Domain-Schema verstoßen.
   */
  legeAn(entitaet: E): Promise<E>;
  /** Die Entität mit dieser ID oder `undefined`, wenn es sie nicht gibt. */
  finde(id: E["id"]): Promise<E | undefined>;
  /** Alle Entitäten in Erfassungsreihenfolge. */
  alle(): Promise<E[]>;
  /**
   * Überschreibt die gespeicherte Entität mit derselben ID und liefert sie so,
   * wie sie gespeichert ist; `undefined`, wenn es sie nicht gibt. Fehler wie
   * bei `legeAn`.
   */
  aktualisiere(entitaet: E): Promise<E | undefined>;
  /**
   * Löscht die Entität; `false`, wenn es sie nicht gibt. Verweisen noch andere
   * Datensätze auf sie, bleibt sie erhalten, und es kommt ein `Speicherfehler`
   * („verweise-bestehen“). Welche Verweise das sind, ermitteln die
   * Anwendungsfälle über die Abfragen der übrigen Repositories.
   */
  loesche(id: E["id"]): Promise<boolean>;
}

export interface PersonRepository extends EntitaetRepository<Person> {
  /**
   * Personen, die zum Suchbegriff passen, nach den Regeln der Domain
   * (`suchePersonen`, docs/DOMAIN_MODEL.md „Person“): Jedes Wort muss im
   * Vor-, Nach- oder Geburtsnamen vorkommen, Schreibvarianten wie ä/ae gelten
   * als gleich, ein leerer Suchbegriff liefert alle. Archivierte Personen sind
   * enthalten und an `archiviert` erkennbar. Reihenfolge:
   * Erfassungsreihenfolge.
   */
  suche(suchbegriff: string): Promise<Person[]>;
  /**
   * Setzt das Archiv-Kennzeichen und liefert die gespeicherte Person;
   * `undefined`, wenn es sie nicht gibt. Die übrigen Angaben bleiben
   * unverändert.
   */
  setzeArchiviert(
    id: PersonId,
    archiviert: boolean,
  ): Promise<Person | undefined>;
}

export interface ElternKindBeziehungRepository extends EntitaetRepository<ElternKindBeziehung> {
  /** Beziehungen, in denen die Person Elternteil oder Kind ist. */
  zuPerson(personId: PersonId): Promise<ElternKindBeziehung[]>;
}

export interface PartnerschaftRepository extends EntitaetRepository<Partnerschaft> {
  /** Partnerschaften, an denen die Person beteiligt ist. */
  zuPerson(personId: PersonId): Promise<Partnerschaft[]>;
}

export interface LebensereignisRepository extends EntitaetRepository<Lebensereignis> {
  /** Lebensereignisse, die zu der Partnerschaft gehören. */
  zuPartnerschaft(partnerschaftId: PartnerschaftId): Promise<Lebensereignis[]>;
}

/** Zugang zu allen Repositories, für die Anwendungsfälle. */
export interface Repositories {
  readonly personen: PersonRepository;
  readonly elternKindBeziehungen: ElternKindBeziehungRepository;
  readonly partnerschaften: PartnerschaftRepository;
  readonly lebensereignisse: LebensereignisRepository;
  /**
   * Führt `arbeit` in einer Transaktion aus: Alle Änderungen über die
   * übergebenen Repositories werden gemeinsam übernommen. Wirft `arbeit` einen
   * Fehler, wird keine von ihnen übernommen, und der Fehler wird
   * weitergereicht.
   *
   * `arbeit` greift nur über die übergebenen Repositories zu. Sie darf Zugriffe
   * auch parallel anstoßen (`Promise.all`); die Repositories führen sie in der
   * Reihenfolge des Aufrufs nacheinander aus. Eine Transaktion innerhalb einer
   * Transaktion gilt dabei als ein Zugriff.
   */
  transaktion<T>(
    arbeit: (repositories: Repositories) => Promise<T>,
    optionen?: Transaktionsoptionen,
  ): Promise<T>;
}

export interface Transaktionsoptionen {
  /**
   * Nur lesen, und zwar einen einheitlichen Stand: Alle Zugriffe sehen die
   * Daten so, wie sie zu Beginn der Transaktion gespeichert waren, auch wenn
   * zugleich anderswo gespeichert wird. Schreibzugriffe scheitern. Gedacht für
   * Lesevorgänge über mehrere Listen, etwa den Export. Innerhalb einer
   * laufenden Transaktion bleibt es bei deren Art.
   */
  readonly nurLesend?: boolean;
}

export type SpeicherfehlerCode =
  /** Eine Entität mit dieser ID ist bereits gespeichert. */
  | "id-bereits-vergeben"
  /** Ein Verweis zeigt auf einen Datensatz, der nicht gespeichert ist. */
  | "verweis-fehlt"
  /** Andere Datensätze verweisen noch auf den zu löschenden. */
  | "verweise-bestehen"
  /** Die zu schreibenden Angaben verstoßen gegen das Domain-Schema. */
  | "ungueltige-angaben"
  /** Ein gespeicherter Datensatz verstößt gegen das Domain-Schema. */
  | "ungueltiger-datensatz";

/** Ein Zugriff verstößt gegen die Datenhaltung; `message` ist verständlich. */
export class Speicherfehler extends Error {
  readonly code: SpeicherfehlerCode;

  constructor(
    code: SpeicherfehlerCode,
    meldung: string,
    optionen?: ErrorOptions,
  ) {
    super(meldung, optionen);
    this.name = "Speicherfehler";
    this.code = code;
  }
}
