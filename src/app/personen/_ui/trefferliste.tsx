import Link from "next/link";

import { anzeigename } from "@/domain/anzeigename";
import type { Person } from "@/domain/person";

import { lebensdaten } from "../../_ui/darstellung";

/**
 * Personen in der Reihenfolge, in der die API sie liefert (Erfassung), unter
 * ihrem Anzeigenamen; archivierte sind markiert.
 */
export function Trefferliste({
  personen,
}: {
  readonly personen: readonly Person[];
}) {
  if (personen.length === 0) {
    return <p>Keine Person gefunden.</p>;
  }
  return (
    <ul className="trefferliste">
      {personen.map((person) => {
        const daten = lebensdaten(person);
        return (
          <li
            key={person.id}
            className={person.archiviert ? "archiviert" : undefined}
          >
            <Link href={`/personen/${person.id}`}>{anzeigename(person)}</Link>
            {daten !== "" && <span className="lebensdaten">{daten}</span>}
            {person.archiviert && <span className="marke">archiviert</span>}
          </li>
        );
      })}
    </ul>
  );
}
