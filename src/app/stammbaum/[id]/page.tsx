import type { Metadata } from "next";

import { StammbaumSeite } from "../_ui/stammbaum-seite";

export const metadata: Metadata = { title: "Klassische Ansicht – Stammbaum" };

/** Die klassische Stammbaumansicht: die Sanduhr um die Person aus der Adresse. */
export default async function KlassischeAnsicht({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <StammbaumSeite key={id} id={id} />;
}
