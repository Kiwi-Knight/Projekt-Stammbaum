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
Wie die Stammbaumansichten im MVP gestaltet sind und bedient werden, steht
jeweils unter „Umsetzung“. Eine Komponenten- oder Diagrammbibliothek legt sie
nicht fest.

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
gemeinsame Anwendungsfunktionen außerhalb der beiden Ansichten; wie sie im MVP
bedient werden, steht im Abschnitt „Personenverwaltung“.

## Klassische Stammbaumansicht

Die klassische Ansicht dient einer ruhigen, strukturierten und gut lesbaren
Darstellung von Personen und den aus dem gemeinsamen Datenbestand ableitbaren
Familienbeziehungen.

Sie muss:

- als Standard eine **Sanduhr** um die gewählte Person zeigen: Vorfahren nach
  oben, Nachkommen nach unten, Partner daneben, Geschwister über gemeinsame
  Eltern;
- im MVP **alle** Generationen anzeigen (eine einstellbare Tiefe ist eine
  spätere Erweiterung);
- jede Person als **genau einen Knoten** darstellen (stabile Identität); führen
  mehrere Pfade zur selben Person, wird verlinkt oder markiert statt dupliziert;
- in der Personenbox **nur den Namen** zeigen, und zwar den Anzeigenamen
  (siehe „Umgang mit Personen- und Beziehungsdaten“);
  Lebensjahre und alle weiteren Angaben erscheinen im Detailpanel;
- unvollständige historische Angaben zeigen können, ohne fehlende
  Informationen zu erfinden;
- Fälle wie unbekannte Eltern, Adoptionen, mehrere Partnerschaften und
  Trennungen oder Scheidungen nicht strukturell ausschließen;
- **archivierte Personen ausblenden** (deren Einblenden mit Markierung ist eine
  spätere UI-Einstellung);
- dieselben Personen- und Beziehungsinformationen verwenden wie die
  interaktive Ansicht.

Adoptionen, unbekannte Beziehungen und (später eingeblendete) archivierte
Personen müssen optisch unterscheidbar sein. Für Adoptionen und unbekannte
Beziehungen ist die Gestaltung unten festgelegt; für archivierte Personen
folgt sie mit deren Einblenden. Die Gestaltung hat keine Rückwirkung auf das
Datenmodell.

**Umsetzung** (entschieden am 29.11.2026):

- **Umfang:** die Sanduhr nach docs/DOMAIN_MODEL.md, „Gemeinsame Datenbasis
  und Darstellung“.
- **Anordnung:** Eine Zeile je Generation, Vorfahren oben, Nachkommen unten.
  In der Zeile der gewählten Person stehen rechts ihre Partner, links ihre
  Geschwister. Eltern stehen mittig über ihrem Kind, Kinder mittig unter der
  gewählten Person und ihren Partnern; jede Person steht an dem Platz ihres
  ersten Weges.
- **Linien:** Jede Beziehung hat eine eigene Linie, auch jeder weitere Weg zur
  selben Person. Eltern-Kind-Linien führen vom Elternteil zum Kind; ihr Muster
  zeigt die Art, ohne sich auf Farbe zu verlassen: biologisch durchgezogen,
  adoptiert gestrichelt, sozial gepunktet, unbekannt strichpunktiert. Partner
  verbindet eine farbige Linie, mehrere Partnerschaften desselben Paares eine
  gemeinsame; Art, Status und Lebensereignisse stehen im Tooltip und im
  Detailpanel. Eine Legende erklärt die Muster und sagt, dass archivierte
  Personen ausgeblendet sind.
- **Box und lange Namen:** Alle Boxen sind gleich groß und zeigen nur den
  Anzeigenamen. Lange Namen brechen an Wortgrenzen und Bindestrichen um,
  notfalls mit Silbentrennung; nach drei Zeilen endet der Name mit „…“,
  vollständig steht er im Tooltip und im Detailpanel. Die gewählte Person ist
  hervorgehoben.
- **Detailpanel:** Es zeigt anfangs die gewählte Person, nach einem Klick oder
  Enter auf eine Box diese: Lebensdaten, alle Angaben wie auf der Seite einer
  Person und ihre Beziehungen in dieser Ansicht als Text, auch als
  Alternative zu den Linien für Vorlesehilfen. Namen dort wählen die Person;
  Verweise führen zur Seite der Person und zur Sanduhr um sie.
- **Einstieg:** über „Im Stammbaum zeigen“ auf der Seite einer Person, nicht
  bei archivierten Personen. Die Sanduhr rollt in einem eigenen Rahmen, die
  gewählte Person steht anfangs in seiner Mitte. Ein Einstieg aus der
  Hauptnavigation ist eine spätere Erweiterung (docs/NACH_MVP.md).
- **Für beide Ansichten:** Boxen, Linienmuster, Legende und Detailpanel gelten
  auch für die interaktive Ansicht, damit beide gleich lesbar bleiben.

## Interaktive Stammbaumansicht

Die interaktive Ansicht dient der explorativen Navigation innerhalb desselben
Stammbaums. Sie ergänzt die klassische Ansicht, ersetzt aber weder deren
Datenbasis noch ihre fachliche Gültigkeit.

Sie muss Raum für die Navigation zu einer anderen Person oder einem anderen
Stammbaumausschnitt, die Anzeige zusätzlicher Kontextinformationen und die
Erkundung größerer oder unvollständiger Familienstrukturen lassen. Dabei gelten
dieselben Daten- und Datenschutzregeln wie in der klassischen Ansicht.

Sie verwendet dieselbe Sanduhr-Datenbasis, dieselbe Ein-Knoten-pro-Person-Regel
und dieselbe Box-/Detailpanel-Aufteilung wie die klassische Ansicht. Zum
verbindlichen MVP-Umfang gehören zusätzlich:

- Navigation zu einer anderen Person bzw. einem anderen Stammbaumausschnitt,
- Zoomen und Verschieben (Pan),
- Zentrieren bzw. Fokussieren auf eine ausgewählte Person,
- ein Detailpanel zur gewählten Person.

**Nicht** im MVP sind Filter, das Ein- und Ausklappen von Zweigen sowie eine
Suche mit automatischer Zentrierung. Umgesetzt ist die Ansicht ohne
Bibliothek (docs/ARCHITECTURE.md, „Oberfläche“).

**Umsetzung** (entschieden am 29.11.2026):

- **Adresse und Einstieg:** `/stammbaum/{id}/interaktiv`. Beide
  Stammbaumansichten bieten oben den Wechsel „Klassische Ansicht“ /
  „Interaktive Ansicht“ um dieselbe Person. Die Seite einer Person führt mit
  „Im Stammbaum zeigen“ zur klassischen Ansicht; ein Einstieg aus der
  Hauptnavigation ist eine spätere Erweiterung (docs/NACH_MVP.md).
- **Darstellung:** dieselbe Anordnung, dieselben Boxen, Linien, Legende und
  dasselbe Detailpanel wie in der klassischen Ansicht, in einem Fenster
  fester Höhe (drei Viertel der Fensterhöhe, höchstens 48 rem, mindestens
  18 rem), das selbst nicht rollt.
- **Wählen und Zentrieren:** Anfangs steht die gewählte Person in
  Originalgröße (100 %) in der Mitte des Fensters. Ein Klick oder Enter auf
  eine Box wählt die Person für das Detailpanel, ohne den Ausschnitt zu
  bewegen. Ein Name im Detailpanel wählt die Person und rückt sie in die
  Mitte, ebenso der Knopf „Auswahl zentrieren“ für die Person im Panel.
- **Navigation zu einer anderen Person:** „Sanduhr um diese Person“ im
  Detailpanel öffnet die Sanduhr um sie in derselben Ansicht, wieder bei
  100 % mit ihr in der Mitte.
- **Zoomen:** von 20 bis 200 %. Die Knöpfe − und + springen in Stufen (20,
  30, 40, 50, 67, 80, 100, 125, 150 und 200 %) um die Mitte des Fensters;
  Strg (⌘) mit Mausrad, das Spreizen auf dem Touchpad und zwei Finger zoomen
  stufenlos um den Mauszeiger bzw. die Mitte der Finger. Eine Anzeige nennt
  den Maßstab in Prozent. „Ganzen Baum zeigen“ passt die Sanduhr ins
  Fenster, höchstens bei 100 % und mindestens bei 20 %; was dann noch
  außerhalb liegt, erreicht man durch Verschieben (docs/NACH_MVP.md).
- **Verschieben:** Ziehen mit Maus oder einem Finger, das Mausrad (mit
  Umschalt waagrecht) und die Pfeiltasten. Ein Ziehen, das auf einer Box
  beginnt, wählt sie nicht. Von der Zeichnung bleiben immer mindestens
  48 Pixel im Fenster. Steht der Mauszeiger im Fenster, rollt die Seite nicht
  mit; gerollt wird sie außerhalb des Fensters. Bei Berührung zoomt der
  Browser im Fenster nicht selbst.
- **Tastatur:** Das Fenster ist mit Tab erreichbar; dort verschieben die
  Pfeiltasten um 48 Pixel, Plus und Minus zoomen. Tasten mit Strg, Alt oder ⌘
  bleiben dem Browser. Eine mit Tab erreichte Box außerhalb des Bildes rückt
  ins Bild. Sprünge per Knopf oder Taste gleiten 0,2 Sekunden, bei
  eingestellter reduzierter Bewegung ohne Übergang.
- **Ausschnitt:** Zoom, Lage und die gewählte Box sind reiner
  Ansichtszustand. Sie stehen weder in der Adresse noch im Speicher des
  Browsers; nach dem Neuladen beginnt die Ansicht wie beim ersten Öffnen.

## Umgang mit Personen- und Beziehungsdaten

Die Oberfläche muss mit erweiterten Personendaten sowie unvollständigen oder
historischen Angaben umgehen können. Sie darf keine scheinbare Präzision
erzeugen, etwa durch das Ergänzen nicht erfasster Datumsbestandteile.

**Anzeigename.** Eine Person erscheint überall unter demselben Anzeigenamen:
in den Boxen beider Stammbaumansichten, in Suchtreffern, Listen und
Meldungen. Er wird zentral aus Vor-, Nach- und Geburtsname gebildet:

| Vorname | Nachname | Geburtsname | Anzeigename |
| --- | --- | --- | --- |
| Maria | Schmidt | Müller | Maria Schmidt, geb. Müller |
| Maria | Schmidt | Schmidt oder – | Maria Schmidt |
| Maria | – | Müller | Maria, geb. Müller |
| Maria | – | – | Maria N. N. |
| – | Schmidt | Müller | N. N. Schmidt, geb. Müller |
| – | Schmidt | – | N. N. Schmidt |
| – | – | Müller | N. N., geb. Müller |
| – | – | – | N. N. |

- Der Geburtsname folgt mit „geb.“, wenn er erfasst ist und vom Nachnamen
  abweicht. Verglichen wird der gespeicherte Text Zeichen für Zeichen; eine
  andere Schreibweise („Mueller“ statt „Müller“) erscheint also mit „geb.“.
- „N. N.“ (genealogisch für „Name unbekannt“) steht für einen fehlenden
  Vornamen und für einen fehlenden Nachnamen, wenn auch kein Geburtsname
  erfasst ist. Ist gar kein Name erfasst, erscheint nur „N. N.“.
- Das Geschlecht spielt für den Anzeigenamen keine Rolle.
- „N. N.“ und „geb.“ sind reine Darstellung und werden nicht gespeichert.
- Wie eine Box einen langen Namen umbricht, steht im Abschnitt „Klassische
  Stammbaumansicht“ (entschieden am 29.11.2026).

Suchtreffer und Listen stehen im MVP in der Reihenfolge der Erfassung; eine
alphabetische Sortierung ist eine spätere Erweiterung. Wo nach Datum sortiert
wird, gilt die Regel aus
docs/DOMAIN_MODEL.md: Einträge mit unbekanntem Datum stehen am Ende, ohne dass
damit eine zeitliche Abfolge behauptet wird.

Die verbindliche Feldliste für Personen, die Bedeutung von Datumsangaben und
die Semantik von Beziehungen werden im Domänenmodell festgelegt. Die UI
übernimmt diese Entscheidungen einheitlich für beide Ansichten und führt keine
eigenen fachlichen Interpretationen ein.

Fotos, Dokumente und andere Medien sind keine festgelegte MVP-Funktion. Daher
werden weder Medienverwaltung noch Medienbedienelemente vorausgesetzt. Falls
Medien später aufgenommen werden, müssen ihre Speicherung und Darstellung über
die gemeinsame Daten- und Storage-Grenze erfolgen.

## Personenverwaltung

Für Liste, Suche und die Seite einer Person gilt im MVP (entschieden am
29.11.2026):

- **Listen und Suchtreffer** zeigen den Anzeigenamen und daneben die bekannten
  Lebensdaten, etwa „\* Juni 1920 · † 1990“; ein unbekanntes Datum entfällt.
  „geb.“ bleibt dem Geburtsnamen im Anzeigenamen vorbehalten.
- **Archivierte Personen** tragen in Listen und Suchtreffern die Textmarke
  „archiviert“, ihr Name erscheint gedämpft. Die Kennzeichnung hängt nicht
  allein an der Farbe. Wie die Stammbaumansichten archivierte Personen später
  markieren, bleibt offen (siehe „Bewusst weiterhin offene Fragen zur UI“).
- **Seite einer Person:** Sie zeigt alle Angaben, gegliedert wie das Formular
  (Name, Zur Person, Geburt, Tod und Begräbnis, Notizen). Ein nicht erfasster
  Text erscheint als „nicht erfasst“, ein unbekanntes Datum als „unbekannt“.
- **Geführtes Löschen:** Zuerst fragt die Seite, ob die Person endgültig
  gelöscht werden soll, dann versucht sie das Löschen. Ob Verweise es
  blockieren, entscheidet der Anwendungsfall, nicht die Oberfläche. Bestehen
  Verweise, bleibt alles unverändert; die Seite nennt dann jeden Verweis mit
  den Anzeigenamen der beteiligten Personen, bei Partnerschaften samt ihren
  Lebensereignissen, und bietet „Stattdessen archivieren“ an. Eine eigene
  Vorschau der Verweise vor der Rückfrage gibt es nicht, weil die Seite einer
  Person ihre Beziehungen ohnehin zeigt.

## Beziehungen einer Person

Die Seite einer Person zeigt unter ihren Angaben ihre Eltern, ihre Kinder und
ihre Partnerschaften mit deren Lebensereignissen; dort werden sie erfasst,
geändert und entfernt. Im MVP gilt (entschieden am 29.11.2026):

- **Darstellung:** Jede beteiligte Person erscheint unter ihrem Anzeigenamen
  mit ihren bekannten Lebensdaten und verweist auf ihre Seite. Typ, Art und
  Status stehen als Text dabei, etwa „Liese Mustermann (adoptiert)“ oder „Ehe
  mit Otto Übung (beendet)“; Adoptionen und unbekannte Beziehungsarten sind
  so ohne Farbe unterscheidbar. Archivierte Personen tragen wie in Listen die
  Textmarke „archiviert“.
- **Reihenfolge:** Eltern in der Reihenfolge, in der ihre Beziehungen erfasst
  wurden, Kinder in Geburtsfolge, Partnerschaften und ihre Lebensereignisse
  nach ihren Daten; die Regeln stehen in docs/DOMAIN_MODEL.md
  („Eltern-Kind-Beziehung“, „Partnerschaft“). Geordnet wird in der Domain,
  nicht in der Oberfläche.
- **Zwei Elternplätze:** „Elternteil hinzufügen“ gibt es, solange weniger als
  zwei Elternbeziehungen erfasst sind. Sind es mehr, etwa nach einer Adoption,
  erscheinen trotzdem alle, mit dem Hinweis, wie viele erfasst sind; jede
  lässt sich ändern oder entfernen. Von der Seite eines Elternteils aus („Kind
  hinzufügen“) gibt es keine Obergrenze, weil das Modell beliebig viele
  Elternbeziehungen erlaubt.
- **Wahl der anderen Person:** über die Personensuche, unter den bereits
  erfassten Personen, archivierte markiert. Die Person der Seite selbst wird
  nicht angeboten; den Selbstbezug prüft trotzdem die Domain. Eine neue Person
  wird vorher unter „Neue Person“ angelegt.
- **Ändern:** Von der Seite einer Person aus sind bei einer
  Eltern-Kind-Beziehung Typ und die andere Person änderbar, bei einer
  Partnerschaft Art, Status und die andere Person; die Person der Seite
  bleibt, in einer Partnerschaft an ihrer Stelle im Paar. Bei einem
  Lebensereignis sind Typ und Datum änderbar. Gesendet wird nur, was sich
  geändert hat.
- **Vorbelegung:** Typ der Eltern-Kind-Beziehung sowie Art und Status der
  Partnerschaft sind mit `unbekannt` vorbelegt, wie in der Domain. Für ein
  neues Lebensereignis gibt es keine Vorauswahl; ohne gewählten Typ meldet
  der Anwendungsfall am Feld, dass er fehlt.
- **Entfernen:** Jedes Entfernen fragt vorher nach und sagt, dass die
  Personen erhalten bleiben. Bei einer Partnerschaft nennt die Rückfrage ihre
  Lebensereignisse, die mitentfernt werden, und bestätigt genau diese; hat
  sich der Stand inzwischen geändert, zeigt sie die Meldung des
  Anwendungsfalls und fragt mit dem aktuellen Stand erneut.
- **Meldungen:** Erfolg und Warnungen erscheinen nach dem Speichern oben im
  Abschnitt „Beziehungen“, ungültige Angaben und blockierende Regeln am
  Formular. Ein Kreis in der Abstammung nennt zusätzlich die bestehende Linie,
  jeweils Elternteil → Kind, mit Anzeigenamen. Ändert sich eine Beziehung,
  verschwinden veraltete Meldungen der Seite, etwa die Verweise eines
  blockierten Löschens. Während die Angaben der Person bearbeitet werden, ist
  der Abschnitt ausgeblendet.

## Datenschutz lebender Personen

Die Anwendung ist im MVP privat und lokal; öffentliche Darstellung und
Freigabefunktionen sind ausgeschlossen. Jede Person trägt ein Lebend-Kennzeichen
(`ja`, `nein`, `unbekannt`). Lokal sind alle Angaben voll sichtbar. Im MVP
steuert der Lebend-Status nur Anzeige und Warnungen; eine **Maskierung lebender
Personen im Export ist im MVP nicht enthalten**, sondern eine spätere
Erweiterung (Datenschutz-Export).

Sobald die Maskierung eingeführt wird, gilt sie in beiden Ansichten und im
Export identisch. Die UI darf keine getrennten oder widersprüchlichen
Sichtbarkeits- oder Maskierungsregeln je Ansicht einführen.

## Bewusst weiterhin offene Fragen zur UI

Die fachlichen Kernentscheidungen (Personenfelder, Datumspräzision,
Beziehungssemantik, Datenschutz, Export/Import, interaktiver Umfang) sind
getroffen und in docs/MVP.md und docs/DOMAIN_MODEL.md festgeschrieben. Wie
beide Ansichten im MVP gestaltet sind, steht jeweils unter „Umsetzung“. Offen
bleibt die Gestaltung späterer Erweiterungen:

| Entscheidung | Gezielte Folgefrage |
| --- | --- |
| Generationstiefe | Wie wird die einstellbare Tiefe (später) bedient? |
| Archiv-Einblenden | Wie werden archivierte Personen (später) im Baum ein-/ausgeblendet und markiert? (Linienmuster für Adoptionen und unbekannte Beziehungen sind entschieden, siehe „Klassische Stammbaumansicht“; für Listen und Suchtreffer siehe „Personenverwaltung“.) |
| Medien | Falls Medien später aufgenommen werden: wie werden sie in der UI dargestellt? |

## Prüfkriterien für eine spätere UI-Umsetzung

- Ein identischer fachlicher Datenbestand führt in beiden Ansichten zu
  konsistenten Personen- und Beziehungsinformationen.
- Keine Ansicht enthält eigene Regeln zur Bestimmung von Verwandtschaft oder
  zur Validierung von Beziehungen.
- Unvollständige Daten und die unterschiedlichen Beziehungstypen werden durch
  die UI weder ausgeschlossen noch verfälscht.
- Jede Person erscheint pro Ansicht genau einmal; mehrere Pfade zur selben
  Person erzeugen keine Scheinduplikate.
- Der Lebend-Status wird einheitlich erfasst und angezeigt; eine spätere
  Export-Maskierung lässt sich einheitlich auf beide Ansichten anwenden.
