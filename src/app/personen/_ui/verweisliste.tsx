import Link from "next/link";

import type { LoeschenBlockiert } from "@/application/personen";

import { type VerwiesenePerson, verweiseZurAnzeige } from "./verweise";

function PersonVerweis({ person }: { readonly person: VerwiesenePerson }) {
  return <Link href={`/personen/${person.id}`}>{person.name}</Link>;
}

/**
 * Warum eine Person nicht gelöscht werden kann: die Meldung des
 * Anwendungsfalls und jeder blockierende Verweis mit den beteiligten Personen.
 */
export function Verweisliste({
  personId,
  blockiert,
}: {
  readonly personId: string;
  readonly blockiert: LoeschenBlockiert;
}) {
  const { beziehungen, partnerschaften } = verweiseZurAnzeige(
    personId,
    blockiert.verweise,
  );
  return (
    <section className="meldung fehler" role="alert">
      <p>{blockiert.meldung}</p>
      {beziehungen.length > 0 && (
        <>
          <h2>Eltern-Kind-Beziehungen</h2>
          <ul>
            {beziehungen.map((beziehung) => (
              <li key={beziehung.id}>
                {beziehung.rolle} <PersonVerweis person={beziehung.person} /> (
                {beziehung.typ})
              </li>
            ))}
          </ul>
        </>
      )}
      {partnerschaften.length > 0 && (
        <>
          <h2>Partnerschaften</h2>
          <ul>
            {partnerschaften.map((partnerschaft) => (
              <li key={partnerschaft.id}>
                {partnerschaft.art} mit{" "}
                <PersonVerweis person={partnerschaft.person} /> (
                {partnerschaft.status})
                {partnerschaft.ereignisse.length > 0 && (
                  <ul>
                    {partnerschaft.ereignisse.map((ereignis) => (
                      <li key={ereignis.id}>{ereignis.text}</li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
