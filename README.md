# Stammbaum

Private Stammbaum-Webanwendung. Das MVP läuft lokal für einen einzelnen
Benutzer und ist nur über `localhost` erreichbar.

- Arbeitsregeln: [CLAUDE.md](CLAUDE.md)
- Architektur und Fachmodell: [docs/](docs/)
- Umsetzungsstand: [docs/ROADMAP.md](docs/ROADMAP.md)

## Voraussetzungen

- **Node.js** (LTS, mindestens 22.12), z. B. `winget install OpenJS.NodeJS.LTS`
- **PostgreSQL**, entweder per Docker Compose (`npm run db:up`, benötigt
  Docker Desktop, unter Windows mit WSL 2) oder als eigene lokale
  Installation. Docker ist für die Entwicklung optional.

## Einrichtung

1. `npm install`
2. `.env.example` nach `.env` kopieren und das Passwort anpassen. Ohne Docker
   `DATABASE_URL` auf die eigene PostgreSQL setzen.
3. Optional: `npm run db:up` startet PostgreSQL, erreichbar nur über
   `127.0.0.1`.
4. `npm run dev` starten und <http://localhost:3000> öffnen.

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
| `npm run db:migrate` | Datenbankmigrationen (folgen mit Paket P4) |

## Projektstruktur

| Ordner | Inhalt |
| --- | --- |
| `src/domain` | Fachlogik, ohne React und ohne Datenbankcode |
| `src/application` | Anwendungsfälle und Repository-Schnittstellen |
| `src/infrastructure` | PostgreSQL, Migrationen, Konfiguration |
| `src/app` | Oberfläche und serverseitige Routen (Next.js) |
| `tests` | Projektweite Prüfungen (localhost-Bindung, Schichtengrenzen) |

Die Schichtengrenzen aus [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) prüft
`npm run lint`.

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
