"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";

import type { Anwendungsfehler } from "@/application/anwendungsfall";
import type { Person } from "@/domain/person";

import type { Antwort } from "../../_ui/api-client";
import { useHydriert } from "../../_ui/hydriert";
import { Fehlermeldung, RueckmeldungAnzeige } from "../../_ui/meldungen";
import { useRueckmeldung } from "../../_ui/rueckmeldung";
import { personenApi } from "./personen-api";
import { Trefferliste } from "./trefferliste";

/** Text zur Anzahl, z. B. „12 Personen, davon 1 archiviert“. */
function anzahlText(personen: readonly Person[]): string {
  const archiviert = personen.filter((person) => person.archiviert).length;
  const anzahl = `${personen.length} ${personen.length === 1 ? "Person" : "Personen"}`;
  return archiviert === 0
    ? anzahl
    : `${anzahl}, davon ${archiviert} archiviert`;
}

/**
 * Liste und Suche. Der Suchbegriff steht in der Adresse (`?suche=…`), damit
 * der Weg zurück von einer Person wieder zu denselben Treffern führt.
 */
export function Personenliste({ suche }: { readonly suche: string }) {
  const router = useRouter();
  const [eingabe, setEingabe] = useState(suche);
  const [geladen, setGeladen] = useState<Antwort<Person[], Anwendungsfehler>>();
  const [rueckmeldung] = useRueckmeldung("/personen");
  const hydriert = useHydriert();

  useEffect(() => {
    let aktuell = true;
    void personenApi.suche(suche).then((antwort) => {
      if (aktuell) {
        setGeladen(antwort);
      }
    });
    return () => {
      aktuell = false;
    };
  }, [suche]);

  function suchen(ereignis: FormEvent<HTMLFormElement>) {
    ereignis.preventDefault();
    const begriff = eingabe.trim();
    router.push(
      begriff === ""
        ? "/personen"
        : `/personen?${new URLSearchParams({ suche: begriff })}`,
    );
  }

  return (
    <>
      <div className="seitenkopf">
        <h1>Personen</h1>
        <Link href="/personen/neu" className="knopf">
          Neue Person
        </Link>
      </div>
      {rueckmeldung !== undefined && (
        <RueckmeldungAnzeige rueckmeldung={rueckmeldung} />
      )}
      <form role="search" className="suche" onSubmit={suchen}>
        <fieldset className="huelle" disabled={!hydriert}>
          <label htmlFor="suchbegriff">Suche nach Namen</label>
          <div className="suchzeile">
            <input
              id="suchbegriff"
              type="search"
              value={eingabe}
              onChange={(ereignis) => setEingabe(ereignis.target.value)}
              aria-describedby="suchhinweis"
            />
            <button type="submit">Suchen</button>
            {suche !== "" && <Link href="/personen">Alle anzeigen</Link>}
          </div>
          <p id="suchhinweis" className="hinweis">
            Durchsucht Vor-, Nach- und Geburtsnamen, auch Teile davon; „Mueller“
            findet auch „Müller“. Archivierte Personen sind markiert.
          </p>
        </fieldset>
      </form>
      {geladen === undefined ? (
        <p>Lädt …</p>
      ) : !geladen.ok ? (
        <Fehlermeldung meldung={geladen.fehler.meldung} />
      ) : (
        <>
          <p className="anzahl">
            {anzahlText(geladen.wert)}, in der Reihenfolge der Erfassung
          </p>
          <Trefferliste personen={geladen.wert} />
        </>
      )}
    </>
  );
}
