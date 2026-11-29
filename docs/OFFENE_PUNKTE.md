# Offene Punkte aus der Umsetzung

Diese Datei sammelt fachliche Fragen und vorläufige Annahmen, die bei der
Umsetzung der Roadmap-Pakete aufgefallen sind. Sie sind **nicht bestätigt**.
Nach Konsolidierung durch den Benutzer werden sie in die Fachdokumente
(`docs/DOMAIN_MODEL.md`, `docs/MVP.md`, `docs/UI_SPEC.md`, technische Punkte in
`docs/ARCHITECTURE.md`) übernommen und hier entfernt. Was im MVP bewusst
einfach bleibt und danach überprüft oder erweitert werden kann, steht in
`docs/NACH_MVP.md`.

Am 14.11.2026 wurden alle offenen Fachentscheidungen und Annahmen aus P1 bis P4
entschieden und in die Fachdokumente übernommen, am 28.11.2026 die aus P5 bis
P7 sowie die Zusammensetzung des Anzeigenamens. Die Annahme und der technische
Punkt aus P8 sind am selben Tag entschieden und stehen in
`docs/ARCHITECTURE.md`. Die Fachentscheidungen und Annahmen aus P9 und P10 hat
der Benutzer am selben Tag zur Entscheidung an Claude übergeben; die
Ergebnisse stehen in `docs/DOMAIN_MODEL.md`, `docs/MVP.md`,
`docs/ARCHITECTURE.md` und `docs/ROADMAP.md` (neues Paket P11b), spätere
Erweiterungen in `docs/NACH_MVP.md`. Ebenso übergeben und am 29.11.2026
entschieden sind die Annahmen aus P11 (`docs/UI_SPEC.md`,
„Personenverwaltung“; `docs/ARCHITECTURE.md`, „Oberfläche“), die
Fachentscheidung und die Annahmen aus P11b (`docs/UI_SPEC.md`, „Beziehungen
einer Person“; `docs/DOMAIN_MODEL.md`, „Eltern-Kind-Beziehung“ und
„Partnerschaft“; `docs/ARCHITECTURE.md`, „API-Routen“, „Datenhaltung“ und
„Oberfläche“) sowie die Fachentscheidung und die Annahmen aus P12
(`docs/DOMAIN_MODEL.md`, „Gemeinsame Datenbasis und Darstellung“;
`docs/UI_SPEC.md`, „Klassische Stammbaumansicht“; `docs/ARCHITECTURE.md`,
„API-Routen“, „Datenhaltung“ und „Oberfläche“; spätere Erweiterungen in
`docs/NACH_MVP.md`). Ebenso übergeben und am selben Tag entschieden sind die
Annahmen aus P13 (`docs/UI_SPEC.md`, „Interaktive Stammbaumansicht“;
`docs/ARCHITECTURE.md`, „Technische Ausgangsbasis“ und „Oberfläche“;
`docs/MVP.md`, „Bewusst nicht im MVP“; spätere Erweiterungen in
`docs/NACH_MVP.md`). Offene Fachentscheidungen gibt es damit derzeit keine;
die Abschnitte unten enthalten Hinweise ohne Entscheidungsbedarf.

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
  bräche die Migration ab. Die lokale PostgreSQL wurde am 28.11.2026 zum
  ersten Mal migriert, mit leeren Tabellen; `0001` lief dabei fehlerfrei.
  Eine Datenbank, die schon Daten vor `0001` enthält, gibt es damit nicht.

## Aus P8 – Seed-/Beispieldaten

### Hinweis

- `scripts/db-migrate.mjs` behält seine eigene Prüfung von `DATABASE_URL` und
  seine eigenen Fehlermeldungen; `src/infrastructure/db/verbindung.ts`
  übernimmt dieselben Texte. Ändert sich eine Meldung, sind beide Stellen
  anzupassen.

## Aus P11b – UI: Beziehungen, Partnerschaften und Lebensereignisse

### Hinweis

- Der Test in `src/infrastructure/db/verbindung.test.ts`, der eine eigene
  PGlite-Instanz startet, hat jetzt 60 Sekunden Zeit wie die übrigen
  PGlite-Tests. Mit zwei weiteren PGlite-Testdateien dauerte der Start bei
  parallelem Lauf gelegentlich länger als die üblichen fünf Sekunden. Neue
  Tests, die PGlite selbst starten, brauchen ebenso eine längere Zeitgrenze.
