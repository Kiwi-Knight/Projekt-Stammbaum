# Architekturentscheidung für das MVP

## Kontext und Leitplanken

Das MVP ist eine lokale Anwendung für genau einen Benutzer. Es enthält keine
Benutzerkonten, Anmeldung, Rollen, Sitzungen, Freigaben oder öffentlichen
Profile. Eine spätere Mehrbenutzer- und Hosting-Variante ist ein
Architekturziel, aber kein gegenwärtiger Funktionsumfang.

Die Anwendung stellt denselben fachlichen Datenbestand in zwei gleichwertigen
Stammbaumansichten dar: einer klassischen und einer interaktiven Ansicht.
Personen, Eltern-Kind-Beziehungen, Partnerschaften und Lebensereignisse werden
zentral modelliert und persistiert. Keine Ansicht besitzt eine eigene
Beziehungslogik oder eine abweichende Datenhaltung.

## Technische Ausgangsbasis

- **Sprache und UI:** TypeScript und React
- **Webframework:** Next.js mit serverseitigen Routen für Datenzugriffe
- **Datenbank:** PostgreSQL, lokal über Docker Compose
- **Datenzugriff:** Drizzle ORM mit versionierten Migrationen
- **Validierung:** eine gemeinsame Schema-Schicht, zum Beispiel Zod
- **Stammbaumdarstellung:** eine eigene Darstellung ohne
  Diagramm-Bibliothek, für die klassische wie für die interaktive Ansicht
  (Abschnitt „Oberfläche“; entschieden am 29.11.2026)
- **Deployment:** Container und Umgebungsvariablen ohne
  anbieterabhängige Kern-APIs

PostgreSQL wird von Beginn an verwendet, damit Beziehungen, Transaktionen,
Migrationen und Backups unter produktionsnahen Bedingungen geprüft werden
können. Docker ist für die Entwicklung optional; die Anwendungsgrenzen bleiben
unabhängig davon gleich.

## Schichtengrenzen

1. **Domain**  
   Enthält die fachlichen Konzepte Person, Eltern-Kind-Beziehung,
   Partnerschaft und Lebensereignis sowie Validierung, Traversierung und
   Import-/Exportregeln. Sie importiert weder React noch Datenbankcode. Die
   verbindliche fachliche Beschreibung steht in docs/DOMAIN_MODEL.md.

2. **Application**  
   Orchestriert Anwendungsfälle wie Person anlegen, Beziehung ändern,
   Stammbaumausschnitt laden, archivieren sowie importieren oder exportieren.
   Sie verbindet Domain und Repositories und liefert beiden Ansichten dieselbe
   fachlich validierte Datengrundlage.

3. **Infrastructure**  
   Stellt PostgreSQL-Repositories, Migrationen, Dateispeicher und Konfiguration
   bereit. Sie implementiert die von der Application-Schicht benötigten
   Schnittstellen, ohne fachliche Regeln zu duplizieren.

4. **UI**  
   Umfasst Formulare, Suche, Navigation sowie die klassische und die
   interaktive Stammbaumansicht. Sie nutzt gemeinsame Anwendungsfälle und
   Daten, speichert keine eigene Baumstruktur und enthält keine eigenen Regeln
   für Verwandtschaft, Validierung oder Datenschutz. Anforderungen an beide
   Ansichten stehen in docs/UI_SPEC.md.

## Gemeinsame Datenbasis der Stammbaumansichten

Beide Ansichten laden denselben fachlich gültigen Personen- und
Beziehungsbestand über die Application-Schicht, und zwar die Sanduhr um eine
gewählte Person über denselben Anwendungsfall (`Stammbaumabfragen.sanduhr`,
`src/application/stammbaum.ts`; entschieden am 29.11.2026). Erst anschließend
wählen sie eine ansichtsspezifische Darstellung. Ein UI-spezifischer Zustand wie ein
ausgewählter Ausschnitt, eine Zoomstufe oder ein geöffnetes Detail darf keine
fachlichen Daten verändern.

Die Darstellung darf unvollständige historische Angaben oder noch nicht
abschließend festgelegte Beziehungstypen nicht in andere Fakten umdeuten. Sie
muss sich an die zentrale Domain-Validierung und die später festzulegenden
Datenschutzregeln halten.

## Datenschutz, Portabilität und spätere Erweiterung

- Angaben zu lebenden Personen sind auch bei lokaler Nutzung besonders
  schützenswert. Der Lebend-Status wird je Person erfasst; im MVP steuert er nur
  Anzeige und Warnungen. Eine Export-Maskierung (Datenschutz-Export) wird später
  zentral umgesetzt, nicht pro UI-Ansicht.
- Datenbankverbindung, Storage und spätere Hosting-Konfiguration stammen aus
  der Umgebung; gespeicherte Daten enthalten keine lokalen absoluten Pfade. Die
  Anwendung ist im MVP nur über `localhost` erreichbar.
- Migrationen sowie ein dokumentierter Backup-, Export- und Importpfad gehören
  zum Produkt. Im MVP gibt es ein Voll-Backup (ohne Maskierung); der Import
  erfolgt nur in eine leere Datenbank. Als Austauschformat dient ein eigenes,
  versioniertes JSON-Format mit stabilen IDs; Datenschutz-Export, Merge-Import
  und GEDCOM sind spätere Erweiterungen.
- **Sichern und Wiederherstellen im MVP** (entschieden am 28.11.2026): Den
  dokumentierten Weg bilden die Befehle `npm run db:export` und
  `npm run db:import`. Sie verbinden sich wie `npm run db:seed` über
  `DATABASE_URL` und nutzen dieselben Anwendungsfälle
  (`src/application/voll-backup.ts`), auf die später API und Oberfläche
  aufsetzen. Export und Import in der Oberfläche sind eine spätere Erweiterung
  (`docs/NACH_MVP.md`).
  - `db:export` schreibt ohne Angabe eines Ziels nach
    `sicherungen/stammbaum-JJJJ-MM-TT-HHMMSS.json` (Ortszeit); der Ordner
    steht in `.gitignore`, damit echte Personendaten nicht ins Repository
    gelangen. Ein anderer Zielpfad lässt sich angeben, im Projektordner aber
    nur unter `sicherungen/`: Ein Ziel an anderer Stelle im Projektordner
    lehnt der Befehl ab, damit keine Sicherung versehentlich ins Repository
    gelangt (entschieden am 28.11.2026). Eine vorhandene Datei wird nie
    überschrieben, und nach einem Fehler bleibt keine unvollständige Datei
    zurück. Geschrieben wird UTF-8-JSON mit zwei Leerzeichen Einrückung
    und abschließendem Zeilenumbruch, sodass derselbe Bestand dieselbe Datei
    ergibt. Danach weist der Befehl darauf hin, dass die Datei alle Angaben
    unmaskiert enthält, auch zu lebenden Personen, und wie die Datenbank zu
    schützen ist.
  - `db:import` verlangt den Pfad der Datei; ein BOM am Dateianfang wird
    ignoriert. Ungültiges JSON, jeder Mangel des Voll-Backups und eine
    nicht-leere Datenbank werden verständlich gemeldet; geschrieben wird dann
    nichts.
  - Beide enden bei einem Fehler mit Exit-Code 1 und geben das Passwort aus
    `DATABASE_URL` nie aus. Zur Wiederherstellung in einer frischen
    Installation wird wie im README eingerichtet und dann statt der
    Beispieldaten `npm run db:import -- <datei>` ausgeführt.
- Beispieldaten (`npm run db:seed`) sind erfunden und deterministisch und
  werden über die Anwendungsfälle angelegt. Wie der Import schreibt der
  Befehl nur in eine leere Datenbank, damit sich Beispieldaten nicht mit
  eigenen Angaben mischen. Ist der Beispielstammbaum bereits vollständig
  vorhanden, ändert ein weiterer Lauf nichts; enthält die Datenbank andere
  Daten oder ihn nur teilweise, wird nichts geschrieben und nichts ergänzt
  (entschieden am 28.11.2026).
- Medien werden hinter einer Storage-Schnittstelle gekapselt. Eine
  Medienverwaltung ist nicht Teil des MVP.
- Eine spätere Mehrbenutzerfähigkeit wird durch die Trennung von Domain, UI
  und Infrastruktur erleichtert. Identitäten, Rollen und
  Zugriffskontrollmechanismen werden im MVP nicht vorwegimplementiert.

## Datenhaltung

Diese technischen Festlegungen gelten für das Datenbankschema
(`src/infrastructure/db/schema.ts`) und seine Migrationen:

- **IDs:** Personen, Eltern-Kind-Beziehungen, Partnerschaften und
  Lebensereignisse tragen UUIDs in Kleinbuchstaben. Die Application-Schicht
  vergibt sie beim Anlegen, nicht die Datenbank; Export und Import übernehmen
  sie unverändert.
- **Standardwerte:** Die Datenbank setzt keine Standardwerte. Standardwerte und
  Vorbelegungen (z. B. Lebend-Kennzeichen `unbekannt`) setzt die Domain.
- **Teildatum:** Ein Teildatum wird als ein JSON-Wert (`jsonb`) in genau der
  Form des Domain-Werts gespeichert, nicht in getrennten Spalten für Präzision,
  Jahr, Monat und Tag. Die Präzision bleibt so erhalten, und ein späterer
  Qualifizierer (ca./vor/nach/zwischen) braucht keine Schemaänderung. Sortiert
  wird in der Domain.
- **Fachregeln:** Die Datenbank sichert Datentypen, Pflichtspalten sowie
  Primär- und Fremdschlüssel. Wertelisten, Selbstbezug, Zyklen und „zwei
  verschiedene Personen“ prüft ausschließlich die Domain; ein neuer Auswahlwert
  braucht so keine Migration. Deshalb wird nur über die Anwendungsfälle
  geschrieben, und die Repositories prüfen gelesene und zu schreibende
  Datensätze mit den Domain-Schemas. So gelangt kein ungültiger Wert in die
  Datenbank, an dem später jedes Lesen einer Liste scheitern würde.
- **Löschen:** Alle Verweise sind eingeschränkt (`ON DELETE RESTRICT`); die
  Datenbank löscht nie automatisch mit. Einen blockierten Löschversuch meldet
  sie mit SQLSTATE `23001`. Welche Verweise ein Löschen blockieren, ermittelt
  die Anwendung für das geführte Löschen selbst. Wo die Fachregeln ein
  gemeinsames Entfernen vorsehen (Partnerschaft samt Lebensereignissen nach
  Bestätigung), entfernt der Anwendungsfall die abhängigen Datensätze
  ausdrücklich und in einer Transaktion.
- **Partnerschaft:** Die beiden Personen stehen in den Spalten `person_1_id`
  und `person_2_id`; die Nummerierung hat keine fachliche Bedeutung.
- **Erfassungsreihenfolge:** Jede Tabelle hat die technische Spalte
  `laufnummer`. Beim Anlegen zieht das Repository den nächsten Wert aus der
  Sequenz `laufnummer_seq`; die Spalte hat keinen Standardwert, und
  Aktualisieren ändert sie nicht. Die Repositories liefern alle Listen nach ihr
  sortiert, die Domain behält diese Reihenfolge bei. Die Laufnummer gehört
  weder zu den Domain-Typen noch ins Austauschformat: Der Export schreibt jede
  Liste in dieser Reihenfolge, der Import legt die Einträge in dieser
  Reihenfolge an. Eine Sequenz statt „höchste Nummer + 1“, weil sie auch bei
  gleichzeitigem Anlegen eindeutige Werte liefert; ein Erfassungszeitpunkt
  schied aus, weil gleichzeitig angelegte Einträge dieselbe Zeit tragen können.
- **Repositories:** Die Application-Schicht definiert die Schnittstellen
  (`src/application/repositories.ts`), die Infrastructure setzt sie mit Drizzle
  um (`src/infrastructure/db/repositories.ts`), lauffähig mit node-postgres und
  PGlite. „Nicht gefunden“ ist ein Rückgabewert; verletzt ein Zugriff die
  Datenhaltung (ID schon vergeben, Verweis ins Leere, Löschen trotz Verweisen,
  ungültige Angaben oder ein ungültiger gespeicherter Datensatz), meldet das
  Repository einen `Speicherfehler` mit Code und verständlicher Meldung.
  `Repositories.transaktion` führt mehrere Zugriffe ganz oder gar nicht aus.
- **Zugriffe in einer Transaktion:** Innerhalb von `Repositories.transaktion`
  teilen sich alle Zugriffe eine Verbindung. Die Repositories reihen diese
  Zugriffe deshalb selbst ein; Anwendungsfälle dürfen auch in einer
  Transaktion parallel lesen (`Promise.all`) und bleiben dafür unverändert.
  Hintergrund: node-postgres reiht gleichzeitige Abfragen auf einer
  Verbindung bis `pg` 8 noch selbst ein, meldet das aber als veraltet und
  entfernt es mit `pg` 9. Entschieden am 28.11.2026 und als Nachtrag zu P5
  mit P9 umgesetzt (`docs/ROADMAP.md`).
- **Lesen vom selben Stand:** Mit der Option `nurLesend` führt
  `Repositories.transaktion` eine nur lesende Transaktion mit der
  Isolationsstufe „repeatable read“ aus: Alle Zugriffe sehen den Stand vom
  ersten Zugriff an, auch wenn zugleich anderswo gespeichert wird. So liest der
  Export eines Voll-Backups, damit die Sicherung keine Verweise ins Leere
  enthält und sich wieder importieren lässt. Ebenso liest der Anwendungsfall
  „Beziehungen einer Person“ seine Listen und Personen, damit jeder Verweis
  seine Person findet (entschieden am 29.11.2026). Der Anwendungsfall
  „Sanduhr“ liest so den ganzen Bestand und bildet die Sanduhr im
  Arbeitsspeicher; für den lokalen Bestand genügt das, ein gezieltes Laden
  sehr großer Bestände steht in `docs/NACH_MVP.md` (entschieden am
  29.11.2026). In einer bereits laufenden Transaktion bleibt es bei deren Art.
  Entschieden am 28.11.2026.
- **Personensuche:** Der Namensvergleich ist eine Domain-Regel (dieselbe
  Normalisierung wie beim Duplikatvergleich). Das Repository filtert deshalb im
  Speicher statt in SQL; für den lokalen Einzelbenutzer-Bestand genügt das.

## Anwendungsfälle

Diese technischen Festlegungen gelten für die Anwendungsfälle in
`src/application` (gemeinsame Bausteine in `src/application/anwendungsfall.ts`):

- **Ergebnisse statt Ausnahmen:** Anwendungsfälle nehmen Eingaben ungeprüft
  entgegen, prüfen sie mit den Domain-Schemas und liefern ein Ergebnis: den
  Wert oder einen erwartbaren Fehler mit Code und zusammenfassender Meldung.
  Die Codes sind `ungueltige-eingabe` (dazu eine Meldung je Angabe samt
  Feldpfad, z. B. `geburtsdatum.tag`), `nicht-gefunden`, `verweise-bestehen`
  (geführtes Löschen einer Person), `regel-verletzt` (die Verstöße der
  Domain-Validierung mit Code, Meldung und betroffenen Personen) und
  `bestaetigung-erforderlich`. Unerwartete Fehler, etwa eine nicht erreichbare
  Datenbank oder ein `Speicherfehler`, werden weitergereicht. So können die
  API-Routen die Ergebnisse direkt weitergeben und die Oberfläche Meldungen
  den Formularfeldern zuordnen.
- **Ändern als Teiländerung:** Eine Änderung übernimmt nur die angegebenen
  Angaben; was fehlt, bleibt unverändert. Geleert wird eine Angabe
  ausdrücklich mit `null` bzw. dem Teildatum `unbekannt`. Die beiden Personen
  einer Partnerschaft werden immer als Paar angegeben.
- **Warnungen im Ergebnis:** Anlegen und Ändern speichern und liefern die
  Warnungen zusammen mit dem gespeicherten Datensatz; eine leere Liste
  bedeutet: kein Hinweis.
- **Geführtes Löschen:** Ist das Löschen einer Person blockiert, nennt der
  Fehler die verweisenden Beziehungen, Partnerschaften und deren
  Lebensereignisse sowie die übrigen beteiligten Personen. Die Oberfläche kann
  die Verweise so ohne weitere Abfragen verständlich anzeigen.
- **Bestätigtes Entfernen einer Partnerschaft:** Die Bestätigung ist die Liste
  der IDs der Lebensereignisse, die mitentfernt werden dürfen. Sie muss genau
  den aktuell erfassten Ereignissen der Partnerschaft entsprechen; sonst kommt
  `bestaetigung-erforderlich` mit dem aktuellen Stand, und es wird nichts
  entfernt. Abgleich und Entfernen laufen in einer Transaktion.
- **Kreis in der Abstammung:** Der Verstoß nennt die bestehende Linie als
  Personen-IDs in Abstammungsfolge (`personIds`); die Oberfläche setzt die
  Anzeigenamen ein.
- **Prüfen und Speichern:** Beim Anlegen und Ändern wird ohne Transaktion
  geprüft und gespeichert. Wird eine beteiligte Person genau dazwischen
  gelöscht, meldet die Datenbank das als `Speicherfehler` (`verweis-fehlt`),
  der weitergereicht wird. Für den lokalen Einzelbenutzer genügt das.

## API-Routen

Diese technischen Festlegungen gelten für die serverseitigen Routen unter
`src/app/api` (entschieden am 28.11.2026). Die Übersicht der Routen steht im
README, Abschnitt „API“.

- **Aufbau:** Die Routen sind testbare Funktionen (`erstelleApi` in
  `src/app/api/_api/api.ts`); die Dateien `route.ts` verbinden sie nur mit dem
  Datenbankzugang des Servers. Jede Route ruft genau einen Anwendungsfall auf
  und liest nur Pfad, Suchparameter und JSON-Inhalt; Prüfung und Fachregeln
  bleiben in Application und Domain. Die Tests verbinden die Routen mit
  PGlite, nie mit `DATABASE_URL`.
- **Pfade und Methoden:** Ressourcen mit deutschen Namen unter `/api`:
  `personen`, `eltern-kind-beziehungen`, `partnerschaften` und
  `lebensereignisse`. Anlegen mit `POST` auf die Liste, Ändern mit `PATCH` als
  Teiländerung, Entfernen mit `DELETE` auf `…/{id}`; Archivieren und
  Wiederherstellen als `POST …/{id}/archivieren` bzw. `…/wiederherstellen`;
  die Personensuche mit `GET /api/personen?suche=…`. Die Beziehungen einer
  Person liefert `GET /api/personen/{id}/beziehungen` als Unterressource der
  Person; eine nicht erfasste Person ergibt `nicht-gefunden` statt leerer
  Listen (entschieden am 29.11.2026). Ebenso liefert
  `GET /api/personen/{id}/sanduhr` die Sanduhr um eine Person für beide
  Stammbaumansichten (entschieden am 29.11.2026). Die Bestätigung beim
  Entfernen einer Partnerschaft steht im JSON-Inhalt des `DELETE`
  (`bestaetigteLebensereignisIds`).
- **Antworten:** Der Inhalt ist das Ergebnis des Anwendungsfalls unverändert,
  `{ "ok": true, "wert": … }` bzw. `{ "ok": false, "fehler": … }`. Status 200,
  nach dem Anlegen 201; 400 `ungueltige-eingabe`, 404 `nicht-gefunden`, 409
  `verweise-bestehen`, `bestaetigung-erforderlich` und `archiviert` (Sanduhr
  um eine archivierte Person, entschieden am 29.11.2026), 422
  `regel-verletzt`.
  Ein unerwarteter Fehler ergibt 500 mit dem Code `unerwarteter-fehler` und
  einer verständlichen Meldung ohne Passwort; Einzelheiten stehen im Protokoll
  des Servers, das Angaben aus der Anfrage enthalten kann und lokal bleibt.
  Antworten tragen `Cache-Control: no-store`, weil sie Personendaten
  enthalten.
- **Strenge an der Grenze:** Fehlendes oder ungültiges JSON und nicht
  vorgesehene Suchparameter ergeben `ungueltige-eingabe`; unbekannte Angaben
  im Inhalt lehnen die Domain-Schemas ab. Eine Größengrenze für Anfragen gibt
  es im MVP nicht, weil die Anwendung nur über `localhost` erreichbar ist
  (`docs/NACH_MVP.md`, „Mehrbenutzerbetrieb und Erreichbarkeit im Netz“).
- **Export:** `GET /api/export` liefert die Sicherungsdatei selbst zum
  Herunterladen, mit demselben Inhalt wie `npm run db:export` und dem
  Dateinamen `stammbaum-JJJJ-MM-TT-HHMMSS.json`; nur Fehler kommen im üblichen
  Format. Einen Import über die API gibt es im MVP nicht.
- **Verbindung des Servers:** ein Pool je Prozess mit bis zu fünf
  Verbindungen (`src/infrastructure/db/serverzugang.ts`), geöffnet beim ersten
  Zugriff aus `DATABASE_URL` und im Entwicklungsmodus über das Neuladen von
  Modulen hinweg behalten. Bricht eine ruhende Verbindung ab, wird das
  protokolliert, und der Server läuft weiter. Die Befehle `db:seed`,
  `db:export` und `db:import` arbeiten mit einer Verbindung.

## Oberfläche

Diese technischen Festlegungen gelten für die Seiten unter `src/app`
(entschieden am 29.11.2026):

- **Nur über die API:** Seiten und Komponenten lesen und schreiben Daten
  ausschließlich über die API-Routen (`src/app/_ui/api-client.ts`), nie über
  Anwendungsfälle oder Repositories direkt. So bleibt die API der einzige
  Zugang zu den Daten, an dem später auch Anmeldung und Zugriffsrechte
  ansetzen. Domain-Funktionen ohne Datenzugriff (Anzeigename, Lesen und
  Formatieren von Teildaten, Wertelisten) nutzt die Oberfläche unverändert,
  statt sie nachzubauen. Gemeinsame Bausteine liegen in `src/app/_ui`, die
  eines Bereichs in `src/app/<bereich>/_ui`; Ordner, deren Name mit `_`
  beginnt, liefert Next.js nicht als Seiten aus.
- **Ändern als Teiländerung:** Ein Formular sendet beim Ändern nur die
  geänderten Angaben; ohne Änderung sendet es nichts und meldet „Es wurde
  nichts geändert.“. Unberührte Angaben gehen so nicht erneut durch Eingabe
  und Prüfung.
- **Meldungen an ihren Feldern:** Meldungen der API zu ungültigen Angaben
  ordnet `src/app/_ui/formularfehler.ts` über den Feldpfad den Feldern zu,
  für alle Formulare gleich; übrige Fehler erscheinen als Meldung für das
  ganze Formular (entschieden am 29.11.2026).
- **Zustand in Adresse und Arbeitsspeicher:** Der Suchbegriff steht in der
  Adresse (`/personen?suche=…`), damit der Weg zurück zu denselben Treffern
  führt; er landet damit im Verlauf des lokalen Browsers. Rückmeldungen über
  einen Seitenwechsel hinweg („… ist angelegt.“ samt Warnungen) liegen nur im
  Arbeitsspeicher der Seite, nie in der Adresse, in Cookies oder im Speicher
  des Browsers. Ebenso liegt der Ausschnitt der interaktiven Ansicht (Zoom,
  Lage, gewählte Box) nur im Arbeitsspeicher (entschieden am 29.11.2026).
- **Eingaben erst nach der Hydrierung:** Formulare sind gesperrt, bis die
  Seite im Browser bereit ist. Vorher Getipptes übernähme React nicht, es
  ginge still verloren.
- **Stammbaum ohne Messen:** Die klassische Ansicht berechnet die Lage aller
  Boxen und Linien in einer reinen Funktion
  (`src/app/stammbaum/_ui/anordnung.ts`) in festen Maßen (rem): Boxen sind
  Schaltflächen in HTML, Linien SVG in denselben Einheiten. So lässt sich die
  Anordnung ohne Browser testen, und es braucht weder eine
  Diagrammbibliothek noch eine neue Abhängigkeit; die interaktive Ansicht
  übernimmt die Anordnung unverändert (entschieden am 29.11.2026).
- **Interaktive Ansicht als Eigenlösung:** Sie legt die Zeichnung der
  klassischen Ansicht auf eine Ebene, die ein CSS-Transform verschiebt und
  vergrößert; das Fenster selbst rollt nicht. Die Rechnung für Zoomen,
  Verschieben, Zentrieren, Einpassen und Begrenzen ist eine reine Funktion
  (`src/app/stammbaum/_ui/ausschnitt.ts`) und ohne Browser getestet; die
  Komponente misst nur die Größe des Fensters und die Pixel je rem. Das
  Mausrad fängt ein nicht passiver Listener ab, damit die Seite nicht
  mitrollt. Eine Diagramm- oder Gestenbibliothek und eine neue Abhängigkeit
  braucht es nicht (entschieden am 29.11.2026).
- **Prüfung:** Komponenten werden als HTML über `react-dom/server` getestet,
  der API-Zugriff der Oberfläche gegen die echten Routen und PGlite. Der
  Durchstich im Browser bleibt eine Prüfung außerhalb der Testsuite; eine
  Abhängigkeit für automatisierte Browser-Tests gibt es im MVP nicht
  (`docs/NACH_MVP.md`).

## Qualitäts- und Entscheidungsstrategie

- Änderungen bearbeiten jeweils einen klar abgegrenzten Anwendungsfall.
- Jede Aufgabe benennt betroffene Dateien, Akzeptanzkriterien und eine passende
  Prüfung.
- Domain- und Repository-Logik werden vor der UI geprüft.
- Migrations- und Repository-Tests laufen gegen PGlite (PostgreSQL als
  WebAssembly im Arbeitsspeicher): ohne Docker und Zugangsdaten,
  deterministisch, und ohne echte Daten berühren zu können. Tests verwenden nie
  `DATABASE_URL`. Dass die Repositories auch eine Verbindung über node-postgres
  annehmen, prüft die Typprüfung.
- Die Tests der Anwendungsfälle liegen in `tests/` und laufen mit den echten
  Repositories gegen PGlite (`tests/testdatenbank.ts`), nicht gegen
  nachgebaute Repositories im Speicher. Neben dem Code liegen sie nicht, weil
  die Application-Schicht die Infrastructure nicht importieren darf.
- Technische Entscheidungen stehen in dieser Datei; fachliche Regeln und
  offene Fachentscheidungen stehen im Domänenmodell.
- Nach jedem Meilenstein werden Status, offene Entscheidungen und das nächste
  kleinste Arbeitspaket festgehalten.

## Bewusst offene Architekturfragen

- Die spätere technische Ausgestaltung von Authentifizierung und
  Autorisierung, falls Mehrbenutzerbetrieb erforderlich wird.
- Ein späterer GEDCOM-Export zusätzlich zum versionierten JSON-Format.
- Die genaue Storage-Strategie für Medien, falls diese später in den Umfang
  aufgenommen werden.

Diese Punkte dürfen die Schichtengrenzen nicht unterlaufen, werden aber erst
bei bestätigtem Bedarf entschieden. Technische Hinweise für die Zeit nach dem
MVP sammelt docs/NACH_MVP.md.
