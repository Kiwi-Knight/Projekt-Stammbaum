# Stammbaum

Private Stammbaum-Webanwendung. Das MVP läuft lokal für einen einzelnen
Benutzer und ist nur über `localhost` erreichbar.

- Arbeitsregeln: [CLAUDE.md](CLAUDE.md)
- Architektur und Fachmodell: [docs/](docs/)
- Umsetzungsstand: [docs/ROADMAP.md](docs/ROADMAP.md)
- Ausblick nach dem MVP: [docs/NACH_MVP.md](docs/NACH_MVP.md)

## Voraussetzungen

- **Node.js** (LTS, mindestens 22.12), z. B. `winget install OpenJS.NodeJS.LTS`
- **PostgreSQL**, entweder per Docker Compose (`npm run db:up`, benötigt
  Docker Desktop, unter Windows mit WSL 2) oder als eigene lokale
  Installation. Docker ist für die Entwicklung optional.

## Einrichtung

1. `npm install`
2. `.env.example` nach `.env` kopieren und das Passwort anpassen. Es steht
   zweimal in der Datei, in `DATABASE_URL` und in `POSTGRES_PASSWORD`, und
   muss an beiden Stellen gleich sein. Nur Buchstaben und Ziffern verwenden,
   denn Zeichen wie `@`, `:` oder `/` machen die `DATABASE_URL` ungültig.
   Ohne Docker `DATABASE_URL` auf die eigene PostgreSQL setzen.
3. Optional: Docker Desktop starten und warten, bis die Engine läuft
   („Engine running“). Dann startet `npm run db:up` PostgreSQL, erreichbar
   nur über `127.0.0.1`, und wartet, bis die Datenbank bereit ist.
4. `npm run db:migrate` legt das Datenbankschema an bzw. bringt es auf den
   aktuellen Stand.
5. Optional: `npm run db:seed` schreibt einen kleinen, erfundenen
   Beispielstammbaum in eine leere Datenbank (siehe „Beispieldaten“). Zum
   Wiederherstellen einer Sicherung stattdessen
   `npm run db:import -- <datei>` (siehe „Sichern und Wiederherstellen“).
6. `npm run dev` starten und <http://localhost:3000> öffnen.

## Befehle

| Befehl | Zweck |
| --- | --- |
| `npm run dev` | Entwicklungsserver, nur an `localhost` gebunden |
| `npm run build` | Produktions-Build |
| `npm start` | Produktionsserver, nur an `localhost` gebunden |
| `npm test` | Tests (Vitest) |
| `npm run typecheck` | TypeScript-Prüfung |
| `npm run lint` | ESLint, prüft auch die Schichtengrenzen |
| `npm run format` | Formatierung mit Prettier (`npm run format:check` prüft nur) |
| `npm run db:up` | PostgreSQL per Docker Compose starten |
| `npm run db:migrate` | Ausstehende Datenbankmigrationen ausführen (`DATABASE_URL`, auch aus `.env`) |
| `npm run db:generate` | Neue Migration aus `src/infrastructure/db/schema.ts` erzeugen |
| `npm run db:seed` | Beispielstammbaum in eine leere Datenbank schreiben (`DATABASE_URL`, auch aus `.env`) |
| `npm run db:export` | Voll-Backup als Datei sichern, ohne Angabe nach `sicherungen/` (`DATABASE_URL`, auch aus `.env`) |
| `npm run db:import -- <datei>` | Voll-Backup in eine leere Datenbank zurückspielen (`DATABASE_URL`, auch aus `.env`) |

## Projektstruktur

| Ordner | Inhalt |
| --- | --- |
| `src/domain` | Fachlogik, ohne React und ohne Datenbankcode |
| `src/application` | Anwendungsfälle und Repository-Schnittstellen |
| `src/infrastructure` | PostgreSQL-Repositories, Migrationen, Konfiguration (Schema, Repositories und Migrationen unter `src/infrastructure/db`), Dateizugriffe für Sicherungen (`src/infrastructure/dateien`) |
| `src/app` | Oberfläche und serverseitige Routen (Next.js): Personen samt ihren Beziehungen unter `src/app/personen`, die klassische und die interaktive Stammbaumansicht unter `src/app/stammbaum`, gemeinsame Bausteine der Oberfläche in `src/app/_ui`, die API unter `src/app/api` |
| `scripts` | Befehle `db:migrate`, `db:seed`, `db:export` und `db:import` |
| `tests` | Projektweite Prüfungen (localhost-Bindung, Schichtengrenzen) und Tests der Anwendungsfälle gegen PGlite (`tests/testdatenbank.ts`) |

Die Schichtengrenzen aus [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) prüft
`npm run lint`.

## Datenbank und Migrationen

- Das Schema steht in `src/infrastructure/db/schema.ts` (Drizzle ORM). Die
  versionierten Migrationen in `src/infrastructure/db/migrationen/` erzeugt
  drizzle-kit; sie werden nicht von Hand geändert.
- Ablauf bei einer Schemaänderung: `schema.ts` anpassen,
  `npm run db:generate -- --name <kurzname>` ausführen, das erzeugte SQL
  prüfen und mit einchecken, danach `npm run db:migrate`.
- `npm run db:migrate` ist wiederholbar: Bereits ausgeführte Migrationen
  werden übersprungen, ausstehende laufen gemeinsam in einer Transaktion.
  Fehler (fehlende oder falsche `DATABASE_URL`, Datenbank nicht erreichbar,
  Anmeldung fehlgeschlagen) werden verständlich gemeldet, ohne das Passwort
  anzuzeigen.
- Die Datenbank sichert Struktur und Verweise (Typen, Pflichtspalten, Primär-
  und Fremdschlüssel); fachliche Regeln prüft die Domain. Teildaten liegen
  samt Präzision als JSON (`jsonb`). Datensätze, auf die noch verwiesen wird,
  lassen sich nicht löschen.
- Gelesen und geschrieben wird über die Repositories
  (`src/infrastructure/db/repositories.ts`, Schnittstellen in
  `src/application/repositories.ts`). Sie prüfen jeden Datensatz mit den
  Domain-Schemas und liefern Listen in Erfassungsreihenfolge (technische
  Spalte `laufnummer`).
- `npm test` führt die Migrationen und die Integrationstests der Repositories
  gegen PGlite aus, PostgreSQL 18 als WebAssembly im Arbeitsspeicher. Die
  Tests brauchen daher weder Docker noch Zugangsdaten und berühren keine
  echten Daten.
- Die Docker-Datenbank liegt im Volume `db-daten` (in Docker
  `stammbaum_db-daten`). PostgreSQL übernimmt `POSTGRES_PASSWORD` nur beim
  ersten Start mit leerem Volume. Soll das Passwort danach wechseln, muss es
  zusätzlich in der Datenbank geändert oder das Volume neu angelegt werden;
  dabei gehen alle Daten darin verloren.

## Beispieldaten

- `npm run db:seed` schreibt einen kleinen Beispielstammbaum für Entwicklung
  und Tests: 12 erfundene Personen über vier Generationen mit
  Eltern-Kind-Beziehungen, Partnerschaften und Lebensereignissen. Namen und
  Orte sind Platzhalter („Mustermann“, „Beispieldorf“); reale Personendaten
  gehören nicht in Beispieldaten.
- Die Daten stehen in `src/application/beispielstammbaum.ts` und werden über
  die Anwendungsfälle angelegt, also mit derselben Prüfung wie jede Eingabe.
  IDs und Angaben sind fest; jeder Lauf in eine leere Datenbank ergibt
  denselben Bestand.
- Der Befehl ist wiederholbar: Ist der Beispielstammbaum schon vorhanden,
  ändert er nichts. Enthält die Datenbank andere Daten oder den
  Beispielstammbaum nur teilweise, schreibt er nichts und meldet das
  (Exit-Code 1). Alles wird in einer Transaktion geschrieben, ganz oder gar
  nicht.
- Voraussetzung ist ein migriertes Schema (`npm run db:migrate`); sonst weist
  die Meldung darauf hin. Fehler zur Verbindung werden wie bei
  `npm run db:migrate` gemeldet, ohne das Passwort anzuzeigen.
- Das Script `scripts/db-seed.ts` ist TypeScript und läuft über `tsx`
  (`node --import tsx`), damit es die Anwendungsfälle samt Pfad-Alias `@/`
  nutzen kann. Die Verbindung aus `DATABASE_URL` stellt
  `src/infrastructure/db/verbindung.ts` her.

## Sichern und Wiederherstellen

- `npm run db:export` sichert den gesamten Bestand als Voll-Backup nach
  `sicherungen/stammbaum-JJJJ-MM-TT-HHMMSS.json` (Ortszeit). Der Ordner ist
  von Git ausgenommen. Mit `npm run db:export -- <datei>` geht die Sicherung
  an einen anderen Ort; ein relativer Pfad gilt ab dem Ordner, in dem der
  Befehl aufgerufen wird. Im Projektordner ist dafür nur `sicherungen/`
  erlaubt; ein Ziel an anderer Stelle im Projektordner lehnt der Befehl ab,
  damit keine Sicherung versehentlich ins Repository gelangt. Eine vorhandene
  Datei wird nie überschrieben.
- Die Datei enthält alle Angaben unmaskiert, auch zu lebenden Personen. Sie
  gehört nicht ins Repository und ist wie die Datenbank selbst zu schützen.
- Wiederherstellen in einer frischen Installation: Einrichtung wie oben bis
  `npm run db:migrate`, dann `npm run db:import -- <datei>`. Importiert wird
  nur in eine leere Datenbank. Die Datei wird vorher vollständig geprüft;
  jeder Mangel wird mit seiner Fundstelle gemeldet, und übernommen wird ganz
  oder gar nicht.
- Das Format ist ein eigenes, versioniertes JSON (`schemaVersion`), beschrieben
  in [docs/DOMAIN_MODEL.md](docs/DOMAIN_MODEL.md) („Gemeinsame Datenbasis und
  Darstellung“). Derselbe Bestand ergibt dieselbe Datei.
- Fehler (Datei fehlt, ist nicht UTF-8 oder kein gültiges JSON, Datenbank
  nicht leer oder nicht erreichbar) werden verständlich gemeldet (Exit-Code 1),
  ohne das Passwort anzuzeigen.

## Oberfläche

Nach `npm run dev` (oder `npm run build` und `npm start`) unter
<http://localhost:3000>:

- **Personen** (`/personen`): alle Personen in der Reihenfolge der Erfassung,
  mit Suche nach Vor-, Nach- und Geburtsnamen („Mueller“ findet „Müller“).
  Archivierte Personen bleiben in der Liste und sind markiert. Jede Person
  erscheint unter ihrem Anzeigenamen, etwa „Maria Schmidt, geb. Müller“ oder
  „N. N.“ für einen unbekannten Namen.
- **Neue Person** (`/personen/neu`): Keine Angabe ist Pflicht. Ein Datum wird
  als `12.06.1920`, `06.1920`, `1920`, `12. Juni 1920` oder `Juni 1920`
  eingegeben; leer heißt unbekannt. Gespeichert wird genau die eingegebene
  Genauigkeit, und das Formular zeigt sie vorab an.
- **Seite einer Person**: alle Angaben, Bearbeiten (gesendet wird nur, was
  sich geändert hat), Archivieren und Wiederherstellen sowie geführtes
  Löschen. Solange Eltern-Kind-Beziehungen oder Partnerschaften auf die
  Person verweisen, wird nichts gelöscht; die Seite nennt dann die Verweise
  und bietet das Archivieren an.
- **Beziehungen** auf der Seite einer Person: Eltern und Kinder mit Typ
  (biologisch, adoptiert, sozial, unbekannt), Partnerschaften mit Art, Status
  und ihren Lebensereignissen (Heirat, Scheidung, Trennung mit unscharfem
  Datum). Alles lässt sich hinzufügen, ändern und nach einer Rückfrage
  entfernen; die andere Person wird über die Suche gewählt und muss bereits
  erfasst sein. Die Oberfläche bietet zwei Elternplätze; sind mehr
  Elternbeziehungen erfasst, erscheinen trotzdem alle. Wird eine Partnerschaft
  entfernt, nennt die Rückfrage ihre Lebensereignisse, die mitentfernt werden.
  Kinder stehen in Geburtsfolge, Kinder mit unbekanntem Geburtsdatum am Ende.
- **Stammbaum, klassische Ansicht** (`/stammbaum/{id}`, auf der Seite einer
  Person über „Im Stammbaum zeigen“): die Sanduhr um die Person über alle
  Generationen, Vorfahren oben, Nachkommen unten, Partner rechts und
  Geschwister links. Jede Person steht in genau einer Box, die nur ihren
  Anzeigenamen zeigt; führen mehrere Wege zu ihr, führt eine Linie je
  Beziehung zu derselben Box. Das Linienmuster zeigt die Art der
  Eltern-Kind-Beziehung (Legende), ein Klick auf eine Box zeigt im
  Detailpanel alle Angaben der Person und ihre Beziehungen in dieser Ansicht.
  Archivierte Personen sind ausgeblendet; um eine archivierte Person gibt es
  keine Sanduhr.
- **Stammbaum, interaktive Ansicht** (`/stammbaum/{id}/interaktiv`, aus der
  klassischen Ansicht über „Interaktive Ansicht“): dieselbe Sanduhr mit
  denselben Boxen, Linien, Legende und demselben Detailpanel in einem
  Fenster, das sich verschieben und zoomen lässt. Ziehen oder das Mausrad
  verschiebt (mit Umschalt waagrecht), Strg mit Mausrad, zwei Finger oder die
  Knöpfe zoomen (20 bis 200 %); „Ganzen Baum zeigen“ passt die Sanduhr ein,
  „Auswahl zentrieren“ rückt die Person aus dem Detailpanel in die Mitte,
  ebenso ein Klick auf einen Namen im Panel. Mit der Tastatur: das Fenster
  mit Tab erreichen, dann verschieben die Pfeiltasten, Plus und Minus zoomen;
  eine mit Tab erreichte Box rückt ins Bild. „Sanduhr um diese Person“ im
  Panel bleibt in der interaktiven Ansicht. Der Ausschnitt wird nicht
  gespeichert.
- Warnungen, etwa zu einer möglichen Doppelerfassung oder einem Status, der
  einer Scheidung widerspricht, erscheinen nach dem Speichern als Hinweise.
  Sie blockieren nie. Blockierende Regeln (etwa ein Kreis in der Abstammung,
  den die Meldung mit Anzeigenamen nennt) erscheinen am Formular; dann wird
  nichts gespeichert.

## API

Die Oberfläche greift über serverseitige Routen unter `/api` auf die
Anwendungsfälle zu (`src/app/api`, beschrieben in `src/app/api/_api/api.ts`).
Jede Antwort ist das Ergebnis des Anwendungsfalls als JSON,
`{ "ok": true, "wert": … }` oder `{ "ok": false, "fehler": { "code": …, "meldung": … } }`.
Der HTTP-Status folgt aus dem Code: 400 `ungueltige-eingabe`, 404
`nicht-gefunden`, 409 `verweise-bestehen`, `bestaetigung-erforderlich` und
`archiviert`, 422 `regel-verletzt`, 500 `unerwarteter-fehler`; nach dem
Anlegen 201.

| Methode und Pfad | Zweck |
| --- | --- |
| `GET /api/personen?suche=…` | Personen suchen; ohne Suchbegriff alle, auch archivierte |
| `POST /api/personen` | Person anlegen |
| `GET`, `PATCH`, `DELETE /api/personen/{id}` | Person laden, ändern, löschen (blockiert, solange Verweise bestehen) |
| `POST /api/personen/{id}/archivieren` und `…/wiederherstellen` | Person archivieren bzw. wiederherstellen |
| `GET /api/personen/{id}/beziehungen` | Eltern, Kinder und Partnerschaften der Person samt Lebensereignissen und beteiligten Personen, geordnet für die Anzeige |
| `GET /api/personen/{id}/sanduhr` | Sanduhr um die Person für die Stammbaumansichten: Vorfahren, Nachkommen, Partner und Geschwister, jede Person einmal, ohne archivierte, samt den Beziehungen zwischen ihnen; 409 `archiviert` für eine archivierte Person |
| `POST /api/eltern-kind-beziehungen`, `PATCH` und `DELETE …/{id}` | Eltern-Kind-Beziehung anlegen, ändern, entfernen |
| `POST /api/partnerschaften`, `PATCH` und `DELETE …/{id}` | Partnerschaft anlegen, ändern, entfernen; das Mitentfernen ihrer Ereignisse bestätigt `{ "bestaetigteLebensereignisIds": […] }` |
| `POST /api/lebensereignisse`, `PATCH` und `DELETE …/{id}` | Lebensereignis anlegen, ändern, entfernen |
| `GET /api/export` | Voll-Backup herunterladen, Inhalt wie bei `npm run db:export` |

Der Server verbindet sich beim ersten Zugriff über `DATABASE_URL` (aus `.env`)
und hält dafür einen Pool von bis zu fünf Verbindungen. Antworten werden nicht
zwischengespeichert.

## Hinweise

- **Datenschutz:** Next.js sendet standardmäßig anonyme Nutzungsdaten.
  `NEXT_TELEMETRY_DISABLED=1` aus `.env.example` schaltet das für Build und
  Server ab. Vollständig, auch für den Startprozess von `next dev`, geht es
  einmalig mit `npx next telemetry disable`.
- Die zur installierten Version passende Next.js-Dokumentation liegt unter
  `node_modules/next/dist/docs/`.
- ESLint bleibt vorerst bei Version 9, weil die Plugins von
  `eslint-config-next` ESLint 10 noch nicht unterstützen. TypeScript bleibt
  aus demselben Grund (typescript-eslint) bei Version 6.0.
- `npm audit` meldet für `drizzle-kit` eine mittlere Schwachstelle in einer
  alten esbuild-Version. Sie betrifft den Entwicklungsserver von esbuild, den
  drizzle-kit nicht startet; drizzle-kit ist ein reines Entwicklungswerkzeug
  und gelangt nicht in die Anwendung.
