import Link from "next/link";

export default function Startseite() {
  return (
    <>
      <h1>Stammbaum</h1>
      <p>
        Private Stammbaum-Anwendung für einen Benutzer, nur über localhost
        erreichbar.
      </p>
      <ul className="einstiege">
        <li>
          <Link href="/personen">Personen</Link>: erfassen, suchen, bearbeiten,
          archivieren und löschen
        </li>
      </ul>
    </>
  );
}
