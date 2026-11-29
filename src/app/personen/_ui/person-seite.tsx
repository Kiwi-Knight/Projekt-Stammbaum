"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import type { Anwendungsfehler } from "@/application/anwendungsfall";
import type { LoeschenBlockiert } from "@/application/personen";
import { anzeigename } from "@/domain/anzeigename";
import type { Person } from "@/domain/person";

import type { Antwort } from "../../_ui/api-client";
import { Fehlermeldung, RueckmeldungAnzeige } from "../../_ui/meldungen";
import {
  hinterlegeRueckmeldung,
  type Rueckmeldung,
  useRueckmeldung,
} from "../../_ui/rueckmeldung";
import { BeziehungenAbschnitt } from "./beziehungen-abschnitt";
import { formularfehlerAus, formularwerteAus } from "./formular";
import { PersonAngaben } from "./person-angaben";
import { PersonFormular } from "./person-formular";
import { personenApi } from "./personen-api";
import { Verweisliste } from "./verweisliste";

type Modus = "anzeigen" | "bearbeiten" | "loeschen";

/**
 * Eine Person: Angaben ansehen und bearbeiten, archivieren, wiederherstellen
 * und geführt löschen. Ist das Löschen blockiert, zeigt die Seite die
 * Verweise und bietet das Archivieren als Alternative an. Darunter stehen
 * ihre Beziehungen (Eltern, Kinder, Partnerschaften mit Lebensereignissen).
 */
export function PersonSeite({ id }: { readonly id: string }) {
  const router = useRouter();
  const [geladen, setGeladen] = useState<Antwort<Person, Anwendungsfehler>>();
  const [rueckmeldung, setRueckmeldung] = useRueckmeldung(`/personen/${id}`);
  const [modus, setModus] = useState<Modus>("anzeigen");
  const [blockiert, setBlockiert] = useState<LoeschenBlockiert>();
  const [fehler, setFehler] = useState<string>();
  const [sendet, setSendet] = useState(false);

  useEffect(() => {
    let aktuell = true;
    void personenApi.finde(id).then((antwort) => {
      if (aktuell) {
        setGeladen(antwort);
      }
    });
    return () => {
      aktuell = false;
    };
  }, [id]);

  if (geladen === undefined) {
    return <p>Lädt …</p>;
  }
  if (!geladen.ok) {
    return (
      <>
        <h1>Person</h1>
        <Fehlermeldung meldung={geladen.fehler.meldung} />
        <p>
          <Link href="/personen">Zur Personenliste</Link>
        </p>
      </>
    );
  }
  const person = geladen.wert;
  const name = anzeigename(person);

  /** Zeigt den neuen Stand der Person mit einer Rückmeldung. */
  function zeige(neu: Person, meldung: Rueckmeldung) {
    setGeladen({ ok: true, wert: neu });
    setRueckmeldung(meldung);
    setModus("anzeigen");
  }

  function beginne(neuerModus: Modus) {
    setModus(neuerModus);
    setRueckmeldung(undefined);
    setFehler(undefined);
    setBlockiert(undefined);
  }

  /** Führt einen Schritt aus; Schaltflächen sind solange gesperrt. */
  async function fuehreAus(schritt: () => Promise<"bleiben" | "verlassen">) {
    if (sendet) {
      return;
    }
    setSendet(true);
    setRueckmeldung(undefined);
    setFehler(undefined);
    setBlockiert(undefined);
    if ((await schritt()) === "bleiben") {
      setSendet(false);
    }
  }

  const archivieren = () =>
    fuehreAus(async () => {
      const antwort = await personenApi.archiviere(id);
      if (!antwort.ok) {
        setFehler(antwort.fehler.meldung);
        return "bleiben";
      }
      zeige(antwort.wert, {
        meldung: `„${anzeigename(antwort.wert)}“ ist archiviert. Die Person erscheint nicht mehr in den Stammbaumansichten, bleibt aber in der Suche (markiert) und lässt sich wiederherstellen. Verweise auf sie bleiben erhalten.`,
      });
      return "bleiben";
    });

  const wiederherstellen = () =>
    fuehreAus(async () => {
      const antwort = await personenApi.stelleWiederHer(id);
      if (!antwort.ok) {
        setFehler(antwort.fehler.meldung);
        return "bleiben";
      }
      zeige(antwort.wert, {
        meldung: `„${anzeigename(antwort.wert)}“ ist wiederhergestellt.`,
      });
      return "bleiben";
    });

  const loeschen = () =>
    fuehreAus(async () => {
      const antwort = await personenApi.loesche(id);
      if (antwort.ok) {
        hinterlegeRueckmeldung("/personen", {
          meldung: `„${anzeigename(antwort.wert)}“ ist gelöscht.`,
        });
        router.replace("/personen");
        return "verlassen";
      }
      setModus("anzeigen");
      if (antwort.fehler.code === "verweise-bestehen") {
        setBlockiert(antwort.fehler);
      } else {
        setFehler(antwort.fehler.meldung);
      }
      return "bleiben";
    });

  async function speichern(aenderung: Readonly<Record<string, unknown>>) {
    if (Object.keys(aenderung).length === 0) {
      zeige(person, { meldung: "Es wurde nichts geändert." });
      return undefined;
    }
    const antwort = await personenApi.bearbeite(id, aenderung);
    if (!antwort.ok) {
      return formularfehlerAus(antwort.fehler);
    }
    zeige(antwort.wert.person, {
      meldung: "Die Änderungen sind gespeichert.",
      warnungen: antwort.wert.warnungen,
    });
    return undefined;
  }

  return (
    <>
      <p>
        <Link href="/personen">← Personen</Link>
      </p>
      <h1>{name}</h1>
      {person.archiviert && (
        <p className="archivhinweis">
          <span className="marke">archiviert</span> Die Person ist in den
          Stammbaumansichten ausgeblendet; Verweise auf sie bleiben erhalten.
        </p>
      )}
      {rueckmeldung !== undefined && (
        <RueckmeldungAnzeige rueckmeldung={rueckmeldung} />
      )}
      {fehler !== undefined && <Fehlermeldung meldung={fehler} />}
      {blockiert !== undefined && (
        <>
          <Verweisliste personId={person.id} blockiert={blockiert} />
          {!person.archiviert && (
            <p>
              <button type="button" onClick={archivieren} disabled={sendet}>
                Stattdessen archivieren
              </button>
            </p>
          )}
        </>
      )}

      {modus === "bearbeiten" ? (
        <PersonFormular
          anfang={formularwerteAus(person)}
          nurGeaenderte
          aktion="Änderungen speichern"
          speichern={speichern}
          abbrechen={
            <button type="button" onClick={() => beginne("anzeigen")}>
              Abbrechen
            </button>
          }
        />
      ) : (
        <>
          <div className="aktionen">
            {!person.archiviert && (
              <Link href={`/stammbaum/${person.id}`} className="knopf">
                Im Stammbaum zeigen
              </Link>
            )}
            <button
              type="button"
              onClick={() => beginne("bearbeiten")}
              disabled={sendet}
            >
              Bearbeiten
            </button>
            {person.archiviert ? (
              <button
                type="button"
                onClick={wiederherstellen}
                disabled={sendet}
              >
                Wiederherstellen
              </button>
            ) : (
              <button type="button" onClick={archivieren} disabled={sendet}>
                Archivieren
              </button>
            )}
            <button
              type="button"
              className="gefahr"
              onClick={() => beginne("loeschen")}
              disabled={sendet}
            >
              Löschen …
            </button>
          </div>
          {modus === "loeschen" && (
            <div className="bestaetigung">
              <p>
                <strong>„{name}“ endgültig löschen?</strong> Das lässt sich
                nicht rückgängig machen. Gelöscht wird nur, wenn keine
                Eltern-Kind-Beziehung und keine Partnerschaft mehr auf die
                Person verweist; sonst bleibt alles unverändert, und die
                Verweise werden angezeigt. Wer die Person nur ausblenden möchte,
                archiviert sie stattdessen.
              </p>
              <div className="aktionen">
                <button
                  type="button"
                  className="gefahr"
                  onClick={loeschen}
                  disabled={sendet}
                >
                  Endgültig löschen
                </button>
                <button type="button" onClick={() => beginne("anzeigen")}>
                  Abbrechen
                </button>
              </div>
            </div>
          )}
          <PersonAngaben person={person} />
          <BeziehungenAbschnitt
            person={person}
            geaendert={() => {
              // Meldungen der Seite, etwa blockierende Verweise, sind jetzt veraltet.
              setRueckmeldung(undefined);
              setFehler(undefined);
              setBlockiert(undefined);
            }}
          />
        </>
      )}
    </>
  );
}
