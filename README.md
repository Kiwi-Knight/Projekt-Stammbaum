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
5. `npm run dev` starten und <http://localhost:3000> öffnen.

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

## Projektstruktur

| Ordner | Inhalt |
| --- | --- |
| `src/domain` | Fachlogik, ohne React und ohne Datenbankcode |
| `src/application` | Anwendungsfälle und Repository-Schnittstellen |
| `src/infrastructure` | PostgreSQL-Repositories, Migrationen, Konfiguration (Schema, Repositories und Migrationen unter `src/infrastructure/db`) |
| `src/app` | Oberfläche und serverseitige Routen (Next.js) |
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
