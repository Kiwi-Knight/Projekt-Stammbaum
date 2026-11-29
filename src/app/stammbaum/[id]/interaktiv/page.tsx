import type { Metadata } from "next";

import { StammbaumSeite } from "../../_ui/stammbaum-seite";

export const metadata: Metadata = { title: "Interaktive Ansicht – Stammbaum" };

/** Die interaktive Stammbaumansicht: die Sanduhr um die Person aus der Adresse. */
export default async function InteraktiveAnsicht({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <StammbaumSeite key={id} id={id} ansicht="interaktiv" />;
}
