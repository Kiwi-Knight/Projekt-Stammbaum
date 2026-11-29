"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import type { Anwendungsfehler } from "@/application/anwendungsfall";
import type { MitteArchiviert } from "@/application/stammbaum";
import { anzeigename } from "@/domain/anzeigename";
import type { Sanduhr } from "@/domain/sanduhr";

import type { Antwort, UnerwarteterFehler } from "../../_ui/api-client";
import { Fehlermeldung } from "../../_ui/meldungen";
import { ordneAn } from "./anordnung";
import { type Ansicht, Ansichtswahl } from "./ansichtswahl";
import { Detailpanel } from "./detailpanel";
import { InteraktiveAnsicht } from "./interaktive-ansicht";
import { Legende } from "./legende";
import { SanduhrZeichnung } from "./sanduhr-zeichnung";
import { stammbaumApi } from "./stammbaum-api";

/**
 * Eine Stammbaumansicht – klassisch oder interaktiv – mit der Sanduhr um eine
 * Person, geladen über die API. Beide Ansichten zeigen dieselbe Sanduhr.
 * Archivierte Personen sind ausgeblendet; um eine archivierte Person lässt
 * sich keine Sanduhr zeigen.
 */
export function StammbaumSeite({
  id,
  ansicht = "klassisch",
}: {
  readonly id: string;
  readonly ansicht?: Ansicht;
}) {
  const [geladen, setGeladen] =
    useState<Antwort<Sanduhr, Anwendungsfehler | MitteArchiviert>>();

  useEffect(() => {
    let aktuell = true;
    void stammbaumApi.sanduhr(id).then((antwort) => {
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
    return <SanduhrFehler id={id} fehler={geladen.fehler} />;
  }
  return ansicht === "interaktiv" ? (
    <InteraktiveAnsicht sanduhr={geladen.wert} />
  ) : (
    <SanduhrAnsicht sanduhr={geladen.wert} />
  );
}

/**
 * Die klassische Ansicht: die Sanduhr mit Legende und Detailpanel; anfangs
 * ist die Mitte gewählt.
 */
export function SanduhrAnsicht({ sanduhr }: { readonly sanduhr: Sanduhr }) {
  const [gewaehlt, setGewaehlt] = useState<string>(sanduhr.mitteId);
  const anordnung = useMemo(() => ordneAn(sanduhr), [sanduhr]);
  const rahmen = useRef<HTMLDivElement>(null);
  const mitte = sanduhr.knoten.find((knoten) => knoten.rolle === "mitte");
  const name = mitte === undefined ? "" : anzeigename(mitte.person);

  // Die gewählte Person steht anfangs mittig im sichtbaren Ausschnitt.
  useEffect(() => {
    const box = rahmen.current?.querySelector<HTMLElement>("[data-mitte]");
    const platz = box?.parentElement;
    if (rahmen.current === null || platz === null || platz === undefined) {
      return;
    }
    rahmen.current.scrollLeft =
      platz.offsetLeft + platz.offsetWidth / 2 - rahmen.current.clientWidth / 2;
    rahmen.current.scrollTop =
      platz.offsetTop +
      platz.offsetHeight / 2 -
      rahmen.current.clientHeight / 2;
  }, [anordnung]);

  return (
    <div className="stammbaumseite">
      <p>
        <Link href={`/personen/${sanduhr.mitteId}`}>← Seite der Person</Link>
      </p>
      <Ansichtswahl id={sanduhr.mitteId} aktuell="klassisch" />
      <h1>Sanduhr um {name}</h1>
      <p className="hinweis">
        Klassische Ansicht: Vorfahren stehen oben, Nachkommen unten, Partner
        rechts und Geschwister links neben der gewählten Person. Ein Klick auf
        einen Namen zeigt alle Angaben zur Person.
      </p>
      <Legende />
      <div className="ansicht">
        <div className="sanduhr-rahmen" ref={rahmen}>
          <SanduhrZeichnung
            anordnung={anordnung}
            titel={`Sanduhr um ${name}`}
            gewaehlt={gewaehlt}
            waehle={setGewaehlt}
          />
        </div>
        <Detailpanel
          sanduhr={sanduhr}
          personId={gewaehlt}
          waehle={setGewaehlt}
        />
      </div>
    </div>
  );
}

/** Die Sanduhr lässt sich nicht zeigen, etwa um eine archivierte Person. */
export function SanduhrFehler({
  id,
  fehler,
}: {
  readonly id: string;
  readonly fehler: Anwendungsfehler | MitteArchiviert | UnerwarteterFehler;
}) {
  return (
    <>
      <h1>Stammbaum</h1>
      <Fehlermeldung meldung={fehler.meldung} />
      {fehler.code === "archiviert" && (
        <p>
          <Link href={`/personen/${id}`}>Zur Seite der Person</Link>, um sie
          wiederherzustellen
        </p>
      )}
      <p>
        <Link href="/personen">Zur Personenliste</Link>
      </p>
    </>
  );
}
