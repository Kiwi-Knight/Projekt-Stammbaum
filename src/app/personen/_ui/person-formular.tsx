"use client";

import { type FormEvent, type ReactNode, useId, useState } from "react";

import { useHydriert } from "../../_ui/hydriert";
import { Fehlermeldung } from "../../_ui/meldungen";
import {
  angabenAus,
  datumsfehler,
  datumsvorschau,
  FELDER,
  FELDGRUPPEN,
  FELDNAMEN,
  type Feldname,
  type Formularfehler,
  type Formularwerte,
  geaenderteFelder,
} from "./formular";

export const DATUMSHINWEIS =
  "Zum Beispiel 12.06.1920, Juni 1920 oder 1920; leer lassen, wenn unbekannt.";

const KEINE_FEHLER: Formularfehler = { felder: {} };

export interface PersonFormularProps {
  /** Die Eingaben zu Beginn: leer oder die gespeicherten Angaben. */
  readonly anfang: Formularwerte;
  /** Beim Bearbeiten gehen nur die geänderten Angaben an die API. */
  readonly nurGeaenderte: boolean;
  /** Beschriftung der Schaltfläche zum Speichern. */
  readonly aktion: string;
  /**
   * Speichert die Angaben. Bei Erfolg verlässt die Seite das Formular und
   * gibt nichts zurück; sonst die Fehler, die das Formular anzeigt.
   */
  readonly speichern: (
    angaben: Readonly<Record<string, unknown>>,
  ) => Promise<Formularfehler | undefined>;
  /** Weg zurück, ohne zu speichern. */
  readonly abbrechen: ReactNode;
}

/**
 * Formular für die Angaben einer Person (erweiterter Kern). Keine Angabe ist
 * Pflicht; ein Datum wird nur so genau gespeichert, wie es eingegeben ist.
 */
export function PersonFormular({
  anfang,
  nurGeaenderte,
  aktion,
  speichern,
  abbrechen,
}: PersonFormularProps) {
  const formularId = useId();
  const hydriert = useHydriert();
  const [werte, setWerte] = useState(anfang);
  const [fehler, setFehler] = useState(KEINE_FEHLER);
  const [sendet, setSendet] = useState(false);

  function aendere(name: Feldname, wert: string) {
    setWerte((bisher) => ({ ...bisher, [name]: wert }));
    // Die Meldung zu einem Feld verschwindet, sobald es geändert wird.
    setFehler((bisher) => ({
      ...bisher,
      felder: { ...bisher.felder, [name]: undefined },
    }));
  }

  /** Ein unlesbares Datum wird schon beim Verlassen des Feldes gemeldet. */
  function pruefeDatum(name: Feldname) {
    const meldung = datumsfehler(werte[name]);
    if (meldung !== undefined) {
      setFehler((bisher) => ({
        ...bisher,
        felder: { ...bisher.felder, [name]: meldung },
      }));
    }
  }

  async function senden(ereignis: FormEvent<HTMLFormElement>) {
    ereignis.preventDefault();
    if (sendet) {
      return;
    }
    const pruefung = angabenAus(
      werte,
      nurGeaenderte ? geaenderteFelder(anfang, werte) : FELDNAMEN,
    );
    if (!pruefung.ok) {
      setFehler({
        felder: pruefung.fehler,
        allgemein: "Bitte die markierten Angaben prüfen.",
      });
      return;
    }
    setSendet(true);
    const ergebnis = await speichern(pruefung.angaben);
    // Bei Erfolg bleibt das Formular gesperrt, bis die Seite es verlässt.
    if (ergebnis !== undefined) {
      setFehler(ergebnis);
      setSendet(false);
    }
  }

  return (
    <form
      className="formular"
      noValidate
      autoComplete="off"
      onSubmit={(ereignis) => void senden(ereignis)}
    >
      {fehler.allgemein !== undefined && (
        <Fehlermeldung meldung={fehler.allgemein} />
      )}
      {/* Bis zur Hydrierung gesperrt, damit keine Eingabe verloren geht. */}
      <fieldset className="huelle" disabled={!hydriert}>
        {FELDGRUPPEN.map((gruppe) => (
          <fieldset key={gruppe.titel}>
            <legend>{gruppe.titel}</legend>
            {gruppe.felder.map((name) => (
              <Eingabefeld
                key={name}
                id={`${formularId}-${name}`}
                name={name}
                wert={werte[name]}
                fehler={fehler.felder[name]}
                aendere={aendere}
                verlassen={pruefeDatum}
              />
            ))}
          </fieldset>
        ))}
        <div className="aktionen">
          <button type="submit" disabled={sendet}>
            {sendet ? "Wird gespeichert …" : aktion}
          </button>
          {abbrechen}
        </div>
      </fieldset>
    </form>
  );
}

function Eingabefeld({
  id,
  name,
  wert,
  fehler,
  aendere,
  verlassen,
}: {
  readonly id: string;
  readonly name: Feldname;
  readonly wert: string;
  readonly fehler: string | undefined;
  readonly aendere: (name: Feldname, wert: string) => void;
  readonly verlassen: (name: Feldname) => void;
}) {
  const feld = FELDER[name];
  const hinweisId = `${id}-hinweis`;
  const fehlerId = `${id}-fehler`;
  const beschreibung = [
    feld.art === "datum" ? hinweisId : undefined,
    fehler === undefined ? undefined : fehlerId,
  ]
    .filter((teil) => teil !== undefined)
    .join(" ");
  const gemeinsam = {
    id,
    name,
    "aria-invalid": fehler === undefined ? undefined : true,
    "aria-describedby": beschreibung === "" ? undefined : beschreibung,
  };

  let eingabe: ReactNode;
  if (feld.art === "auswahl") {
    eingabe = (
      <select
        {...gemeinsam}
        value={wert}
        onChange={(ereignis) => aendere(name, ereignis.target.value)}
      >
        {(feld.optionen ?? []).map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    );
  } else if (feld.art === "notiz") {
    eingabe = (
      <textarea
        {...gemeinsam}
        rows={5}
        value={wert}
        onChange={(ereignis) => aendere(name, ereignis.target.value)}
      />
    );
  } else {
    eingabe = (
      <input
        {...gemeinsam}
        type="text"
        value={wert}
        onChange={(ereignis) => aendere(name, ereignis.target.value)}
        onBlur={feld.art === "datum" ? () => verlassen(name) : undefined}
      />
    );
  }

  return (
    <div className="feld">
      <label htmlFor={id}>{feld.bezeichnung}</label>
      {eingabe}
      {feld.art === "datum" && (
        <p id={hinweisId} className="hinweis">
          {datumsvorschau(wert) ?? DATUMSHINWEIS}
        </p>
      )}
      {fehler !== undefined && (
        <p id={fehlerId} className="feldfehler">
          {fehler}
        </p>
      )}
    </div>
  );
}
