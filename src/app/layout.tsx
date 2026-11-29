import "./globals.css";

import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Stammbaum",
  description: "Private Stammbaum-Webanwendung",
};

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="de">
      <body>
        <header className="kopfzeile">
          <nav aria-label="Hauptnavigation">
            <Link href="/" className="anwendung">
              Stammbaum
            </Link>
            <Link href="/personen">Personen</Link>
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
