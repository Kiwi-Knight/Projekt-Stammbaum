# MVP: Stammbaum-App

## Ziel und Einsatzrahmen

Das MVP ist eine private Webanwendung, mit der ein einzelner Benutzer lokal
Familienmitglieder, Beziehungen und biografische Angaben erfassen, zwei
Stammbaumansichten nutzen und die eigenen Daten portabel sichern kann.

Benutzerkonten, Anmeldung, Rollen, Sitzungen, öffentliche Profile und
Freigabelinks sind keine offenen MVP-Fragen: Sie gehören nicht zum MVP. Die
Architektur soll eine spätere Mehrbenutzer- oder Hosting-Variante ermöglichen,
ohne sie bereits umzusetzen.

## Bestätigter MVP-Umfang

- Personen anlegen, bearbeiten, suchen, archivieren und — als eigener,
  expliziter Schritt — löschen. Löschen wird blockiert bzw. warnt, solange
  Beziehungen oder Ereignisse auf die Person zeigen. Die Suche findet Personen
  im MVP über Vor-, Nach- und Geburtsname, unabhängig von Schreibvarianten wie
  ä/ae (Einzelheiten in docs/DOMAIN_MODEL.md, Abschnitt „Person“).
- Personen mit einem erweiterten Kernfeldkatalog aus Einzelwert-Feldern
  erfassen: Vor-/Nachname, Geburtsname, Geschlecht (optional, frei),
  Geburtsdatum und Geburtsort, Sterbedatum und Sterbeort, Begräbnisort, Beruf
  (ein Freitextfeld), Notizen und Lebend-Kennzeichen (Standardwert `unbekannt`).
  Mehrfach-/zeitabhängige Angaben (mehrere Wohnorte, mehrere Berufe,
  Namensvarianten, Quellen) gehören nicht zum MVP; das Modell bleibt dafür
  additiv erweiterbar.
- Eltern-Kind-Beziehungen (mit Typ: biologisch, adoptiert, sozial, unbekannt;
  `unbekannt` = Person bekannt, Art offen) erfassen. Das Modell erlaubt beliebig
  viele Elternbeziehungen; die MVP-Oberfläche zeigt zwei Elternplätze. Eine
  unbekannte Elternidentität wird nicht als Platzhalter gespeichert.
- Partnerschaften (schlank: Beteiligte, Art, Status) und Lebensereignisse als
  getrennte fachliche Konzepte erfassen und anzeigen. Wiederheirat desselben
  Paares wird als zwei getrennte Partnerschaften geführt; ein manueller Status
  mit nicht-blockierender Warnung bei Widerspruch zu Ereignissen.
  Partnerschaften lassen sich ändern (auch die beiden Personen) und entfernen,
  samt ihrer Ereignisse nach ausdrücklicher Bestätigung; Lebensereignisse lassen
  sich ändern (Typ und Datum) und entfernen.
- Heirat, Scheidung und Trennung ausschließlich als partnerschaftsbezogene
  Lebensereignisse führen (keine Datumsfelder an der Partnerschaft, keine
  Doppelpflege).
- Datumsangaben als Teildatum erhalten (exakt, Monat+Jahr, Jahr, unbekannt),
  ohne fehlende Genauigkeit zu erfinden. Unschärfe, Zeiträume und alternative
  Kalender sind nicht im MVP.
- Eine klassische und eine interaktive Stammbaumansicht bereitstellen. Beide
  verwenden denselben fachlichen Datenbestand und dieselbe Datenbanklogik. Die
  Standarddarstellung ist eine Sanduhr um die gewählte Person (Vorfahren und
  Nachkommen), zeigt im MVP alle Generationen und jede Person als genau einen
  Knoten. Die interaktive Ansicht bietet zusätzlich Navigation zu Personen,
  Zoom/Verschieben, Zentrieren auf eine Person und ein Detailpanel; Filter sind
  nicht im MVP.
- Archivierte Personen werden im Baum ausgeblendet, erscheinen aber (markiert)
  in der Suche und sind wiederherstellbar.
- Adoptionen, unbekannte Eltern, mehrere Familienbeziehungen und Scheidungen
  nicht strukturell ausschließen.
- Eingaben zentral validieren (Minimum: kein Selbstbezug, keine Zyklen, keine
  doppelte Elternbeziehung gleichen Typs, Partnerschaft mit zwei verschiedenen
  Personen, Duplikat-Warnung über Name und Geburtsangabe; Einzelheiten in
  docs/DOMAIN_MODEL.md, Abschnitt „Validierung und Warnungen“) und ungültige
  oder widersprüchliche Angaben verständlich melden, statt sie stillschweigend
  zu speichern.
- Daten als vollständige, verlustfreie Sicherung (Voll-Backup) in ein eigenes,
  versioniertes JSON-Format mit stabilen IDs exportieren und **nur in eine leere
  Datenbank** wieder importieren, im MVP über die Befehle `npm run db:export`
  und `npm run db:import`. Sichern und Wiederherstellen in der Oberfläche, ein
  Datenschutz-Export mit Maskierung, das Zusammenführen bestehender Bestände
  und GEDCOM sind spätere Erweiterungen.
- Die Anwendung ist im MVP nur über `localhost` erreichbar.
- Nicht reale, deterministische Beispieldaten für Entwicklung und Tests
  bereitstellen.

## Bewusst nicht im MVP

- Mehrbenutzerbetrieb, Anmeldung, Rollen, Sitzungen oder ein umfassendes
  Berechtigungsmodell.
- Öffentliche Profile, öffentliche Freigabelinks und Echtzeit-Kollaboration.
- Automatische Recherche in externen Archiven.
- Komplexe Medienverwaltung für Fotos oder Dokumente.
- Mobile App.
- Eine Diagramm-Bibliothek; beide Stammbaumansichten sind Eigenlösungen
  (docs/ARCHITECTURE.md, „Oberfläche“).

## Datenschutz

Die Anwendung bleibt lokal und privat, dennoch sind Daten lebender Personen
besonders schützenswert. Reale Familien- oder Personendaten dürfen weder in das
Repository noch in Beispieldaten gelangen.

Jede Person trägt ein Lebend-Kennzeichen (`ja`, `nein`, `unbekannt`, manuell
gesetzt; Standardwert `unbekannt`). Lokal sind alle Angaben voll sichtbar. Im
MVP steuert der Lebend-Status nur Anzeige und Warnungen (z. B. Warnung bei
`ja` trotz vorhandenem Sterbedatum).

Der MVP-Export ist ein **vollständiges Backup ohne Maskierung**. Ein
**Datenschutz-Export mit Vollmaskierung** – dabei bleiben Beziehungen erhalten,
persönliche Angaben von Personen mit Status `ja` oder `unbekannt` werden
entfernt – ist eine **spätere Erweiterung**, die durch das bereits erfasste
Kennzeichen vorbereitet wird.

## Bewusst weiterhin offene Fachentscheidungen

Die Kernentscheidungen für das MVP sind getroffen (siehe oben sowie
docs/DOMAIN_MODEL.md). Offen und erst bei bestätigtem Bedarf zu entscheiden
bleiben:

| Thema | Gezielte Frage |
| --- | --- |
| Ereigniskatalog | Welche Ereignistypen über Heirat, Scheidung und Trennung hinaus werden aufgenommen? |
| Mehrfach-Datensätze | Mehrere Wohnorte/Berufe und Quellen als eigene Datensätze |
| Namensvarianten | Mehrere/frühere Namen und Schreibweisen |
| Unscharfe Daten | Qualifizierer ca./vor/nach/zwischen (additiv zum Teildatum) |
| Datenschutz-Export | Zweite Exportart mit Vollmaskierung |
| Merge-Import | Zusammenführen mit bestehendem Bestand |
| Archiv im Baum | Archivierte Personen einblenden und optisch markieren |
| Generationstiefe | Einstellbare Tiefe für Vorfahren/Nachkommen |
| GEDCOM | Welcher GEDCOM-Umfang wird später unterstützt? |
| Medien | Werden Fotos oder Dokumente später ausgeschlossen, verlinkt oder lokal verwaltet? |

Bis diese Punkte entschieden sind, dürfen konkrete Regeln nicht implizit durch
Formulare, Datenbankfelder oder UI-Darstellungen festgelegt werden.
MVP-Festlegungen, die nach dem MVP überprüft oder erweitert werden können,
stehen in docs/NACH_MVP.md.

## Akzeptanzkriterien

- Ein einzelner lokaler Benutzer kann ohne Anmeldung einen kleinen
  Beispielstammbaum anlegen und wiederfinden.
- Dieselben Personen und fachlich gültigen Beziehungen erscheinen in der
  klassischen und der interaktiven Ansicht konsistent.
- Unvollständige oder historische Angaben werden weder verworfen noch als
  präziser dargestellt, als sie erfasst wurden.
- Ein Selbstbezug (Person als eigener Elternteil), ein Zyklus in
  Eltern-Kind-Beziehungen, eine doppelte Elternbeziehung gleichen Typs oder eine
  Partnerschaft mit nur einer Person wird nicht gespeichert; mögliche Duplikate
  werden gewarnt.
- Eine Person, auf die noch Beziehungen oder Ereignisse zeigen, kann archiviert,
  aber nicht ohne Weiteres endgültig gelöscht werden; das Löschen verlangt ein
  vorheriges Lösen der Verweise.
- Das Voll-Backup (versioniertes JSON) kann in einer frischen, leeren
  Installation ohne Datenverlust und unter Erhalt der Datumspräzision wieder
  importiert werden (verlustfreie Rundreise). Ein Import in eine nicht-leere
  Datenbank wird abgelehnt.
- Eine neu angelegte Person hat den Lebend-Status `unbekannt`; widersprüchliche
  Angaben (z. B. `ja` trotz Sterbedatum) werden gewarnt, nicht blockiert.
- Archivierte Personen erscheinen nicht im Baum, aber markiert in der Suche.
- Kernlogik bleibt ohne Browser-UI testbar; lokaler Start und
  produktionsnaher Build sind dokumentiert.
