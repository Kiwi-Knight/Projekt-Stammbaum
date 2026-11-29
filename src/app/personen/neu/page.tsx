import type { Metadata } from "next";

import { PersonAnlegen } from "../_ui/person-anlegen";

export const metadata: Metadata = { title: "Neue Person – Stammbaum" };

export default function NeuePersonSeite() {
  return <PersonAnlegen />;
}
