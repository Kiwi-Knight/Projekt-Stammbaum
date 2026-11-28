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
Offen ist damit nur noch die Zusammensetzung des Anzeigenamens (relevant ab
P11). Geblieben sind Hinweise ohne Entscheidungsbedarf sowie Punkte, die bei
der Konsolidierung neu aufgefallen sind.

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
`docs/ARCHITECTURE.md` („Datenhaltung“). Die Suche ist noch nach den
vorläufigen Regeln umgesetzt; die Umstellung gehört zu P6
(`docs/ROADMAP.md`).

### Hinweise

- **Migration `0001` setzt leere Tabellen voraus.** Die neue Pflichtspalte
  `laufnummer` hat keinen Standardwert; enthielte eine Tabelle schon Zeilen,
  bräche die Migration ab. Bisher schreibt nur die Testsuite, und zwar in
  PGlite im Speicher, und die lokale PostgreSQL wurde noch nicht migriert.
- **Verbindung zur Datenbank.** Die Repositories erhalten die
  Drizzle-Verbindung von außen (`erstelleRepositories`). Eine Verbindung aus
  `DATABASE_URL` richtet erst das Paket ein, das sie im Betrieb braucht (P8
  `db:seed` oder P10 API-Routen).
