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
„Personenverwaltung“; `docs/ARCHITECTURE.md`, „Oberfläche“) sowie die
Fachentscheidung und die Annahmen aus P11b (`docs/UI_SPEC.md`, „Beziehungen
einer Person“; `docs/DOMAIN_MODEL.md`, „Eltern-Kind-Beziehung“ und
„Partnerschaft“; `docs/ARCHITECTURE.md`, „API-Routen“, „Datenhaltung“ und
„Oberfläche“). Offen sind derzeit nur die Punkte aus P12 (letzter Abschnitt);
die übrigen Abschnitte enthalten Hinweise ohne Entscheidungsbedarf.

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

## Aus P12 – UI: Klassische Ansicht

Die folgenden Punkte sind so umgesetzt und warten auf Bestätigung; die
offene Fachentscheidung ist im MVP vorläufig wie beschrieben gelöst.

### Offene Fachentscheidung

1. **Umfang der Sanduhr.** UI_SPEC nennt „Partner daneben, Geschwister über
   gemeinsame Eltern“, ohne zu sagen, wessen Partner und Geschwister.
   Umgesetzt sind die Partner und Geschwister der gewählten Person. Partner
   von Vorfahren und Nachkommen erscheinen nur, wenn sie selbst Vorfahr oder
   Nachkomme sind, etwa die beiden Eltern. Geschwister von Vorfahren (Onkel,
   Tanten) und Nachkommen von Geschwistern (Neffen, Nichten) fehlen. Im
   Beispielstammbaum steht in der Sanduhr um Hans deshalb Tim unter Jürgen,
   aber ohne seine Mutter Sabine; sie erscheint in der Sanduhr um Jürgen oder
   um Tim. Möglich wäre, auch die Partner der Nachkommen neben diese zu
   stellen, ohne deren eigene Vorfahren. Empfehlung: für das MVP so lassen
   und die Partner der Nachkommen als spätere Erweiterung vormerken; sie
   lassen sich in der Domain (`bildeSanduhr`) additiv ergänzen, ohne Folgen
   für Datenmodell oder Austauschformat.

### Annahmen zur Bestätigung (fachlich)

1. **Geschwister.** Geschwister sind alle sichtbaren Personen, die mit der
   gewählten Person mindestens einen sichtbaren Elternteil teilen: auch
   Halbgeschwister und Geschwister über eine Adoption oder soziale
   Elternschaft (im Beispielstammbaum ist Jürgen Bruder der adoptierten
   Paula). Sie stehen in Geburtsfolge, unbekannte Geburtsdaten am Ende.
2. **Mehrere Wege zur selben Person.** Jede Person erscheint genau einmal,
   in der Generation ihres kürzesten Weges zur gewählten Person; bei gleich
   langen Wegen zählt der erste nach der Reihenfolge der Domain (Eltern in
   Erfassungsreihenfolge, Kinder in Geburtsfolge). Jeder weitere Weg ist
   eine eigene Linie zur selben Box („verlinkt“ im Sinne von UI_SPEC); eine
   zusätzliche Markierung gibt es nicht.
3. **Archivierte Personen unterbrechen Wege.** Wer nur über eine archivierte
   Person erreichbar wäre, etwa die Eltern eines archivierten Elternteils,
   erscheint ebenfalls nicht, statt ohne Verbindung im Baum zu stehen. So
   entsteht keine Beziehung, die es nicht gibt. Die Legende sagt, dass
   archivierte Personen ausgeblendet sind; wie viele es sind, nennt sie
   nicht.
4. **Keine Sanduhr um eine archivierte Person.** Eine archivierte Person
   erscheint in keiner Stammbaumansicht, also auch nicht als Mitte. Die
   Ansicht meldet das verständlich und verweist auf die Seite der Person, wo
   sie sich wiederherstellen lässt; dort fehlt bei archivierten Personen
   „Im Stammbaum zeigen“.

### Annahmen zur Bestätigung (Gestaltung)

1. **Anordnung.** Eine Zeile je Generation, Vorfahren oben, Nachkommen
   unten. In der Zeile der gewählten Person stehen rechts ihre Partner (nach
   ihren Partnerschaften geordnet), links ihre Geschwister. Eltern stehen
   mittig über ihrem Kind, die Kinder mittig unter der gewählten Person und
   ihren Partnern; jede Person steht an dem Platz, den ihr erster Weg
   vorgibt. Zeilen sind für Vorlesehilfen benannt („Eltern“, „Großeltern“,
   „Kinder“ …, ab der vierten Generation gezählt).
2. **Linien.** Eine Eltern-Kind-Linie führt als Bogen vom unteren Rand des
   Elternteils zum oberen Rand des Kindes. Ihr Muster zeigt die Art, ohne
   sich auf Farbe zu verlassen: biologisch durchgezogen, adoptiert
   gestrichelt, sozial gepunktet, unbekannt strichpunktiert. Partner verbindet
   eine blaue Linie; mehrere Partnerschaften desselben Paares teilen sich
   eine. Art, Status und Lebensereignisse einer Partnerschaft stehen im
   Tooltip der Linie und im Detailpanel, nicht in der Zeichnung. Eine
   Legende über der Ansicht erklärt die Muster.
3. **Box und lange Namen.** Jede Box ist gleich groß (10 × 4,5 rem) und
   zeigt nur den Anzeigenamen. Lange Namen brechen an Wortgrenzen und
   Bindestrichen um, notfalls mit Silbentrennung; nach drei Zeilen endet der
   Name mit „…“, vollständig steht er im Tooltip und im Detailpanel. Die
   gewählte Person hat einen kräftigeren blauen Rahmen und fetten Namen, die
   im Detailpanel gezeigte Person einen Ring.
4. **Detailpanel.** Es zeigt anfangs die gewählte Person, nach einem Klick
   oder Enter auf eine Box diese. Es enthält Lebensdaten, alle Angaben wie
   auf der Seite einer Person und die „Beziehungen in dieser Ansicht“ (Eltern
   und Kinder mit Art, Partnerschaften mit Art, Status und Ereignissen) als
   Text, auch als Alternative zu den Linien für Vorlesehilfen. Namen dort
   wählen die Person in der Ansicht. Dazu kommen die Verweise „Seite der
   Person“ und „Sanduhr um diese Person“. Bei breitem Fenster steht das Panel
   neben der Sanduhr und bleibt beim Rollen sichtbar, bei schmalem darunter.
5. **Einstieg und Rahmen.** Die Ansicht öffnet sich über „Im Stammbaum
   zeigen“ auf der Seite einer Person; eine eigene Seite zur Wahl der Person
   und einen Eintrag in der Hauptnavigation gibt es nicht, die Startseite
   nennt den Weg. Die Sanduhr rollt in einem eigenen Rahmen, die gewählte
   Person steht anfangs in dessen Mitte. Die Seite ist breiter (90 rem) als
   die übrigen Seiten (52 rem).

### Annahmen zur Bestätigung (technisch, für `docs/ARCHITECTURE.md`)

1. **Sanduhr als Unterressource.** Der Anwendungsfall
   `Stammbaumabfragen.sanduhr` (`src/application/stammbaum.ts`) antwortet
   unter `GET /api/personen/{id}/sanduhr` und dient beiden
   Stammbaumansichten; wer dazugehört, bestimmt die Domain (`bildeSanduhr`,
   `src/domain/sanduhr.ts`).
2. **Fehlercode `archiviert`.** Eine Sanduhr um eine archivierte Person
   ergibt den neuen Code `archiviert` mit Status 409, wie die übrigen
   Konflikte mit dem gespeicherten Stand.
3. **Ganzen Bestand lesen.** Der Anwendungsfall liest alle Personen,
   Beziehungen, Partnerschaften und Lebensereignisse in einer nur lesenden
   Transaktion und bildet die Sanduhr im Arbeitsspeicher. Für den lokalen
   Bestand genügt das; bei großen Beständen wäre ein gezieltes Laden ein
   Kandidat für `docs/NACH_MVP.md` (vergleiche „Personensuche in der
   Datenbank“).
4. **Anordnung ohne Messen.** Die Lage aller Boxen und Linien berechnet eine
   reine Funktion der Oberfläche (`src/app/stammbaum/_ui/anordnung.ts`) in
   festen Maßen (rem): Boxen sind Schaltflächen in HTML, Linien SVG in
   denselben Einheiten. Es gibt keine Diagrammbibliothek und keine neue
   Abhängigkeit; P13 kann die Anordnung übernehmen.

### Hinweis

- Steht eine Person auf zwei Wegen verschieden weit von der gewählten Person
  entfernt, kann eine Linie über mehr als eine Generation führen und dabei
  Boxen kreuzen. Im Beispielstammbaum kommt das nicht vor; es ist eine
  Grenze der einfachen Anordnung, die P13 mit Verschieben und Zoomen
  abmildern kann.
