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
  wird je Person geführt. Im MVP steuert er nur Anzeige und Warnungen; eine
  Maskierung im Export (Datenschutz-Export) ist eine spätere Erweiterung und
  gilt dann zentral statt pro Ansicht.

## Fachliche Konzepte

### Person

Eine Person repräsentiert eine identifizierbare Person im Stammbaum. Eine
stabile fachliche Identität ermöglicht, dass Beziehungen, Ereignisse sowie
Import und Export unabhängig von einer konkreten Anzeige oder Speicherung auf
die Person verweisen können. Die Identität ist eine UUID in Kleinbuchstaben
(`xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`); sie wird beim Anlegen vergeben und
über Speicherung, Export und Import zeichengleich beibehalten. Andere
Schreibweisen werden abgelehnt statt umgeschrieben. Dasselbe gilt für
Eltern-Kind-Beziehungen, Partnerschaften und Lebensereignisse.

Der verbindliche Felderkatalog für das MVP ist ein **erweiterter Kern** aus
Einzelwert-Feldern:

- Vorname und Nachname,
- Geburtsname,
- Geschlecht (optional, freie Angabe),
- Geburtsdatum und Geburtsort,
- Sterbedatum und Sterbeort,
- Begräbnisort,
- Beruf (ein Freitextfeld),
- Notizen (Freitext),
- ein Lebend-Kennzeichen (`ja`, `nein`, `unbekannt`, manuell gesetzt;
  Standardwert `unbekannt`).

Die Datumsfelder werden als Teildatum geführt (siehe unten). Angaben, die von
Natur aus **mehrfach oder zeitabhängig** sind – mehrere Wohnorte, mehrere
Berufe, mehrere Namensvarianten/Schreibweisen sowie Quellen – gehören **nicht**
zum MVP. Sie werden später als eigene Datensätze ergänzt, ohne den Kern
aufzugeben. Die Grundstruktur hält diese Erweiterung additiv offen.

Außer der Identität ist **keine Angabe Pflicht**; eine Person kann auch ohne
Namen erfasst werden (z. B. „erste Ehefrau von X, Name unbekannt“). Ein
fehlender Name wird nicht durch einen Ersatztext gespeichert; wie eine Person
angezeigt wird, auch mit fehlenden Namensteilen, regelt der Anzeigename in
docs/UI_SPEC.md („Umgang mit Personen- und Beziehungsdaten“). Nicht erfasste
Angaben haben genau eine Form: Leerraum am Rand von Textangaben wird entfernt,
und ein leerer Text gilt als nicht erfasst. **Notizen** werden davon abweichend
Zeichen für Zeichen gespeichert; nur eine Notiz ohne sichtbaren Inhalt gilt als
nicht erfasst. Ein nicht erfasstes Datum ist das Teildatum `unbekannt`.

Geburt und Tod werden im MVP als Personenfelder geführt (nicht zusätzlich als
Lebensereignis), um Doppelpflege der Geburts-/Sterbedaten zu vermeiden. Die
Lebensereignis-Entität bleibt davon unberührt generisch und erweiterbar.

Eine Person kann an mehreren Eltern-Kind-Beziehungen, Partnerschaften und
Lebensereignissen beteiligt sein. Geschlecht, Name, Familienstand oder eine
bestimmte UI-Darstellung dürfen dabei keine Beziehung implizit erzeugen oder
beschränken.

Personen können im MVP **archiviert** werden. Archivieren blendet eine Person
aus und erhält alle Verweise. Das Archiv-Kennzeichen ist eine Ja/Nein-Angabe der
Person; eine neu angelegte Person ist nicht archiviert. Neue Verweise auf eine
archivierte Person sind erlaubt, lösen aber eine Warnung aus (siehe Abschnitt
„Validierung und Warnungen“). Archivieren und Wiederherstellen lassen sich
wiederholen: Ist eine Person schon archiviert bzw. nicht archiviert, ändert
sich nichts, und es gibt im MVP keine Fehlermeldung. **Endgültiges Löschen**
ist ein eigener, expliziter Schritt; es wird blockiert bzw. warnt, solange noch
Beziehungen oder Ereignisse auf die Person zeigen. Bestehende Verweise dürfen
durch Archivieren oder Löschen nicht stillschweigend zerstört werden.

Die **Suche** findet Personen über ihre Namen: Jedes Wort des Suchbegriffs muss
im Vor-, Nach- oder Geburtsnamen vorkommen, auch als Teil davon; „erika muster“
findet also „Erika Musterfrau“. Verglichen wird normalisiert wie beim
Duplikatvergleich (siehe Abschnitt „Validierung und Warnungen“): „Mueller“
findet „Müller“, „Rene“ findet „René“. Archivierte Personen werden gefunden und
als archiviert gekennzeichnet. Ein leerer Suchbegriff liefert alle Personen. Im
MVP durchsucht die Suche nur die Namen, und die Treffer stehen in der
Reihenfolge ihrer Erfassung; eine alphabetische Sortierung ist eine spätere
Erweiterung.

### Eltern-Kind-Beziehung

Eine Eltern-Kind-Beziehung ordnet eine Elternperson und eine Kindperson als
eigenständigen fachlichen Sachverhalt einander zu. Sie trägt einen **Typ**:
`biologisch`, `adoptiert`, `sozial` oder `unbekannt`.

Fachlich bestätigt sind:

- Der Typ `unbekannt` bedeutet: Die **Elternperson ist bekannt/erfasst, aber die
  Art** der Beziehung (biologisch/adoptiert/sozial) ist nicht bekannt.
- **Keine leeren Beziehungen:** Eine unbekannte Elternidentität wird nicht
  gespeichert – es gibt dann schlicht **keine** Beziehung (optional ein Hinweis
  im Notizfeld des Kindes). Es gibt keinen Platzhalter und keine Beziehung ohne
  konkrete Elternperson.
- **Modell offen, Oberfläche begrenzt:** Datenmodell und Datenbank erlauben
  beliebig viele typisierte Elternbeziehungen – auch eine biologische und eine
  adoptierte gleichzeitig. Die MVP-Oberfläche zeigt zwei Elternplätze; das
  Einblenden weiterer Eltern bzw. paralleler Arten ist eine spätere
  UI-Erweiterung ohne Schema-Migration.
- Der Typ erlaubt Adoptionen und andere nicht-biologische Bezüge, ohne sie als
  Sonderfall zu behandeln. `adoptiert` deckt die rechtliche, `sozial` die
  soziale Elternschaft (Stief-/Pflegeverhältnis) ab.
- Eine Beziehung verweist nur auf **erfasste Personen**: Eltern- und Kindperson
  müssen als Person erfasst sein.
- **Keine doppelte Beziehung:** Dieselbe Elternperson, dieselbe Kindperson und
  derselbe Typ werden nur einmal erfasst; ein zweiter gleicher Eintrag wird
  abgelehnt. Verschiedene Typen zwischen denselben Personen (z. B. biologisch
  und adoptiert) bleiben erlaubt.
- Der Typ einer neuen Beziehung ist mit `unbekannt` **vorbelegt**.
- Beim **Ändern** einer Beziehung sind Personen und Typ änderbar; die ID bleibt
  erhalten.
- **Reihenfolge** (entschieden am 29.11.2026): Die Eltern einer Person stehen
  in der Reihenfolge, in der ihre Beziehungen erfasst wurden. Ihre Kinder
  stehen in Geburtsfolge nach der Regel für gemischte Präzision (Abschnitt
  „Sortierung gemischter Präzision“); Kinder mit unbekanntem Geburtsdatum
  folgen am Ende in der Reihenfolge, in der ihre Beziehungen erfasst wurden.
  Die Reihenfolge ist reine Darstellung und gilt gleich für die Seite einer
  Person und beide Stammbaumansichten.

Die getrennte Modellierung hält insbesondere folgende Fälle offen: unbekannte
oder nicht erfasste Eltern, Adoptionen, mehrere relevante Elternbeziehungen
sowie unvollständige oder widersprüchliche historische Überlieferungen.

Eine Beziehung kann künftig weitere Angaben tragen (Zeitraum,
Sicherheitseinschätzung, Quellen). Diese gehören nicht zum MVP.

Für das MVP gelten als **Validierungs-Minimum**: keine Person als eigener
Elternteil (Selbstbezug), keine Zyklen in Eltern-Kind-Beziehungen, keine
doppelte Beziehung gleichen Typs und eine Duplikat-**Warnung** für Personen
(kein harter Block). Es findet **keine automatische Zusammenführung** statt –
der Benutzer entscheidet. Diese Regeln werden zentral validiert und für
Benutzer verständlich zurückgemeldet; die genauen Regeln stehen im Abschnitt
„Validierung und Warnungen“. Darüber hinausgehende zeitliche oder logische
Prüfungen bleiben wegen der nur teilweise bekannten Datumsangaben bewusst
leichtgewichtig.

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
automatisch aus Ereignissen abgeleitet. Widerspricht der Status den erfassten
Ereignissen (z. B. Status `bestehend` trotz vorhandenem Scheidungsereignis),
erscheint eine **nicht-blockierende Warnung**; die Eingabe gewinnt. Ebenso
warnt die Anwendung, wenn die Art den Ereignissen widerspricht (Heirat oder
Scheidung bei der Art `Partnerschaft`). Welche Ereignisse Status und Art
widersprechen, regelt der Abschnitt „Validierung und Warnungen“. Eine
Partnerschaft umfasst genau zwei verschiedene Personen. Sie bilden ein Paar
**ohne Rollen**; ihre Reihenfolge hat keine fachliche Bedeutung. Art und
Status einer neuen Partnerschaft sind mit `unbekannt` **vorbelegt**.

Beim **Ändern** einer Partnerschaft sind Art, Status und die beiden Personen
änderbar; die ID und die verknüpften Lebensereignisse bleiben erhalten. Eine
falsch gewählte Person lässt sich so in einem Schritt korrigieren. Wird bei
einer Partnerschaft mit Ereignissen eine oder beide Personen ausgetauscht,
erscheint eine Warnung (siehe Abschnitt „Validierung und Warnungen“).

Eine Partnerschaft lässt sich **entfernen**. Hängen Lebensereignisse an ihr,
werden sie nach ausdrücklicher Bestätigung im selben Schritt mitentfernt: ganz
oder gar nicht. Die Bestätigung nennt die Ereignisse, die mitentfernt werden.
Hat sich der Bestand seit der Rückfrage geändert, weil ein Ereignis
hinzugekommen oder weggefallen ist, wird nichts entfernt, und die Rückfrage
kommt erneut mit dem aktuellen Stand. Ohne Ereignisse braucht das Entfernen
keine Bestätigung. Das Mitentfernen ist eine bewusste Ausnahme; beim Löschen
einer Person wird weiterhin nichts automatisch mitgelöscht.

Wichtig für die Vermeidung von Doppelpflege: **Datumsfakten wie Heirat,
Scheidung oder Trennung leben nicht an der Partnerschaft selbst, sondern
ausschließlich als verknüpfte Lebensereignisse** (siehe unten). Die
Partnerschaft trägt also keine eigenen Datumsfelder. Beginn und Ende ergeben
sich bei Bedarf aus den zugehörigen Ereignissen.

**Wiederheirat desselben Paares** wird als **zwei getrennte Partnerschaften**
modelliert – jede mit ihren eigenen Heirats-/Scheidungsereignissen, ihrem Status
und ihrer Zeitspanne. Mehrere Partnerschaften zwischen denselben Personen sind
dadurch erlaubt. Mehrere Partnerschaften einer Person werden über ihre
Ereignisdaten geordnet; fehlen Daten, wird **keine Reihenfolge erzwungen** und
keine Chronologie erfunden. Genauer (entschieden am 29.11.2026): Maßgeblich ist
der frühestmögliche Zeitpunkt des frühesten datierten Lebensereignisses einer
Partnerschaft, nach der Regel für gemischte Präzision. Partnerschaften ohne
datiertes Ereignis stehen am Ende, in der Reihenfolge ihrer Erfassung. Die
Lebensereignisse einer Partnerschaft stehen nach ihrem Datum, undatierte am
Ende.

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

Ein neues Lebensereignis braucht einen Typ und eine Partnerschaft; einen Typ
`unbekannt` gibt es im Starterkatalog nicht. Ohne Angabe ist das Datum
`unbekannt`, wie bei einem leeren Datumsfeld. Eine Partnerschaft kann mehrere
Ereignisse desselben Typs tragen, etwa eine standesamtliche und eine
kirchliche Trauung; im MVP gibt es dazu keinen Hinweis.

Ein Lebensereignis lässt sich **ändern** und **entfernen**. Änderbar sind Typ
und Datum; die Zuordnung zur Partnerschaft bleibt fest. Ein falsch zugeordnetes
Ereignis wird entfernt und bei der richtigen Partnerschaft neu angelegt. Weil
nichts auf ein Ereignis verweist, ist das Entfernen jederzeit möglich. Die
Warnungen zur Partnerschaft richten sich stets nach den aktuell erfassten
Ereignissen: Anlegen und Ändern eines Ereignisses melden alle Warnungen zu
seiner Partnerschaft nach dem neuen Stand, das Entfernen meldet keine.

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

**Eingabe und Anzeige im MVP:** Angezeigt wird „12. Juni 1920“, „Juni 1920“,
„1920“ oder „unbekannt“. Eingegeben werden kann „12.06.1920“ (auch
„1.6.1920“), „06.1920“, „1920“, „12. Juni 1920“, „Juni 1920“ oder „unbekannt“;
Monatsnamen werden ausgeschrieben, Groß- und Kleinschreibung spielt keine
Rolle, und ein leeres Feld gilt als `unbekannt`. Jede Anzeige lässt sich
unverändert wieder eingeben. Jahre werden im MVP immer vierstellig eingegeben
und angezeigt (z. B. „0850“); eine zweistellige Jahreszahl wird abgelehnt statt
geraten. Erlaubt sind die Jahre 1 bis 9999; Jahre vor Christus werden nicht
unterstützt.

**Kalender im MVP:** Tagesgenaue Daten werden nach dem gregorianischen Kalender
geprüft. Ein julianisch datierter Tag, den es gregorianisch nicht gibt (z. B.
29.02.1700), wird mit Monats- oder Jahrespräzision erfasst; der Tag kann in den
Notizen stehen.

**Plausibilität im MVP:** Jahreszahlen werden nicht auf Plausibilität geprüft;
auch Daten in der Zukunft lösen keine Warnung aus.

**Sortierung gemischter Präzision:** stabil nach dem frühestmöglichen Zeitpunkt
der jeweiligen Angabe. Die Anzeige zeigt die tatsächliche Präzision (z. B.
„1920" bzw. „Juni 1920"). Überlappen zwei Angaben, sodass ihre Reihenfolge nicht
sicher bestimmbar ist, wird **keine Reihenfolge behauptet** und kein
Ersatz-/Mittelwert berechnet. Einträge mit **unbekanntem Datum** stehen nach
allen datierten Einträgen, untereinander in der Reihenfolge ihrer Erfassung.
Das ist eine reine Darstellungsreihenfolge und behauptet keine zeitliche
Abfolge; sie gilt für beide Ansichten gleich.

Bewusst **nicht** im MVP: ungefähre Angaben (ca.), Angaben wie „vor" oder
„nach", Zeiträume sowie alternative historische Kalender und Umrechnungen.
Diese bleiben spätere Erweiterungen. Das Teildatum wird jedoch so entworfen,
dass ein solcher Qualifizierer später **additiv** ergänzt werden kann (keine
Migration).

Ein fehlendes Sterbedatum darf nicht als Nachweis verstanden werden, dass eine
Person lebt; der Lebend-Status wird stattdessen über das eigene
Personen-Kennzeichen (`ja`, `nein`, `unbekannt`) geführt.

## Validierung und Warnungen

Die folgenden Regeln werden zentral in der Domain geprüft und gelten für beide
Ansichten gleich. **Blockierende Regeln** verhindern das Speichern und nennen
den Grund verständlich. **Warnungen** blockieren nie und ändern nichts
automatisch; die Eingabe gewinnt. Anlegen und Ändern speichern trotz Warnung
und melden die Warnungen mit dem Ergebnis; eine Rückfrage vor dem Speichern
gibt es im MVP nicht. Ein Quittieren oder Ausblenden einzelner
Warnungen ist im MVP nicht vorgesehen: Eine Warnung erscheint bei jeder Prüfung
erneut, solange ihr Anlass besteht.

### Blockierende Regeln

- **Erfasste Personen:** Eine Eltern-Kind-Beziehung verweist nur auf erfasste
  Eltern- und Kindpersonen, eine Partnerschaft nur auf zwei erfasste Personen.
- **Kein Selbstbezug:** Niemand ist sein eigener Elternteil.
- **Keine Zyklen:** Niemand wird über Eltern-Kind-Beziehungen sein eigener
  Vorfahre. Geprüft wird über alle Beziehungstypen, auch `adoptiert` und
  `sozial`. Mehrere Linien zu denselben Vorfahren (Ahnenschwund, z. B. bei einer
  Cousinenehe) sind kein Zyklus. Die Meldung nennt die kürzeste bestehende
  Abstammungslinie; die Oberfläche zeigt die Personen darin mit ihrem
  Anzeigenamen.
- **Keine doppelte Elternbeziehung:** Dieselbe Eltern- und Kindperson mit
  demselben Typ gibt es nur einmal.
- **Zwei verschiedene Personen** je Partnerschaft.

Wird eine Beziehung geändert, bleibt ihre bisherige Fassung (gleiche ID) bei der
Prüfung unberücksichtigt, damit sie sich nicht selbst als Konflikt meldet.

### Warnungen

- **Mögliches Duplikat** beim Anlegen oder Bearbeiten einer Person:
  - Die Vornamen stimmen überein, und der Nach- oder Geburtsname der einen
    Person stimmt mit dem Nach- oder Geburtsnamen der anderen überein (z. B.
    „Maria Schmidt, geb. Müller“ und „Maria Müller“). Fehlende Namen gelten
    nicht als gleich.
  - Die Geburtsangaben überlappen (z. B. „1920“ und „Juni 1920“), oder bei
    beiden ist das Geburtsdatum unbekannt. Ist es nur bei einer Person
    unbekannt, wird nicht gewarnt.
  - Namen werden normalisiert verglichen: Groß- und Kleinschreibung, Leerraum
    und gleichwertige Unicode-Schreibweisen spielen keine Rolle; ä/ae, ö/oe,
    ü/ue und ß/ss gelten als gleich, Akzente werden ignoriert (é = e), und ein
    Bindestrich zählt wie ein Leerzeichen. Ähnlichkeit nach Klang (z. B.
    Meier/Meyer) wird nicht geprüft. Gespeichert wird immer die Eingabe.
  - Gemeinsame Elternpersonen, gleich welchen Beziehungstyps, verstärken den
    Verdacht und werden in der Meldung genannt; allein lösen sie keine Warnung
    aus.
  - Archivierte Personen werden einbezogen und in der Meldung als archiviert
    gekennzeichnet.
- **Partnerschaftsstatus:** Der Status `bestehend` widerspricht einem
  Scheidungsereignis (bei jeder Art) und einem Trennungsereignis bei der Art
  `Partnerschaft`. Bei einer `Ehe` (getrennt lebend, aber verheiratet) und bei
  der Art `unbekannt` ist eine Trennung kein Widerspruch.
- **Art der Partnerschaft:** Die Art `Partnerschaft` (nicht ehelich)
  widerspricht einem Heirats- und einem Scheidungsereignis, etwa weil die Art
  nach der Heirat nicht angepasst wurde. Bei der Art `unbekannt` und bei einer
  Trennung gibt es keinen Hinweis. Die Art wird nie automatisch geändert.
- **Lebend-Status:** Das Kennzeichen steht auf `ja`, obwohl ein Sterbedatum
  (jede Genauigkeit außer `unbekannt`), ein Sterbeort oder ein Begräbnisort
  erfasst ist. Das Kennzeichen wird nie automatisch geändert.
- **Verweis auf eine archivierte Person:** Eine Eltern-Kind-Beziehung oder
  Partnerschaft darf auf eine archivierte Person verweisen; die Warnung weist
  darauf hin, dass die Person erst nach dem Wiederherstellen im Stammbaum
  erscheint.
- **Person einer Partnerschaft ausgetauscht:** Wird beim Ändern einer
  Partnerschaft, an der Lebensereignisse hängen, eine oder beide Personen
  ausgetauscht, weist eine Warnung darauf hin, dass die Ereignisse nun zum
  geänderten Paar gehören. Sie nennt die bisherigen und die neuen Personen
  sowie die betroffenen Ereignisse. So fällt auf, wenn eigentlich eine neue
  Partnerschaft gemeint war (etwa ein neuer Partner statt einer Korrektur). Ein
  bloßes Vertauschen der Reihenfolge ist kein Austausch.

## Gemeinsame Datenbasis und Darstellung

Die Domain liefert Personen, Beziehungen und Ereignisse als gemeinsame
fachliche Grundlage. Die klassische und die interaktive Stammbaumansicht
wählen daraus jeweils eine Darstellung, verwalten aber keine abweichenden
Beziehungen und keine eigenen Validierungsregeln.

Welche Informationen sichtbar, ausgeblendet, zusammengefasst oder als unsicher
markiert werden, ist eine Darstellungsentscheidung. Sie darf die gespeicherten
fachlichen Angaben nicht verändern.

**Sanduhr** (entschieden am 29.11.2026): Beide Stammbaumansichten zeigen die
Sanduhr um eine gewählte Person. Wer dazugehört, bestimmt die Domain
(`bildeSanduhr`), für beide Ansichten gleich:

- Dazu gehören die gewählte Person, ihre Vorfahren und Nachkommen über alle
  Generationen, ihre Partner und ihre Geschwister. Geschwister sind alle
  Personen, die mit ihr mindestens einen nicht archivierten Elternteil teilen,
  gleich welchen Typs die Beziehungen sind; Halbgeschwister und Geschwister
  über eine Adoption gehören also dazu. Partner von Vorfahren und Nachkommen
  erscheinen nur, wenn sie selbst Vorfahr oder Nachkomme sind. Seitenlinien
  wie Onkel, Tanten, Neffen und Nichten gehören nicht dazu (spätere
  Erweiterung, `docs/NACH_MVP.md`).
- Jede Person erscheint genau einmal, in der Generation ihres kürzesten Weges
  zur gewählten Person; bei gleich langen Wegen zählt der erste in der
  Reihenfolge der Domain. Jeder weitere Weg bleibt als Beziehung erhalten und
  führt in der Ansicht zur selben Person.
- Archivierte Personen sind ausgeblendet, und mit ihnen alles, was nur über
  sie erreichbar wäre; so entsteht keine Beziehung, die nicht erfasst ist. Um
  eine archivierte Person gibt es keine Sanduhr.
- Zur Sanduhr gehören alle Eltern-Kind-Beziehungen und Partnerschaften
  zwischen ihren Personen. Eltern, Kinder und Partnerschaften stehen in
  derselben Reihenfolge wie auf der Seite einer Person (Abschnitte
  „Eltern-Kind-Beziehung“ und „Partnerschaft“), Geschwister in Geburtsfolge
  mit unbekannten Geburtsdaten am Ende.

Lokal sind alle Angaben voll sichtbar. Der Lebend-Status wird je Person erfasst
(Standardwert `unbekannt`) und steuert im MVP nur Anzeige und Warnungen. Eine
**Maskierung lebender Personen im Export ist im MVP nicht enthalten**, wird aber
durch das erfasste Kennzeichen vorbereitet.

**Export-Strategie:**

- **MVP – Voll-Backup:** genau ein Export als vollständige, verlustfreie
  Sicherung **ohne Maskierung**, gedacht zur Wiederherstellung.
- **Später – Datenschutz-Export:** eine zweite Exportart mit **Vollmaskierung**.
  Dabei bleiben Personen-Knoten und Beziehungen erhalten (Baumstruktur), während
  die persönlichen Angaben von Personen mit Lebend-Status `ja` **oder**
  `unbekannt` entfernt werden. Ein solcher Export ist als „reduziert"
  gekennzeichnet und nicht zur vollständigen Wiederherstellung bestimmt.

Persistenz, Import und Export müssen die Verweise zwischen Personen,
Beziehungen und Ereignissen sowie die tatsächlich bekannte Datumspräzision
erhalten. Als Austauschformat dient im MVP ein **eigenes, versioniertes
JSON-Format** mit stabilen IDs, das eine verlustfreie Rundreise garantiert. Der
**Import** erfolgt im MVP **nur in eine leere Datenbank**; das Zusammenführen
mit einem bestehenden Bestand ist eine spätere Erweiterung. Ein GEDCOM-Export
bleibt ebenfalls eine spätere Erweiterung.

Die Werte der Auswahllisten werden in genau der hier verwendeten Schreibweise
gespeichert und exportiert: `Ehe`, `Partnerschaft`, `Heirat`, `Scheidung` und
`Trennung` groß, alle übrigen Werte klein. Gespeicherte und importierte
Datensätze enthalten stets jedes Feld, nicht erfasste Angaben in ihrer leeren
Form. Ein unvollständiger Datensatz wird beim Import mit einer Meldung je
fehlender Angabe abgelehnt statt still ergänzt; Standardwerte und
Vorbelegungen gelten nur beim Anlegen.

**Aufbau des Voll-Backups** (entschieden am 28.11.2026): ein JSON-Objekt mit
der Formatversion `schemaVersion` (eine ganze Zahl, im MVP `1`) und den Listen
`personen`, `elternKindBeziehungen`, `partnerschaften` und
`lebensereignisse`. Jeder Datensatz hat genau die Felder und Werte seines
fachlichen Konzepts; jede Liste steht in Erfassungsreihenfolge. Weitere
Angaben, etwa ein Erstellungszeitpunkt, gehören im MVP nicht dazu
(`docs/NACH_MVP.md`). Eine neue Formatversion entsteht nur, wenn sich der
Aufbau ändert. Ältere Formatversionen bleiben importierbar, damit sich jedes
Voll-Backup auch mit späteren Versionen der Anwendung wiederherstellen lässt;
eine neuere oder unbekannte Formatversion wird abgelehnt.

**Prüfung beim Import** (entschieden am 28.11.2026): Der Import prüft jeden
Datensatz wie das Erfassen über die Anwendung: alle Felder und Werte, jede ID
nur einmal je Liste, Verweise nur auf Datensätze derselben Datei und die
blockierenden Regeln aus „Validierung und Warnungen“. Jede
Eltern-Kind-Beziehung wird dabei gegen die vor ihr stehenden geprüft, als
würden die Einträge nacheinander angelegt. Gemeldet werden alle gefundenen
Mängel mit ihrer Fundstelle, zuerst zur Formatversion, dann zu den einzelnen
Datensätzen, dann zu ihrem Zusammenhang. Erst eine fehlerfreie Datei wird in
eine leere Datenbank übernommen, ganz oder gar nicht. Warnungen meldet der
Import nicht erneut: Sie blockieren nie und sind beim Erfassen bereits
erschienen.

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
| Erweiterte Validierung | Welche zeitlichen/logischen Prüfungen jenseits des MVP-Minimums sind nötig? | Zentrale Domain-Validierung |
| Mehrfach-Datensätze | Mehrere Wohnorte, mehrere Berufe und Quellen als eigene Datensätze | Modell-Erweiterung, UI |
| Namensvarianten | Mehrere/frühere Namen und Schreibweisen mit Zeiträumen | Suche, Anzeige, Modell |
| Unscharfe Daten | Qualifizierer ca./vor/nach/zwischen (additiv zum Teildatum) | Speicherung, Validierung, Sortierung |
| Datenschutz-Export | Zweite Exportart mit Vollmaskierung lebender/unbekannter Personen | Export, Datenschutz |
| Merge-Import | Zusammenführen mit bestehendem Bestand (IDs, Duplikate, Konflikte) | Import, Portabilität |
| Feinere Elternschaft | Getrennte Achsen biologisch/rechtlich/sozial | Modell, Validierung |
| GEDCOM | Welcher GEDCOM-Umfang wird später unterstützt? | Portabilität |
| Medien | Werden Medien später ausgeschlossen, verlinkt oder lokal verwaltet? | Speichergrenzen, Datenschutz, Backups |

Bis diese Punkte entschieden sind, darf keine Implementierung stillschweigend
eine fachliche Semantik festschreiben.

MVP-Festlegungen, die nach dem MVP überprüft oder erweitert werden können,
sowie Hinweise dazu sammelt docs/NACH_MVP.md.
