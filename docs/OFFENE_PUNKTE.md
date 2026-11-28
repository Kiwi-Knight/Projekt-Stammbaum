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
`docs/ARCHITECTURE.md`. Die Fachentscheidung und die Annahmen aus P9 hat der
Benutzer am selben Tag zur Entscheidung an Claude übergeben; die Ergebnisse
stehen in `docs/DOMAIN_MODEL.md`, `docs/MVP.md` und `docs/ARCHITECTURE.md`,
spätere Erweiterungen in `docs/NACH_MVP.md`. Offen sind derzeit die
Fachentscheidung und die Annahmen aus P10 (Abschnitt „Aus P10“); die übrigen
Abschnitte enthalten Hinweise ohne Entscheidungsbedarf.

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
  verständlichen Fehlermeldungen (genutzt von `npm run db:seed`). Seit P10
  hält der Server einen Pool je Prozess (`src/infrastructure/db/serverzugang.ts`);
  die Festlegung steht unter „Aus P10“ zur Bestätigung.

## Aus P8 – Seed-/Beispieldaten

### Hinweis

- `scripts/db-migrate.mjs` behält seine eigene Prüfung von `DATABASE_URL` und
  seine eigenen Fehlermeldungen; `src/infrastructure/db/verbindung.ts`
  übernimmt dieselben Texte. Ändert sich eine Meldung, sind beide Stellen
  anzupassen.

## Aus P10 – API-Routen

### Offene Fachentscheidung

- **Oberfläche zum Erfassen von Beziehungen, Partnerschaften und
  Lebensereignissen.** Die API bietet dafür alle Anwendungsfälle aus P7 an,
  doch keines der Pakete P11 bis P13 sieht die Oberfläche dazu vor: P11 umfasst
  die Personenverwaltung, P12 und P13 die beiden Stammbaumansichten. Laut MVP
  werden Eltern-Kind-Beziehungen, Partnerschaften und Lebensereignisse
  erfasst, geändert und entfernt. Frage: In welchem Paket entsteht diese
  Oberfläche, etwa als Erweiterung von P11 (eine Person samt Eltern, Kindern
  und Partnerschaften bearbeiten) oder als eigenes Paket vor P12? Dafür braucht
  die Oberfläche voraussichtlich auch eine Abfrage der Beziehungen einer
  Person, die es als Anwendungsfall noch nicht gibt.

### Annahmen zur Bestätigung (technisch, für `docs/ARCHITECTURE.md`)

1. **Pfade und Methoden.** Ressourcen mit deutschen Namen unter `/api`:
   `personen`, `eltern-kind-beziehungen`, `partnerschaften` und
   `lebensereignisse`. Anlegen mit `POST` auf die Liste, Ändern mit `PATCH`
   als Teiländerung und Entfernen mit `DELETE` auf `…/{id}`; Archivieren und
   Wiederherstellen als `POST …/{id}/archivieren` bzw. `…/wiederherstellen`;
   die Personensuche mit `GET /api/personen?suche=…`. Die Bestätigung beim
   Entfernen einer Partnerschaft steht im JSON-Inhalt des `DELETE`
   (`bestaetigteLebensereignisIds`). Übersicht im README („API“).
2. **Antworten.** Der Inhalt ist das Ergebnis des Anwendungsfalls unverändert,
   `{ ok, wert }` bzw. `{ ok, fehler }`. Status 200, nach dem Anlegen 201; 400
   `ungueltige-eingabe`, 404 `nicht-gefunden`, 409 `verweise-bestehen` und
   `bestaetigung-erforderlich`, 422 `regel-verletzt`. Ein unerwarteter Fehler
   ergibt 500 mit dem neuen Code `unerwarteter-fehler` und einer verständlichen
   Meldung ohne Passwort; Einzelheiten stehen im Protokoll des Servers, das
   auch Angaben aus der Anfrage enthalten kann und lokal bleibt. Antworten
   tragen `Cache-Control: no-store`, weil sie Personendaten enthalten.
3. **Strenge an der Grenze.** Fehlendes oder ungültiges JSON und nicht
   vorgesehene Suchparameter ergeben `ungueltige-eingabe`; unbekannte Angaben
   im Inhalt lehnen wie bisher die Domain-Schemas ab. Eine Größengrenze für
   Anfragen gibt es nicht, solange die Anwendung nur über `localhost`
   erreichbar ist.
4. **Export-Route.** `GET /api/export` liefert die Sicherungsdatei selbst zum
   Herunterladen (Inhalt wie `npm run db:export`, Dateiname
   `stammbaum-JJJJ-MM-TT-HHMMSS.json`), nicht verpackt in `{ ok, wert }`; nur
   Fehler kommen im üblichen Format.
5. **Verbindung des Servers.** Ein Pool je Prozess mit bis zu fünf
   Verbindungen, geöffnet beim ersten Zugriff aus `DATABASE_URL` und im
   Entwicklungsmodus über das Neuladen von Modulen hinweg behalten. Bricht eine
   ruhende Verbindung ab, wird das protokolliert, und der Server läuft weiter.
   Die Befehle `db:seed`, `db:export` und `db:import` bleiben bei einer
   Verbindung.
