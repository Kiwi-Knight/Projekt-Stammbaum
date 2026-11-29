import Link from "next/link";
import type { ReactNode } from "react";

import type { Lebensereignis } from "@/domain/lebensereignis";

import type {
  AndereRolle,
  BeteiligtePerson,
  Beziehungsanzeige,
  ElternKindEintrag,
  EreignisEintrag,
  PartnerschaftEintrag,
} from "./beziehungen";

/** Was auf der Seite gerade bearbeitet oder zum Entfernen bestätigt wird. */
export type Offen =
  | { readonly art: "elternteil-neu" }
  | { readonly art: "kind-neu" }
  | {
      readonly art: "elternkind-aendern";
      readonly eintrag: ElternKindEintrag;
      readonly rolle: AndereRolle;
    }
  | {
      readonly art: "elternkind-entfernen";
      readonly eintrag: ElternKindEintrag;
      readonly rolle: AndereRolle;
    }
  | { readonly art: "partnerschaft-neu" }
  | {
      readonly art: "partnerschaft-aendern";
      readonly eintrag: PartnerschaftEintrag;
    }
  | {
      readonly art: "partnerschaft-entfernen";
      readonly eintrag: PartnerschaftEintrag;
      /** Die Ereignisse, deren Mitentfernen bestätigt wird. */
      readonly ereignisse: readonly Lebensereignis[];
      /** Hinweis, wenn sich der Stand seit der ersten Rückfrage geändert hat. */
      readonly hinweis?: string;
    }
  | {
      readonly art: "ereignis-neu";
      readonly partnerschaft: PartnerschaftEintrag;
    }
  | {
      readonly art: "ereignis-aendern";
      readonly eintrag: EreignisEintrag;
      readonly partnerschaft: PartnerschaftEintrag;
    }
  | {
      readonly art: "ereignis-entfernen";
      readonly eintrag: EreignisEintrag;
      readonly partnerschaft: PartnerschaftEintrag;
    };

/** Der Platz, an dem das Formular oder die Rückfrage erscheint. */
export function platzVon(offen: Offen): string {
  switch (offen.art) {
    case "elternteil-neu":
      return "eltern";
    case "kind-neu":
      return "kinder";
    case "partnerschaft-neu":
      return "partnerschaften";
    case "elternkind-aendern":
    case "elternkind-entfernen":
      return `elternkind:${offen.eintrag.beziehung.id}`;
    case "partnerschaft-aendern":
    case "partnerschaft-entfernen":
      return `partnerschaft:${offen.eintrag.partnerschaft.id}`;
    case "ereignis-neu":
      return `ereignisse:${offen.partnerschaft.partnerschaft.id}`;
    case "ereignis-aendern":
    case "ereignis-entfernen":
      return `ereignis:${offen.eintrag.ereignis.id}`;
  }
}

/** Eine Person mit Verweis auf ihre Seite, ihren bekannten Lebensdaten und gegebenenfalls „archiviert“. */
export function PersonMitDaten({
  person,
}: {
  readonly person: BeteiligtePerson;
}) {
  return (
    <>
      <Link href={`/personen/${person.id}`}>{person.name}</Link>
      {person.lebensdaten !== "" && (
        <span className="lebensdaten">{person.lebensdaten}</span>
      )}
      {person.archiviert && <span className="marke">archiviert</span>}
    </>
  );
}

interface Bedienung {
  /** Solange etwas offen ist oder gespeichert wird, ruhen die übrigen Schaltflächen. */
  readonly gesperrt: boolean;
  readonly oeffne: (offen: Offen) => void;
  /** Das Formular oder die Rückfrage an diesem Platz, sonst nichts. */
  readonly platz: (schluessel: string) => ReactNode;
}

/** Schaltflächen „Ändern“ und „Entfernen …“ eines Eintrags. */
function Eintragsaktionen({
  gegenstand,
  gesperrt,
  aendern,
  entfernen,
}: {
  /** Wofür die Schaltflächen stehen, für Screenreader, z. B. „Beziehung zu „Anna““. */
  readonly gegenstand: string;
  readonly gesperrt: boolean;
  readonly aendern: () => void;
  readonly entfernen: () => void;
}) {
  return (
    <span className="eintragsaktionen">
      <button
        type="button"
        onClick={aendern}
        disabled={gesperrt}
        aria-label={`${gegenstand} ändern`}
      >
        Ändern
      </button>
      <button
        type="button"
        className="gefahr"
        onClick={entfernen}
        disabled={gesperrt}
        aria-label={`${gegenstand} entfernen`}
      >
        Entfernen …
      </button>
    </span>
  );
}

function ElternKindListe({
  eintraege,
  rolle,
  leer,
  bedienung,
}: {
  readonly eintraege: readonly ElternKindEintrag[];
  readonly rolle: AndereRolle;
  readonly leer: string;
  readonly bedienung: Bedienung;
}) {
  const { gesperrt, oeffne, platz } = bedienung;
  if (eintraege.length === 0) {
    return <p className="leer">{leer}</p>;
  }
  return (
    <ul className="beziehungsliste">
      {eintraege.map((eintrag) => (
        <li
          key={eintrag.beziehung.id}
          className={eintrag.person.archiviert ? "archiviert" : undefined}
        >
          <div className="eintrag">
            <span className="eintragstext">
              <PersonMitDaten person={eintrag.person} />
              <span className="beziehungsart">({eintrag.typ})</span>
            </span>
            <Eintragsaktionen
              gegenstand={`Beziehung zu „${eintrag.person.name}“`}
              gesperrt={gesperrt}
              aendern={() =>
                oeffne({ art: "elternkind-aendern", eintrag, rolle })
              }
              entfernen={() =>
                oeffne({ art: "elternkind-entfernen", eintrag, rolle })
              }
            />
          </div>
          {platz(`elternkind:${eintrag.beziehung.id}`)}
        </li>
      ))}
    </ul>
  );
}

function PartnerschaftPosten({
  eintrag,
  bedienung,
}: {
  readonly eintrag: PartnerschaftEintrag;
  readonly bedienung: Bedienung;
}) {
  const { gesperrt, oeffne, platz } = bedienung;
  const { partnerschaft, person, ereignisse } = eintrag;
  return (
    <li className={person.archiviert ? "archiviert" : undefined}>
      <div className="eintrag">
        <span className="eintragstext">
          {eintrag.art} mit <PersonMitDaten person={person} />
          <span className="beziehungsart">({eintrag.status})</span>
        </span>
        <Eintragsaktionen
          gegenstand={`Partnerschaft mit „${person.name}“`}
          gesperrt={gesperrt}
          aendern={() => oeffne({ art: "partnerschaft-aendern", eintrag })}
          entfernen={() =>
            oeffne({
              art: "partnerschaft-entfernen",
              eintrag,
              ereignisse: ereignisse.map(({ ereignis }) => ereignis),
            })
          }
        />
      </div>
      {platz(`partnerschaft:${partnerschaft.id}`)}
      <div className="ereignisse">
        {ereignisse.length === 0 ? (
          <p className="leer">Keine Lebensereignisse erfasst.</p>
        ) : (
          <ul className="ereignisliste">
            {ereignisse.map((ereigniseintrag) => (
              <li key={ereigniseintrag.ereignis.id}>
                <div className="eintrag">
                  <span className="eintragstext">{ereigniseintrag.text}</span>
                  <Eintragsaktionen
                    gegenstand={`Lebensereignis „${ereigniseintrag.text}“`}
                    gesperrt={gesperrt}
                    aendern={() =>
                      oeffne({
                        art: "ereignis-aendern",
                        eintrag: ereigniseintrag,
                        partnerschaft: eintrag,
                      })
                    }
                    entfernen={() =>
                      oeffne({
                        art: "ereignis-entfernen",
                        eintrag: ereigniseintrag,
                        partnerschaft: eintrag,
                      })
                    }
                  />
                </div>
                {platz(`ereignis:${ereigniseintrag.ereignis.id}`)}
              </li>
            ))}
          </ul>
        )}
        <p>
          <button
            type="button"
            onClick={() =>
              oeffne({ art: "ereignis-neu", partnerschaft: eintrag })
            }
            disabled={gesperrt}
            aria-label={`Lebensereignis zur Partnerschaft mit „${person.name}“ hinzufügen`}
          >
            Lebensereignis hinzufügen
          </button>
        </p>
        {platz(`ereignisse:${partnerschaft.id}`)}
      </div>
    </li>
  );
}

/**
 * Eltern, Kinder und Partnerschaften einer Person mit ihren Schaltflächen.
 * Formulare und Rückfragen setzt die Seite an ihren Platz (`platz`).
 */
export function Beziehungsliste({
  anzeige,
  ...bedienung
}: Bedienung & { readonly anzeige: Beziehungsanzeige }) {
  const { gesperrt, oeffne, platz } = bedienung;
  return (
    <>
      <section className="beziehungsgruppe">
        <h3>Eltern</h3>
        <ElternKindListe
          eintraege={anzeige.eltern}
          rolle="elternteil"
          leer="Keine Elternbeziehung erfasst."
          bedienung={bedienung}
        />
        {anzeige.elternhinweis !== undefined && (
          <p className="hinweis">{anzeige.elternhinweis}</p>
        )}
        {anzeige.elternplatzFrei && (
          <p>
            <button
              type="button"
              onClick={() => oeffne({ art: "elternteil-neu" })}
              disabled={gesperrt}
            >
              Elternteil hinzufügen
            </button>
          </p>
        )}
        {platz("eltern")}
      </section>

      <section className="beziehungsgruppe">
        <h3>Kinder</h3>
        <ElternKindListe
          eintraege={anzeige.kinder}
          rolle="kind"
          leer="Keine Kinder erfasst."
          bedienung={bedienung}
        />
        <p>
          <button
            type="button"
            onClick={() => oeffne({ art: "kind-neu" })}
            disabled={gesperrt}
          >
            Kind hinzufügen
          </button>
        </p>
        {platz("kinder")}
      </section>

      <section className="beziehungsgruppe">
        <h3>Partnerschaften</h3>
        {anzeige.partnerschaften.length === 0 ? (
          <p className="leer">Keine Partnerschaft erfasst.</p>
        ) : (
          <ul className="beziehungsliste">
            {anzeige.partnerschaften.map((eintrag) => (
              <PartnerschaftPosten
                key={eintrag.partnerschaft.id}
                eintrag={eintrag}
                bedienung={bedienung}
              />
            ))}
          </ul>
        )}
        {anzeige.partnerschaften.length > 1 && (
          <p className="hinweis">
            Geordnet nach dem frühesten bekannten Datum ihrer Lebensereignisse;
            Partnerschaften ohne Datum stehen am Ende.
          </p>
        )}
        <p>
          <button
            type="button"
            onClick={() => oeffne({ art: "partnerschaft-neu" })}
            disabled={gesperrt}
          >
            Partnerschaft hinzufügen
          </button>
        </p>
        {platz("partnerschaften")}
      </section>
    </>
  );
}
