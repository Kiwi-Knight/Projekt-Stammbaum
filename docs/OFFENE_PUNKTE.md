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
„Personenverwaltung“; `docs/ARCHITECTURE.md`, „Oberfläche“). Aus P11b
stehen eine offene Fachentscheidung und Annahmen zur Bestätigung an
(Abschnitt „Aus P11b“); die übrigen Abschnitte enthalten Hinweise ohne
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

## Aus P8 – Seed-/Beispieldaten

### Hinweis

- `scripts/db-migrate.mjs` behält seine eigene Prüfung von `DATABASE_URL` und
  seine eigenen Fehlermeldungen; `src/infrastructure/db/verbindung.ts`
  übernimmt dieselben Texte. Ändert sich eine Meldung, sind beide Stellen
  anzupassen.

## Aus P11b – UI: Beziehungen, Partnerschaften und Lebensereignisse

Die folgenden Punkte sind so umgesetzt und warten auf Bestätigung; die
offene Fachentscheidung ist im MVP vorläufig wie beschrieben gelöst.

### Offene Fachentscheidung

1. **Reihenfolge der Kinder.** Die Seite einer Person zeigt ihre Kinder in
   der Reihenfolge, in der die Beziehungen erfasst wurden, wie alle Listen im
   MVP (UI_SPEC, „Umgang mit Personen- und Beziehungsdaten“). Genealogisch
   üblich wäre die Geburtsfolge, nach der Regel für gemischte Präzision
   (DOMAIN_MODEL, „Sortierung gemischter Präzision“): Kinder mit unbekanntem
   Geburtsdatum am Ende. Die Frage betrifft auch die Geschwisterfolge in der
   Sanduhr (P12) und gehört dann in die Domain, damit beide Ansichten und die
   Seite einer Person dieselbe Reihenfolge zeigen.

### Annahmen zur Bestätigung (Gestaltung)

1. **Mehr als zwei Elternbeziehungen.** Die Seite einer Person zeigt alle
   Elternbeziehungen mit Anzeigenamen, Lebensdaten und Typ; jede lässt sich
   ändern oder entfernen. „Elternteil hinzufügen“ gibt es nur, solange
   weniger als zwei erfasst sind. Bei genau zwei weist ein Satz darauf hin,
   dass beide Elternplätze belegt sind, bei mehr nennt er ihre Zahl und dass
   alle sichtbar bleiben. Von der Seite eines Elternteils aus („Kind
   hinzufügen“) gibt es keine Obergrenze, weil das Modell beliebig viele
   Elternbeziehungen erlaubt; die Oberfläche führt keine eigene Regel ein.
2. **Reihenfolge der übrigen Beziehungen.** Eltern stehen in
   Erfassungsreihenfolge. Partnerschaften werden nach DOMAIN_MODEL
   („Partnerschaft“) über ihre Ereignisdaten geordnet, ausgelegt als: nach
   dem frühestmöglichen Zeitpunkt ihres frühesten datierten Lebensereignisses;
   Partnerschaften ohne datiertes Ereignis stehen am Ende in
   Erfassungsreihenfolge. Die Lebensereignisse einer Partnerschaft stehen
   nach Datum, undatierte am Ende. Geordnet wird in der Domain
   (`ordneBeziehungen`), damit P12 und P13 dieselbe Ordnung nutzen.
3. **Wahl der anderen Person.** Sie wird über die Personensuche gewählt,
   unter den bereits erfassten Personen, archivierte markiert. Die Person der
   Seite wird nicht angeboten; den Selbstbezug prüft die Domain weiterhin.
   Eine neue Person entsteht wie bisher unter „Neue Person“; Anlegen und
   Verknüpfen in einem Schritt gibt es nicht.
4. **Ändern von der Seite einer Person aus.** Bei einer Eltern-Kind-Beziehung
   sind Typ und die andere Person änderbar, bei einer Partnerschaft Art,
   Status und die andere Person. Die Person der Seite bleibt, in einer
   Partnerschaft an ihrer Stelle im Paar.
5. **Entfernen mit Rückfrage.** Jedes Entfernen (Eltern-Kind-Beziehung,
   Partnerschaft, Lebensereignis) fragt vorher nach, auch wo die Domain keine
   Bestätigung verlangt, und sagt, dass die Personen erhalten bleiben. Bei
   einer Partnerschaft mit Ereignissen nennt die Rückfrage diese und
   bestätigt genau sie. Hat sich der Stand inzwischen geändert, zeigt sie die
   Meldung des Anwendungsfalls und fragt mit dem aktuellen Stand erneut.
6. **Vorbelegung.** Typ der Eltern-Kind-Beziehung sowie Art und Status der
   Partnerschaft sind mit `unbekannt` vorbelegt, wie in der Domain. Der Typ
   eines neuen Lebensereignisses hat keine Vorauswahl („– bitte wählen –“);
   ohne Wahl meldet der Anwendungsfall am Feld, dass er fehlt.
7. **Darstellung und Meldungen.** Typ, Art und Status stehen als Text in
   Klammern, etwa „Liese Mustermann (adoptiert)“ oder „Ehe mit Otto Übung
   (beendet)“; archivierte Personen tragen wie in Listen die Textmarke
   „archiviert“. Erfolg und Warnungen erscheinen oben im Abschnitt
   „Beziehungen“, ungültige Angaben und blockierende Regeln im Formular. Ein
   Kreis nennt zusätzlich die bestehende Linie „jeweils Elternteil → Kind“
   mit Anzeigenamen. Ändert sich eine Beziehung, verschwinden veraltete
   Meldungen der Seite, etwa die Verweisliste eines blockierten Löschens.
   Während die Angaben der Person bearbeitet werden, ist der Abschnitt
   ausgeblendet.

### Annahmen zur Bestätigung (technisch, für `docs/ARCHITECTURE.md`)

1. **Beziehungen einer Person als Unterressource.** Der Anwendungsfall
   `Personenverwaltung.beziehungen` antwortet unter
   `GET /api/personen/{id}/beziehungen`. Eine nicht erfasste Person ergibt
   `nicht-gefunden` (404) statt leerer Listen.
2. **Lesen vom selben Stand.** Der Anwendungsfall liest Beziehungen,
   Partnerschaften, Lebensereignisse und Personen in einer nur lesenden
   Transaktion (`nurLesend`), damit jeder Verweis seine Person findet.
3. **Gemeinsame Zuordnung von Formularfehlern.** Meldungen der API zu
   ungültigen Angaben ordnet `src/app/_ui/formularfehler.ts` über den Feldpfad
   den Feldern zu, für Personen- und Beziehungsformulare gleich.

### Hinweis

- Der Test in `src/infrastructure/db/verbindung.test.ts`, der eine eigene
  PGlite-Instanz startet, hat jetzt 60 Sekunden Zeit wie die übrigen
  PGlite-Tests. Mit zwei weiteren PGlite-Testdateien dauerte der Start bei
  parallelem Lauf gelegentlich länger als die üblichen fünf Sekunden.
