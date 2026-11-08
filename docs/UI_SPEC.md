# UI-Spezifikation

## Ziel und Geltungsbereich

Die Anwendung bietet im MVP zwei gleichwertige Stammbaumansichten:

- eine klassische Ansicht mit Schwerpunkt auf Übersichtlichkeit und lesbarer
  Struktur;
- eine interaktive Ansicht zur Erkundung desselben Stammbaums.

Beide Ansichten laufen in einer privaten lokalen Einzelbenutzer-Anwendung.
Benutzerkonten, Anmeldung, Sitzungen, Rollen, öffentliche Profile,
Freigabelinks und Zusammenarbeit gehören nicht zum MVP. Eine spätere
Mehrbenutzerfähigkeit ist ausschließlich ein Architekturziel und keine
Anforderung an die aktuelle Oberfläche.

Diese Spezifikation beschreibt fachliche und strukturelle UI-Anforderungen.
Sie legt keine Komponentenbibliothek, kein konkretes Layout, keine Gesten und
keine Diagrammbibliothek fest.

## Gemeinsame fachliche Datenbasis

Klassische und interaktive Stammbaumansicht sind zwei Darstellungen desselben
Personen- und Beziehungsbestands.

- Beide beziehen ihre Daten über dieselben Anwendungsfälle und Abfragen der
  Application-Schicht.
- Die UI verwendet keine eigene Persistenz und speichert keine abweichende
  Baumstruktur.
- Verwandtschaftslogik, Validierung, Traversierung sowie Import und Export
  bleiben außerhalb der UI in Domain-, Application- und
  Infrastructure-Schicht.
- Personen, Eltern-Kind-Beziehungen, Partnerschaften und Lebensereignisse
  werden ausschließlich auf Grundlage des gemeinsamen Domänenmodells
  dargestellt.
- Änderungen an Personen oder Beziehungen müssen nach dem erneuten Laden in
  beiden Ansichten aus demselben fachlich gültigen Datenbestand hervorgehen.
- Ansichtsspezifischer Zustand, etwa ein ausgewählter Ausschnitt oder eine
  geöffnete Detailansicht, darf keine fachlichen Daten verändern.

Suche sowie das Anlegen, Bearbeiten und Archivieren von Personen bleiben
gemeinsame Anwendungsfunktionen. Ihr konkretes Bedienmuster wird hier nicht
vorweggenommen.

## Klassische Stammbaumansicht

Die klassische Ansicht dient einer ruhigen, strukturierten und gut lesbaren
Darstellung von Personen und den aus dem gemeinsamen Datenbestand ableitbaren
Familienbeziehungen.

Sie muss:

- einen nachvollziehbaren Ausgangspunkt, etwa eine ausgewählte Person, bieten;
- Personen und gültige Beziehungen verständlich anzeigen;
- unvollständige historische Angaben zeigen können, ohne fehlende
  Informationen zu erfinden;
- Fälle wie unbekannte Eltern, Adoptionen, mehrere Partnerschaften und
  Trennungen oder Scheidungen nicht strukturell ausschließen;
- dieselben Personen- und Beziehungsinformationen verwenden wie die
  interaktive Ansicht.

Die visuelle Behandlung von Beziehungstypen, fehlenden Daten, archivierten
Personen, Lebensereignissen und erweiterten Personenfeldern ist noch offen.
Insbesondere wird nicht vorweggenommen, ob einzelne Fälle durch Farben,
Linien, Symbole oder Text gekennzeichnet werden.

## Interaktive Stammbaumansicht

Die interaktive Ansicht dient der explorativen Navigation innerhalb desselben
Stammbaums. Sie ergänzt die klassische Ansicht, ersetzt aber weder deren
Datenbasis noch ihre fachliche Gültigkeit.

Sie muss Raum für die Navigation zu einer anderen Person oder einem anderen
Stammbaumausschnitt, die Anzeige zusätzlicher Kontextinformationen und die
Erkundung größerer oder unvollständiger Familienstrukturen lassen. Dabei gelten
dieselben Daten- und Datenschutzregeln wie in der klassischen Ansicht.

Zum verbindlichen MVP-Umfang gehören:

- Navigation zu einer anderen Person bzw. einem anderen Stammbaumausschnitt,
- Zoomen und Verschieben (Pan),
- Zentrieren bzw. Fokussieren auf eine ausgewählte Person,
- ein Detailpanel zur gewählten Person.

**Nicht** im MVP sind Filter, das Ein- und Ausklappen von Zweigen sowie eine
Suche mit automatischer Zentrierung. Für die technische Umsetzung wird keine
konkrete Bibliothek festgelegt.

## Umgang mit Personen- und Beziehungsdaten

Die Oberfläche muss mit erweiterten Personendaten sowie unvollständigen oder
historischen Angaben umgehen können. Sie darf keine scheinbare Präzision
erzeugen, etwa durch das Ergänzen nicht erfasster Datumsbestandteile.

Die verbindliche Feldliste für Personen, die Bedeutung von Datumsangaben und
die Semantik von Beziehungen werden im Domänenmodell festgelegt. Die UI
übernimmt diese Entscheidungen einheitlich für beide Ansichten und führt keine
eigenen fachlichen Interpretationen ein.

Fotos, Dokumente und andere Medien sind keine festgelegte MVP-Funktion. Daher
werden weder Medienverwaltung noch Medienbedienelemente vorausgesetzt. Falls
Medien später aufgenommen werden, müssen ihre Speicherung und Darstellung über
die gemeinsame Daten- und Storage-Grenze erfolgen.

## Datenschutz lebender Personen

Die Anwendung ist im MVP privat und lokal; öffentliche Darstellung und
Freigabefunktionen sind ausgeschlossen. Jede Person trägt ein Lebend-Kennzeichen
(`ja`, `nein`, `unbekannt`). Lokal sind alle Angaben voll sichtbar; die
Reduktion/Maskierung lebender Personen greift im Export (standardmäßig aktiv,
umschaltbar).

Diese Regel gilt in beiden Ansichten identisch. Die UI darf keine getrennten
oder widersprüchlichen Sichtbarkeits-, Maskierungs- oder Exportregeln je Ansicht
einführen.

## Bewusst weiterhin offene Fragen zur UI

Die fachlichen Kernentscheidungen (Personenfelder, Datumspräzision,
Beziehungssemantik, Datenschutz, Export/Import, interaktiver Umfang) sind
getroffen und in docs/MVP.md und docs/DOMAIN_MODEL.md festgeschrieben. Offen
bleibt die konkrete visuelle Umsetzung:

| Entscheidung | Gezielte Folgefrage |
| --- | --- |
| Visuelle Kennzeichnung | Wie werden Beziehungstypen, fehlende Daten, archivierte Personen und der Lebend-Status dargestellt (Farbe, Linie, Symbol, Text)? |
| Darstellung in der Ansicht | Welche der Kernfelder erscheinen direkt im Stammbaum und welche nur im Detailpanel? |
| Diagrammtechnik | Welche Bibliothek oder Eigenlösung setzt die interaktive Ansicht um? |
| Medien | Falls Medien später aufgenommen werden: wie werden sie in der UI dargestellt? |

## Prüfkriterien für eine spätere UI-Umsetzung

- Ein identischer fachlicher Datenbestand führt in beiden Ansichten zu
  konsistenten Personen- und Beziehungsinformationen.
- Keine Ansicht enthält eigene Regeln zur Bestimmung von Verwandtschaft oder
  zur Validierung von Beziehungen.
- Unvollständige Daten und die unterschiedlichen Beziehungstypen werden durch
  die UI weder ausgeschlossen noch verfälscht.
- Die Datenschutzregel für lebende Personen (lokal sichtbar, im Export
  reduziert) wird einheitlich auf beide Ansichten angewendet.
