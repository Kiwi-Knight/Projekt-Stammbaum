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
  Beziehungen oder Ereignisse auf die Person zeigen.
- Personen mit einem schlanken Kernfeldkatalog erfassen: Vor-/Nachname,
  Geschlecht (optional, frei), Geburts- und Sterbedatum (als Teildatum),
  Lebend-Kennzeichen und ein Notizfeld. Das Modell bleibt erweiterbar; weitere
  Felder gehören nicht zum MVP.
- Eltern-Kind-Beziehungen (mit Typ: biologisch, adoptiert, sozial, unbekannt),
  Partnerschaften (schlank: Beteiligte, Art, Status) und Lebensereignisse als
  getrennte fachliche Konzepte erfassen und anzeigen.
- Heirat, Scheidung und Trennung ausschließlich als partnerschaftsbezogene
  Lebensereignisse führen (keine Datumsfelder an der Partnerschaft, keine
  Doppelpflege).
- Datumsangaben als Teildatum erhalten (exakt, Monat+Jahr, Jahr, unbekannt),
  ohne fehlende Genauigkeit zu erfinden. Unschärfe, Zeiträume und alternative
  Kalender sind nicht im MVP.
- Eine klassische und eine interaktive Stammbaumansicht bereitstellen. Beide
  verwenden denselben fachlichen Datenbestand und dieselbe Datenbanklogik. Die
  interaktive Ansicht bietet Navigation zu Personen, Zoom/Verschieben,
  Zentrieren auf eine Person und ein Detailpanel; Filter sind nicht im MVP.
- Adoptionen, unbekannte Eltern, mehrere Familienbeziehungen und Scheidungen
  nicht strukturell ausschließen.
- Eingaben zentral validieren (Minimum: kein Selbstbezug, keine Zyklen,
  Partnerschaft mit zwei verschiedenen Personen, Duplikat-Warnung) und
  ungültige Angaben verständlich melden, statt sie stillschweigend zu
  speichern.
- Daten in ein eigenes, versioniertes JSON-Format mit stabilen IDs exportieren
  und den unterstützten Umfang verlustfrei wieder importieren. GEDCOM ist eine
  spätere Erweiterung.
- Nicht reale, deterministische Beispieldaten für Entwicklung und Tests
  bereitstellen.

## Bewusst nicht im MVP

- Mehrbenutzerbetrieb, Anmeldung, Rollen, Sitzungen oder ein umfassendes
  Berechtigungsmodell.
- Öffentliche Profile, öffentliche Freigabelinks und Echtzeit-Kollaboration.
- Automatische Recherche in externen Archiven.
- Komplexe Medienverwaltung für Fotos oder Dokumente.
- Mobile App.
- Eine konkrete Diagramm-Bibliothek oder eine vorgezogene technische
  Festlegung für die interaktive Ansicht.

## Datenschutz

Die Anwendung bleibt lokal und privat, dennoch sind Daten lebender Personen
besonders schützenswert. Reale Familien- oder Personendaten dürfen weder in das
Repository noch in Beispieldaten gelangen.

Jede Person trägt ein Lebend-Kennzeichen (`ja`, `nein`, `unbekannt`, manuell
gesetzt). Lokal sind alle Angaben voll sichtbar. Beim Export werden Angaben zu
lebenden Personen standardmäßig reduziert bzw. maskiert; diese Reduktion ist
umschaltbar. Die Regel gilt einheitlich für Formulare, Suche, beide
Stammbaumansichten sowie Export und Import und wird zentral umgesetzt.

## Bewusst weiterhin offene Fachentscheidungen

Die Kernentscheidungen für das MVP sind getroffen (siehe oben sowie
docs/DOMAIN_MODEL.md). Offen und erst bei bestätigtem Bedarf zu entscheiden
bleiben:

| Thema | Gezielte Frage |
| --- | --- |
| Ereigniskatalog | Welche Ereignistypen über Heirat, Scheidung und Trennung hinaus werden aufgenommen? |
| Erweiterte Personenfelder | Welche zusätzlichen Angaben (Orte, Beruf, Namensvarianten, Quellen) kommen nach dem MVP? |
| Erweiterte Validierung | Welche Prüfungen jenseits des MVP-Minimums sind nötig? |
| GEDCOM | Welcher GEDCOM-Umfang wird später unterstützt? |
| Medien | Werden Fotos oder Dokumente später ausgeschlossen, verlinkt oder lokal verwaltet? |

Bis diese Punkte entschieden sind, dürfen konkrete Regeln nicht implizit durch
Formulare, Datenbankfelder oder UI-Darstellungen festgelegt werden.

## Akzeptanzkriterien

- Ein einzelner lokaler Benutzer kann ohne Anmeldung einen kleinen
  Beispielstammbaum anlegen und wiederfinden.
- Dieselben Personen und fachlich gültigen Beziehungen erscheinen in der
  klassischen und der interaktiven Ansicht konsistent.
- Unvollständige oder historische Angaben werden weder verworfen noch als
  präziser dargestellt, als sie erfasst wurden.
- Ein Selbstbezug (Person als eigener Elternteil), ein Zyklus in
  Eltern-Kind-Beziehungen oder eine Partnerschaft mit nur einer Person wird
  nicht gespeichert; mögliche Duplikate werden gewarnt.
- Eine Person, auf die noch Beziehungen oder Ereignisse zeigen, kann archiviert,
  aber nicht ohne Weiteres endgültig gelöscht werden; das Löschen verlangt ein
  vorheriges Lösen der Verweise.
- Der versionierte JSON-Export kann in einer frischen lokalen Installation für
  den unterstützten Umfang ohne Datenverlust und unter Erhalt der
  Datumspräzision wieder importiert werden (verlustfreie Rundreise).
- Beim Export lebender Personen sind deren Angaben standardmäßig reduziert.
- Kernlogik bleibt ohne Browser-UI testbar; lokaler Start und
  produktionsnaher Build sind dokumentiert.
