# Offene Punkte aus der Umsetzung

Diese Datei sammelt fachliche Fragen und vorläufige Annahmen, die bei der
Umsetzung der Roadmap-Pakete aufgefallen sind. Sie sind **nicht bestätigt**.
Nach Konsolidierung durch den Benutzer werden sie in die Fachdokumente
(`docs/DOMAIN_MODEL.md`, `docs/MVP.md`, `docs/UI_SPEC.md`, technische Punkte in
`docs/ARCHITECTURE.md`) übernommen und hier entfernt. Was im MVP bewusst
einfach bleibt und danach überprüft oder erweitert werden kann, steht in
`docs/NACH_MVP.md`.

Am 14.11.2026 wurden alle offenen Fachentscheidungen und Annahmen aus P1 bis P4
entschieden und in die Fachdokumente übernommen. Geblieben sind Hinweise ohne
Entscheidungsbedarf sowie Punkte, die bei der Konsolidierung neu aufgefallen
sind.

## Aus der Konsolidierung (14.11.2026)

### Offene Fachentscheidungen

1. **Zusammensetzung des Anzeigenamens.** Beschlossen ist: Eine Person ohne
   erfassten Namen erscheint als „N. N.“ (`docs/UI_SPEC.md`). Offen ist, wie
   sich der angezeigte Name sonst zusammensetzt – etwa ob und wie der
   Geburtsname erscheint („Maria Schmidt, geb. Müller“) und was angezeigt wird,
   wenn nur der Geburtsname erfasst ist. Die Regel sollte zentral gelten, also
   auch für Suche und Listen. Relevant ab P11 und P12.
2. **Ändern und Entfernen von Partnerschaften und Lebensereignissen.** Laut
   ROADMAP lassen sich in P7 Eltern-Kind-Beziehungen anlegen, ändern und
   entfernen, Partnerschaften aber nur anlegen und ändern und Lebensereignisse
   nur anlegen. Ein falsch erfasstes Ereignis ließe sich so nicht korrigieren.
   Außerdem könnte eine Person mit einer Partnerschaft nie endgültig gelöscht
   werden, weil das Löschen blockiert bleibt, solange Verweise bestehen. Zu
   entscheiden ist, ob P7 auch das Ändern und Entfernen von Lebensereignissen
   und das Entfernen von Partnerschaften umfasst (etwa: eine Partnerschaft erst
   entfernen, wenn keine Ereignisse mehr an ihr hängen). Relevant für P6 und P7.

### Hinweis (technische Folge einer bestätigten Entscheidung)

- **Erfassungsreihenfolge undatierter Einträge.** Einträge mit unbekanntem
  Datum stehen beim Sortieren am Ende, untereinander in der Reihenfolge ihrer
  Erfassung. Die Domain behält dafür die Reihenfolge bei, in der sie die
  Einträge erhält. Das Schema aus P4 speichert aber keine
  Erfassungsreihenfolge: Die IDs sind zufällig, und PostgreSQL liefert ohne
  Sortierung keine feste Reihenfolge. P5 stellt sie deshalb über eine
  Laufnummer bereit (siehe „Aus P5“), und P9 muss sie über Export und Import
  erhalten.

## Aus P1 – Teildatum-Wertobjekt

### Hinweis (Folge einer bestätigten Entscheidung, keine offene Frage)

- Tag und Monat ohne Jahr (z. B. bekannter Geburtstag bei unbekanntem Jahr)
  sind mit den vier bestätigten Präzisionsstufen nicht darstellbar und werden
  bei der Eingabe abgelehnt. Bei Bedarf wäre das eine spätere, additive
  Erweiterung (siehe `docs/NACH_MVP.md`).

## Aus P2 – Domain-Typen & Schemas

### Hinweis (Abgrenzung laut ROADMAP, keine offene Frage)

- Die Schemas prüfen nur die Struktur einzelner Datensätze. Selbstbezug,
  Zyklen, doppelte Elternbeziehungen und „zwei verschiedene Personen“ in einer
  Partnerschaft sind Regeln der Domain-Validierung, umgesetzt in P3
  (`src/domain/validierung.ts`). Eine Beziehung ohne Elternperson lehnt bereits
  das Schema ab, weil es eine gültige Elternteil-ID verlangt.

## Aus P4 – DB-Schema & Migrationen

### Hinweis

- Die Migrationstests laufen gegen PGlite (PostgreSQL 18.6 als WebAssembly),
  nicht gegen den Docker-Container. Die Integrationstests aus P5 nutzen
  ebenfalls PGlite (Annahme zur Bestätigung, siehe „Aus P5“).

## Aus P5 – Repository-Schicht

Code: Schnittstellen in `src/application/repositories.ts`, PostgreSQL-Umsetzung
in `src/infrastructure/db/repositories.ts`, Migration
`src/infrastructure/db/migrationen/0001_erfassungsreihenfolge.sql`.

### Offene Fachentscheidung

1. **Regeln der Personensuche.** Beschlossen ist nur, dass die Suche auch
   archivierte Personen findet und sie als archiviert kennzeichnet
   (`docs/MVP.md`). Wie gesucht wird, legen die Fachdokumente nicht fest.
   `PersonRepository.suche` setzt vorläufig um:
   - Durchsucht werden Vor-, Nach- und Geburtsname.
   - Jedes Wort des Suchbegriffs muss in einem dieser Namen vorkommen, auch
     als Teil davon; Groß- und Kleinschreibung zählen nicht. „erika muster“
     findet „Erika Musterfrau“.
   - Schreibvarianten gelten nicht als gleich: „Mueller“ findet „Müller“
     nicht, anders als beim Duplikatvergleich.
   - Ein leerer Suchbegriff liefert alle Personen.
   - Die Treffer stehen in Erfassungsreihenfolge.

   Zu entscheiden ist, ob Schreibvarianten wie beim Duplikatvergleich als
   gleich gelten (ä = ae, Akzente, Bindestrich), ob weitere Angaben durchsucht
   werden (etwa Orte oder Beruf), was ein leerer Suchbegriff liefert und in
   welcher Reihenfolge die Treffer stehen. Die Reihenfolge hängt mit dem
   Anzeigenamen zusammen (offene Fachentscheidung „Zusammensetzung des
   Anzeigenamens“ oben). Relevant ab P6.

### Vorläufige Annahmen (zur Bestätigung)

Technische Entscheidungen; nach Bestätigung gehören sie in
`docs/ARCHITECTURE.md` (Abschnitt „Datenhaltung“).

- **Erfassungsreihenfolge als Laufnummer.** Jede Tabelle hat die technische
  Spalte `laufnummer`. Beim Anlegen zieht das Repository den nächsten Wert aus
  der Sequenz `laufnummer_seq`; die Spalte selbst hat keinen Standardwert, und
  Aktualisieren ändert sie nicht. Die Repositories liefern alle Listen nach
  ihr sortiert, die Domain behält diese Reihenfolge bei
  (`ordneNachTeildatum`). Die Laufnummer gehört nicht zu den Domain-Typen und
  verlässt die Repositories nicht. Gegen einen Erfassungszeitpunkt spricht,
  dass gleichzeitig angelegte Einträge (etwa beim Import) dieselbe Zeit tragen
  können; gegen „höchste Nummer + 1“, dass zwei gleichzeitige Anlagen dieselbe
  Nummer ziehen könnten.
- **Prüfen auch beim Schreiben.** Die Repositories prüfen nicht nur gelesene,
  sondern auch zu schreibende Datensätze mit den Domain-Schemas. So gelangt
  kein ungültiger Wert in die Datenbank, an dem später jedes Lesen der Liste
  scheitern würde.
- **Ergebnisse und Fehler.** „Nicht gefunden“ ist ein Rückgabewert
  (`undefined` bzw. `false`). Verletzt ein Zugriff die Datenhaltung – ID schon
  vergeben, Verweis auf einen nicht erfassten Datensatz, Löschen trotz
  Verweisen, ungültige Angaben, ungültiger gespeicherter Datensatz –, wirft das
  Repository einen `Speicherfehler` mit Code und verständlicher Meldung.
- **Transaktionen.** `Repositories.transaktion` führt mehrere Zugriffe ganz
  oder gar nicht aus. Gebraucht wird das spätestens beim Import (P9), damit ein
  abgebrochener Import keine halb gefüllte Datenbank hinterlässt.
- **Suche in der Datenbank.** Die Suche filtert in SQL; Groß- und
  Kleinschreibung gleicht `lower()` der Datenbank an. Bei Umlauten hängt das
  von der Locale der Datenbank ab: Mit dem Docker-Image (UTF-8) und mit PGlite
  (C.UTF-8) gelingt es, bei einer Datenbank mit der Locale „C“ nur für A bis
  Z. Sollen Schreibvarianten wie beim Duplikatvergleich gelten, gehört der
  Vergleich in die Domain (`normalisiereName`), und die Suche filtert im
  Speicher; die Schnittstelle bleibt dieselbe.
- **Integrationstests gegen PGlite** (PostgreSQL 18.6 als WebAssembly) statt
  gegen eine laufende PostgreSQL: Sie laufen ohne Docker und Zugangsdaten,
  deterministisch im Speicher, und können keine echten Daten verändern. Die
  Repositories nutzen nur Drizzle-Funktionen, die mit beiden Treibern gleich
  arbeiten; dass sie eine Verbindung über node-postgres annehmen, prüft
  `npm run typecheck`.

### Hinweise

- **Migration `0001` setzt leere Tabellen voraus.** Die neue Pflichtspalte
  `laufnummer` hat keinen Standardwert; enthielte eine Tabelle schon Zeilen,
  bräche die Migration ab. Bisher schreibt nur die Testsuite, und zwar in
  PGlite im Speicher, und die lokale PostgreSQL wurde noch nicht migriert.
- **Erfassungsreihenfolge bei Export und Import (P9).** Sie bleibt erhalten,
  wenn der Export jede Liste in der Reihenfolge der Repositories schreibt und
  der Import die Einträge in dieser Reihenfolge anlegt. Die Laufnummern selbst
  gehören nicht ins Austauschformat.
- **Ändern und Entfernen von Partnerschaften und Lebensereignissen.** Die
  Repositories bieten für alle vier Entitäten Anlegen, Lesen, Aktualisieren
  und Löschen. Ob die Anwendungsfälle das Ändern und Entfernen von
  Partnerschaften und Lebensereignissen anbieten, bleibt offen (gleichnamige
  offene Fachentscheidung oben).
- **Verbindung zur Datenbank.** Die Repositories erhalten die
  Drizzle-Verbindung von außen (`erstelleRepositories`). Eine Verbindung aus
  `DATABASE_URL` richtet erst das Paket ein, das sie im Betrieb braucht (P8
  `db:seed` oder P10 API-Routen).
