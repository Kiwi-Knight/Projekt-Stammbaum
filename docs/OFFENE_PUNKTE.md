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
`docs/ARCHITECTURE.md`. Offen sind derzeit nur die Fachentscheidung und die
Annahmen aus P9 (Abschnitt „Aus P9“); die übrigen Abschnitte enthalten
Hinweise ohne Entscheidungsbedarf.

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

### Hinweis

- `scripts/db-migrate.mjs` behält seine eigene Prüfung von `DATABASE_URL` und
  seine eigenen Fehlermeldungen; `src/infrastructure/db/verbindung.ts`
  übernimmt dieselben Texte. Ändert sich eine Meldung, sind beide Stellen
  anzupassen.

## Aus P9 – Voll-Backup Export/Import (JSON)

Umgesetzt sind die Anwendungsfälle `exportiereVollBackup` und
`importiereVollBackup` (`src/application/voll-backup.ts`) nach den
bestätigten Regeln: eigenes, versioniertes JSON, stabile IDs, jedes Feld
vorhanden, Teildatum mit Präzision, Erfassungsreihenfolge, Import nur in eine
leere Datenbank, ganz oder gar nicht. Offen beziehungsweise zu bestätigen ist
Folgendes.

### Offene Fachentscheidung

- **Wie löst der Benutzer Export und Import aus?** Bisher nur aus dem Code
  heraus. P10 sieht eine Export-Route vor; ein Weg für den Import (Script,
  API-Route oder Oberfläche) ist keinem Paket zugeordnet. `CLAUDE.md`
  verlangt aber einen dokumentierten Backup-, Export- und Importpfad, und das
  MVP-Ziel nennt das portable Sichern der eigenen Daten. Mögliche Wege:
  - _Scripts_ `npm run db:export` und `npm run db:import` mit Dateipfad, wie
    `db:seed` über `DATABASE_URL` und im README dokumentiert. Das passt zur
    Wiederherstellung in einer frischen Installation (`db:up`, `db:migrate`,
    `db:import`) und ist als kleiner Nachtrag zu P9 umsetzbar.
    **Empfehlung**, dazu die Export-Route aus P10 wie geplant.
  - _API-Routen_ für Export und Import in P10 und Schaltflächen in der
    Oberfläche (P11); bedienbar wäre das erst mit P11.
  - _Beides:_ Scripts jetzt, Oberfläche später.

  Die Datei enthält alle Angaben unmaskiert, auch zu lebenden Personen, und ist
  wie die Datenbank selbst zu schützen. Ob Script oder Oberfläche darauf
  hinweisen, gehört zu dieser Entscheidung.

### Annahmen zur Bestätigung

1. **Aufbau der Datei.** Ein JSON-Objekt
   `{ "schemaVersion": 1, "personen": […], "elternKindBeziehungen": […], "partnerschaften": […], "lebensereignisse": […] }`.
   Die Formatversion ist eine ganze Zahl; der Import nimmt nur Version 1 an.
   Jeder Datensatz hat genau die Feldnamen und Werte seines Domain-Typs, wie
   die Anwendungsfälle sie liefern. Weitere Angaben enthält die Datei nicht,
   etwa keinen Erstellungszeitpunkt, keine Anwendungsversion und keine
   Kennzeichnung der Exportart; sie ließen sich additiv ergänzen, etwa mit dem
   späteren Datenschutz-Export („reduziert“). Unbekannte Angaben lehnt der
   Import ab.
2. **Prüfung beim Import.** Der Import prüft wie die Anwendungsfälle beim
   Anlegen: die Werte mit den Domain-Schemas, dazu jede ID nur einmal je
   Liste, Verweise nur auf Datensätze derselben Datei und die blockierenden
   Regeln (Selbstbezug, Zyklen, doppelte Elternbeziehung gleichen Typs, zwei
   verschiedene Personen je Partnerschaft). Jede Eltern-Kind-Beziehung wird
   gegen die vor ihr stehenden geprüft, als würden die Einträge nacheinander
   angelegt. Gemeldet werden alle Mängel einer Stufe auf einmal, jeweils mit
   Fundstelle („Person Nr. 3 (ID …)“): erst die Formatversion, dann die
   Datensätze, dann ihr Zusammenhang. Erst danach prüft der Import, ob die
   Datenbank leer ist. Dieselbe ID in zwei verschiedenen Listen (etwa bei
   einer Person und einer Partnerschaft) nimmt er wie die Datenbank hin.
3. **Keine Warnungen beim Import.** Warnungen (mögliches Duplikat,
   Widerspruch zu Ereignissen, Verweis auf archivierte Personen) meldet der
   Import nicht erneut: Ein Voll-Backup stellt einen Bestand wieder her, zu
   dem sie schon beim Erfassen erschienen sind.
4. **Einheitlicher Stand beim Export** (technisch, für `docs/ARCHITECTURE.md`,
   „Datenhaltung“). Der Export liest alle Listen in einer nur lesenden
   Transaktion mit festem Stand (PostgreSQL „repeatable read“). So enthält
   eine Sicherung auch bei gleichzeitigem Speichern keine Verweise ins Leere
   und lässt sich wieder importieren. Dafür hat `Repositories.transaktion` die
   Option `nurLesend` bekommen; gegen die lokale PostgreSQL geprüft.

### Hinweis

- **Gleichzeitiges Speichern während eines Imports.** Der Import prüft in
  seiner Transaktion, ob die Datenbank leer ist, und schreibt dann. Speichert
  zur selben Zeit eine andere Verbindung, bleibt deren Eintrag neben dem
  Import bestehen; ein gleichzeitiger zweiter Import derselben Datei scheitert
  an den bereits vergebenen IDs. Für den lokalen Einzelbenutzer genügt das;
  im Mehrbenutzerbetrieb wäre eine Sperre nachzurüsten.
