"use client";

import { type FormEvent, type ReactNode, useId, useState } from "react";

import {
  ELTERN_KIND_TYPEN,
  type ElternKindTyp,
} from "@/domain/eltern-kind-beziehung";
import { LEBENSEREIGNIS_TYPEN } from "@/domain/lebensereignis";
import {
  PARTNERSCHAFT_ARTEN,
  PARTNERSCHAFT_STATUS,
  type PartnerschaftArt,
  type PartnerschaftStatus,
} from "@/domain/partnerschaft";

import type { Formularfehler } from "../../_ui/formularfehler";
import type { Angaben } from "./beziehungen-api";
import {
  type AndereRolle,
  type BeteiligtePerson,
  type Beziehungsfeld,
  ereignisangaben,
  type Ereigniswerte,
  LEERE_EREIGNISWERTE,
} from "./beziehungen";
import { datumsfehler, datumsvorschau } from "./formular";
import { DATUMSHINWEIS } from "./person-formular";
import { Personenauswahl } from "./personenauswahl";

/**
 * Fehler eines Beziehungsformulars. Bei einem Kreis in der Abstammung nennt
 * `linie` die bestehende Linie mit Anzeigenamen.
 */
export interface Beziehungsfehler extends Formularfehler<Beziehungsfeld> {
  readonly linie?: string;
}

/** Speichert; bei Erfolg schließt die Seite das Formular, sonst kommen die Fehler. */
export type Speichern<W> = (werte: W) => Promise<Beziehungsfehler | undefined>;

const KEINE_FEHLER: Beziehungsfehler = { felder: {} };
const BITTE_PRUEFEN = "Bitte die markierten Angaben prüfen.";

/** Zustand beim Absenden: Fehler und ob gerade gespeichert wird. */
function useAbsenden<W>(speichern: Speichern<W>) {
  const [fehler, setFehler] = useState(KEINE_FEHLER);
  const [sendet, setSendet] = useState(false);

  async function absenden(werte: W) {
    if (sendet) {
      return;
    }
    setSendet(true);
    const ergebnis = await speichern(werte);
    // Bei Erfolg bleibt das Formular gesperrt, bis die Seite es schließt.
    if (ergebnis !== undefined) {
      setFehler(ergebnis);
      setSendet(false);
    }
  }

  /** Die Meldung eines Feldes verschwindet, sobald es geändert wird. */
  function feldGeaendert(feld: Beziehungsfeld) {
    setFehler((bisher) => ({
      ...bisher,
      felder: { ...bisher.felder, [feld]: undefined },
    }));
  }

  return { fehler, setFehler, sendet, absenden, feldGeaendert };
}

function Rahmen({
  titel,
  aktion,
  fehler,
  sendet,
  senden,
  abbrechen,
  children,
}: {
  readonly titel: string;
  readonly aktion: string;
  readonly fehler: Beziehungsfehler;
  readonly sendet: boolean;
  readonly senden: () => void;
  readonly abbrechen: () => void;
  readonly children: ReactNode;
}) {
  return (
    <form
      className="formular beziehungsformular"
      noValidate
      autoComplete="off"
      onSubmit={(ereignis: FormEvent<HTMLFormElement>) => {
        ereignis.preventDefault();
        senden();
      }}
    >
      <fieldset>
        <legend>{titel}</legend>
        {fehler.allgemein !== undefined && (
          <div className="meldung fehler" role="alert">
            <p>{fehler.allgemein}</p>
            {fehler.linie !== undefined && <p>{fehler.linie}</p>}
          </div>
        )}
        {children}
        <div className="aktionen">
          <button type="submit" disabled={sendet}>
            {sendet ? "Wird gespeichert …" : aktion}
          </button>
          <button type="button" onClick={abbrechen} disabled={sendet}>
            Abbrechen
          </button>
        </div>
      </fieldset>
    </form>
  );
}

/** Eine Auswahl aus einer Werteliste der Domain. */
function Auswahlfeld<W extends string>({
  id,
  bezeichnung,
  werte,
  wert,
  leer,
  hinweis,
  fehler,
  aendere,
}: {
  readonly id: string;
  readonly bezeichnung: string;
  readonly werte: readonly W[];
  readonly wert: string;
  /** Beschriftung einer leeren ersten Wahl; ohne Angabe gibt es keine. */
  readonly leer?: string;
  readonly hinweis?: string;
  readonly fehler: string | undefined;
  readonly aendere: (wert: string) => void;
}) {
  const hinweisId = `${id}-hinweis`;
  const fehlerId = `${id}-fehler`;
  const beschreibung = [
    hinweis === undefined ? undefined : hinweisId,
    fehler === undefined ? undefined : fehlerId,
  ]
    .filter((teil) => teil !== undefined)
    .join(" ");
  return (
    <div className="feld">
      <label htmlFor={id}>{bezeichnung}</label>
      <select
        id={id}
        value={wert}
        onChange={(ereignis) => aendere(ereignis.target.value)}
        aria-invalid={fehler === undefined ? undefined : true}
        aria-describedby={beschreibung === "" ? undefined : beschreibung}
      >
        {leer !== undefined && <option value="">{leer}</option>}
        {werte.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      {hinweis !== undefined && (
        <p id={hinweisId} className="hinweis">
          {hinweis}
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

const KEINE_PERSON = "Bitte zuerst eine Person auswählen.";

// ---------------------------------------------------------------------------
// Eltern-Kind-Beziehung
// ---------------------------------------------------------------------------

export interface ElternKindWerte {
  /** Die andere Person: der Elternteil bzw. das Kind. */
  readonly person: BeteiligtePerson | undefined;
  readonly typ: ElternKindTyp;
}

export function ElternKindFormular({
  titel,
  aktion,
  rolle,
  ohne,
  anfang,
  speichern,
  abbrechen,
}: {
  readonly titel: string;
  readonly aktion: string;
  /** Die Rolle der anderen Person in der Beziehung. */
  readonly rolle: AndereRolle;
  /** Die Person der Seite. */
  readonly ohne: string;
  readonly anfang: ElternKindWerte;
  readonly speichern: Speichern<ElternKindWerte>;
  readonly abbrechen: () => void;
}) {
  const id = useId();
  const [werte, setWerte] = useState(anfang);
  const { fehler, setFehler, sendet, absenden, feldGeaendert } =
    useAbsenden(speichern);

  function senden() {
    if (werte.person === undefined) {
      setFehler({ felder: { person: KEINE_PERSON }, allgemein: BITTE_PRUEFEN });
      return;
    }
    void absenden(werte);
  }

  return (
    <Rahmen
      titel={titel}
      aktion={aktion}
      fehler={fehler}
      sendet={sendet}
      senden={senden}
      abbrechen={abbrechen}
    >
      <Personenauswahl
        id={`${id}-person`}
        bezeichnung={rolle === "elternteil" ? "Elternteil" : "Kind"}
        gewaehlt={werte.person}
        waehle={(person) => {
          setWerte((bisher) => ({ ...bisher, person }));
          feldGeaendert("person");
        }}
        ohne={ohne}
        fehler={fehler.felder.person}
      />
      <Auswahlfeld
        id={`${id}-typ`}
        bezeichnung="Typ der Beziehung"
        werte={ELTERN_KIND_TYPEN}
        wert={werte.typ}
        hinweis="„adoptiert“: rechtliche Elternschaft; „sozial“: etwa Stief- oder Pflegeverhältnis; „unbekannt“: Die Person ist bekannt, die Art der Beziehung nicht."
        fehler={fehler.felder.typ}
        aendere={(typ) => {
          setWerte((bisher) => ({ ...bisher, typ: typ as ElternKindTyp }));
          feldGeaendert("typ");
        }}
      />
    </Rahmen>
  );
}

// ---------------------------------------------------------------------------
// Partnerschaft
// ---------------------------------------------------------------------------

export interface PartnerschaftWerte {
  /** Die andere Person der Partnerschaft. */
  readonly person: BeteiligtePerson | undefined;
  readonly art: PartnerschaftArt;
  readonly status: PartnerschaftStatus;
}

export function PartnerschaftFormular({
  titel,
  aktion,
  ohne,
  anfang,
  speichern,
  abbrechen,
}: {
  readonly titel: string;
  readonly aktion: string;
  readonly ohne: string;
  readonly anfang: PartnerschaftWerte;
  readonly speichern: Speichern<PartnerschaftWerte>;
  readonly abbrechen: () => void;
}) {
  const id = useId();
  const [werte, setWerte] = useState(anfang);
  const { fehler, setFehler, sendet, absenden, feldGeaendert } =
    useAbsenden(speichern);

  function senden() {
    if (werte.person === undefined) {
      setFehler({ felder: { person: KEINE_PERSON }, allgemein: BITTE_PRUEFEN });
      return;
    }
    void absenden(werte);
  }

  return (
    <Rahmen
      titel={titel}
      aktion={aktion}
      fehler={fehler}
      sendet={sendet}
      senden={senden}
      abbrechen={abbrechen}
    >
      <Personenauswahl
        id={`${id}-person`}
        bezeichnung="Partnerin oder Partner"
        gewaehlt={werte.person}
        waehle={(person) => {
          setWerte((bisher) => ({ ...bisher, person }));
          feldGeaendert("person");
        }}
        ohne={ohne}
        fehler={fehler.felder.person}
      />
      <Auswahlfeld
        id={`${id}-art`}
        bezeichnung="Art"
        werte={PARTNERSCHAFT_ARTEN}
        wert={werte.art}
        fehler={fehler.felder.art}
        aendere={(art) => {
          setWerte((bisher) => ({ ...bisher, art: art as PartnerschaftArt }));
          feldGeaendert("art");
        }}
      />
      <Auswahlfeld
        id={`${id}-status`}
        bezeichnung="Status"
        werte={PARTNERSCHAFT_STATUS}
        wert={werte.status}
        hinweis="Art und Status werden von Hand gesetzt, nicht aus Heirat, Scheidung oder Trennung abgeleitet; bei einem Widerspruch erscheint ein Hinweis."
        fehler={fehler.felder.status}
        aendere={(status) => {
          setWerte((bisher) => ({
            ...bisher,
            status: status as PartnerschaftStatus,
          }));
          feldGeaendert("status");
        }}
      />
    </Rahmen>
  );
}

// ---------------------------------------------------------------------------
// Lebensereignis
// ---------------------------------------------------------------------------

/**
 * Formular für ein Lebensereignis einer Partnerschaft: Typ und Datum. Ohne
 * `anfang` entsteht ein neues Ereignis; einen Typ muss der Benutzer wählen.
 */
export function EreignisFormular({
  titel,
  aktion,
  anfang,
  speichern,
  abbrechen,
}: {
  readonly titel: string;
  readonly aktion: string;
  /** Die gespeicherten Angaben; fehlt bei einem neuen Ereignis. */
  readonly anfang?: Ereigniswerte;
  /** Erhält alle Angaben bzw. beim Ändern nur die geänderten. */
  readonly speichern: Speichern<Angaben>;
  readonly abbrechen: () => void;
}) {
  const id = useId();
  const [werte, setWerte] = useState(anfang ?? LEERE_EREIGNISWERTE);
  const { fehler, setFehler, sendet, absenden, feldGeaendert } =
    useAbsenden(speichern);
  const datumId = `${id}-datum`;
  const fehlerId = `${datumId}-fehler`;

  function senden() {
    const pruefung = ereignisangaben(werte, anfang);
    if (!pruefung.ok) {
      setFehler({
        felder: { datum: pruefung.datum },
        allgemein: BITTE_PRUEFEN,
      });
      return;
    }
    void absenden(pruefung.angaben);
  }

  /** Ein unlesbares Datum wird schon beim Verlassen des Feldes gemeldet. */
  function pruefeDatum() {
    const meldung = datumsfehler(werte.datum);
    if (meldung !== undefined) {
      setFehler((bisher) => ({
        ...bisher,
        felder: { ...bisher.felder, datum: meldung },
      }));
    }
  }

  return (
    <Rahmen
      titel={titel}
      aktion={aktion}
      fehler={fehler}
      sendet={sendet}
      senden={senden}
      abbrechen={abbrechen}
    >
      <Auswahlfeld
        id={`${id}-typ`}
        bezeichnung="Typ"
        werte={LEBENSEREIGNIS_TYPEN}
        wert={werte.typ}
        leer={anfang === undefined ? "– bitte wählen –" : undefined}
        fehler={fehler.felder.typ}
        aendere={(typ) => {
          setWerte((bisher) => ({ ...bisher, typ }));
          feldGeaendert("typ");
        }}
      />
      <div className="feld">
        <label htmlFor={datumId}>Datum</label>
        <input
          id={datumId}
          type="text"
          value={werte.datum}
          onChange={(ereignis) => {
            const datum = ereignis.target.value;
            setWerte((bisher) => ({ ...bisher, datum }));
            feldGeaendert("datum");
          }}
          onBlur={pruefeDatum}
          aria-invalid={fehler.felder.datum === undefined ? undefined : true}
          aria-describedby={
            fehler.felder.datum === undefined
              ? `${datumId}-hinweis`
              : `${datumId}-hinweis ${fehlerId}`
          }
        />
        <p id={`${datumId}-hinweis`} className="hinweis">
          {datumsvorschau(werte.datum) ?? DATUMSHINWEIS}
        </p>
        {fehler.felder.datum !== undefined && (
          <p id={fehlerId} className="feldfehler">
            {fehler.felder.datum}
          </p>
        )}
      </div>
    </Rahmen>
  );
}

// ---------------------------------------------------------------------------
// Rückfrage
// ---------------------------------------------------------------------------

/** Rückfrage vor dem Entfernen; entfernt wird erst nach Bestätigung. */
export function Rueckfrage({
  frage,
  aktion,
  sendet,
  bestaetigen,
  abbrechen,
  children,
}: {
  readonly frage: string;
  readonly aktion: string;
  readonly sendet: boolean;
  readonly bestaetigen: () => void;
  readonly abbrechen: () => void;
  readonly children?: ReactNode;
}) {
  return (
    <div className="bestaetigung" role="group" aria-label={frage}>
      <p>
        <strong>{frage}</strong>
      </p>
      {children}
      <div className="aktionen">
        <button
          type="button"
          className="gefahr"
          onClick={bestaetigen}
          disabled={sendet}
        >
          {sendet ? "Wird entfernt …" : aktion}
        </button>
        <button type="button" onClick={abbrechen} disabled={sendet}>
          Abbrechen
        </button>
      </div>
    </div>
  );
}
