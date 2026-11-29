import type { Metadata } from "next";

import { Personenliste } from "./_ui/personenliste";

export const metadata: Metadata = { title: "Personen – Stammbaum" };

/** Personenliste mit Suche; der Suchbegriff kommt aus `?suche=…`. */
export default async function PersonenSeite({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { suche } = await searchParams;
  const begriff = (Array.isArray(suche) ? suche[0] : suche) ?? "";
  // Ein neuer Suchbegriff beginnt mit frischer Eingabe und Liste.
  return <Personenliste key={begriff} suche={begriff} />;
}
