import type { PersonId } from "@/domain/person";

import { type Anordnung, MASSE } from "./anordnung";

/** Kennung des Detailpanels, das eine Box steuert. */
export const DETAILPANEL_ID = "detailpanel";

/**
 * Die gezeichnete Sanduhr: eine Box je Person, die nur den Anzeigenamen
 * zeigt, darunter die Linien der Beziehungen. Ein Klick auf eine Box wählt
 * die Person für das Detailpanel. Die Linien sind reine Grafik; ihren Inhalt
 * nennt das Detailpanel als Text.
 */
export function SanduhrZeichnung({
  anordnung,
  titel,
  gewaehlt,
  waehle,
}: {
  readonly anordnung: Anordnung;
  readonly titel: string;
  readonly gewaehlt: string;
  readonly waehle: (id: PersonId) => void;
}) {
  const { breite, hoehe } = anordnung;
  return (
    <div
      className="sanduhr"
      role="group"
      aria-label={titel}
      style={{ width: `${breite}rem`, height: `${hoehe}rem` }}
    >
      <svg
        className="sanduhr-linien"
        viewBox={`0 0 ${breite} ${hoehe}`}
        aria-hidden="true"
        focusable="false"
      >
        {anordnung.linien.map((linie) => (
          <path
            key={linie.id}
            className={
              linie.art === "eltern-kind"
                ? `linie eltern-kind ${linie.typ}`
                : "linie partnerschaft"
            }
            d={linie.pfad}
          >
            <title>{linie.beschreibung}</title>
          </path>
        ))}
      </svg>
      {anordnung.zeilen.map((zeile) => (
        <ul
          key={zeile.generation}
          className="generation"
          aria-label={zeile.bezeichnung}
        >
          {zeile.boxen.map((box) => (
            <li
              key={box.person.id}
              style={{
                left: `${box.x}rem`,
                top: `${box.y}rem`,
                width: `${MASSE.boxBreite}rem`,
                height: `${MASSE.boxHoehe}rem`,
              }}
            >
              <button
                type="button"
                className={box.rolle === "mitte" ? "box mitte" : "box"}
                title={box.name}
                aria-pressed={box.person.id === gewaehlt}
                aria-controls={DETAILPANEL_ID}
                data-mitte={box.rolle === "mitte" ? "" : undefined}
                data-person={box.person.id}
                onClick={() => waehle(box.person.id)}
              >
                <span className="name">{box.name}</span>
              </button>
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}
