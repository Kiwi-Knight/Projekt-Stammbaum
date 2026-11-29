import Link from "next/link";

import { anzeigename } from "@/domain/anzeigename";
import { ordneBeziehungen } from "@/domain/beziehungen-einer-person";
import { beschreibeLebensereignis } from "@/domain/lebensereignis";
import type { PersonId } from "@/domain/person";
import type { Sanduhr } from "@/domain/sanduhr";

import {
  ELTERN_KIND_TYP_TEXT,
  lebensdaten,
  PARTNERSCHAFT_ART_TEXT,
  PARTNERSCHAFT_STATUS_TEXT,
} from "../../_ui/darstellung";
import { PersonAngaben } from "../../personen/_ui/person-angaben";
import { type Ansicht, ansichtsPfad } from "./ansichtswahl";
import { DETAILPANEL_ID } from "./sanduhr-zeichnung";

/**
 * Das Detailpanel zur gewählten Person: Lebensdaten und alle Angaben, dazu
 * ihre Beziehungen innerhalb dieser Sanduhr als Text – auch als Alternative
 * zu den Linien für Vorlesehilfen. Ein Name dort wählt die Person in der
 * Ansicht. Reihenfolge der Beziehungen wie auf der Seite einer Person
 * (`ordneBeziehungen`). Dasselbe Panel dient beiden Stammbaumansichten; die
 * Sanduhr um eine andere Person öffnet sich in der Ansicht `ansicht`.
 */
export function Detailpanel({
  sanduhr,
  personId,
  waehle,
  ansicht = "klassisch",
}: {
  readonly sanduhr: Sanduhr;
  readonly personId: string;
  readonly waehle: (id: PersonId) => void;
  readonly ansicht?: Ansicht;
}) {
  const personen = sanduhr.knoten.map((knoten) => knoten.person);
  const person =
    personen.find((kandidat) => kandidat.id === personId) ?? personen[0];
  if (person === undefined) {
    return null;
  }
  const namen = new Map(personen.map((p) => [p.id, anzeigename(p)]));
  const beziehungen = ordneBeziehungen(person.id, {
    personen,
    elternKindBeziehungen: sanduhr.elternKindBeziehungen,
    partnerschaften: sanduhr.partnerschaften.map(
      ({ partnerschaft }) => partnerschaft,
    ),
    lebensereignisse: sanduhr.partnerschaften.flatMap(
      ({ lebensereignisse }) => lebensereignisse,
    ),
  });
  const daten = lebensdaten(person);

  /** Ein Name, der die Person in der Ansicht wählt. */
  const wahl = (id: PersonId) => (
    <button
      type="button"
      className="verweis"
      title="In der Ansicht wählen"
      onClick={() => waehle(id)}
    >
      {namen.get(id) ?? "unbekannte Person"}
    </button>
  );

  return (
    <aside
      id={DETAILPANEL_ID}
      className="detailpanel"
      aria-labelledby="detailpanel-titel"
    >
      <h2 id="detailpanel-titel" aria-live="polite">
        {anzeigename(person)}
      </h2>
      {daten !== "" && <p className="lebensdaten">{daten}</p>}
      <p className="verweise">
        <Link href={`/personen/${person.id}`}>Seite der Person</Link>
        {person.id !== sanduhr.mitteId && (
          <Link href={ansichtsPfad(ansicht, person.id)}>
            Sanduhr um diese Person
          </Link>
        )}
      </p>
      <PersonAngaben person={person} ueberschrift="h3" />
      <section>
        <h3>Beziehungen in dieser Ansicht</h3>
        {beziehungen.eltern.length === 0 &&
        beziehungen.kinder.length === 0 &&
        beziehungen.partnerschaften.length === 0 ? (
          <p className="leer">Keine weiteren Personen in dieser Ansicht.</p>
        ) : (
          <dl className="beziehungsangaben">
            {beziehungen.eltern.length > 0 && (
              <div>
                <dt>Eltern</dt>
                {beziehungen.eltern.map((beziehung) => (
                  <dd key={beziehung.id}>
                    {wahl(beziehung.elternteilId)}{" "}
                    <span className="beziehungsart">
                      {ELTERN_KIND_TYP_TEXT[beziehung.typ]}
                    </span>
                  </dd>
                ))}
              </div>
            )}
            {beziehungen.kinder.length > 0 && (
              <div>
                <dt>Kinder</dt>
                {beziehungen.kinder.map((beziehung) => (
                  <dd key={beziehung.id}>
                    {wahl(beziehung.kindId)}{" "}
                    <span className="beziehungsart">
                      {ELTERN_KIND_TYP_TEXT[beziehung.typ]}
                    </span>
                  </dd>
                ))}
              </div>
            )}
            {beziehungen.partnerschaften.length > 0 && (
              <div>
                <dt>Partnerschaften</dt>
                {beziehungen.partnerschaften.map(
                  ({ partnerschaft, lebensereignisse }) => {
                    const andere =
                      partnerschaft.personIds.find((id) => id !== person.id) ??
                      person.id;
                    return (
                      <dd key={partnerschaft.id}>
                        {wahl(andere)}{" "}
                        <span className="beziehungsart">
                          {PARTNERSCHAFT_ART_TEXT[partnerschaft.art]},{" "}
                          {PARTNERSCHAFT_STATUS_TEXT[partnerschaft.status]}
                        </span>
                        {lebensereignisse.length > 0 && (
                          <ul className="ereignisliste">
                            {lebensereignisse.map((ereignis) => (
                              <li key={ereignis.id}>
                                {beschreibeLebensereignis(ereignis)}
                              </li>
                            ))}
                          </ul>
                        )}
                      </dd>
                    );
                  },
                )}
              </div>
            )}
          </dl>
        )}
      </section>
    </aside>
  );
}
