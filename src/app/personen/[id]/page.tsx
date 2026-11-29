import type { Metadata } from "next";

import { PersonSeite } from "../_ui/person-seite";

export const metadata: Metadata = { title: "Person – Stammbaum" };

export default async function PersonDetailseite({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PersonSeite key={id} id={id} />;
}
