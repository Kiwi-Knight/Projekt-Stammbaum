"use client";

import { type ReactNode, useEffect, useId, useState } from "react";

import type { Anwendungsfehler } from "@/application/anwendungsfall";
import { anzeigename } from "@/domain/anzeigename";
import type { BeziehungenEinerPerson } from "@/domain/beziehungen-einer-person";
import { ELTERN_KIND_TYP_STANDARD } from "@/domain/eltern-kind-beziehung";
import {
  beschreibeLebensereignis,
  type Lebensereignis,
} from "@/domain/lebensereignis";
import {
  PARTNERSCHAFT_ART_STANDARD,
  PARTNERSCHAFT_STATUS_STANDARD,
} from "@/domain/partnerschaft";
import type { Person } from "@/domain/person";
import type { Validierungsfehler } from "@/domain/validierung";

import type { Antwort } from "../../_ui/api-client";
import { type Apifehler, formularfehlerZu } from "../../_ui/formularfehler";
import { Fehlermeldung, RueckmeldungAnzeige } from "../../_ui/meldungen";
import type { Rueckmeldung } from "../../_ui/rueckmeldung";
import {
  aufzaehlung,
  beziehungenZurAnzeige,
  beziehungsfeldZu,
  elternKindAenderung,
  ereigniswerteAus,
  kreislinie,
  linientext,
  neueElternKindBeziehung,
  neuePartnerschaft,
  partnerschaftAenderung,
} from "./beziehungen";
import { type Angaben, beziehungenApi } from "./beziehungen-api";
import {
  type Beziehungsfehler,
  ElternKindFormular,
  type ElternKindWerte,
  EreignisFormular,
  PartnerschaftFormular,
  type PartnerschaftWerte,
  Rueckfrage,
  type Speichern,
} from "./beziehungsformulare";
import { Beziehungsliste, type Offen, platzVon } from "./beziehungsliste";
import { personenApi } from "./personen-api";

type Offen_<A extends Offen["art"]> = Extract<Offen, { readonly art: A }>;

const NICHTS_GEAENDERT: Rueckmeldung = { meldung: "Es wurde nichts geändert." };

/**
 * Die Beziehungen einer Person auf ihrer Seite: Eltern und Kinder,
 * Partnerschaften und deren Lebensereignisse erfassen, ändern und entfernen.
 * Jede Änderung geht über die API; danach wird der Stand neu geladen.
 * Warnungen erscheinen nach dem Speichern, blockierende Regeln am Formular.
 */
export function BeziehungenAbschnitt({
  person,
  geaendert,
}: {
  readonly person: Person;
  /** Meldet der Seite, dass sich eine Beziehung geändert hat. */
  readonly geaendert?: () => void;
}) {
  const titelId = useId();
  const personId = person.id;
  const [geladen, setGeladen] =
    useState<Antwort<BeziehungenEinerPerson, Anwendungsfehler>>();
  const [offen, setOffen] = useState<Offen>();
  const [rueckmeldung, setRueckmeldung] = useState<Rueckmeldung>();
  const [fehler, setFehler] = useState<string>();
  const [sendet, setSendet] = useState(false);

  useEffect(() => {
    let aktuell = true;
    void personenApi.beziehungen(personId).then((antwort) => {
      if (aktuell) {
        setGeladen(antwort);
      }
    });
    return () => {
      aktuell = false;
    };
  }, [personId]);

  async function neuLaden() {
    setGeladen(await personenApi.beziehungen(personId));
  }

  function oeffne(neu: Offen) {
    setOffen(neu);
    setRueckmeldung(undefined);
    setFehler(undefined);
  }

  function schliesse(meldung?: Rueckmeldung) {
    setOffen(undefined);
    setRueckmeldung(meldung);
  }

  /** Nach einer gelungenen Änderung: neu laden, schließen, Rückmeldung zeigen. */
  async function abschliessen(meldung: Rueckmeldung) {
    await neuLaden();
    schliesse(meldung);
    geaendert?.();
  }

  /** Ein Fehler beim Entfernen: Meldung zeigen und den aktuellen Stand laden. */
  async function scheitern(meldung: string) {
    await neuLaden();
    setOffen(undefined);
    setFehler(meldung);
  }

  /** Der Anzeigename zu einer Personen-ID, notfalls über die API. */
  async function nameVon(id: string): Promise<string> {
    if (id === personId) {
      return anzeigename(person);
    }
    const bekannt = geladen?.ok
      ? geladen.wert.personen.find((andere) => andere.id === id)
      : undefined;
    if (bekannt !== undefined) {
      return anzeigename(bekannt);
    }
    const antwort = await personenApi.finde(id);
    return antwort.ok ? anzeigename(antwort.wert) : "unbekannte Person";
  }

  /** Ein Fehler der API für das Formular; ein Kreis nennt seine Linie mit Anzeigenamen. */
  async function formularfehler(
    antwortfehler: Apifehler & {
      readonly verstoesse?: readonly Validierungsfehler[];
    },
  ): Promise<Beziehungsfehler> {
    const ergebnis = formularfehlerZu(antwortfehler, beziehungsfeldZu);
    const linie = kreislinie(antwortfehler);
    return linie === undefined
      ? ergebnis
      : {
          ...ergebnis,
          linie: linientext(await Promise.all(linie.map(nameVon))),
        };
  }

  function elternKindSpeichern(
    auftrag: Offen_<"elternteil-neu" | "kind-neu" | "elternkind-aendern">,
  ): Speichern<ElternKindWerte> {
    return async ({ person: andere, typ }) => {
      if (andere === undefined) {
        return { felder: { person: "Bitte zuerst eine Person auswählen." } };
      }
      if (auftrag.art === "elternkind-aendern") {
        const { beziehung } = auftrag.eintrag;
        const aenderung = elternKindAenderung(
          beziehung,
          auftrag.rolle,
          andere.id,
          typ,
        );
        if (Object.keys(aenderung).length === 0) {
          schliesse(NICHTS_GEAENDERT);
          return undefined;
        }
        const antwort = await beziehungenApi.elternKind.aendere(
          beziehung.id,
          aenderung,
        );
        if (!antwort.ok) {
          return formularfehler(antwort.fehler);
        }
        await abschliessen({
          meldung: `Die Beziehung zu „${andere.name}“ ist geändert.`,
          warnungen: antwort.wert.warnungen,
        });
        return undefined;
      }
      const rolle = auftrag.art === "elternteil-neu" ? "elternteil" : "kind";
      const antwort = await beziehungenApi.elternKind.legeAn(
        neueElternKindBeziehung(personId, rolle, andere.id, typ),
      );
      if (!antwort.ok) {
        return formularfehler(antwort.fehler);
      }
      await abschliessen({
        meldung: `„${andere.name}“ ist als ${rolle === "elternteil" ? "Elternteil" : "Kind"} eingetragen.`,
        warnungen: antwort.wert.warnungen,
      });
      return undefined;
    };
  }

  function partnerschaftSpeichern(
    auftrag: Offen_<"partnerschaft-neu" | "partnerschaft-aendern">,
  ): Speichern<PartnerschaftWerte> {
    return async ({ person: andere, art, status }) => {
      if (andere === undefined) {
        return { felder: { person: "Bitte zuerst eine Person auswählen." } };
      }
      if (auftrag.art === "partnerschaft-aendern") {
        const { partnerschaft } = auftrag.eintrag;
        const aenderung = partnerschaftAenderung(
          partnerschaft,
          personId,
          andere.id,
          art,
          status,
        );
        if (Object.keys(aenderung).length === 0) {
          schliesse(NICHTS_GEAENDERT);
          return undefined;
        }
        const antwort = await beziehungenApi.partnerschaft.aendere(
          partnerschaft.id,
          aenderung,
        );
        if (!antwort.ok) {
          return formularfehler(antwort.fehler);
        }
        await abschliessen({
          meldung: `Die Partnerschaft mit „${andere.name}“ ist geändert.`,
          warnungen: antwort.wert.warnungen,
        });
        return undefined;
      }
      const antwort = await beziehungenApi.partnerschaft.legeAn(
        neuePartnerschaft(personId, andere.id, art, status),
      );
      if (!antwort.ok) {
        return formularfehler(antwort.fehler);
      }
      await abschliessen({
        meldung: `Die Partnerschaft mit „${andere.name}“ ist angelegt.`,
        warnungen: antwort.wert.warnungen,
      });
      return undefined;
    };
  }

  function ereignisSpeichern(
    auftrag: Offen_<"ereignis-neu" | "ereignis-aendern">,
  ): Speichern<Angaben> {
    return async (angaben) => {
      if (auftrag.art === "ereignis-aendern") {
        if (Object.keys(angaben).length === 0) {
          schliesse(NICHTS_GEAENDERT);
          return undefined;
        }
        const antwort = await beziehungenApi.lebensereignis.aendere(
          auftrag.eintrag.ereignis.id,
          angaben,
        );
        if (!antwort.ok) {
          return formularfehler(antwort.fehler);
        }
        await abschliessen({
          meldung: `Das Lebensereignis ist geändert: „${beschreibeLebensereignis(antwort.wert.lebensereignis)}“.`,
          warnungen: antwort.wert.warnungen,
        });
        return undefined;
      }
      const antwort = await beziehungenApi.lebensereignis.legeAn({
        ...angaben,
        partnerschaftId: auftrag.partnerschaft.partnerschaft.id,
      });
      if (!antwort.ok) {
        return formularfehler(antwort.fehler);
      }
      await abschliessen({
        meldung: `Das Lebensereignis „${beschreibeLebensereignis(antwort.wert.lebensereignis)}“ ist angelegt.`,
        warnungen: antwort.wert.warnungen,
      });
      return undefined;
    };
  }

  /** Entfernt nach der Rückfrage; die Schaltflächen ruhen solange. */
  async function entferne(auftrag: () => Promise<void>) {
    if (sendet) {
      return;
    }
    setSendet(true);
    try {
      await auftrag();
    } finally {
      setSendet(false);
    }
  }

  const entferneElternKind = (offen: Offen_<"elternkind-entfernen">) =>
    entferne(async () => {
      const antwort = await beziehungenApi.elternKind.entferne(
        offen.eintrag.beziehung.id,
      );
      if (!antwort.ok) {
        await scheitern(antwort.fehler.meldung);
        return;
      }
      await abschliessen({
        meldung: `Die Beziehung zu „${offen.eintrag.person.name}“ ist entfernt; beide Personen bleiben erhalten.`,
      });
    });

  const entfernePartnerschaft = (offen: Offen_<"partnerschaft-entfernen">) =>
    entferne(async () => {
      const antwort = await beziehungenApi.partnerschaft.entferne(
        offen.eintrag.partnerschaft.id,
        offen.ereignisse.map((ereignis) => ereignis.id),
      );
      if (antwort.ok) {
        const mit = antwort.wert.lebensereignisse;
        await abschliessen({
          meldung:
            `Die Partnerschaft mit „${offen.eintrag.person.name}“ ist entfernt` +
            (mit.length === 0
              ? "."
              : `, samt ${mit.length === 1 ? "ihrem Lebensereignis" : "ihren Lebensereignissen"} ${ereignistexte(mit)}.`),
        });
        return;
      }
      if (antwort.fehler.code === "bestaetigung-erforderlich") {
        // Der Stand hat sich seit der Rückfrage geändert: erneut nachfragen.
        await neuLaden();
        setOffen({
          ...offen,
          ereignisse: antwort.fehler.lebensereignisse,
          hinweis: antwort.fehler.meldung,
        });
        return;
      }
      await scheitern(antwort.fehler.meldung);
    });

  const entferneEreignis = (offen: Offen_<"ereignis-entfernen">) =>
    entferne(async () => {
      const antwort = await beziehungenApi.lebensereignis.entferne(
        offen.eintrag.ereignis.id,
      );
      if (!antwort.ok) {
        await scheitern(antwort.fehler.meldung);
        return;
      }
      await abschliessen({
        meldung: `Das Lebensereignis „${offen.eintrag.text}“ ist entfernt.`,
      });
    });

  /** Das Formular oder die Rückfrage, die am Platz `schluessel` offen ist. */
  function platz(schluessel: string): ReactNode {
    if (offen === undefined || platzVon(offen) !== schluessel) {
      return null;
    }
    const abbrechen = () => schliesse();
    switch (offen.art) {
      case "elternteil-neu":
      case "kind-neu": {
        const rolle = offen.art === "elternteil-neu" ? "elternteil" : "kind";
        return (
          <ElternKindFormular
            titel={
              rolle === "elternteil"
                ? "Elternteil hinzufügen"
                : "Kind hinzufügen"
            }
            aktion={
              rolle === "elternteil" ? "Elternteil eintragen" : "Kind eintragen"
            }
            rolle={rolle}
            ohne={personId}
            anfang={{ person: undefined, typ: ELTERN_KIND_TYP_STANDARD }}
            speichern={elternKindSpeichern(offen)}
            abbrechen={abbrechen}
          />
        );
      }
      case "elternkind-aendern":
        return (
          <ElternKindFormular
            titel={`Beziehung zu „${offen.eintrag.person.name}“ ändern`}
            aktion="Änderungen speichern"
            rolle={offen.rolle}
            ohne={personId}
            anfang={{
              person: offen.eintrag.person,
              typ: offen.eintrag.beziehung.typ,
            }}
            speichern={elternKindSpeichern(offen)}
            abbrechen={abbrechen}
          />
        );
      case "elternkind-entfernen":
        return (
          <Rueckfrage
            frage={`Beziehung zu „${offen.eintrag.person.name}“ entfernen?`}
            aktion="Beziehung entfernen"
            sendet={sendet}
            bestaetigen={() => void entferneElternKind(offen)}
            abbrechen={abbrechen}
          >
            <p>
              Entfernt wird nur die Beziehung (
              {offen.rolle === "elternteil" ? "Elternteil" : "Kind"},{" "}
              {offen.eintrag.typ}); beide Personen bleiben erhalten.
            </p>
          </Rueckfrage>
        );
      case "partnerschaft-neu":
        return (
          <PartnerschaftFormular
            titel="Partnerschaft hinzufügen"
            aktion="Partnerschaft anlegen"
            ohne={personId}
            anfang={{
              person: undefined,
              art: PARTNERSCHAFT_ART_STANDARD,
              status: PARTNERSCHAFT_STATUS_STANDARD,
            }}
            speichern={partnerschaftSpeichern(offen)}
            abbrechen={abbrechen}
          />
        );
      case "partnerschaft-aendern":
        return (
          <PartnerschaftFormular
            titel={`Partnerschaft mit „${offen.eintrag.person.name}“ ändern`}
            aktion="Änderungen speichern"
            ohne={personId}
            anfang={{
              person: offen.eintrag.person,
              art: offen.eintrag.partnerschaft.art,
              status: offen.eintrag.partnerschaft.status,
            }}
            speichern={partnerschaftSpeichern(offen)}
            abbrechen={abbrechen}
          />
        );
      case "partnerschaft-entfernen": {
        const mitEreignissen = offen.ereignisse.length > 0;
        return (
          <Rueckfrage
            frage={`Partnerschaft mit „${offen.eintrag.person.name}“ entfernen?`}
            aktion={
              mitEreignissen
                ? "Partnerschaft und Lebensereignisse entfernen"
                : "Partnerschaft entfernen"
            }
            sendet={sendet}
            bestaetigen={() => void entfernePartnerschaft(offen)}
            abbrechen={abbrechen}
          >
            {offen.hinweis !== undefined && (
              <p className="meldung warnung">{offen.hinweis}</p>
            )}
            {mitEreignissen && (
              <p>
                Dabei {offen.ereignisse.length === 1 ? "wird" : "werden"} auch{" "}
                {offen.ereignisse.length === 1
                  ? "ihr Lebensereignis"
                  : "ihre Lebensereignisse"}{" "}
                entfernt: {ereignistexte(offen.ereignisse)}.
              </p>
            )}
            <p>Beide Personen bleiben erhalten.</p>
          </Rueckfrage>
        );
      }
      case "ereignis-neu":
        return (
          <EreignisFormular
            titel={`Lebensereignis zur Partnerschaft mit „${offen.partnerschaft.person.name}“ hinzufügen`}
            aktion="Lebensereignis anlegen"
            speichern={ereignisSpeichern(offen)}
            abbrechen={abbrechen}
          />
        );
      case "ereignis-aendern":
        return (
          <EreignisFormular
            titel={`Lebensereignis „${offen.eintrag.text}“ ändern`}
            aktion="Änderungen speichern"
            anfang={ereigniswerteAus(offen.eintrag.ereignis)}
            speichern={ereignisSpeichern(offen)}
            abbrechen={abbrechen}
          />
        );
      case "ereignis-entfernen":
        return (
          <Rueckfrage
            frage={`Lebensereignis „${offen.eintrag.text}“ entfernen?`}
            aktion="Lebensereignis entfernen"
            sendet={sendet}
            bestaetigen={() => void entferneEreignis(offen)}
            abbrechen={abbrechen}
          >
            <p>
              Die Partnerschaft mit „{offen.partnerschaft.person.name}“ bleibt
              erhalten.
            </p>
          </Rueckfrage>
        );
    }
  }

  return (
    <section className="beziehungen" aria-labelledby={titelId}>
      <h2 id={titelId}>Beziehungen</h2>
      {rueckmeldung !== undefined && (
        <RueckmeldungAnzeige rueckmeldung={rueckmeldung} />
      )}
      {fehler !== undefined && <Fehlermeldung meldung={fehler} />}
      {geladen === undefined ? (
        <p>Lädt …</p>
      ) : !geladen.ok ? (
        <Fehlermeldung meldung={geladen.fehler.meldung} />
      ) : (
        <Beziehungsliste
          anzeige={beziehungenZurAnzeige(personId, geladen.wert)}
          gesperrt={offen !== undefined || sendet}
          oeffne={oeffne}
          platz={platz}
        />
      )}
    </section>
  );
}

function ereignistexte(ereignisse: readonly Lebensereignis[]): string {
  return aufzaehlung(ereignisse.map(beschreibeLebensereignis));
}
