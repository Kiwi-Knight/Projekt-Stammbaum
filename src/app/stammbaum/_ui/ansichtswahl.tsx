import Link from "next/link";

/** Die beiden Stammbaumansichten; beide zeigen dieselbe Sanduhr. */
export type Ansicht = "klassisch" | "interaktiv";

/** Adresse einer Ansicht mit der Sanduhr um die Person `id`. */
export function ansichtsPfad(ansicht: Ansicht, id: string): string {
  const basis = `/stammbaum/${encodeURIComponent(id)}`;
  return ansicht === "klassisch" ? basis : `${basis}/interaktiv`;
}

const NAMEN: Readonly<Record<Ansicht, string>> = {
  klassisch: "Klassische Ansicht",
  interaktiv: "Interaktive Ansicht",
};

/**
 * Wechsel zwischen klassischer und interaktiver Ansicht, jeweils um dieselbe
 * Person; die aktuelle Ansicht ist markiert.
 */
export function Ansichtswahl({
  id,
  aktuell,
}: {
  readonly id: string;
  readonly aktuell: Ansicht;
}) {
  return (
    <nav className="ansichtswahl" aria-label="Stammbaumansicht">
      {(["klassisch", "interaktiv"] as const).map((ansicht) => (
        <Link
          key={ansicht}
          href={ansichtsPfad(ansicht, id)}
          aria-current={ansicht === aktuell ? "page" : undefined}
        >
          {NAMEN[ansicht]}
        </Link>
      ))}
    </nav>
  );
}
