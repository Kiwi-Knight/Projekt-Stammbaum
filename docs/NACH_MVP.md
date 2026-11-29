# Nach dem MVP

## Zweck

Diese Datei sammelt Punkte für die Zeit nach dem MVP: Festlegungen, die bewusst
nur für das MVP gelten und später überprüft oder erweitert werden können, und
Hinweise, die bei der Weiterentwicklung beachtet werden sollten. Sie entstand
aus der Konsolidierung der offenen Punkte am 14.11.2026.

Nichts in dieser Datei ist eine beschlossene Anforderung. Ein Punkt wird erst
nach Entscheidung des Benutzers in die Fachdokumente übernommen und dann hier
entfernt. Was dauerhaft gilt, steht in `docs/DOMAIN_MODEL.md`, `docs/MVP.md`,
`docs/UI_SPEC.md` und `docs/ARCHITECTURE.md` und wird hier nicht wiederholt.

Allgemein gilt: Eine Regel später zu **lockern** ist unkritisch, weil alle
bisher gültigen Daten gültig bleiben. Eine Regel später zu **verschärfen**
verlangt dagegen, vorhandene Daten zu prüfen und gegebenenfalls zu bereinigen.
Ändert sich das gespeicherte Format, braucht es eine Migration und eine neue
Version des Austauschformats.

## MVP-Festlegungen mit vorgesehener Überprüfung

Jeder Punkt nennt den Stand im MVP, eine mögliche spätere Fassung und was dabei
zu beachten ist.

### Datumsangaben

- **Jahreszahlen ohne führende Null**
  - MVP: Jahre werden immer vierstellig eingegeben und angezeigt („0850“).
  - Später: Anzeige „850“ und Eingabe kürzerer Jahreszahlen.
  - Beachten: Anzeige und Eingabe müssen zueinander passen. Eine Eingabe wie
    „20“ darf nicht unbemerkt als Jahr 20 statt 1920 gespeichert werden, zum
    Beispiel indem nur drei- und vierstellige Jahre ab dem Jahr 100 erlaubt
    sind. Das gespeicherte Format ändert sich dadurch nicht.
- **Weitere Eingabeformate**
  - MVP: „12.06.1920“, „06.1920“, „1920“, „12. Juni 1920“, „Juni 1920“ und
    „unbekannt“.
  - Später: ISO-Schreibweise („1920-06-12“, „1920-06“), abgekürzte Monatsnamen
    („Jan.“, „Sept.“) und „Jänner“.
  - Beachten: Nur die Eingabe wird erweitert; die Anzeige bleibt einheitlich.
- **Andere Kalender**
  - MVP: Tagesdaten werden gregorianisch geprüft. Julianische Tage, die es
    gregorianisch nicht gibt (z. B. 29.02.1700), werden nur mit Monat oder Jahr
    erfasst.
  - Später: ein Kalenderkennzeichen je Datum, mit Umrechnung.
  - Beachten: additiv zum Teildatum wie die Qualifizierer ca./vor/nach/zwischen;
    Vergleich und Sortierung müssen dann umrechnen.
- **Tag und Monat ohne Jahr**
  - MVP: nicht darstellbar, zum Beispiel ein bekannter Geburtstag bei
    unbekanntem Jahr.
  - Später: eine zusätzliche Präzisionsstufe.
  - Beachten: Sortierung und Überlappungsprüfung brauchen dafür eigene Regeln.
- **Plausibilitätsprüfungen**
  - MVP: keine, auch nicht für Daten in der Zukunft.
  - Später: Warnungen etwa bei Daten in der Zukunft, Tod vor Geburt, einem
    Kind, das vor seinem Elternteil geboren ist, oder Lebend-Status `ja` bei
    sehr hohem Alter.
  - Beachten: Gehört zum offenen Thema „Erweiterte Validierung“ im
    DOMAIN_MODEL. Wegen unscharfer Daten eher warnen als blockieren. Die
    Prüfung braucht das heutige Datum als Eingabe, damit sie testbar bleibt.

### Beziehungen

- **Zyklen über soziale Elternschaft**
  - MVP: Zyklen werden über alle Beziehungstypen abgelehnt.
  - Später: `sozial` aus der Zyklusprüfung ausnehmen, damit über Kreuz erfasste
    Stiefelternschaft abbildbar wird, etwa wenn ein Vater die Tochter und sein
    Sohn die Mutter heiratet.
  - Beachten: Lockerung ohne Datenbereinigung. Beide Ansichten müssen dann
    Kreise darstellen können; sie sollten jede Person ohnehin nur einmal
    durchlaufen. Gehört zum offenen Thema „Feinere Elternschaft“.
- **Doppelte Elternbeziehung gleichen Typs**
  - MVP: wird abgelehnt.
  - Später: zulassen, sobald Beziehungen Zeiträume oder Quellen tragen, etwa
    für zwei getrennte Pflegeverhältnisse.
  - Beachten: Lockerung ohne Datenbereinigung.
- **Neue Person beim Verknüpfen anlegen**
  - MVP: Die andere Person einer Beziehung oder Partnerschaft wird unter den
    erfassten Personen gewählt; eine neue entsteht vorher unter „Neue
    Person“.
  - Später: im Beziehungsformular eine neue Person anlegen und sofort
    verknüpfen, etwa „Vater hinzufügen“ mit Vor- und Nachname.
  - Beachten: Anlegen und Verknüpfen gehören dann in einen Anwendungsfall mit
    einer Transaktion, damit bei einer blockierenden Regel keine verwaiste
    Person zurückbleibt. Die Warnungen beider Schritte (mögliches Duplikat,
    archivierte Person) erscheinen gemeinsam. Rein additiv, ohne neue
    gespeicherte Angaben.

### Warnungen und Duplikate

- **Warnungen quittieren**
  - MVP: Eine Warnung lässt sich nicht wegklicken und erscheint bei jeder
    Prüfung erneut.
  - Später: einzelne Warnungen bestätigen, etwa „kein Duplikat“ für ein
    bestimmtes Personenpaar.
  - Beachten: Das ist eine neue gespeicherte Angabe; Export und Import müssen
    sie aufnehmen.
- **Duplikat-Warnung bei nur einem unbekannten Geburtsdatum**
  - MVP: Bei unbekanntem Geburtsdatum wird nur gewarnt, wenn es bei beiden
    Personen fehlt.
  - Später: auch warnen, wenn es nur bei einer fehlt.
  - Beachten: Erst sinnvoll, wenn sich Warnungen quittieren lassen; sonst
    melden sich gleichnamige Verwandte dauerhaft.
- **Namensvergleich nach Klang**
  - MVP: Als gleich gelten nur Schreibvarianten (ä/ae, ß/ss, Akzente,
    Bindestriche).
  - Später: ein phonetischer Vergleich, etwa die Kölner Phonetik (Meier =
    Meyer = Maier).
  - Beachten: deutlich mehr Fehlalarme; sinnvoll zusammen mit den
    Namensvarianten aus dem DOMAIN_MODEL. Die Personensuche nutzt denselben
    Namensvergleich und wäre mitbetroffen.
- **Prüfung vor dem Speichern**
  - MVP: Anlegen und Ändern speichern immer und melden die Warnungen danach;
    ein versehentliches Duplikat wird anschließend gelöscht oder archiviert.
  - Später: eine Prüfung ohne Speichern, etwa ein Duplikat-Hinweis schon
    während der Eingabe, mit der Rückfrage „trotzdem speichern?“.
  - Beachten: dieselben Domain-Funktionen verwenden, keine zweite Regel; die
    Ergänzung ist additiv.
- **Mehrere Heiraten oder Scheidungen in einer Partnerschaft**
  - MVP: kein Hinweis; zwei Heiraten können standesamtliche und kirchliche
    Trauung sein. Eine Wiederheirat desselben Paares ist eine neue
    Partnerschaft.
  - Später: eine Warnung, wenn eine Heirat sicher nach einer Scheidung
    derselben Partnerschaft liegt; bei unbekannter oder überlappender
    Reihenfolge kein Hinweis.
  - Beachten: braucht den Teildatum-Vergleich; nur eine Warnung, keine
    Datenbereinigung.
- **Warnungen für den ganzen Bestand**
  - MVP: Warnungen erscheinen beim Anlegen und Ändern; der Import eines
    Voll-Backups meldet keine.
  - Später: ein Prüfbericht über den ganzen Bestand, etwa nach einem Import
    oder als Liste möglicher Duplikate.
  - Beachten: dieselben Domain-Funktionen wie beim Erfassen, keine zweite
    Regel; rein additiv, ohne neue gespeicherte Angaben.

### Personen

- **Archivierungszeitpunkt**
  - MVP: „archiviert“ ist eine Ja/Nein-Angabe.
  - Später: zusätzlich der Zeitpunkt der Archivierung, etwa für eine Liste
    „zuletzt archiviert“.
  - Beachten: neue Spalte mit Migration; Export und Import müssen den Wert
    aufnehmen.
- **Wiederholtes Archivieren**
  - MVP: Eine bereits archivierte Person erneut zu archivieren ist kein Fehler
    und ändert nichts; ebenso das Wiederherstellen einer nicht archivierten.
  - Später: eine Fehlermeldung „Die Person ist bereits archiviert“ bzw.
    „… ist nicht archiviert“.
  - Beachten: API und Oberfläche müssen den neuen Fehler behandeln; die Daten
    bleiben unberührt.

### Suche

- **Weitere durchsuchte Angaben**
  - MVP: Die Suche durchsucht nur Vor-, Nach- und Geburtsname.
  - Später: auch Orte, Beruf oder Notizen, etwa „alle aus Musterstadt“.
  - Beachten: Namen, die zugleich Orte oder Berufe sind, liefern dann mehr
    Zufallstreffer; getrennte Suchfelder (Name, Ort) halten das übersichtlich.
- **Alphabetische Sortierung**
  - MVP: Suchtreffer und Listen stehen in Erfassungsreihenfolge.
  - Später: nach Nachname, ersatzweise Geburtsname, dann Vorname; bei
    Gleichstand in Erfassungsreihenfolge. Verglichen wird normalisiert wie bei
    der Suche („Müller“ = „Mueller“), Personen ohne Namen stehen am Ende.
  - Beachten: muss zum Anzeigenamen passen (`docs/UI_SPEC.md`); dann
    festlegen, wo Personen ohne Vor- oder Nachnamen einsortiert werden.
    Sortiert wird in der Domain.

### Sichern und Wiederherstellen

- **Export und Import in der Oberfläche**
  - MVP: Sichern und Wiederherstellen laufen über die Befehle
    `npm run db:export` und `npm run db:import`; P10 bietet zusätzlich eine
    Export-Route.
  - Später: Schaltflächen zum Herunterladen eines Voll-Backups und zum
    Wiederherstellen aus einer hochgeladenen Datei.
  - Beachten: dieselben Anwendungsfälle wie die Befehle, keine zweite
    Prüfung; die Mängel mit Fundstelle als Liste anzeigen und die Größe
    hochgeladener Dateien begrenzen. Vor dem Herunterladen darauf hinweisen,
    dass die Datei alle Angaben unmaskiert enthält, auch zu lebenden Personen.
    Wiederhergestellt wird weiterhin nur in eine leere Datenbank.
- **Angaben über das Voll-Backup selbst**
  - MVP: Die Datei enthält nur `schemaVersion` und die vier Listen; Datum und
    Uhrzeit stehen im vorgegebenen Dateinamen.
  - Später: Erstellungszeitpunkt, Anwendungsversion und eine Kennzeichnung der
    Exportart, spätestens mit dem Datenschutz-Export („reduziert“).
  - Beachten: Das braucht eine neue Formatversion; Dateien der Version 1
    bleiben importierbar und gelten als Voll-Backup. Kommen Medien hinzu,
    gehören auch die Dateien in die Sicherung, etwa als ZIP neben dem JSON.

### Prüfung der Oberfläche

- **Automatisierte Browser-Tests**
  - MVP: Komponenten werden als HTML über `react-dom/server` geprüft, der
    API-Zugriff der Oberfläche gegen die echten Routen und PGlite. Den
    Durchstich im Browser führt jedes Paket einmal außerhalb der Testsuite
    aus.
  - Später: automatisierte Browser-Tests der wichtigsten Abläufe, etwa mit
    Playwright, spätestens wenn Bedienung wie Zoomen und Verschieben sich
    ohne Browser nicht mehr prüfen lässt. Erster Kandidat ist die interaktive
    Ansicht (P13): Ihre Rechnung ist ohne Browser getestet, die Verdrahtung
    von Ziehen, Mausrad, Gesten und Tastatur nur im Durchstich, und zwar mit
    Chrome; dabei auch Edge, Firefox und gegebenenfalls Safari prüfen.
  - Beachten: neue Abhängigkeit samt Browser-Download; die Tests brauchen
    eine eigene, danach gelöschte Datenbank und dürfen nie `DATABASE_URL`
    der eigenen Daten verwenden. Rein additiv, die Oberfläche bleibt
    unverändert.

### Ansichten

- **Zeitstrahl je Person** (gewünscht am 28.11.2026)
  - MVP: kein Zeitstrahl; die Angaben einer Person stehen im Detailpanel.
  - Später: ein Zeitstrahl je Person, der ihre Lebensdaten in zeitlicher
    Folge zeigt: Geburt und Tod, Heirat, Scheidung und Trennung, auch bei
    mehreren Partnerschaften, die Geburt ihrer Kinder und weitere Angaben.
  - Beachten: Die Angaben liegen schon im Modell vor (Personenfelder,
    Lebensereignisse der Partnerschaften, Eltern-Kind-Beziehungen); neue
    gespeicherte Angaben oder eine Migration braucht es dafür nicht. Welche
    Einträge der Zeitstrahl zeigt und wie er sie ordnet, legt wie bei den
    Stammbaumansichten die Domain fest, nicht die Oberfläche. Unscharfe Daten
    dürfen keine Genauigkeit vortäuschen: „1920“ ist ein Zeitraum, kein
    Zeitpunkt. Geordnet wird nach dem frühestmöglichen Zeitpunkt; undatierte
    Einträge stehen gesondert, ohne eine Abfolge zu behaupten (DOMAIN_MODEL,
    „Sortierung gemischter Präzision“).
  - Offen bei der Umsetzung: welche Kinder erscheinen, je nach Typ der
    Eltern-Kind-Beziehung; weil eine Beziehung im MVP kein eigenes Datum
    trägt, erschiene eine Adoption mit dem Geburtsdatum des Kindes. Außerdem,
    ob weitere Einträge dazugehören, etwa der Tod von Partnern oder Kindern
    oder die Geburt von Enkeln, und wie archivierte Personen erscheinen.
    Spätere Ereignistypen und Angaben mit Zeitraum (Wohnorte, Berufe) sollten
    sich einreihen lassen.
- **Weitere Verwandte in der Sanduhr** (aus P12, 29.11.2026)
  - MVP: Partner und Geschwister nur der gewählten Person. Partner von
    Nachkommen fehlen, solange sie nicht selbst Nachkommen sind; in der
    Sanduhr um Hans steht Tim deshalb ohne seine Mutter Sabine. Seitenlinien
    wie Onkel, Tanten, Neffen und Nichten fehlen ebenso. Die Sanduhr um eine
    andere Person zeigt deren Partner und Geschwister.
  - Später: die Partner der Nachkommen neben diese stellen, ohne deren eigene
    Vorfahren; auf Wunsch weitere Seitenlinien.
  - Beachten: additiv in der Domain (`bildeSanduhr`) und in der Anordnung;
    Datenmodell und Austauschformat bleiben unverändert, und beide Ansichten
    folgen derselben Regel (DOMAIN_MODEL, „Gemeinsame Datenbasis und
    Darstellung“).
- **Einstieg aus der Hauptnavigation** (aus P12, 29.11.2026)
  - MVP: Die Stammbaumansichten öffnen sich über „Im Stammbaum zeigen“ auf der
    Seite einer Person, die interaktive über den Wechsel in der klassischen
    Ansicht (aus P13).
  - Später: ein Eintrag „Stammbaum“ in der Hauptnavigation mit einer
    Personenwahl.
  - Beachten: Die gewählte Person steht in der Adresse (`/stammbaum/{id}`,
    interaktiv `/stammbaum/{id}/interaktiv`).
    Eine „zuletzt gewählte Person“ dürfte nach `docs/ARCHITECTURE.md`
    („Zustand in Adresse und Arbeitsspeicher“) nicht im Speicher des Browsers
    liegen.
- **Linien, die Boxen ausweichen** (aus P12, 29.11.2026)
  - MVP: Linien verlaufen als einfache Bögen. Steht eine Person auf zwei Wegen
    verschieden weit von der gewählten Person entfernt, kann eine Linie über
    mehr als eine Generation führen und dabei Boxen kreuzen; im
    Beispielstammbaum kommt das nicht vor.
  - Später: solche Linien um die Boxen herumführen oder anders kennzeichnen.
  - Beachten: reine Darstellung in der Anordnung
    (`src/app/stammbaum/_ui/anordnung.ts`); die Sanduhr selbst bleibt gleich.
- **Übersicht großer Sanduhren** (aus P13, 29.11.2026)
  - MVP: Die interaktive Ansicht zoomt von 20 bis 200 %; „Ganzen Baum zeigen“
    geht nicht unter 20 %. Bei 1280 Pixel Fensterbreite passen so etwa
    22 Boxen nebeneinander. Breitere Sanduhren, etwa mit fünf vollständig
    erfassten Vorfahrengenerationen (32 Personen in einer Zeile), zeigt sie
    nicht ganz auf einmal; den Rest erreicht man durch Verschieben.
  - Später: beim Einpassen auch unter 20 % gehen oder eine Übersichtskarte
    mit dem sichtbaren Ausschnitt zeigen.
  - Beachten: reine Darstellung im Ausschnitt
    (`src/app/stammbaum/_ui/ausschnitt.ts`); Sanduhr, Anordnung und Daten
    bleiben gleich. Siehe auch „Sanduhr gezielt laden“.
- **Vollbild für die interaktive Ansicht** (aus P13, 29.11.2026)
  - MVP: Das Fenster hat eine feste Höhe unter Überschrift, Hinweis und
    Legende. Bei 1280 × 900 Pixeln reicht es über den unteren Rand hinaus;
    gerollt wird die Seite außerhalb des Fensters.
  - Später: ein Knopf „Vollbild“, der Fenster, Werkzeuge und Detailpanel über
    den ganzen Bildschirm legt.
  - Beachten: reine Darstellung; Verlassen mit Esc, Fokus und Tastatur wie
    bisher, der Ausschnitt bleibt dabei erhalten.

## Hinweise für die Weiterentwicklung

- **Fremddaten großzügiger lesen.** Der Import des eigenen Backups bleibt
  streng: IDs müssen kleingeschriebene UUIDs sein, und jedes Feld muss
  vorhanden sein. Kommen Fremdformate hinzu (GEDCOM, Merge-Import), kann deren
  Import IDs in Großbuchstaben umwandeln und fehlende Felder ergänzen. Diese
  Toleranz gehört an die Grenze des Fremdformats, nicht in das eigene Format.
- **Mehrsprachige Oberfläche.** Die gespeicherten Auswahlwerte sind deutsche
  Wörter (`Ehe`, `Heirat`, `unbekannt` …) und dienen im MVP zugleich als
  Anzeigetext. Für eine andere Sprache bekommen sie eigene Beschriftungen; die
  gespeicherten Werte werden nicht umbenannt, sonst braucht es eine Migration
  und eine neue Version des Austauschformats.
- **Sicherungen in der Datenbank.** Im MVP prüft nur die Domain fachliche
  Regeln. Schreiben später mehrere Wege in die Datenbank (Mehrbenutzerbetrieb,
  externe Werkzeuge), können Datenbankprüfungen für „kein Selbstbezug“ und
  „zwei verschiedene Personen“ als Sicherheitsnetz dazukommen. Die Domain
  bleibt maßgeblich; Wertelisten in der Datenbank würden jeden neuen Wert zur
  Migration machen.
- **Abfragen nach Datum in SQL.** Das Teildatum liegt als JSON-Wert vor und
  wird in der Domain sortiert. Sollen Berichte oder Suchen direkt in der
  Datenbank nach Datum filtern, eignen sich berechnete Spalten oder Indizes auf
  dem JSON-Wert; das Speicherformat muss dafür nicht umgebaut werden.
- **Personensuche in der Datenbank.** Im MVP filtert die Suche im Speicher,
  weil der Namensvergleich eine Domain-Regel ist. Werden Bestände sehr groß
  oder greifen mehrere Benutzer zu, kann eine gespeicherte, normalisierte
  Namensspalte die Suche in die Datenbank verlagern. Sie muss beim Schreiben
  aus derselben Domain-Funktion entstehen, damit Suche und Duplikatvergleich
  gleich bleiben. Dann sollten auch die Personenliste und die Personenauswahl
  der Beziehungsformulare ohne Suchbegriff nicht mehr alle Personen auf
  einmal laden, sondern seitenweise.
- **Sanduhr gezielt laden.** Im MVP liest der Anwendungsfall „Sanduhr“ den
  ganzen Bestand und bildet die Sanduhr im Arbeitsspeicher. Werden Bestände
  sehr groß, kann er nur die nötigen Verwandten laden, etwa mit rekursiven
  Abfragen in SQL. Welche Personen dazugehören, entscheidet weiter die Domain
  (`bildeSanduhr`) aus dem geladenen Ausschnitt.
- **Spreizen in Safari.** Die interaktive Ansicht erkennt das Spreizen auf
  dem Touchpad, wo der Browser es als Strg mit Mausrad meldet (Chrome, Edge,
  Firefox). Safari meldet es als eigene Gesten-Ereignisse; soll die
  Anwendung in Safari laufen, etwa nach einem Betrieb im Netz, sind sie zu
  ergänzen. Bis dahin zoomen dort die Knöpfe, Strg mit Mausrad sowie Plus und
  Minus.
- **Prüfen und Speichern in einer Transaktion.** Im MVP prüfen Anlegen und
  Ändern ohne Transaktion; eine genau dazwischen gelöschte Person meldet die
  Datenbank als Speicherfehler. Greifen mehrere Benutzer gleichzeitig zu,
  sollten Prüfen und Speichern gemeinsam in einer Transaktion laufen, sonst
  können etwa zwei gleichzeitige Änderungen zusammen einen Kreis in der
  Abstammung schließen.
- **Import bei gleichzeitigem Zugriff.** Der Import prüft in seiner
  Transaktion, ob die Datenbank leer ist, und schreibt dann. Speichert
  zugleich eine andere Verbindung, bleibt deren Eintrag neben dem Import
  stehen; ein gleichzeitiger zweiter Import derselben Datei scheitert an den
  bereits vergebenen IDs. Im lokalen Einzelbetrieb genügt das; im
  Mehrbenutzerbetrieb sollte der Import die Tabellen für seine Dauer sperren.
- **Mehrbenutzerbetrieb und Erreichbarkeit im Netz.** Bevor die Anwendung über
  `localhost` hinaus erreichbar wird, müssen Anmeldung und Zugriffsrechte
  stehen (siehe `docs/ARCHITECTURE.md`, „Bewusst offene Architekturfragen“).
  Die zufällig vergebenen UUIDs erleichtern ein späteres Zusammenführen von
  Beständen. Die API-Routen brauchen dann zudem eine Größengrenze für
  Anfragen, und das Serverprotokoll darf bei unerwarteten Fehlern keine
  Angaben aus Anfragen mehr enthalten (`docs/ARCHITECTURE.md`, „API-Routen“).
  Suchbegriffe stehen in der Adresse (`/personen?suche=…`,
  `GET /api/personen?suche=…`) und damit auch in Zugriffsprotokollen eines
  vorgeschalteten Servers; solche Protokolle sollten Suchparameter dann
  weglassen.

## Bereits dokumentierte spätere Erweiterungen

Diese Themen stehen bereits in den Fachdokumenten und werden dort gepflegt:

- `docs/DOMAIN_MODEL.md`, „Bewusst weiterhin offene Fachentscheidungen“:
  Ereigniskatalog, erweiterte Validierung, Mehrfach-Datensätze (Wohnorte,
  Berufe, Quellen), Namensvarianten, unscharfe Daten (ca./vor/nach/zwischen),
  Datenschutz-Export, Merge-Import, feinere Elternschaft, GEDCOM und Medien.
  Dazu aus dem Abschnitt „Eltern-Kind-Beziehung“: weitere Elternplätze in der
  Oberfläche sowie Zeitraum, Sicherheitseinschätzung und Quellen je Beziehung.
- `docs/MVP.md`, „Bewusst weiterhin offene Fachentscheidungen“: zusätzlich
  archivierte Personen im Baum und eine einstellbare Generationstiefe.
- `docs/UI_SPEC.md`: Einblenden archivierter Personen, einstellbare
  Generationstiefe und Medien; in der interaktiven Ansicht Filter, Ein- und
  Ausklappen von Zweigen sowie eine Suche mit automatischer Zentrierung.
- `docs/ARCHITECTURE.md`, „Bewusst offene Architekturfragen“:
  Authentifizierung und Autorisierung, GEDCOM-Export und die Storage-Strategie
  für Medien.
- `docs/ROADMAP.md`, „Spätere Pakete“: unter anderem Zugriff im Heimnetz mit
  Anmeldung.
