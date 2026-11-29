"use client";

import Link from "next/link";
import {
  type FocusEvent,
  type KeyboardEvent,
  memo,
  type MouseEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { anzeigename } from "@/domain/anzeigename";
import type { PersonId } from "@/domain/person";
import type { Sanduhr } from "@/domain/sanduhr";

import { type Anordnung, ordneAn } from "./anordnung";
import { Ansichtswahl } from "./ansichtswahl";
import {
  ANFANG,
  type Ausschnitt,
  begrenze,
  boxRechteck,
  type Groesse,
  mitteVon,
  naechsteZoomstufe,
  passeEin,
  type Punkt,
  rad,
  tastenaktion,
  verschiebe,
  zeichnungsgroesse,
  zeige,
  zentriere,
  ZIEHSCHWELLE,
  zoomeAuf,
  zweiFinger,
} from "./ausschnitt";
import { Detailpanel } from "./detailpanel";
import { Legende } from "./legende";
import { SanduhrZeichnung } from "./sanduhr-zeichnung";

// Zeichnung und Panel ändern sich beim Verschieben nicht; so werden sie dabei
// nicht jedes Mal neu aufgebaut.
const Zeichnung = memo(SanduhrZeichnung);
const Panel = memo(Detailpanel);

/** Kennung des Hinweises zur Bedienung, auf den das Fenster verweist. */
const BEDIENUNG_ID = "sanduhr-bedienung";

/** Maße zum Zeitpunkt einer Änderung, in Pixeln. */
interface Masse {
  readonly fenster: Groesse;
  readonly zeichnung: Groesse;
  readonly rem: number;
}

/**
 * Die interaktive Stammbaumansicht: dieselbe Sanduhr mit denselben Boxen,
 * Linien, Legende und demselben Detailpanel wie die klassische Ansicht, in
 * einem Fenster, das sich verschieben und zoomen lässt. Anfangs steht die
 * gewählte Person in Originalgröße in der Mitte.
 *
 * Ein Klick auf eine Box wählt die Person für das Detailpanel; ein Name im
 * Panel wählt die Person und rückt sie in die Mitte. „Sanduhr um diese
 * Person“ im Panel führt zur Sanduhr um sie, wieder in dieser Ansicht.
 * Der Ausschnitt ist reiner Ansichtszustand (UI_SPEC, „Gemeinsame fachliche
 * Datenbasis“).
 */
export function InteraktiveAnsicht({ sanduhr }: { readonly sanduhr: Sanduhr }) {
  const [gewaehlt, setGewaehlt] = useState<string>(sanduhr.mitteId);
  const [ausschnitt, setAusschnitt] = useState<Ausschnitt>(ANFANG);
  // Sprünge per Knopf oder Taste gleiten, Ziehen und Mausrad folgen sofort.
  const [gleitend, setGleitend] = useState(false);
  const [ziehend, setZiehend] = useState(false);
  const anordnung = useMemo(() => ordneAn(sanduhr), [sanduhr]);
  const fenster = useRef<HTMLDivElement>(null);
  const mitte = sanduhr.knoten.find((knoten) => knoten.rolle === "mitte");
  const name = mitte === undefined ? "" : anzeigename(mitte.person);

  const masse = useCallback(
    (): Masse => messe(fenster.current, anordnung),
    [anordnung],
  );

  /** Ändert den Ausschnitt; die Zeichnung bleibt dabei im Fenster. */
  const setze = useCallback(
    (
      aendere: (vorher: Ausschnitt, masse: Masse) => Ausschnitt,
      gleiten = false,
    ) => {
      const jetzt = masse();
      setGleitend(gleiten);
      setAusschnitt((vorher) =>
        begrenze(aendere(vorher, jetzt), jetzt.zeichnung, jetzt.fenster),
      );
    },
    [masse],
  );

  const zentriereAuf = useCallback(
    (id: string, gleiten: boolean) => {
      setze((vorher, { fenster: groesse, rem }) => {
        const box = boxRechteck(anordnung, id, rem);
        return box === undefined
          ? vorher
          : zentriere(vorher.massstab, mitteVon(box), groesse);
      }, gleiten);
    },
    [anordnung, setze],
  );

  const zoomeStufe = useCallback(
    (richtung: 1 | -1) => {
      setze(
        (vorher, { fenster: groesse }) =>
          zoomeAuf(vorher, naechsteZoomstufe(vorher.massstab, richtung), {
            x: groesse.breite / 2,
            y: groesse.hoehe / 2,
          }),
        true,
      );
    },
    [setze],
  );

  const waehleUndZentriere = useCallback(
    (id: PersonId) => {
      setGewaehlt(id);
      zentriereAuf(id, true);
    },
    [zentriereAuf],
  );

  // Sobald das Fenster eine Größe hat, steht die gewählte Person in seiner
  // Mitte. Ändert sich die Größe später, bleibt die Mitte des Fensters, wo
  // sie war.
  const groesse = useRef<Groesse | undefined>(undefined);
  useLayoutEffect(() => {
    const element = fenster.current;
    if (element === null || typeof ResizeObserver === "undefined") {
      return;
    }
    const beobachter = new ResizeObserver(() => {
      const vorher = groesse.current;
      const jetzt = {
        breite: element.clientWidth,
        hoehe: element.clientHeight,
      };
      groesse.current = jetzt;
      if (jetzt.breite === 0 || jetzt.hoehe === 0) {
        return;
      }
      if (vorher === undefined || vorher.breite === 0 || vorher.hoehe === 0) {
        zentriereAuf(sanduhr.mitteId, false);
      } else {
        setze((aktuell) =>
          verschiebe(
            aktuell,
            (jetzt.breite - vorher.breite) / 2,
            (jetzt.hoehe - vorher.hoehe) / 2,
          ),
        );
      }
    });
    beobachter.observe(element);
    return () => beobachter.disconnect();
  }, [sanduhr.mitteId, setze, zentriereAuf]);

  // Das Mausrad braucht einen nicht passiven Listener, damit die Seite dabei
  // nicht mitrollt.
  useEffect(() => {
    const element = fenster.current;
    if (element === null) {
      return;
    }
    const beimRad = (ereignis: WheelEvent) => {
      ereignis.preventDefault();
      const punkt = punktIm(element, ereignis);
      setze((vorher, { fenster: groesse }) =>
        rad(
          vorher,
          {
            deltaX: ereignis.deltaX,
            deltaY: ereignis.deltaY,
            deltaMode: ereignis.deltaMode,
            zoomen: ereignis.ctrlKey || ereignis.metaKey,
            umschalt: ereignis.shiftKey,
            punkt,
          },
          groesse,
        ),
      );
    };
    element.addEventListener("wheel", beimRad, { passive: false });
    return () => element.removeEventListener("wheel", beimRad);
  }, [setze]);

  // Ziehen mit einem Zeiger verschiebt, zwei Finger zoomen. Ein Ziehen, das
  // auf einer Box beginnt, wählt sie nicht.
  const zeiger = useRef(new Map<number, Punkt>());
  const gezogen = useRef(false);
  const klickUnterdruecken = useRef(false);

  const beimDruecken = (ereignis: PointerEvent<HTMLDivElement>) => {
    if (ereignis.pointerType === "mouse" && ereignis.button !== 0) {
      return;
    }
    klickUnterdruecken.current = false;
    if (zeiger.current.size === 0) {
      gezogen.current = false;
    }
    zeiger.current.set(
      ereignis.pointerId,
      punktIm(ereignis.currentTarget, ereignis),
    );
  };

  const beimBewegen = (ereignis: PointerEvent<HTMLDivElement>) => {
    const element = ereignis.currentTarget;
    const vorher = zeiger.current.get(ereignis.pointerId);
    if (vorher === undefined) {
      return;
    }
    const jetzt = punktIm(element, ereignis);
    if (
      !gezogen.current &&
      Math.hypot(jetzt.x - vorher.x, jetzt.y - vorher.y) < ZIEHSCHWELLE
    ) {
      return;
    }
    if (!gezogen.current) {
      gezogen.current = true;
      setZiehend(true);
    }
    if (!element.hasPointerCapture(ereignis.pointerId)) {
      element.setPointerCapture(ereignis.pointerId);
    }
    const [erster, zweiter] = [...zeiger.current.entries()];
    zeiger.current.set(ereignis.pointerId, jetzt);
    if (erster !== undefined && zweiter !== undefined) {
      const nachher = [...zeiger.current.values()];
      const [a, b] = [nachher[0] ?? erster[1], nachher[1] ?? zweiter[1]];
      setze((aktuell) => zweiFinger(aktuell, [erster[1], zweiter[1]], [a, b]));
      return;
    }
    setze((aktuell) =>
      verschiebe(aktuell, jetzt.x - vorher.x, jetzt.y - vorher.y),
    );
  };

  const beimLoslassen = (ereignis: PointerEvent<HTMLDivElement>) => {
    if (!zeiger.current.delete(ereignis.pointerId)) {
      return;
    }
    if (zeiger.current.size === 0 && gezogen.current) {
      setZiehend(false);
      // Der Klick, der auf das Loslassen folgt, gehört zum Ziehen. Kommt
      // keiner (etwa bei Berührung), verfällt die Sperre gleich danach.
      klickUnterdruecken.current = true;
      window.setTimeout(() => {
        klickUnterdruecken.current = false;
      }, 0);
    }
  };

  const beimKlick = (ereignis: MouseEvent<HTMLDivElement>) => {
    if (klickUnterdruecken.current) {
      klickUnterdruecken.current = false;
      ereignis.preventDefault();
      ereignis.stopPropagation();
    }
  };

  const beimTastendruck = (ereignis: KeyboardEvent<HTMLDivElement>) => {
    const aktion = tastenaktion(ereignis);
    if (aktion === undefined) {
      return;
    }
    ereignis.preventDefault();
    if (aktion.art === "zoomen") {
      zoomeStufe(aktion.richtung);
    } else {
      setze((aktuell) => verschiebe(aktuell, aktion.dx, aktion.dy), true);
    }
  };

  // Erreicht die Tastatur eine Box außerhalb des Bildes, rückt sie ins Bild.
  const beimFokus = (ereignis: FocusEvent<HTMLDivElement>) => {
    const ziel: EventTarget = ereignis.target;
    if (!(ziel instanceof HTMLElement)) {
      return;
    }
    const id = ziel.dataset.person;
    if (id === undefined || !tastaturfokus(ziel)) {
      return;
    }
    setze((aktuell, { fenster: groesse, rem }) => {
      const box = boxRechteck(anordnung, id, rem);
      return box === undefined ? aktuell : zeige(aktuell, box, groesse);
    }, true);
  };

  const prozent = Math.round(ausschnitt.massstab * 100);
  const ebeneKlasse = gleitend ? "ebene gleitend" : "ebene";

  return (
    <div className="stammbaumseite interaktiv">
      <p>
        <Link href={`/personen/${sanduhr.mitteId}`}>← Seite der Person</Link>
      </p>
      <Ansichtswahl id={sanduhr.mitteId} aktuell="interaktiv" />
      <h1>Sanduhr um {name}</h1>
      <p className="hinweis" id={BEDIENUNG_ID}>
        Interaktive Ansicht: Ziehen oder das Mausrad verschiebt den Ausschnitt,
        Strg mit Mausrad, zwei Finger oder die Knöpfe zoomen. In der Zeichnung
        verschieben die Pfeiltasten, Plus und Minus zoomen. Ein Klick auf einen
        Namen zeigt alle Angaben zur Person; ein Name im Detailpanel rückt die
        Person in die Mitte.
      </p>
      <Legende />
      <div className="ansicht">
        <div className="interaktiv-bereich">
          <div
            className="werkzeuge"
            role="group"
            aria-label="Ausschnitt einstellen"
          >
            <button
              type="button"
              aria-label="Verkleinern"
              title="Verkleinern (Minus)"
              onClick={() => zoomeStufe(-1)}
            >
              −
            </button>
            <output aria-label="Zoom">{prozent} %</output>
            <button
              type="button"
              aria-label="Vergrößern"
              title="Vergrößern (Plus)"
              onClick={() => zoomeStufe(1)}
            >
              +
            </button>
            <button
              type="button"
              onClick={() =>
                setze(
                  (_, { fenster: groesse, zeichnung }) =>
                    passeEin(zeichnung, groesse),
                  true,
                )
              }
            >
              Ganzen Baum zeigen
            </button>
            <button
              type="button"
              title="Die Person aus dem Detailpanel in die Mitte rücken"
              onClick={() => zentriereAuf(gewaehlt, true)}
            >
              Auswahl zentrieren
            </button>
          </div>
          <div
            ref={fenster}
            className={ziehend ? "sanduhr-fenster ziehend" : "sanduhr-fenster"}
            role="region"
            aria-label="Ausschnitt der Sanduhr"
            aria-describedby={BEDIENUNG_ID}
            tabIndex={0}
            onPointerDown={beimDruecken}
            onPointerMove={beimBewegen}
            onPointerUp={beimLoslassen}
            onPointerCancel={beimLoslassen}
            onClickCapture={beimKlick}
            onKeyDown={beimTastendruck}
            onFocus={beimFokus}
          >
            <div
              className={ebeneKlasse}
              style={{
                transform: `translate(${Math.round(ausschnitt.x)}px, ${Math.round(ausschnitt.y)}px) scale(${ausschnitt.massstab})`,
              }}
            >
              <Zeichnung
                anordnung={anordnung}
                titel={`Sanduhr um ${name}`}
                gewaehlt={gewaehlt}
                waehle={setGewaehlt}
              />
            </div>
          </div>
        </div>
        <Panel
          sanduhr={sanduhr}
          personId={gewaehlt}
          waehle={waehleUndZentriere}
          ansicht="interaktiv"
        />
      </div>
    </div>
  );
}

/** Fenstergröße, Größe der Zeichnung und Pixel je rem im Moment. */
function messe(element: HTMLElement | null, anordnung: Anordnung): Masse {
  const rem = remPixel();
  return {
    fenster: {
      breite: element?.clientWidth ?? 0,
      hoehe: element?.clientHeight ?? 0,
    },
    zeichnung: zeichnungsgroesse(anordnung, rem),
    rem,
  };
}

/** Pixel je rem; die Anordnung rechnet in rem, der Ausschnitt in Pixeln. */
function remPixel(): number {
  const wert = Number.parseFloat(
    getComputedStyle(document.documentElement).fontSize,
  );
  return Number.isFinite(wert) && wert > 0 ? wert : 16;
}

/** Lage eines Zeigers im Fenster, gemessen ab der Innenkante des Rahmens. */
function punktIm(
  element: HTMLElement,
  ereignis: { readonly clientX: number; readonly clientY: number },
): Punkt {
  const rahmen = element.getBoundingClientRect();
  return {
    x: ereignis.clientX - rahmen.left - element.clientLeft,
    y: ereignis.clientY - rahmen.top - element.clientTop,
  };
}

/** Ob der Fokus von der Tastatur kommt, nicht von einem Klick. */
function tastaturfokus(element: HTMLElement): boolean {
  try {
    return element.matches(":focus-visible");
  } catch {
    return true;
  }
}
