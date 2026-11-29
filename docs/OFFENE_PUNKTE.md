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
Erweiterungen in `docs/NACH_MVP.md`. Offene Fachentscheidungen gibt es damit
derzeit keine. Aus P11 stehen Annahmen zur Bestätigung an (Abschnitt „Aus
P11“); die übrigen Abschnitte enthalten Hinweise ohne Entscheidungsbedarf.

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

## Aus P11 – UI: Personenverwaltung

Offene Fachentscheidungen sind nicht entstanden. Die folgenden Punkte sind so
umgesetzt und warten auf Bestätigung.

### Annahmen zur Bestätigung (Gestaltung)

1. **Archivierte Personen in Listen.** In Suchtreffern und Listen trägt eine
   archivierte Person die Textmarke „archiviert“, ihr Name erscheint
   gedämpft. UI_SPEC lässt die Mittel der Kennzeichnung offen („Bewusst
   weiterhin offene Fragen zur UI“). In den Stammbaumansichten sind
   archivierte Personen im MVP ohnehin ausgeblendet.
2. **Lebensdaten in Listen.** Neben dem Namen stehen die bekannten Daten als
   „\* Juni 1920 · † 1990“; unbekannte Daten entfallen. „geb.“ bleibt dem
   Geburtsnamen im Anzeigenamen vorbehalten.
3. **Ablauf des geführten Löschens.** Erst fragt die Seite nach („endgültig
   löschen?“), dann versucht sie das Löschen. Bestehen Verweise, bleibt alles
   unverändert. Die Seite nennt dann jeden Verweis mit den Anzeigenamen der
   beteiligten Personen, bei Partnerschaften samt ihren Lebensereignissen,
   und bietet „Stattdessen archivieren“ an. Die Verweise schon vor der
   Rückfrage zu zeigen, bräuchte eine Abfrage der Beziehungen einer Person,
   wie sie P11b ohnehin vorsieht.
4. **Seite einer Person.** Sie zeigt alle Angaben, gegliedert wie das
   Formular (Name, Zur Person, Geburt, Tod und Begräbnis, Notizen). Nicht
   erfasste Texte erscheinen als „nicht erfasst“, unbekannte Daten als
   „unbekannt“.

### Annahmen zur Bestätigung (technisch, für `docs/ARCHITECTURE.md`)

1. **Oberfläche nur über die API.** Die Seiten sind Client-Komponenten und
   rufen ausschließlich die API-Routen auf (`src/app/_ui/api-client.ts`), nie
   die Anwendungsfälle direkt. Domain-Funktionen ohne Datenzugriff
   (Anzeigename, Lesen und Formatieren von Teildaten) nutzen sie unverändert.
   Gemeinsame Bausteine liegen in `src/app/_ui`, die eines Bereichs in
   `src/app/<bereich>/_ui`.
2. **Bearbeiten als Teiländerung.** Das Formular sendet nur die geänderten
   Angaben, wie der Anwendungsfall es als Teiländerung vorsieht; ohne
   Änderung sendet es nichts und meldet „Es wurde nichts geändert.“.
   Unberührte Angaben gehen so nicht erneut durch Eingabe und Prüfung.
3. **Zustand in Adresse und Arbeitsspeicher.** Der Suchbegriff steht in der
   Adresse (`/personen?suche=…`), damit der Weg zurück zu denselben Treffern
   führt; er landet damit im Verlauf des lokalen Browsers. Rückmeldungen über
   einen Seitenwechsel („… ist angelegt.“ samt Warnungen, „… ist gelöscht.“)
   liegen nur im Arbeitsspeicher der Seite, nie in der Adresse oder im
   Speicher des Browsers.
4. **Eingaben erst nach der Hydrierung.** Formulare sind gesperrt, bis die
   Seite im Browser bereit ist. Vorher Getipptes übernähme React nicht, es
   ginge still verloren; mit `npm run dev` ließ sich das beobachten.
5. **Prüfung der Oberfläche.** Komponenten werden als HTML über
   `react-dom/server` getestet, der API-Zugriff der Oberfläche gegen die
   echten Routen und PGlite. Der Durchstich im Browser bleibt eine Prüfung
   außerhalb der Testsuite; es gibt keine neue Abhängigkeit für
   Browser-Tests.
