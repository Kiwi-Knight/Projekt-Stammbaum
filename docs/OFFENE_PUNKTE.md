# Offene Punkte aus der Umsetzung

Diese Datei sammelt fachliche Fragen und vorläufige Annahmen, die bei der
Umsetzung der Roadmap-Pakete aufgefallen sind. Sie sind **nicht bestätigt**.
Nach Konsolidierung durch den Benutzer werden sie in die Fachdokumente
(`docs/DOMAIN_MODEL.md`, `docs/MVP.md`, `docs/UI_SPEC.md`, technische Punkte in
`docs/ARCHITECTURE.md`) übernommen und hier entfernt. Was im MVP bewusst
einfach bleibt und danach überprüft oder erweitert werden kann, steht in
`docs/NACH_MVP.md`.

Am 14.11.2026 wurden alle offenen Fachentscheidungen und Annahmen aus P1 bis P4
entschieden und in die Fachdokumente übernommen, am 28.11.2026 die aus P5 und
die Frage zum Ändern und Entfernen von Partnerschaften und Lebensereignissen.
Offen ist damit an Fachentscheidungen nur noch die Zusammensetzung des
Anzeigenamens (relevant ab P11); dazu kommen die Annahmen aus P6 zur
Bestätigung. Geblieben sind außerdem Hinweise ohne Entscheidungsbedarf sowie
Punkte, die bei der Konsolidierung neu aufgefallen sind.

## Aus der Konsolidierung (14.11.2026)

### Offene Fachentscheidung

1. **Zusammensetzung des Anzeigenamens.** Beschlossen ist: Eine Person ohne
   erfassten Namen erscheint als „N. N.“ (`docs/UI_SPEC.md`). Offen ist, wie
   sich der angezeigte Name sonst zusammensetzt – etwa ob und wie der
   Geburtsname erscheint („Maria Schmidt, geb. Müller“) und was angezeigt wird,
   wenn nur der Geburtsname erfasst ist. Die Regel sollte zentral gelten, also
   auch für Suche und Listen. Mit ihr wird auch die alphabetische Sortierung
   der Suchtreffer festgelegt; bis dahin stehen sie in Erfassungsreihenfolge
   (entschieden am 28.11.2026, `docs/DOMAIN_MODEL.md`, „Person“). Relevant ab
   P11 und P12.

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

## Aus P5 – Repository-Schicht

Die Regeln der Personensuche und die technischen Annahmen aus P5 sind am
28.11.2026 entschieden und stehen in `docs/DOMAIN_MODEL.md` („Person“) bzw.
`docs/ARCHITECTURE.md` („Datenhaltung“). Seit P6 folgt die Suche diesen
Regeln.

### Hinweise

- **Migration `0001` setzt leere Tabellen voraus.** Die neue Pflichtspalte
  `laufnummer` hat keinen Standardwert; enthielte eine Tabelle schon Zeilen,
  bräche die Migration ab. Bisher schreibt nur die Testsuite, und zwar in
  PGlite im Speicher, und die lokale PostgreSQL wurde noch nicht migriert.
- **Verbindung zur Datenbank.** Die Repositories erhalten die
  Drizzle-Verbindung von außen (`erstelleRepositories`). Eine Verbindung aus
  `DATABASE_URL` richtet erst das Paket ein, das sie im Betrieb braucht (P8
  `db:seed` oder P10 API-Routen).

## Aus P6 – Use-Cases: Personen

Code: `src/application/personen.ts`, `src/application/anwendungsfall.ts`,
`src/domain/personensuche.ts`; Tests in `tests/personenverwaltung.test.ts`.

### Vorläufige Annahmen (zur Bestätigung)

Auslegungen bestätigter Regeln, die das Verhalten für Benutzer betreffen:

- **Warnungen nach dem Speichern.** „Die Eingabe gewinnt“ ist so umgesetzt,
  dass Anlegen und Bearbeiten immer speichern und die Warnungen (mögliches
  Duplikat, Lebend-Kennzeichen trotz Todesangaben) mit dem Ergebnis
  zurückgeben. Eine Rückfrage vor dem Speichern („trotzdem speichern?“) gibt
  es nicht; sie wäre eine zusätzliche Bestätigung und ließe sich später als
  Prüfung ohne Speichern ergänzen.
- **Bearbeiten ändert nur die angegebenen Angaben.** Was in der Änderung
  fehlt, bleibt unverändert; geleert wird eine Angabe ausdrücklich mit `null`
  bzw. dem Teildatum `unbekannt`. So geht keine Angabe verloren, wenn ein
  Aufrufer nur einen Teil der Felder schickt.
- **Archivieren und Wiederherstellen lassen sich wiederholen.** Eine bereits
  archivierte Person erneut zu archivieren ist kein Fehler und ändert nichts;
  ebenso beim Wiederherstellen.

Technische Festlegungen; nach Bestätigung gehören sie in
`docs/ARCHITECTURE.md`:

- **Ergebnisse statt Ausnahmen.** Anwendungsfälle nehmen Eingaben ungeprüft
  entgegen und liefern ein Ergebnis: den Wert oder einen Fehler mit Code
  (`ungueltige-eingabe`, `nicht-gefunden`, `verweise-bestehen`), einer
  zusammenfassenden Meldung und bei ungültigen Eingaben einer Meldung je
  Angabe samt Feldpfad (z. B. `geburtsdatum.tag`). Unerwartete Fehler werden
  weitergereicht. Die API-Routen (P10) können die Ergebnisse so direkt
  weitergeben, die Oberfläche (P11) Meldungen den Formularfeldern zuordnen.
- **Löschergebnis mit beteiligten Personen.** Ist das Löschen blockiert,
  enthält das Ergebnis neben den Beziehungen, Partnerschaften und deren
  Lebensereignissen auch die übrigen beteiligten Personen, damit die
  Oberfläche die Verweise ohne weitere Abfragen verständlich anzeigen kann.
- **Tests der Anwendungsfälle in `tests/`** gegen PGlite mit den echten
  Repositories statt mit nachgebauten Repositories im Speicher. Sie liegen
  nicht neben dem Code, weil die Application-Schicht die Infrastructure nicht
  importieren darf; `tests/testdatenbank.ts` stellt die migrierte
  Testdatenbank bereit.
