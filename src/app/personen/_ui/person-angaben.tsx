import type { Person } from "@/domain/person";
import { formatiereTeildatum } from "@/domain/teildatum";

import { FELDER, FELDGRUPPEN, type Feldname } from "./formular";

interface Anzeigewert {
  readonly text: string;
  /** Nicht erfasste Angaben erscheinen zurückhaltend. */
  readonly erfasst: boolean;
}

/** Eine Angabe zur Anzeige: Daten mit genau ihrer Genauigkeit, Fehlendes ausdrücklich. */
function anzeigewert(person: Person, name: Feldname): Anzeigewert {
  if (name === "geburtsdatum" || name === "sterbedatum") {
    const datum = person[name];
    return {
      text: formatiereTeildatum(datum),
      erfasst: datum.praezision !== "unbekannt",
    };
  }
  if (name === "lebend") {
    return { text: person.lebend, erfasst: person.lebend !== "unbekannt" };
  }
  const text = person[name];
  return text === null
    ? { text: "nicht erfasst", erfasst: false }
    : { text, erfasst: true };
}

/**
 * Alle Angaben einer Person, gegliedert wie das Formular. `ueberschrift` ist
 * die Ebene der Gruppenüberschriften, etwa „h3“ im Detailpanel des
 * Stammbaums.
 */
export function PersonAngaben({
  person,
  ueberschrift: Ueberschrift = "h2",
}: {
  readonly person: Person;
  readonly ueberschrift?: "h2" | "h3";
}) {
  return (
    <div className="angaben">
      {FELDGRUPPEN.map((gruppe) => (
        <section key={gruppe.titel}>
          <Ueberschrift>{gruppe.titel}</Ueberschrift>
          <dl>
            {gruppe.felder.map((name) => {
              const { text, erfasst } = anzeigewert(person, name);
              const klassen = [
                erfasst ? undefined : "leer",
                FELDER[name].art === "notiz" ? "notiz" : undefined,
              ].filter((klasse) => klasse !== undefined);
              return (
                <div key={name}>
                  <dt>{FELDER[name].bezeichnung}</dt>
                  <dd
                    className={
                      klassen.length === 0 ? undefined : klassen.join(" ")
                    }
                  >
                    {text}
                  </dd>
                </div>
              );
            })}
          </dl>
        </section>
      ))}
    </div>
  );
}
