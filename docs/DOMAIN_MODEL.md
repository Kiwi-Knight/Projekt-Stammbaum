# Fachliches Domänenmodell

## Zweck und Abgrenzung

Dieses Dokument beschreibt die fachlichen Begriffe und Zusammenhänge der
Stammbaum-App. Es ist kein Datenbankschema, keine API-Spezifikation und keine
Vorgabe für UI-Komponenten.

Das Modell versorgt die klassische und die interaktive Stammbaumansicht aus
derselben fachlichen Datenbasis. Die Ansichten sind unterschiedliche
Projektionen desselben Beziehungsnetzes und definieren keine eigenen
Verwandtschaftsregeln.

Für das MVP bleibt die Anwendung lokal und für einen einzelnen Benutzer
vorgesehen. Das Modell darf einen späteren Mehrbenutzerbetrieb oder externes
Hosting jedoch nicht strukturell verhindern.

## Bestätigte Modellierungsgrundsätze

- Eine Familie wird als Beziehungsnetz modelliert, nicht als zwingend
  vollständiger Baum mit nur einer Wurzel.
- Person, Eltern-Kind-Beziehung, Partnerschaft und Lebensereignis sind
  getrennte fachliche Konzepte.
- Beziehungen werden nicht ausschließlich als Felder einer Person abgebildet.
- Fehlende Angaben werden nicht automatisch als negative Aussage ausgelegt.
  Eine nicht erfasste Elternbeziehung bedeutet beispielsweise nicht zwingend,
  dass ein Elternteil unbekannt ist.
- Historische und genealogische Angaben können unvollständig, unsicher oder
  quellenabhängig sein. Das Modell darf keine künstliche Genauigkeit erzwingen.
- Adoptionen, unbekannte Eltern, mehrere Familienbeziehungen und Scheidungen
  dürfen durch die Grundstruktur nicht ausgeschlossen werden.
- Angaben zu lebenden Personen sind besonders schützenswert. Der Lebend-Status
  wird je Person geführt; die Schutzregel (lokal sichtbar, im Export reduziert)
  gilt zentral statt pro Ansicht.

## Fachliche Konzepte

### Person

Eine Person repräsentiert eine identifizierbare Person im Stammbaum. Eine
stabile fachliche Identität ermöglicht, dass Beziehungen, Ereignisse sowie
Import und Export unabhängig von einer konkreten Anzeige oder Speicherung auf
die Person verweisen können.

Der verbindliche Felderkatalog für das MVP ist ein **schlanker Kern**:

- Vorname und Nachname,
- Geschlecht (optional, freie Angabe),
- Geburtsdatum und Sterbedatum (jeweils als Teildatum, siehe unten),
- ein Lebend-Kennzeichen (`ja`, `nein`, `unbekannt`, manuell gesetzt),
- ein freies Notizfeld.

Das Modell muss darüber hinaus erweiterte Personenangaben aufnehmen können,
ohne den Kern aufzugeben. Weitere Angaben wie Orte, Beruf, alternative Namen
oder quellenbezogene Hinweise gehören **nicht** zum MVP und werden nur über die
dokumentierte Erweiterbarkeit nachgezogen.

Geburt und Tod werden im MVP als Personenfelder geführt (nicht zusätzlich als
Lebensereignis), um Doppelpflege der Geburts-/Sterbedaten zu vermeiden. Die
Lebensereignis-Entität bleibt davon unberührt generisch und erweiterbar.

Eine Person kann an mehreren Eltern-Kind-Beziehungen, Partnerschaften und
Lebensereignissen beteiligt sein. Geschlecht, Name, Familienstand oder eine
bestimmte UI-Darstellung dürfen dabei keine Beziehung implizit erzeugen oder
beschränken.

Personen können im MVP **archiviert** werden. Archivieren blendet eine Person
aus und erhält alle Verweise. **Endgültiges Löschen** ist ein eigener,
expliziter Schritt; es wird blockiert bzw. warnt, solange noch Beziehungen oder
Ereignisse auf die Person zeigen. Bestehende Verweise dürfen durch Archivieren
oder Löschen nicht stillschweigend zerstört werden.

### Eltern-Kind-Beziehung

Eine Eltern-Kind-Beziehung ordnet eine Elternperson und eine Kindperson als
eigenständigen fachlichen Sachverhalt einander zu. Sie trägt einen **Typ**:
`biologisch`, `adoptiert`, `sozial` oder `unbekannt`.

Fachlich bestätigt sind:

- Es gibt **keine harte Obergrenze** für die Zahl der Elternbeziehungen; der
  UI-Standard sind zwei Eltern.
- Unbekannte Eltern werden nicht durch einen Platzhalter abgebildet, sondern
  schlicht durch eine **nicht erfasste** Beziehung.
- Der Typ erlaubt Adoptionen und andere nicht-biologische Bezüge, ohne sie als
  Sonderfall zu behandeln.

Die getrennte Modellierung hält insbesondere folgende Fälle offen: unbekannte
oder nicht erfasste Eltern, Adoptionen, mehrere relevante Elternbeziehungen
sowie unvollständige oder widersprüchliche historische Überlieferungen.

Eine Beziehung kann künftig weitere Angaben tragen (Zeitraum,
Sicherheitseinschätzung, Quellen). Diese gehören nicht zum MVP.

Für das MVP gelten als **Validierungs-Minimum**: keine Person als eigener
Elternteil (Selbstbezug), keine Zyklen in Eltern-Kind-Beziehungen und eine
Duplikat-**Warnung** (kein harter Block). Diese Regeln werden zentral validiert
und für Benutzer verständlich zurückgemeldet. Darüber hinausgehende zeitliche
oder logische Prüfungen bleiben wegen der nur teilweise bekannten Datumsangaben
bewusst leichtgewichtig.

### Partnerschaft

Eine Partnerschaft beschreibt einen eigenständigen Bezug zwischen beteiligten
Personen. Sie ist von einer Eltern-Kind-Beziehung getrennt: Eine Partnerschaft
impliziert keine Elternschaft, und gemeinsame Elternschaft impliziert keine
Partnerschaft.

Das Modell darf mehrere Partnerschaften im Lebenslauf einer Person nicht
grundsätzlich ausschließen. Das Modell macht keine Annahme über Geschlecht oder
Familienstand der Beteiligten.

Eine Partnerschaft wird **schlank** modelliert: beteiligte Personen, eine
**Art** (`Ehe`, `Partnerschaft`, `unbekannt`) und ein **Status** (`bestehend`,
`beendet`, `unbekannt`). Der Status wird **manuell gesetzt** und nicht
automatisch aus Ereignissen abgeleitet. Eine Partnerschaft umfasst genau zwei
verschiedene Personen.

Wichtig für die Vermeidung von Doppelpflege: **Datumsfakten wie Heirat,
Scheidung oder Trennung leben nicht an der Partnerschaft selbst, sondern
ausschließlich als verknüpfte Lebensereignisse** (siehe unten). Die
Partnerschaft trägt also keine eigenen Datumsfelder. Beginn und Ende ergeben
sich bei Bedarf aus den zugehörigen Ereignissen.

### Lebensereignis

Ein Lebensereignis hält eine zeitlich oder örtlich einordenbare biografische
Tatsache getrennt von der Person fest. Dadurch bleiben mehrere Ereignisse,
unvollständige Zeitangaben, Quellen und spätere Ereignistypen möglich, ohne
den Personenkern fortlaufend zu erweitern.

Für das MVP gilt ein kleiner, **erweiterbarer Starterkatalog**
partnerschaftsbezogener Ereignistypen: `Heirat`, `Scheidung`, `Trennung`. Ein
solches Ereignis ist mit genau einer Partnerschaft verknüpft und trägt sein
Datum als Teildatum. Geburt und Tod sind im MVP **keine** Ereignisse, sondern
Personenfelder (siehe Abschnitt Person).

Die Ereignis-Entität bleibt generisch, sodass weitere Ereignistypen,
Beteiligungen, Orte, Quellen und Freitextangaben später ergänzt werden können,
ohne den Personenkern fortlaufend zu erweitern. Der vollständige
Ereigniskatalog über den Starter hinaus ist bewusst noch offen.

Damit ist auch die früher offene Frage entschieden: Heirat, Scheidung und
Trennung werden **ausschließlich als Lebensereignis** geführt, nicht zusätzlich
als Datumsfeld der Partnerschaft. Das vermeidet Doppelpflege und
widersprüchliche Daten.

## Datumsangaben und historische Unsicherheit

Datumsangaben müssen nicht vollständig sein. Für das MVP gilt das Modell
**Teildatum** mit genau diesen Präzisionsstufen:

- exaktes Datum (Tag, Monat, Jahr),
- nur Monat und Jahr,
- nur Jahr,
- unbekannt.

Die tatsächlich bekannte Genauigkeit wird erhalten. Beim Speichern, Anzeigen,
Sortieren oder Exportieren darf daraus **kein erfundenes exaktes Datum**
entstehen (ein nur als Jahr bekanntes Datum wird nicht zu einem Tagesdatum
ergänzt).

Bewusst **nicht** im MVP: ungefähre Angaben (ca.), Angaben wie „vor" oder
„nach", Zeiträume sowie alternative historische Kalender und Umrechnungen.
Diese bleiben spätere Erweiterungen und werden hier nicht vorweggenommen.

Ein fehlendes Sterbedatum darf nicht als Nachweis verstanden werden, dass eine
Person lebt; der Lebend-Status wird stattdessen über das eigene
Personen-Kennzeichen (`ja`, `nein`, `unbekannt`) geführt.

## Gemeinsame Datenbasis und Darstellung

Die Domain liefert Personen, Beziehungen und Ereignisse als gemeinsame
fachliche Grundlage. Die klassische und die interaktive Stammbaumansicht
wählen daraus jeweils eine Darstellung, verwalten aber keine abweichenden
Beziehungen und keine eigenen Validierungsregeln.

Welche Informationen sichtbar, ausgeblendet, zusammengefasst oder als unsicher
markiert werden, ist eine Darstellungsentscheidung. Sie darf die gespeicherten
fachlichen Angaben nicht verändern.

Für Daten lebender Personen gilt eine zentrale, in beiden Ansichten, in Suche
sowie in Export und Import **identische** Regel: Lokal sind die Angaben voll
sichtbar. Beim **Export** werden Angaben zu lebenden Personen (Lebend-Status
`ja`) standardmäßig reduziert bzw. maskiert; diese Reduktion ist umschaltbar.
Die Regel wird zentral umgesetzt, nicht je Ansicht.

Persistenz, Import und Export müssen die Verweise zwischen Personen,
Beziehungen und Ereignissen sowie die tatsächlich bekannte Datumspräzision
erhalten. Als Austauschformat dient im MVP ein **eigenes, versioniertes
JSON-Format** mit stabilen IDs, das eine verlustfreie Rundreise des
unterstützten Umfangs garantiert. Ein GEDCOM-Export bleibt eine spätere
Erweiterung.

## Erweiterbarkeit

Das Modell soll spätere Ergänzungen ermöglichen, ohne die vier Grundbegriffe
aufzugeben. Mögliche, noch nicht beschlossene Erweiterungen sind:

- Quellen, Zitate und Sicherheits- oder Vertrauenshinweise;
- strukturierte Orte und historische Ortsbezeichnungen;
- alternative Namen, Namenszeiträume und Schreibvarianten;
- Medienverweise und zugehörige Metadaten;
- datenschutzbezogene Sichtbarkeits- oder Einwilligungsangaben;
- zusätzliche Ereignistypen und benutzerdefinierte Angaben;
- mehrere Benutzer, Freigaben und rollenbasierte Zugriffe.

Diese Erweiterungen gehören nicht zum bestätigten MVP-Umfang. Die
Grundstruktur soll sie lediglich nicht unnötig erschweren.

## Bewusst weiterhin offene Fachentscheidungen

Die zentralen Fachentscheidungen für das MVP sind getroffen und in den
Abschnitten oben festgeschrieben. Offen und erst bei bestätigtem Bedarf zu
entscheiden bleiben:

| Thema | Zu klärende Frage | Auswirkung |
| --- | --- | --- |
| Ereigniskatalog | Welche Ereignistypen über den Starter (Heirat, Scheidung, Trennung) hinaus werden aufgenommen? | Modell, Formulare und Darstellung |
| Erweiterte Validierung | Welche zeitlichen/logischen Prüfungen jenseits des MVP-Minimums (Selbstbezug, Zyklen, Duplikat-Warnung) sind nötig? | Zentrale Domain-Validierung |
| Erweiterte Personenfelder | Welche zusätzlichen Angaben (Orte, Beruf, Namensvarianten, Quellen) werden später aufgenommen? | Modell-Erweiterung |
| GEDCOM | Welcher GEDCOM-Umfang wird später für den Austausch unterstützt? | Portabilität |
| Medien | Werden Medien später ausgeschlossen, verlinkt oder lokal verwaltet? | Speichergrenzen, Datenschutz, Backups |

Bis diese Punkte entschieden sind, darf keine Implementierung stillschweigend
eine fachliche Semantik festschreiben.
