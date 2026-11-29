import { ELTERN_KIND_TYP_TEXT } from "../../_ui/darstellung";

/** Die Linienmuster der Sanduhr; dieselben Klassen wie in der Zeichnung. */
const MUSTER = [
  {
    klasse: "linie eltern-kind biologisch",
    text: ELTERN_KIND_TYP_TEXT.biologisch,
  },
  {
    klasse: "linie eltern-kind adoptiert",
    text: ELTERN_KIND_TYP_TEXT.adoptiert,
  },
  { klasse: "linie eltern-kind sozial", text: ELTERN_KIND_TYP_TEXT.sozial },
  {
    klasse: "linie eltern-kind unbekannt",
    text: ELTERN_KIND_TYP_TEXT.unbekannt,
  },
  { klasse: "linie partnerschaft", text: "Partnerschaft" },
] as const;

/** Legende der klassischen Ansicht: Linienmuster und was ausgeblendet ist. */
export function Legende() {
  return (
    <section className="legende" aria-labelledby="legende-titel">
      <h2 id="legende-titel">Legende</h2>
      <ul>
        {MUSTER.map(({ klasse, text }) => (
          <li key={klasse}>
            <svg
              className="muster"
              viewBox="0 0 3 1"
              aria-hidden="true"
              focusable="false"
            >
              <path className={klasse} d="M 0.15 0.5 L 2.85 0.5" />
            </svg>
            {text}
          </li>
        ))}
      </ul>
      <p className="hinweis">
        Eltern-Kind-Linien führen vom Elternteil oben zum Kind darunter. Führen
        mehrere Wege zu einer Person, erscheint sie trotzdem nur einmal, mit
        einer Linie je Beziehung. Archivierte Personen sind ausgeblendet.
      </p>
    </section>
  );
}
