import type { Warnung } from "@/domain/warnungen";

import type { Rueckmeldung } from "./rueckmeldung";

/** Ein Fehler, etwa eine abgelehnte Eingabe oder ein nicht erreichbarer Server. */
export function Fehlermeldung({ meldung }: { readonly meldung: string }) {
  return (
    <p className="meldung fehler" role="alert">
      {meldung}
    </p>
  );
}

/** Nicht-blockierende Hinweise der Domain; die Eingabe ist gespeichert. */
export function Warnungen({
  warnungen,
}: {
  readonly warnungen: readonly Warnung[];
}) {
  if (warnungen.length === 0) {
    return null;
  }
  return (
    <div className="meldung warnung" role="status">
      <p>
        <strong>Hinweise</strong>
      </p>
      <ul>
        {warnungen.map((warnung, index) => (
          <li key={`${warnung.code}-${index}`}>{warnung.meldung}</li>
        ))}
      </ul>
    </div>
  );
}

/** Erfolgsmeldung eines Schritts, mit seinen Warnungen. */
export function RueckmeldungAnzeige({
  rueckmeldung,
}: {
  readonly rueckmeldung: Rueckmeldung;
}) {
  return (
    <>
      <p className="meldung erfolg" role="status">
        {rueckmeldung.meldung}
      </p>
      <Warnungen warnungen={rueckmeldung.warnungen ?? []} />
    </>
  );
}
