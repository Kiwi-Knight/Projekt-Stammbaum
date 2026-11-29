"use client";

import Link from "next/link";
import { type KeyboardEvent, useState } from "react";

import type { Anwendungsfehler } from "@/application/anwendungsfall";
import type { Person } from "@/domain/person";

import type { Antwort } from "../../_ui/api-client";
import { Fehlermeldung } from "../../_ui/meldungen";
import { type BeteiligtePerson, beteiligtePerson } from "./beziehungen";
import { PersonMitDaten } from "./beziehungsliste";
import { personenApi } from "./personen-api";

/**
 * Wählt eine erfasste Person über die Personensuche aus (Feld eines
 * Beziehungsformulars). Die Person der Seite selbst wird nicht angeboten; ob
 * eine Beziehung zulässig ist, prüft die Application-Schicht.
 */
export function Personenauswahl({
  id,
  bezeichnung,
  gewaehlt,
  waehle,
  ohne,
  fehler,
}: {
  readonly id: string;
  readonly bezeichnung: string;
  readonly gewaehlt: BeteiligtePerson | undefined;
  readonly waehle: (person: BeteiligtePerson | undefined) => void;
  /** Die Person der Seite; sie erscheint nicht unter den Treffern. */
  readonly ohne: string;
  readonly fehler: string | undefined;
}) {
  const [begriff, setBegriff] = useState("");
  const [treffer, setTreffer] = useState<Antwort<Person[], Anwendungsfehler>>();
  const [sucht, setSucht] = useState(false);
  const hinweisId = `${id}-hinweis`;
  const fehlerId = `${id}-fehler`;

  async function suchen() {
    if (sucht) {
      return;
    }
    setSucht(true);
    setTreffer(await personenApi.suche(begriff.trim()));
    setSucht(false);
  }

  /** Die Eingabetaste sucht, statt das Formular abzusenden. */
  function taste(ereignis: KeyboardEvent<HTMLInputElement>) {
    if (ereignis.key === "Enter") {
      ereignis.preventDefault();
      void suchen();
    }
  }

  const feldfehler = fehler !== undefined && (
    <p id={fehlerId} className="feldfehler">
      {fehler}
    </p>
  );

  if (gewaehlt !== undefined) {
    return (
      <div className="feld personenauswahl">
        <span className="feldname">{bezeichnung}</span>
        <p className="gewaehlt">
          <PersonMitDaten person={gewaehlt} />
          <button
            type="button"
            onClick={() => {
              setTreffer(undefined);
              waehle(undefined);
            }}
          >
            Andere Person wählen
          </button>
        </p>
        {feldfehler}
      </div>
    );
  }

  const angeboten = treffer?.ok
    ? treffer.wert.filter((person) => person.id !== ohne)
    : [];
  return (
    <div className="feld personenauswahl">
      <label htmlFor={id}>{bezeichnung}</label>
      <div className="suchzeile">
        <input
          id={id}
          type="search"
          value={begriff}
          onChange={(ereignis) => setBegriff(ereignis.target.value)}
          onKeyDown={taste}
          aria-invalid={fehler === undefined ? undefined : true}
          aria-describedby={
            fehler === undefined ? hinweisId : `${hinweisId} ${fehlerId}`
          }
        />
        <button type="button" onClick={() => void suchen()} disabled={sucht}>
          {sucht ? "Sucht …" : "Suchen"}
        </button>
      </div>
      <p id={hinweisId} className="hinweis">
        Gesucht wird unter den erfassten Personen nach Vor-, Nach- und
        Geburtsnamen; ohne Suchbegriff erscheinen alle. Eine neue Person zuerst
        unter <Link href="/personen/neu">Neue Person</Link> anlegen.
      </p>
      {feldfehler}
      {treffer !== undefined && !treffer.ok && (
        <Fehlermeldung meldung={treffer.fehler.meldung} />
      )}
      {treffer?.ok &&
        (angeboten.length === 0 ? (
          <p>Keine Person gefunden.</p>
        ) : (
          <ul className="trefferliste auswahlliste">
            {angeboten.map((person) => {
              const beteiligt = beteiligtePerson(person);
              return (
                <li
                  key={person.id}
                  className={person.archiviert ? "archiviert" : undefined}
                >
                  <span className="name">{beteiligt.name}</span>
                  {beteiligt.lebensdaten !== "" && (
                    <span className="lebensdaten">{beteiligt.lebensdaten}</span>
                  )}
                  {person.archiviert && (
                    <span className="marke">archiviert</span>
                  )}
                  <button
                    type="button"
                    onClick={() => waehle(beteiligt)}
                    aria-label={`„${beteiligt.name}“ auswählen`}
                  >
                    Auswählen
                  </button>
                </li>
              );
            })}
          </ul>
        ))}
    </div>
  );
}
