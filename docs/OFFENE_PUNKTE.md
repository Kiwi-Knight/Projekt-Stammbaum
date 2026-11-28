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
P7 sowie die Zusammensetzung des Anzeigenamens. Offene Fachentscheidungen gibt
es damit derzeit keine. Aus P8 stehen eine Annahme und ein technischer Punkt
zur Entscheidung an; die übrigen Einträge sind Hinweise ohne
Entscheidungsbedarf.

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
- **Verbindung zur Datenbank.** Die Repositories erhalten die
  Drizzle-Verbindung von außen (`erstelleRepositories`). Seit P8 stellt
  `src/infrastructure/db/verbindung.ts` sie aus `DATABASE_URL` her, mit
  verständlichen Fehlermeldungen (genutzt von `npm run db:seed`). Wie der
  Server die Verbindung hält (eine gemeinsame Verbindung je Prozess), legt P10
  fest.

## Aus P8 – Seed-/Beispieldaten

### Annahme zur Bestätigung

- **`db:seed` schreibt nur in eine leere Datenbank.** Umgesetzt ist: Ist die
  Datenbank leer, wird der Beispielstammbaum geschrieben. Ist er bereits
  vollständig vorhanden (alle festen Beispiel-IDs gespeichert, auch neben
  eigenen Daten), ändert ein weiterer Lauf nichts. Enthält die Datenbank
  andere Daten oder den Beispielstammbaum nur teilweise, wird nichts
  geschrieben, und der Befehl endet mit einer Meldung und Exit-Code 1.
  Begründung: Beispieldaten sollen sich nicht mit eigenen Angaben mischen;
  das entspricht der Regel „Import nur in eine leere Datenbank“. Alternativen
  wären, die Beispieldaten auch neben eigenen Daten anzulegen oder fehlende
  Beispieldatensätze zu ergänzen.

### Technischer Punkt zur Entscheidung

- **Parallele Zugriffe innerhalb einer Transaktion.** Mehrere
  Anwendungsfälle (`personen.ts`, `eltern-kind-beziehungen.ts`,
  `partnerschaften.ts`, `lebensereignisse.ts`) lesen mit `Promise.all`
  gleichzeitig über mehrere Repositories. Innerhalb von
  `Repositories.transaktion` teilen sich diese Zugriffe mit node-postgres
  eine Verbindung; `pg` reiht sie heute selbst ein, meldet aber eine
  Deprecation-Warnung („will be removed in pg@9.0“). Sichtbar wird das zum
  ersten Mal bei `npm run db:seed`, das die Anwendungsfälle in einer
  Transaktion ausführt. Mit `pg` 8 (`^8` in `package.json`) funktioniert alles;
  ein Wechsel auf `pg` 9 würde es brechen. Der neue Code aus P8 liest
  nacheinander. Möglich wäre, die Zugriffe innerhalb einer Transaktion
  zentral in der Infrastructure einzureihen, die Anwendungsfälle nacheinander
  lesen zu lassen oder es vorerst so zu belassen.

### Hinweis

- `scripts/db-migrate.mjs` behält seine eigene Prüfung von `DATABASE_URL` und
  seine eigenen Fehlermeldungen; `src/infrastructure/db/verbindung.ts`
  übernimmt dieselben Texte. Ändert sich eine Meldung, sind beide Stellen
  anzupassen.
