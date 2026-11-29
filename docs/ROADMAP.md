# Coding-Roadmap

Diese Datei zerlegt die Umsetzung in kleine, einzeln abschließbare
Aufgabenpakete. Sie ist der zentrale Einstieg für jede Coding-Session und wird
nach jedem Paket fortgeschrieben.

Die fachlichen Entscheidungen stehen in `docs/DOMAIN_MODEL.md`, `docs/MVP.md`,
`docs/ARCHITECTURE.md` und `docs/UI_SPEC.md`; die Arbeitsregeln in `CLAUDE.md`.

## Kickoff-Konvention (pro Coding-Session)

Ziel ist ein minimaler Token-Verbrauch je Session. Deshalb:

1. Lies **diese Datei** und das im Paket genannte **Doku-Kapitel** — nicht die
   gesamte Chat-Historie und nicht alle Dokumente.
2. Bestätige die Akzeptanzkriterien („Verify") des Pakets.
3. Setze **genau ein** Paket um, mit fokussierten automatisierten Tests.
4. Führe die Prüfung aus und halte die Abschlusskriterien aus `CLAUDE.md` ein.
5. Trage den neuen Status unten ein (offen → in Arbeit → erledigt).

Grundsätze: Reihenfolge ist bottom-up (keine UI vor Application/Infrastructure).
Fachlogik bleibt getrennt von UI und Infrastruktur. Keine Abhängigkeit ohne
begründeten Nutzen. Keine realen Personendaten im Repository.

## Session-Start (Copy & Paste)

Für jedes Paket eine **neue** Chatsession öffnen und diesen Text einfügen, nur
die Paketnummer anpassen:

```
Arbeite am Projekt Stammbaum. Setze Paket P1 um.

Vorgehen:
1. Lies docs/ROADMAP.md und das dort bei P1 genannte Doku-Kapitel – sonst nichts.
2. Prüfe zuerst, was im Code schon existiert, und mach von dort weiter.
3. Bestätige die Akzeptanzkriterien ("Verify") von P1, setze genau dieses eine
   Paket um und schreibe fokussierte automatisierte Tests.
4. Führe die Prüfung aus und halte die Abschlusskriterien aus CLAUDE.md ein.
5. Setze den Status von P1 in docs/ROADMAP.md auf "erledigt".
6. Committe das Ergebnis mit der Nachricht "P1: <kurzbeschreibung>" und pushe
   es anschließend mit "git push".

Halte dich strikt an die bestätigten Entscheidungen in den Docs. Triff keine
neuen Fachentscheidungen eigenständig – offene Punkte bleiben offen.
```

**Nach einem Abbruch (z. B. Tokens weg):** nicht die alte Session fortsetzen,
sondern eine neue mit demselben Text starten. Der wahre Stand liegt im Code, in
den Tests und in der Statusspalte unten – nicht im Chatverlauf.

## Statusübersicht

| ID | Paket | Status |
| --- | --- | --- |
| P0 | Projektgerüst & Werkzeuge | erledigt |
| P1 | Teildatum-Wertobjekt | erledigt |
| P2 | Domain-Typen & Schemas | erledigt |
| P3 | Domain-Validierung | erledigt |
| P4 | DB-Schema & Migrationen | erledigt |
| P5 | Repository-Schicht | erledigt |
| P6 | Use-Cases: Personen | erledigt |
| P7 | Use-Cases: Beziehungen & Ereignisse | erledigt |
| P8 | Seed-/Beispieldaten | erledigt |
| P9 | Voll-Backup Export/Import (JSON) | erledigt |
| P10 | API-Routen | erledigt |
| P11 | UI: Personenverwaltung | erledigt |
| P11b | UI: Beziehungen, Partnerschaften & Ereignisse | erledigt |
| P12 | UI: Klassische Ansicht | erledigt |
| P13 | UI: Interaktive Ansicht | erledigt |

## Pakete

### P0 — Projektgerüst & Werkzeuge
- **Inhalt:** Next.js + TypeScript aufsetzen; Ordnerstruktur `src/domain`,
  `src/application`, `src/infrastructure`, `src/app` (UI/Routen); ESLint und
  Prettier; Test-Runner (z. B. Vitest); npm-Scripts `dev`, `build`, `test`,
  `lint`, `db:up`, `db:migrate`; Docker-Compose für PostgreSQL; `.env.example`
  mit `DATABASE_URL` u. a. ohne absolute Pfade. Der Dev-/Prod-Server ist nur an
  `localhost` gebunden (kein Zugriff aus dem Netzwerk).
- **Verify:** `npm run dev` startet die (leere) App nur auf `localhost`;
  `npm test` ist grün (ein trivialer Test); `docker compose up` bringt
  PostgreSQL hoch.
- **Abhängigkeit:** —
- **Doku-Kapitel:** ARCHITECTURE (Technische Ausgangsbasis, Schichtengrenzen).
- **Stand:** Umgesetzt und geprüft: `npm run dev` und `npm start` lauschen
  nur auf localhost und sind aus dem Netzwerk nicht erreichbar; `npm test`,
  `npm run lint`, `npm run typecheck` und `npm run build` sind grün. Die
  Schichtengrenzen prüft ESLint. Am 28.11.2026 mit Docker Desktop geprüft:
  `npm run db:up` (`docker compose up -d --wait`) startet PostgreSQL 18, nur
  an `127.0.0.1` veröffentlicht, und meldet den Container als bereit.
  `db:migrate` war bis P4 ein Platzhalter (`scripts/db-migrate.mjs`).
  TypeScript bleibt bei 6.0
  und ESLint bei 9, weil typescript-eslint bzw. die Plugins von
  `eslint-config-next` die neueren Versionen noch nicht unterstützen.

### P1 — Teildatum-Wertobjekt
- **Inhalt:** Wertobjekt für Teildatum mit den Präzisionsstufen exakt (Tag,
  Monat, Jahr) / nur Monat+Jahr / nur Jahr / unbekannt; Funktionen zum Parsen,
  Formatieren, Vergleichen und Sortieren; erfindet keine Genauigkeit; Zod-Schema.
  **Sortierung** stabil nach frühestmöglichem Zeitpunkt, ohne bei Überlappung
  eine Reihenfolge zu behaupten oder einen Mittelwert zu bilden. Interne
  Struktur so wählen, dass ein späterer Qualifizierer (ca./vor/nach/zwischen)
  **additiv** ergänzbar ist. Rein, ohne DB oder React.
- **Verify:** Unit-Tests: Sortierung gemischter Präzisionen (z. B. 1920 vs.
  Juni 1920 → stabil, keine erfundene Ordnung) und Round-trip, der nie ein
  Tagesdatum erfindet.
- **Abhängigkeit:** P0.
- **Doku-Kapitel:** DOMAIN_MODEL (Datumsangaben und historische Unsicherheit).
- **Ergebnis:** `src/domain/teildatum.ts` mit Tests; offene Punkte in
  `docs/OFFENE_PUNKTE.md`.
- **Nachtrag (14.11.2026):** Nach der Konsolidierung der offenen Punkte liefert
  `ordneNachTeildatum` die Anzeigereihenfolge (undatierte Einträge am Ende).

### P2 — Domain-Typen & Schemas
- **Inhalt:** Typen für Person (erweiterter Kern: Vorname, Nachname,
  Geburtsname, Geschlecht, Geburtsdatum/-ort, Sterbedatum/-ort, Begräbnisort,
  Beruf, Notizen, Lebend-Status `ja`/`nein`/`unbekannt` mit Default
  `unbekannt`), Eltern-Kind-Beziehung (typ: biologisch/adoptiert/sozial/
  unbekannt), Partnerschaft (art: Ehe/Partnerschaft/unbekannt; status:
  bestehend/beendet/unbekannt) und Lebensereignis (Starterkatalog: Heirat,
  Scheidung, Trennung); stabile IDs; Zod-Schemas je Entität. Keine DB/React.
- **Verify:** Schema-Tests mit gültigen und ungültigen Beispielen; neue Person
  erhält `lebend = unbekannt`.
- **Abhängigkeit:** P1.
- **Doku-Kapitel:** DOMAIN_MODEL (Fachliche Konzepte).
- **Ergebnis:** `src/domain/person.ts`, `src/domain/eltern-kind-beziehung.ts`,
  `src/domain/partnerschaft.ts`, `src/domain/lebensereignis.ts` und
  `src/domain/schema-bausteine.ts` mit Tests; offene Punkte in
  `docs/OFFENE_PUNKTE.md`.
- **Nachtrag (14.11.2026):** Notizen werden Zeichen für Zeichen gespeichert;
  neue Eltern-Kind-Beziehungen und Partnerschaften erhalten über
  `erstelleElternKindBeziehung` bzw. `erstellePartnerschaft` die Vorbelegung
  `unbekannt`.

### P3 — Domain-Validierung
- **Inhalt:** Regeln als reine Funktionen mit klaren Fehlerobjekten:
  keine Person als eigener Elternteil (Selbstbezug), keine Zyklen in
  Eltern-Kind-Beziehungen, keine leeren Elternbeziehungen (nur mit konkreter
  Person), Partnerschaft braucht zwei verschiedene Personen. **Warnungen** (kein
  Block): Duplikat-Warnung bei gleichem normalisiertem Namen + überlappender
  Geburt (gemeinsame Eltern verstärken), Partnerschaftsstatus im Widerspruch zu
  Ereignissen, Lebend-Status `ja` trotz Sterbedatum.
- **Verify:** Unit-Tests je Regel inkl. Zyklus-Erkennung und je Warnung.
- **Abhängigkeit:** P2.
- **Doku-Kapitel:** DOMAIN_MODEL (Eltern-Kind-Beziehung, Partnerschaft,
  Validierung und Warnungen).
- **Ergebnis:** `src/domain/validierung.ts` (blockierende Regeln) und
  `src/domain/warnungen.ts` (Warnungen) mit Tests; offene Punkte in
  `docs/OFFENE_PUNKTE.md`.
- **Nachtrag (14.11.2026):** Eine doppelte Elternbeziehung gleichen Typs wird
  abgelehnt. Die Warnungen folgen den konsolidierten Regeln: Trennung bei der
  Art `Partnerschaft`, Duplikate auch über den Geburtsnamen, bei beidseitig
  unbekanntem Geburtsdatum, über Schreibvarianten hinweg und mit
  gekennzeichneten archivierten Personen, Lebend-Status auch bei Sterbe- oder
  Begräbnisort. Neu ist die Warnung bei Verweisen auf archivierte Personen.
- **Nachtrag (28.11.2026):** Neu ist die Warnung „Art widerspricht Ereignis“
  (`partnerschaftsart-widerspricht-ereignis`): eine Heirat oder Scheidung bei
  einer Partnerschaft der Art `Partnerschaft`.

### P4 — DB-Schema & Migrationen
- **Inhalt:** Drizzle-Tabellen `person`, `eltern_kind`, `partnerschaft`,
  `ereignis`; Fremdschlüssel; Teildatum so speichern, dass die Präzision
  erhalten bleibt; erste versionierte Migration.
- **Verify:** `db:migrate` läuft gegen die lokale PostgreSQL; Schema deckt die
  Domain-Typen ab.
- **Abhängigkeit:** P0, P2.
- **Doku-Kapitel:** ARCHITECTURE (Infrastructure), DOMAIN_MODEL.
- **Stand:** Umgesetzt: Drizzle-Schema `src/infrastructure/db/schema.ts`,
  erste versionierte Migration `src/infrastructure/db/migrationen/` und
  `scripts/db-migrate.mjs` (`npm run db:migrate`, neu `npm run db:generate`).
  Geprüft: Ein Test leitet aus den Domain-Schemas ab, dass jedes Feld eine
  passende Spalte hat. Weitere Tests führen die Migration gegen PGlite
  (PostgreSQL 18.6 als WebAssembly) aus und prüfen Spalten, Fremdschlüssel,
  eingeschränktes Löschen, Wiederholbarkeit sowie den verlustfreien Weg
  Domain → Datenbank → Domain samt Teildatum-Präzision; die Fehlerpfade von
  `db:migrate` sind getestet. Am 28.11.2026 gegen die lokale PostgreSQL
  (Docker) geprüft: Der erste Lauf von `npm run db:migrate` führt
  `0000_grundschema` und `0001_erfassungsreihenfolge` aus, ein zweiter Lauf
  überspringt beide; in der Datenbank sind beide genau einmal eingetragen.
  Die technischen Festlegungen sind bestätigt und stehen in
  `docs/ARCHITECTURE.md` (Abschnitt „Datenhaltung“).

### P5 — Repository-Schicht
- **Inhalt:** Repository-Interfaces (in der Application-Schicht definiert) und
  ihre PostgreSQL-Implementierungen; Mapping zwischen DB und Domain, das das
  Teildatum erhält; CRUD, Suche und Archiv-Kennzeichen.
- **Verify:** Integrationstests gegen eine Test-DB (anlegen/lesen/aktualisieren,
  Präzision bleibt erhalten).
- **Abhängigkeit:** P4 (und P2).
- **Doku-Kapitel:** ARCHITECTURE (Application, Infrastructure, Datenhaltung).
- **Beachten:** Erfassungsreihenfolge undatierter Einträge bereitstellen
  (Hinweis in `docs/OFFENE_PUNKTE.md`).
- **Ergebnis:** Schnittstellen in `src/application/repositories.ts`,
  PostgreSQL-Umsetzung in `src/infrastructure/db/repositories.ts` und
  Migration `0001_erfassungsreihenfolge` (technische Spalte `laufnummer`);
  Integrationstests gegen PGlite in
  `src/infrastructure/db/repositories.test.ts`. Listen kommen in
  Erfassungsreihenfolge; mehrere Zugriffe lassen sich in einer Transaktion
  bündeln. Offene Punkte und Annahmen in `docs/OFFENE_PUNKTE.md`.
- **Nachtrag (28.11.2026):** Die technischen Annahmen sind bestätigt und stehen
  in ARCHITECTURE (Datenhaltung). Die Suchregeln sind entschieden (DOMAIN_MODEL,
  Person); die Suche folgt noch den vorläufigen Regeln und wird in P6
  umgestellt.
- **Nachtrag (28.11.2026, umgesetzt mit P9):** Innerhalb von
  `Repositories.transaktion` reihen die Repositories ihre Zugriffe selbst ein:
  Auch parallel angestoßene Zugriffe gehen in der Reihenfolge ihres Aufrufs
  nacheinander an die gemeinsame Verbindung; eine verschachtelte Transaktion
  zählt als ein Zugriff. Gegen die lokale PostgreSQL geprüft: `npm run db:seed`
  zeigte mit dem alten Stand die Deprecation-Warnung von `pg`, mit dem neuen
  nicht mehr.

### P6 — Use-Cases: Personen
- **Inhalt:** Person anlegen, bearbeiten, suchen, archivieren, wiederherstellen
  und löschen. Löschen ist ein eigener Schritt, bleibt blockiert solange
  Verweise bestehen, und liefert die Liste der blockierenden Beziehungen/
  Ereignisse (geführter Ablauf, Archiv als Alternative) — kein Kaskadenlöschen.
  Suche schließt archivierte Personen (markiert) ein. Orchestriert
  Domain-Validierung und Repository.
- **Verify:** Use-Case-Tests: Lösch-Blockierung + Liste der Verweise; Suche
  liefert archivierte (markiert) und findet Schreibvarianten („Mueller“ findet
  „Müller“).
- **Abhängigkeit:** P5, P3.
- **Doku-Kapitel:** MVP (Bestätigter MVP-Umfang), DOMAIN_MODEL (Person,
  Validierung und Warnungen).
- **Beachten:** Suche nach den Regeln aus DOMAIN_MODEL (Person) umstellen: Der
  Namensvergleich mit derselben Normalisierung wie beim Duplikatvergleich
  (`normalisiereName`) gehört in die Domain, `PersonRepository.suche` filtert
  dann im Speicher statt in SQL (ARCHITECTURE, Datenhaltung); die vorläufigen
  Tests aus P5 entsprechend anpassen. Treffer bleiben in Erfassungsreihenfolge.
  Zu den blockierenden Verweisen beim Löschen gehören Partnerschaften; sie
  lassen sich ab P7 samt ihrer Ereignisse entfernen.
- **Ergebnis:** Anwendungsfälle in `src/application/personen.ts`
  (`erstellePersonenverwaltung`: anlegen, bearbeiten, finden, suchen,
  archivieren, wiederherstellen, löschen), gemeinsame Ergebnis- und
  Fehlertypen in `src/application/anwendungsfall.ts`; Suchregel
  `src/domain/personensuche.ts`, Teiländerung `aenderePerson` in
  `src/domain/person.ts`; die Repository-Suche filtert jetzt im Speicher.
  Use-Case-Tests gegen PGlite in `tests/personenverwaltung.test.ts` mit der
  wiederverwendbaren Testdatenbank `tests/testdatenbank.ts`. Annahmen zur
  Bestätigung in `docs/OFFENE_PUNKTE.md`.
- **Nachtrag (28.11.2026):** Die Annahmen sind bestätigt und stehen in
  DOMAIN_MODEL (Person, Validierung und Warnungen) und ARCHITECTURE
  (Anwendungsfälle); der Code bleibt unverändert. Eine Fehlermeldung bei
  wiederholtem Archivieren ist Kandidat für die Zeit nach dem MVP
  (`docs/NACH_MVP.md`).

### P7 — Use-Cases: Beziehungen & Ereignisse
- **Inhalt:** Eltern-Kind-Beziehung anlegen/ändern/entfernen; Partnerschaft
  anlegen/ändern (Art, Status manuell gesetzt, beide Personen)/entfernen (samt
  ihrer Lebensereignisse nach ausdrücklicher Bestätigung); Heirat, Scheidung
  und Trennung als Lebensereignis anlegen, mit einer Partnerschaft verknüpfen,
  ändern (Typ und Datum; Zuordnung fest) und entfernen. Datum lebt nur im
  Ereignis. Wiederheirat desselben Paares = zwei getrennte Partnerschaften.
  Zentrale Validierung und Warnungen aus P3 nutzen, ergänzt um die Warnung
  „Person einer Partnerschaft ausgetauscht“.
- **Verify:** Tests inkl. Validierungsfälle (Selbstbezug, Zyklus, Partnerschaft
  mit zwei verschiedenen Personen) und Szenario „Wiederheirat erzeugt zwei
  Partnerschaften"; Entfernen einer Partnerschaft mit Ereignissen nur nach
  Bestätigung und ganz oder gar nicht; Warnung beim Austausch einer Person,
  wenn Ereignisse an der Partnerschaft hängen.
- **Abhängigkeit:** P6.
- **Doku-Kapitel:** DOMAIN_MODEL (Eltern-Kind, Partnerschaft, Lebensereignis,
  Validierung und Warnungen).
- **Beachten:** Entschieden am 28.11.2026. Die Datenbank bleibt bei
  `ON DELETE RESTRICT`: Der Anwendungsfall entfernt erst die Ereignisse, dann
  die Partnerschaft, in einer Transaktion (ARCHITECTURE, Datenhaltung).
- **Ergebnis:** Anwendungsfälle in `src/application/eltern-kind-beziehungen.ts`
  (`erstelleElternKindVerwaltung`), `src/application/partnerschaften.ts`
  (`erstellePartnerschaftsverwaltung`) und
  `src/application/lebensereignisse.ts` (`erstelleEreignisverwaltung`), je mit
  anlegen, ändern und entfernen; neue gemeinsame Fehler `regel-verletzt` und
  `bestaetigung-erforderlich`. Domain: Teiländerungen für Beziehung,
  Partnerschaft und Lebensereignis (Zuordnung des Ereignisses fest), neues
  Lebensereignis und die Warnung „Person einer Partnerschaft ausgetauscht“
  (`warnungenZurPartnerschaftsaenderung`). Use-Case-Tests gegen PGlite in
  `tests/beziehungen-und-ereignisse.test.ts`. Zwei offene Fachfragen und
  Annahmen zur Bestätigung in `docs/OFFENE_PUNKTE.md`.
- **Nachtrag (28.11.2026):** Fachfragen und Annahmen sind entschieden
  (DOMAIN_MODEL; technisch ARCHITECTURE, „Anwendungsfälle“). Das Entfernen
  einer Partnerschaft mit Ereignissen wird jetzt mit der Liste der
  Ereignis-IDs bestätigt (`bestaetigteLebensereignisIds`) statt mit einem
  Wahrheitswert; weicht sie vom aktuellen Stand ab, kommt die Rückfrage
  erneut. Die neue Warnung zur Art (siehe P3) erscheint beim Anlegen und
  Ändern von Partnerschaften und Lebensereignissen. Mehrere Heiraten in einer
  Partnerschaft bleiben im MVP ohne Hinweis (`docs/NACH_MVP.md`).

### P8 — Seed-/Beispieldaten
- **Inhalt:** Deterministische, nicht-reale Beispieldaten über die Use-Cases;
  Script `db:seed`.
- **Verify:** Seed läuft idempotent und erzeugt einen kleinen Beispielstammbaum.
- **Abhängigkeit:** P7.
- **Doku-Kapitel:** MVP, CLAUDE (Arbeitsregeln, Daten/Datenschutz).
- **Ergebnis:** Beispielstammbaum in `src/application/beispielstammbaum.ts`
  (`legeBeispielstammbaumAn`): 12 erfundene Personen (eine archiviert),
  15 Eltern-Kind-Beziehungen, 5 Partnerschaften und 5 Lebensereignisse mit
  festen IDs (Präfix `5eed`), angelegt über die Anwendungsfälle in einer
  Transaktion und ohne Warnungen. Er enthält alle Datumspräzisionen,
  Lebend-Kennzeichen und Arten von Beziehung, Partnerschaft und Ereignis,
  eine Wiederheirat, eine Adoption in der Familie (ein Kind mit drei
  Elternbeziehungen, über zwei Wege mit den Großeltern verbunden) und eine
  archivierte Person mit Beziehungen. Script `npm run db:seed`
  (`scripts/db-seed.ts`, läuft über `tsx`) mit der Verbindung aus
  `DATABASE_URL` in `src/infrastructure/db/verbindung.ts`. Idempotent: Ein
  weiterer Lauf ändert nichts; enthält die Datenbank andere Daten oder den
  Beispielstammbaum nur teilweise, wird nichts geschrieben (Exit-Code 1).
  Tests: `tests/beispielstammbaum.test.ts` (PGlite),
  `src/infrastructure/db/verbindung.test.ts` und `tests/db-seed.test.ts`
  (Fehlerpfade des Scripts). Am 28.11.2026 gegen die lokale PostgreSQL
  (Docker) in einer eigenen, danach gelöschten Prüfdatenbank geprüft:
  Migration, erster Lauf legt an, zweiter Lauf ändert nichts, ein teilweise
  vorhandener Beispielstammbaum wird abgelehnt. Neue Abhängigkeit `tsx`
  (Entwicklung): führt das TypeScript-Script samt Pfad-Alias `@/` aus und lag
  in derselben Version schon über drizzle-kit vor.
- **Nachtrag (28.11.2026):** Entschieden: `db:seed` schreibt wie umgesetzt nur
  in eine leere Datenbank (ARCHITECTURE, „Datenschutz, Portabilität und
  spätere Erweiterung“). Die parallelen Lesezugriffe der Anwendungsfälle
  erzeugen in einer Transaktion mit node-postgres eine Deprecation-Warnung von
  `pg`, sichtbar bei `npm run db:seed`; die Repositories sollen diese Zugriffe
  künftig selbst einreihen (ARCHITECTURE, Datenhaltung), umgesetzt als
  Nachtrag zu P5 vor P9.

### P9 — Voll-Backup Export/Import (JSON)
- **Inhalt:** Export als vollständiges Backup in ein eigenes, versioniertes
  JSON-Format (`schemaVersion`, stabile IDs, erhält Teildatum-Präzision),
  **ohne Maskierung**. Import mit Validierung **nur in eine leere Datenbank**;
  ein Import in eine nicht-leere DB wird abgelehnt. (Datenschutz-Export mit
  Maskierung und Merge-Import sind spätere Pakete, siehe unten.)
- **Verify:** Round-trip-Test (Export → leere DB → Import ergibt denselben
  Bestand inkl. Datumspräzision); Import in nicht-leere DB wird abgelehnt.
- **Abhängigkeit:** P7.
- **Doku-Kapitel:** MVP (Export/Import, Datenschutz), DOMAIN_MODEL (Gemeinsame
  Datenbasis).
- **Beachten:** Die Erfassungsreihenfolge muss erhalten bleiben (jede Liste in
  der Reihenfolge der Repositories exportieren und so wieder anlegen), und ein
  abgebrochener Import darf nichts hinterlassen (`Repositories.transaktion`);
  siehe ARCHITECTURE, Datenhaltung. **Zuerst** den Nachtrag zu P5 umsetzen:
  Innerhalb einer Transaktion reihen die Repositories ihre Zugriffe selbst ein,
  damit auch parallele Lesezugriffe der Anwendungsfälle nur nacheinander auf
  die gemeinsame Verbindung gehen (ARCHITECTURE, Datenhaltung, „Zugriffe in
  einer Transaktion“); danach zeigt `npm run db:seed` keine
  Deprecation-Warnung von `pg` mehr. Entschieden am 28.11.2026.
- **Ergebnis:** Anwendungsfälle in `src/application/voll-backup.ts`.
  `exportiereVollBackup` liefert den ganzen Bestand im Format
  `{ schemaVersion: 1, personen, elternKindBeziehungen, partnerschaften,
  lebensereignisse }`: jeder Datensatz in der Form seines Domain-Typs, jede
  Liste in Erfassungsreihenfolge, gelesen in einer nur lesenden Transaktion
  vom selben Stand (neue Option `nurLesend` an `Repositories.transaktion`).
  `importiereVollBackup` prüft die ganze Eingabe (Formatversion,
  Domain-Schemas, eindeutige IDs je Liste, Verweise, blockierende Regeln) und
  meldet alle Mängel mit Fundstelle als `ungueltige-eingabe`; eine nicht-leere
  Datenbank lehnt er mit `bestand-nicht-leer` ab, sonst legt er alle Einträge
  Liste für Liste in ihrer Reihenfolge an, in einer Transaktion. Vorab
  umgesetzt: der Nachtrag zu P5 (siehe dort). Tests:
  `tests/voll-backup.test.ts` (PGlite) und neue Fälle in
  `src/infrastructure/db/repositories.test.ts`. Am 28.11.2026 gegen die lokale
  PostgreSQL (Docker) in eigenen, danach gelöschten Prüfdatenbanken geprüft:
  Export in eine Datei, Import in eine leere Datenbank, erneuter Export
  byte-identisch, zweiter Import abgelehnt; `nurLesend` sieht gleichzeitiges
  Anlegen über eine zweite Verbindung nicht. Wie der Benutzer Export und
  Import auslöst, ist noch offen; diese Frage und Annahmen zur Bestätigung
  stehen in `docs/OFFENE_PUNKTE.md`.
- **Nachtrag (28.11.2026):** Die offenen Punkte aus P9 sind entschieden
  (DOMAIN_MODEL, „Gemeinsame Datenbasis und Darstellung“; ARCHITECTURE,
  „Datenschutz, Portabilität und spätere Erweiterung“ und „Datenhaltung“);
  der umgesetzte Stand bleibt unverändert. Neu im MVP sind die Befehle
  `npm run db:export` und `npm run db:import`, umzusetzen als Nachtrag zu P9
  vor P10. Export und Import in der Oberfläche, Angaben über das Voll-Backup
  selbst und ein Prüfbericht für den ganzen Bestand stehen in
  `docs/NACH_MVP.md`.
- **Nachtrag (28.11.2026, umgesetzt mit P10):** Die Befehle
  `npm run db:export` (`scripts/db-export.ts`) und `npm run db:import`
  (`scripts/db-import.ts`), die Dateizugriffe in
  `src/infrastructure/dateien/textdatei.ts`, `sicherungen/` in `.gitignore`
  und die Beschreibung im README. Tests: `tests/db-export-import.test.ts`
  (Fehlerpfade der Befehle), `src/infrastructure/dateien/textdatei.test.ts`,
  Dateiformat und Dateiname in `tests/voll-backup.test.ts`. Gegen die lokale
  PostgreSQL in eigenen, danach gelöschten Prüfdatenbanken geprüft: Export,
  Ablehnung einer vorhandenen Datei und einer nicht-leeren Datenbank, Import
  in eine frische Datenbank, erneuter Export byte-identisch, Standardpfad
  unter `sicherungen/` von Git ignoriert.

### P10 — API-Routen
- **Inhalt:** Serverseitige Next.js-Routen, die die Use-Cases aufrufen; Zod-
  Validierung an der Grenze; explizite Fehlerpfade für ungültige Eingaben.
- **Verify:** Durchstich über die API: Person anlegen → suchen → exportieren.
- **Abhängigkeit:** P7 (Export-Route zusätzlich P9).
- **Doku-Kapitel:** ARCHITECTURE (Application, UI-Grenze).
- **Beachten:** **Zuerst** den Nachtrag zu P9 umsetzen: die Befehle
  `npm run db:export` (Ziel optional) und `npm run db:import -- <datei>` nach
  ARCHITECTURE („Datenschutz, Portabilität und spätere Erweiterung“, „Sichern
  und Wiederherstellen im MVP“), über die Anwendungsfälle aus
  `src/application/voll-backup.ts` und die Verbindung aus `DATABASE_URL` wie
  `npm run db:seed`, mit Tests der Fehlerpfade, `sicherungen/` in
  `.gitignore` und im README dokumentiert. Entschieden am 28.11.2026.
- **Ergebnis:** Die API als testbare Funktionen in `src/app/api/_api/api.ts`
  (`erstelleApi`), die HTTP-Bausteine in `src/app/api/_api/antworten.ts`; die
  elf Dateien `route.ts` unter `src/app/api` übernehmen die Funktionen aus
  `src/app/api/_api/server.ts`. Jede Route ruft genau einen Anwendungsfall auf
  und gibt sein Ergebnis unverändert als JSON weiter; der Status folgt aus dem
  Fehlercode (400, 404, 409, 422, nach dem Anlegen 201), ein unerwarteter
  Fehler ergibt 500 mit verständlicher Meldung. Fehlendes oder ungültiges JSON
  und nicht vorgesehene Suchparameter ergeben `ungueltige-eingabe`.
  `GET /api/export` liefert das Voll-Backup als Datei. Der Server hält einen
  Pool je Prozess (`src/infrastructure/db/serverzugang.ts`), geöffnet beim
  ersten Zugriff aus `DATABASE_URL`. Übersicht im README („API“). Tests:
  `tests/api.test.ts` (Durchstich und alle Routen gegen PGlite, Fehlerpfade,
  Verdrahtung der Route-Dateien) und
  `src/infrastructure/db/serverzugang.test.ts`. Am 28.11.2026 mit dem
  Produktionsserver (`next start`) gegen die lokale PostgreSQL in einer
  eigenen, danach gelöschten Prüfdatenbank geprüft: Person anlegen (201) →
  suchen („Mueller“ findet „Müller“) → exportieren (Download der Datei), dazu
  400 und 404. Vorab umgesetzt: der Nachtrag zu P9 (siehe dort). Eine offene
  Frage zur Oberfläche für Beziehungen und technische Annahmen zur Bestätigung
  stehen in `docs/OFFENE_PUNKTE.md`.
- **Nachtrag (28.11.2026):** Die offenen Punkte aus P10 sind entschieden. Die
  technischen Annahmen gelten wie umgesetzt (ARCHITECTURE, „API-Routen“). Die
  Oberfläche für Beziehungen, Partnerschaften und Lebensereignisse gehört ins
  MVP und entsteht im neuen Paket P11b. Außerdem lehnt `npm run db:export`
  künftig ein Ziel im Projektordner außerhalb von `sicherungen/` ab,
  umzusetzen als Nachtrag zu P10 vor P11. Eine Größengrenze für Anfragen und
  ein Serverprotokoll ohne Personendaten stehen für die Erreichbarkeit im Netz
  in `docs/NACH_MVP.md`.
- **Nachtrag (28.11.2026, umgesetzt mit P11):** `npm run db:export` lehnt ein
  Ziel im Projektordner außerhalb von `sicherungen/` vor jedem
  Datenbankzugriff ab. Verknüpfungen werden aufgelöst, unter Windows zählt
  die Schreibweise nicht. Tests in `tests/db-export-import.test.ts`, Hinweis
  im README („Sichern und Wiederherstellen“).

### P11 — UI: Personenverwaltung
- **Inhalt:** Formulare zum Anlegen/Bearbeiten (erweiterter Kern inkl.
  Teildatum-Eingabe ohne erfundene Präzision, Lebend-Status), Suche (inkl.
  markierter archivierter Personen), Liste, Archivieren/Wiederherstellen und
  geführtes Löschen. Nutzt die API; keine eigene Fachlogik.
- **Verify:** Manueller Browser-Durchstich; Teildatum bleibt unscharf; geführtes
  Löschen zeigt blockierende Verweise.
- **Abhängigkeit:** P10.
- **Doku-Kapitel:** UI_SPEC (Gemeinsame Datenbasis, Umgang mit Personendaten).
- **Beachten:** **Zuerst** den Nachtrag zu P10 umsetzen: `npm run db:export`
  lehnt ein Ziel im Projektordner außerhalb von `sicherungen/` ab
  (ARCHITECTURE, „Sichern und Wiederherstellen im MVP“), mit Test des
  Fehlerpfads und Hinweis im README; entschieden am 28.11.2026. Anzeigename
  nach UI_SPEC („Umgang mit Personen- und Beziehungsdaten“) als eine
  Domain-Funktion, die Suche, Listen, Meldungen und beide Stammbaumansichten
  verwenden. Suchtreffer und Listen bleiben im MVP in Erfassungsreihenfolge;
  eine alphabetische Sortierung ist Kandidat in `docs/NACH_MVP.md`.
- **Ergebnis:** Vorab umgesetzt: der Nachtrag zu P10 (siehe dort). Die
  Domain-Funktion `anzeigename` (`src/domain/anzeigename.ts`) folgt der
  Tabelle in UI_SPEC. Auch die Warnung „Möglicherweise doppelt erfasst“ nennt
  die vorhandene Person jetzt unter ihrem Anzeigenamen („Maria Schmidt, geb.
  Müller“ statt „Maria Schmidt“ mit „Geburtsname Müller“ in Klammern). Die
  Oberfläche liegt in `src/app/personen`: Liste mit Suche (`/personen`), neue
  Person (`/personen/neu`) und die Seite einer Person (`/personen/[id]`) mit
  Bearbeiten, Archivieren, Wiederherstellen und geführtem Löschen. Gemeinsame
  Bausteine (API-Zugriff, Meldungen, Darstellungstexte, Rückmeldung über
  einen Seitenwechsel) liegen in `src/app/_ui`. Die Seiten rufen nur die
  API-Routen auf. Daten liest `parseTeildatum` mit genau der eingegebenen
  Genauigkeit, und das Formular zeigt vorab, wie gespeichert wird. Beim
  Bearbeiten gehen nur geänderte Angaben an die API. Meldungen erscheinen an
  ihren Feldern, Warnungen nach dem Speichern. Ist das Löschen blockiert,
  nennt die Seite die Verweise mit Anzeigenamen und bietet das Archivieren
  an. Eingaben sind bis zur Hydrierung gesperrt, damit nichts Getipptes
  verloren geht. Tests: `src/domain/anzeigename.test.ts`, Tests unter
  `src/app` (Formular, Darstellung, Verweise, API-Zugriff, Komponenten als
  HTML über `react-dom/server`) und `tests/oberflaeche-personen.test.ts`
  (API-Zugriff der Oberfläche gegen die echten Routen und PGlite). Neue
  Abhängigkeiten gibt es keine. Am 29.11.2026 im Browser geprüft: headless
  Chrome, gesteuert über das DevTools-Protokoll, gegen `next start` und
  `next dev` mit einer eigenen, danach gelöschten Prüfdatenbank samt
  Beispielstammbaum. Geprüft wurden Liste und Suche („Uebung“ findet „Übung“,
  archivierte Personen markiert) und das Anlegen mit „Juni 1920“ (bleibt
  Monat und Jahr; geändert auf „1920“ bleibt es ein Jahr). Ein unlesbares
  Datum wird gemeldet, Archivieren und Wiederherstellen funktionieren. Das
  Löschen von Paula ist blockiert und nennt alle drei Elternbeziehungen; eine
  Person ohne Verweise wird gelöscht. Unbekannte und ungültige IDs ergeben
  verständliche Meldungen. Die Browserkonsole zeigte nur die erwarteten
  Statusmeldungen (409, 404, 400) und das fehlende Favicon, keine Fehler von
  React. Annahmen zur Bestätigung stehen in `docs/OFFENE_PUNKTE.md`.
- **Nachtrag (29.11.2026):** Die Annahmen aus P11 sind bestätigt und stehen in
  UI_SPEC („Personenverwaltung“) und ARCHITECTURE („Oberfläche“); der Code
  bleibt unverändert. Automatisierte Browser-Tests sind Kandidat für die Zeit
  nach dem MVP (`docs/NACH_MVP.md`). Neu ist ein schlichtes Favicon, damit die
  Browserkonsole bei Durchstichen nur echte Meldungen zeigt; umzusetzen als
  Nachtrag zu P11 vor P11b.
- **Nachtrag (29.11.2026, umgesetzt mit P11b):** Favicon `src/app/icon.svg`,
  ein schlichtes Symbol aus zwei Eltern und einem Kind; Next.js bindet es
  selbst ein. Test in `tests/projektgeruest.test.ts`; beim Durchstich von P11b
  meldete die Browserkonsole kein fehlendes Favicon mehr.

### P11b — UI: Beziehungen, Partnerschaften und Lebensereignisse
- **Inhalt:** Ausgehend von einer Person ihre Eltern-Kind-Beziehungen (MVP:
  zwei Elternplätze, Typ wählbar, dazu ihre Kinder), Partnerschaften (beide
  Personen, Art, Status) und deren Lebensereignisse (Heirat, Scheidung,
  Trennung mit Teildatum) erfassen, ändern und entfernen. Zuerst ein
  Anwendungsfall samt API-Route, der die Beziehungen einer Person liefert:
  Eltern und Kinder mit Typ, Partnerschaften mit ihren Lebensereignissen und
  die beteiligten Personen. Nutzt die API; keine eigene Fachlogik.
- **Verify:** Automatisierte Tests für den neuen Anwendungsfall und seine
  Route. Manueller Browser-Durchstich: Elternteil, Kind und Partnerschaft mit
  Heirat anlegen, ändern und entfernen; Warnungen und blockierende Regeln
  erscheinen verständlich (ein Kreis nennt die Linie mit Anzeigenamen); das
  Entfernen einer Partnerschaft mit Ereignissen nennt die Ereignisse und fragt
  nach.
- **Abhängigkeit:** P11.
- **Doku-Kapitel:** UI_SPEC (Gemeinsame Datenbasis, Umgang mit Personen- und
  Beziehungsdaten), DOMAIN_MODEL (Eltern-Kind-Beziehung, Partnerschaft,
  Lebensereignis).
- **Beachten:** **Zuerst** den Nachtrag zu P11 umsetzen: ein schlichtes,
  neutrales Favicon als Datei `src/app/icon.svg`, ohne neue Abhängigkeit;
  entschieden am 29.11.2026. Entschieden am 28.11.2026 (offener Punkt aus
  P10): Hat eine Person mehr als zwei Elternbeziehungen (im
  Beispielstammbaum: Paula), darf keine davon verloren gehen oder unsichtbar
  werden; wie die Oberfläche das zeigt, wird hier festgelegt (weitere
  Elternplätze sind eine spätere Erweiterung, DOMAIN_MODEL
  „Eltern-Kind-Beziehung“). Anzeigenamen aus derselben Domain-Funktion wie in
  P11; Liste, Suche und Seite einer Person folgen UI_SPEC
  („Personenverwaltung“).
- **Ergebnis:** Vorab umgesetzt: der Nachtrag zu P11 (siehe dort). Neu sind
  die Domain-Funktion `ordneBeziehungen`
  (`src/domain/beziehungen-einer-person.ts`), der Anwendungsfall
  `Personenverwaltung.beziehungen` und die Route
  `GET /api/personen/{id}/beziehungen`: Eltern und Kinder mit Typ in
  Erfassungsreihenfolge, die Partnerschaften der Person nach ihren
  Ereignisdaten geordnet, jede mit ihren Lebensereignissen nach Datum, dazu
  die übrigen beteiligten Personen. Gelesen wird in einer nur lesenden
  Transaktion; eine unbekannte Person ergibt `nicht-gefunden`. Die Seite einer
  Person (`src/app/personen/_ui/beziehungen-abschnitt.tsx`) zeigt darunter
  Eltern, Kinder und Partnerschaften. Jede lässt sich hinzufügen, ändern und
  nach einer Rückfrage entfernen, Lebensereignisse ebenso. Die andere Person
  wird über die Personensuche gewählt. Beim Ändern gehen nur geänderte
  Angaben an die API, ein Datum wird mit genau der eingegebenen Genauigkeit
  gelesen. Mehr als zwei Elternbeziehungen bleiben alle sichtbar. Ein Kreis in
  der Abstammung nennt die bestehende Linie mit Anzeigenamen. Die Rückfrage
  vor dem Entfernen einer Partnerschaft nennt ihre Lebensereignisse und fragt
  bei geändertem Stand erneut. Die Zuordnung von API-Meldungen zu
  Formularfeldern liegt jetzt gemeinsam in `src/app/_ui/formularfehler.ts`.
  Neue Abhängigkeiten gibt es keine. Tests:
  `src/domain/beziehungen-einer-person.test.ts`, neue Fälle in
  `tests/personenverwaltung.test.ts` und `tests/api.test.ts` (Anwendungsfall
  und Route), `src/app/personen/_ui/beziehungen.test.ts`,
  `src/app/personen/_ui/beziehungen-komponenten.test.tsx` und
  `tests/oberflaeche-beziehungen.test.ts` (API-Zugriff der Oberfläche gegen
  die echten Routen und PGlite, mit `tests/api-abruf.ts` für alle Routen). Der
  Test in `src/infrastructure/db/verbindung.test.ts`, der eine eigene
  PGlite-Instanz startet, hat jetzt 60 Sekunden Zeit wie die übrigen
  PGlite-Tests; mit zwei weiteren PGlite-Testdateien brauchte der Start bei
  parallelem Lauf gelegentlich länger als fünf Sekunden. Am 29.11.2026 im
  Browser geprüft: headless Chrome gegen `next start` und `next dev` mit einer
  eigenen, danach gelöschten Prüfdatenbank samt Beispielstammbaum, je
  24 Prüfungen bestanden. Paula zeigt alle drei Elternbeziehungen ohne dritten
  Elternplatz; bei Hans steht die erste Ehe (1948 bis 1955) vor der
  Wiederheirat (1957). Elternteil, Kind und Partnerschaft mit Heirat
  („Juni 1950“ bleibt Monat und Jahr) wurden angelegt, geändert und entfernt.
  Warnungen erschienen nach dem Speichern (archivierte Kindperson, Status
  „bestehend“ trotz Scheidung). Der Kreis Karl → Liese → Mia wurde abgelehnt
  und mit Anzeigenamen genannt. Beim Entfernen einer Partnerschaft nannte die
  Rückfrage beide Ereignisse; kam inzwischen eines hinzu, wurde nichts
  entfernt und erneut mit allen drei gefragt. Die Browserkonsole zeigte nur
  die erwarteten Statusmeldungen (422, 409), keine Fehler von React. Annahmen
  zur Bestätigung stehen in `docs/OFFENE_PUNKTE.md`.
- **Nachtrag (29.11.2026, Reihenfolge der Kinder umgesetzt mit P12):** Die
  offenen Punkte aus P11b sind entschieden. Die
  Annahmen gelten wie umgesetzt (UI_SPEC, „Beziehungen einer Person“;
  DOMAIN_MODEL, „Partnerschaft“; ARCHITECTURE, „API-Routen“, „Datenhaltung“
  und „Oberfläche“). Neu ist, dass die Kinder einer Person in Geburtsfolge
  stehen statt in Erfassungsreihenfolge (DOMAIN_MODEL,
  „Eltern-Kind-Beziehung“), umzusetzen als Nachtrag zu P11b vor P12. Eine
  neue Person direkt beim Verknüpfen anzulegen ist Kandidat für die Zeit nach
  dem MVP (`docs/NACH_MVP.md`).

### P12 — UI: Klassische Ansicht
- **Inhalt:** Eigene einfache Darstellung aus der gemeinsamen Datenbasis als
  **Sanduhr** um die gewählte Person (Vorfahren + Nachkommen, Partner daneben);
  im MVP **alle Generationen**; jede Person **genau ein Knoten** (mehrere Pfade
  → verlinken/markieren); **Box zeigt nur den Namen**, Rest im Detailpanel;
  **archivierte Personen ausgeblendet**; unvollständige Angaben ehrlich.
  Adoption/unbekannte Beziehung optisch unterscheidbar (genaues Styling hier
  festlegen).
- **Verify:** Beispielstammbaum korrekt (Sanduhr, ein Knoten pro Person, Box nur
  Name, keine archivierten); dieselben Daten wie die Datenquelle.
- **Abhängigkeit:** P11b.
- **Doku-Kapitel:** UI_SPEC (Klassische Stammbaumansicht).
- **Beachten:** **Zuerst** den Nachtrag zu P11b umsetzen: `ordneBeziehungen`
  (`src/domain/beziehungen-einer-person.ts`) ordnet die Kinder einer Person in
  Geburtsfolge, Kinder mit unbekanntem Geburtsdatum am Ende in
  Erfassungsreihenfolge (DOMAIN_MODEL, „Eltern-Kind-Beziehung“), mit Test; die
  Seite einer Person übernimmt das ohne eigene Regel. Entschieden am
  29.11.2026. Die Sanduhr ordnet Kinder und Partnerschaften nach denselben
  Regeln der Domain. Die Box zeigt den Anzeigenamen aus derselben
  Domain-Funktion wie P11 (UI_SPEC, „Umgang mit Personen- und
  Beziehungsdaten“); wie lange Namen umbrechen, wird hier festgelegt.
- **Ergebnis:** Vorab umgesetzt: der Nachtrag zu P11b. `ordneBeziehungen`
  ordnet die Kinder in Geburtsfolge, Kinder mit unbekanntem Geburtsdatum am
  Ende in Erfassungsreihenfolge, mit Test; die Seite einer Person übernimmt
  das über die API. Neu sind die Domain-Funktion `bildeSanduhr`
  (`src/domain/sanduhr.ts`), der Anwendungsfall `Stammbaumabfragen.sanduhr`
  (`src/application/stammbaum.ts`) und die Route
  `GET /api/personen/{id}/sanduhr`. Sie liefern die Vorfahren und Nachkommen
  der gewählten Person über alle Generationen, ihre Partner und Geschwister,
  jede Person genau einmal über den kürzesten Weg, samt allen Beziehungen
  zwischen diesen Personen. Archivierte Personen fehlen, ebenso alles, was
  nur über sie erreichbar wäre. Kinder und Partnerschaften folgen denselben
  Regeln wie auf der Seite einer Person. Gelesen wird in einer nur lesenden
  Transaktion; um eine archivierte Person gibt es keine Sanduhr (neuer
  Fehler `archiviert`, 409). Die Seite einer Person öffnet mit „Im Stammbaum
  zeigen“ die klassische Ansicht (`/stammbaum/{id}`, `src/app/stammbaum`).
  Sie zeigt eine Zeile je Generation, Partner rechts und
  Geschwister links der gewählten Person. Jede Box zeigt nur den
  Anzeigenamen; lange Namen brechen höchstens dreizeilig um und stehen
  vollständig im Tooltip. Jede Beziehung hat eine eigene Linie, deren Muster
  die Art zeigt (Legende). Das Detailpanel zeigt Lebensdaten, alle Angaben
  und die Beziehungen in dieser Ansicht als Text. Die Anordnung berechnet
  eine reine Funktion ohne Messen (`src/app/stammbaum/_ui/anordnung.ts`);
  neue Abhängigkeiten gibt es keine. Tests: `src/domain/sanduhr.test.ts`,
  ein neuer Fall in `src/domain/beziehungen-einer-person.test.ts`,
  `tests/stammbaum.test.ts` (Anwendungsfall mit dem Beispielstammbaum), neue
  Fälle in `tests/api.test.ts`, `src/app/stammbaum/_ui/anordnung.test.ts`,
  `src/app/stammbaum/_ui/komponenten.test.tsx` und
  `tests/oberflaeche-stammbaum.test.ts` (API-Zugriff der Ansicht gegen die
  echten Routen und PGlite; dieselben Personen und Beziehungen wie die
  Datenquelle). Am 29.11.2026 im Browser geprüft: headless Chrome gegen
  `next start` und `next dev` mit einer eigenen, danach gelöschten
  Prüfdatenbank samt Beispielstammbaum, je 23 Prüfungen bestanden. Um Hans
  stehen Karl und Erika oben, Liese links, Grete rechts, Jürgen und Paula
  darunter und Tim als Enkel; der archivierte Erich fehlt. Acht Boxen stehen
  für acht Personen, zehn Linien für zehn Beziehungen. Um Paula stehen drei
  Eltern; Karl und Erika sind über Liese und über Hans ihre Großeltern und
  stehen trotzdem je einmal da, mit zwei Linien. Die Boxen zeigen nur den
  Namen und überlappen nicht. Adoption ist gestrichelt, soziale Elternschaft
  gepunktet, eine unbekannte Art strichpunktiert. Ein langer Doppelname
  bricht in drei Zeilen um. Gewählt wurde per Klick, per Tastatur und über
  das Panel. Eine archivierte Person, eine nicht erfasste Person und eine
  ungültige ID ergaben verständliche Meldungen. Im schmalen Fenster rollt
  die Sanduhr in ihrem Rahmen, und das Panel steht darunter. Die
  Browserkonsole zeigte nur die erwarteten Statusmeldungen (409, 404, 400).
  Offene Fachentscheidungen und Annahmen zur Bestätigung stehen in
  `docs/OFFENE_PUNKTE.md`.
- **Nachtrag (29.11.2026):** Die offene Fachentscheidung und die Annahmen aus
  P12 sind entschieden und gelten wie umgesetzt (DOMAIN_MODEL, „Gemeinsame
  Datenbasis und Darstellung“; UI_SPEC, „Klassische Stammbaumansicht“;
  ARCHITECTURE, „API-Routen“, „Datenhaltung“ und „Oberfläche“); ein Nachtrag
  im Code ist nicht nötig. Partner der Nachkommen und weitere Seitenlinien,
  ein Einstieg aus der Hauptnavigation, Linien, die Boxen ausweichen, und ein
  gezieltes Laden sehr großer Bestände sind Kandidaten für die Zeit nach dem
  MVP (`docs/NACH_MVP.md`).

### P13 — UI: Interaktive Ansicht
- **Inhalt:** Navigation zu einer Person, Zoomen/Verschieben, Zentrieren/
  Fokussieren und ein Detailpanel. Gleiche Sanduhr-Datenbasis,
  Ein-Knoten-pro-Person-Regel und Box-/Panel-Aufteilung wie die klassische
  Ansicht; keine Filter im MVP. Start als Eigenlösung, keine Diagrammbibliothek
  festgelegt.
- **Verify:** Beide Ansichten sind konsistent; dieselbe Person erscheint je
  Ansicht genau einmal; der Lebend-Status wirkt einheitlich.
- **Abhängigkeit:** P12.
- **Doku-Kapitel:** UI_SPEC (Interaktive Stammbaumansicht, Datenschutz).
- **Beachten:** Datenbasis ist die Sanduhr aus P12
  (`GET /api/personen/{id}/sanduhr`; DOMAIN_MODEL, „Gemeinsame Datenbasis und
  Darstellung“). Boxen, Linienmuster, Legende und Detailpanel wie in der
  klassischen Ansicht (UI_SPEC, „Klassische Stammbaumansicht“, „Umsetzung“);
  die Anordnung aus P12 (`src/app/stammbaum/_ui/anordnung.ts`) kann
  übernommen werden. Entschieden am 29.11.2026.
- **Ergebnis:** Neu ist die Seite `/stammbaum/{id}/interaktiv`
  (`src/app/stammbaum/[id]/interaktiv/page.tsx`,
  `src/app/stammbaum/_ui/interaktive-ansicht.tsx`). Sie lädt dieselbe Sanduhr
  über `GET /api/personen/{id}/sanduhr` und zeigt sie mit derselben Anordnung
  (`ordneAn`), denselben Boxen und Linien, derselben Legende und demselben
  Detailpanel wie die klassische Ansicht, in einem Fenster, das sich
  verschieben und zoomen lässt; eigene Regeln zu Personen oder Beziehungen
  hat sie nicht. Eigenlösung ohne Bibliothek: Die Zeichnung liegt auf einer
  Ebene, die ein CSS-Transform verschiebt und vergrößert. Die Rechnung dazu
  (Zoomen um einen Punkt, Zoomstufen von 20 bis 200 %, Zentrieren, Einpassen,
  eine Box ins Bild rücken, Begrenzen, Mausrad, zwei Finger, Tasten) ist rein
  und ohne Browser getestet (`src/app/stammbaum/_ui/ausschnitt.ts`).
  Bedienung: Ziehen, Mausrad, Strg mit Mausrad, zwei Finger, die Knöpfe −, +,
  „Ganzen Baum zeigen“ und „Auswahl zentrieren“, im Fenster Pfeiltasten, Plus
  und Minus; eine mit Tab erreichte Box rückt ins Bild. Anfangs steht die
  gewählte Person in Originalgröße in der Mitte. Ein Klick auf eine Box wählt
  die Person für das Detailpanel, ein Name im Panel wählt und zentriert sie,
  „Sanduhr um diese Person“ öffnet die Sanduhr um sie in derselben Ansicht
  (neuer Parameter `ansicht` des Detailpanels). Beide Ansichten bieten oben
  den Wechsel zur jeweils anderen um dieselbe Person
  (`src/app/stammbaum/_ui/ansichtswahl.tsx`); die Boxen tragen dafür die ID
  ihrer Person (`data-person`). Startseite und README nennen die neue
  Ansicht. Der Ausschnitt ist reiner Ansichtszustand und wird nicht
  gespeichert. Neue Abhängigkeiten gibt es keine. Tests:
  `src/app/stammbaum/_ui/ausschnitt.test.ts`, neue Fälle in
  `src/app/stammbaum/_ui/komponenten.test.tsx` (dieselben Boxen, Linien und
  dasselbe Detailpanel samt Lebend-Kennzeichen in beiden Ansichten) und
  `tests/oberflaeche-stammbaum.test.ts` (beide Ansichten aus der API um jede
  nicht archivierte Person des Beispielstammbaums: dieselben Personen je
  genau einmal, dieselben Linien, das Lebend-Kennzeichen wie in der
  Datenquelle). Am 29.11.2026 im Browser geprüft: headless Chrome gegen
  `next start` und `next dev` mit einer eigenen, danach gelöschten
  Prüfdatenbank samt Beispielstammbaum, je 47 Prüfungen bestanden. Um Hans
  zeigen beide Ansichten dieselben acht Personen und dieselben Linien, der
  archivierte Erich fehlt. Hans steht anfangs bei 100 % in der Mitte. Die
  Knöpfe zoomen in Stufen um die Mitte des Fensters, Strg mit Mausrad um den
  Mauszeiger, zwei Finger nach ihrem Abstand. Ziehen, Mausrad, Pfeiltasten
  und ein Finger verschieben, ohne dass die Seite mitrollt. Ein Ziehen, das
  auf einer Box beginnt, wählt sie nicht; ein Klick wählt sie, ohne den
  Ausschnitt zu bewegen. „Ganzen Baum zeigen“ zeigt alle Boxen, und die
  Zeichnung lässt sich nicht aus dem Fenster schieben. Karl rückte, außerhalb
  des Bildes mit Tab erreicht, ins Bild und wurde mit Enter gewählt. Das
  Detailpanel zeigte für jede Person in beiden Ansichten denselben Text samt
  Lebend-Kennzeichen (ja, nein, unbekannt). „Sanduhr um diese Person“ führte
  von Hans zu Paula, weiter in der interaktiven Ansicht, mit drei Eltern und
  Karl nur einmal. Eine archivierte Person, eine nicht erfasste Person und
  eine ungültige ID ergaben verständliche Meldungen. Im schmalen Fenster
  steht das Panel unter der Sanduhr, und die Seite rollt nicht waagrecht.
  Die Browserkonsole zeigte nur die erwarteten Statusmeldungen (409, 404,
  400), keine Fehler von React. Annahmen zur Bestätigung stehen in
  `docs/OFFENE_PUNKTE.md`.
- **Nachtrag (29.11.2026):** Die Annahmen aus P13 sind entschieden und gelten
  wie umgesetzt (UI_SPEC, „Interaktive Stammbaumansicht“; ARCHITECTURE,
  „Technische Ausgangsbasis“ und „Oberfläche“; MVP, „Bewusst nicht im MVP“);
  ein Nachtrag im Code ist nicht nötig. Eine Übersicht sehr großer
  Sanduhren, ein Vollbild für die interaktive Ansicht und das Spreizen in
  Safari sind Kandidaten für die Zeit nach dem MVP (`docs/NACH_MVP.md`); der
  Kandidat „Automatisierte Browser-Tests“ nennt jetzt die interaktive Ansicht
  als ersten Anwendungsfall und weitere Browser. Damit sind alle Pakete P0
  bis P13 erledigt.

## Querschnittliche Hinweise

- Fachliche Fragen, die bei der Umsetzung auftauchen, werden in
  `docs/OFFENE_PUNKTE.md` gesammelt und erst nach Konsolidierung durch den
  Benutzer in die Fachdokumente übernommen.
- Der Lebend-Status existiert ab P2 und steuert im MVP nur Anzeige/Warnungen;
  eine Export-Maskierung ist **nicht** Teil von P0–P13.
- Datum-Doppelpflege ist durch den Grundsatz „Datum nur im Ereignis" (P2/P7)
  ausgeschlossen.
- Leitprinzip: Datenmodell/DB allgemein halten (z. B. beliebig viele
  Elternbeziehungen), MVP-UI einfach (2 Elternplätze). Spätere Erweiterungen
  sollen additiv bleiben, ohne Schema-Migration.
- Was im MVP bewusst einfach bleibt und danach überprüft oder erweitert werden
  kann, sammelt `docs/NACH_MVP.md`.

### Spätere Pakete (außerhalb P0–P13)
Erst bei bestätigtem Bedarf; durch das Datenmodell additiv vorbereitet
(weitere Kandidaten und Hinweise in `docs/NACH_MVP.md`):

- **Datenschutz-Export** mit Vollmaskierung (lebende/unbekannte Personen).
- **Merge-Import** in bestehende Bestände (ID-/Duplikat-/Konfliktlösung).
- **Mehrfach-Datensätze** (Wohnorte, Berufe, Quellen) und **Namensvarianten**.
- **Unscharfe Datums-Qualifizierer** (ca./vor/nach/zwischen).
- **Archiv im Baum** einblenden/markieren; **einstellbare Generationstiefe**.
- Vollständiger Ereigniskatalog, GEDCOM-Export, Medien, Heimnetz-Zugriff + Auth,
  feinere Mehrachsen-Elternschaft.
