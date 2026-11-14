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
  Sortierung keine feste Reihenfolge. P5 muss sie deshalb bereitstellen, etwa
  über eine Laufnummer oder einen Erfassungszeitpunkt, und P9 muss sie über
  Export und Import erhalten.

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
  nicht gegen den Docker-Container. Ob die Integrationstests aus P5 ebenfalls
  PGlite oder eine laufende PostgreSQL nutzen, wird in P5 entschieden.
