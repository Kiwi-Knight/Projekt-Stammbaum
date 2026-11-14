# Offene Punkte aus der Umsetzung

Diese Datei sammelt fachliche Fragen und vorläufige Annahmen, die bei der
Umsetzung der Roadmap-Pakete aufgefallen sind. Sie sind **nicht bestätigt**.
Nach Konsolidierung durch den Benutzer werden sie in die Fachdokumente
(`docs/DOMAIN_MODEL.md`, `docs/MVP.md`, `docs/UI_SPEC.md`) übernommen und hier
entfernt.

## Aus P1 – Teildatum-Wertobjekt

Code: `src/domain/teildatum.ts`.

### Offene Fachentscheidungen

1. **Position unbekannter Datumsangaben beim Sortieren.** Für „unbekannt“ gibt
   es keinen frühestmöglichen Zeitpunkt. `sortiereNachTeildatum` gibt solche
   Einträge deshalb getrennt zurück (`undatiert`, in Eingabereihenfolge) und
   legt keine Position fest. Zu entscheiden ist, ob sie am Anfang, am Ende
   oder als eigene Gruppe erscheinen – einheitlich für beide
   Stammbaumansichten. Relevant spätestens ab P12 (z. B. Reihenfolge von
   Kindern nach Geburtsdatum).
2. **Kalenderprüfung exakter Daten.** Tagesangaben werden nach dem
   gregorianischen Kalender geprüft; der 29.02.1700 wird zum Beispiel
   abgelehnt, weil 1700 gregorianisch kein Schaltjahr ist. Daten aus
   julianisch datierten Quellen lassen sich dann nur mit Monats- oder
   Jahrespräzision erfassen. Zu bestätigen oder durch eine andere Regel zu
   ersetzen (alternative Kalender sind laut DOMAIN_MODEL nicht im MVP).
3. **Plausibilitätsgrenzen für Jahre.** Technisch sind die Jahre 1 bis 9999
   erlaubt; Jahre vor Christus werden nicht unterstützt. Offen ist, ob Angaben
   in der Zukunft oder sehr frühe Jahre gewarnt oder abgelehnt werden sollen
   (eine Warnung gehörte zu P3).

### Vorläufige Annahmen (zur Bestätigung)

- **Anzeige exakter Daten** als „12. Juni 1920“, abgeleitet aus dem Beispiel
  „Juni 1920“ im DOMAIN_MODEL. Jahre unter 1000 erscheinen vierstellig
  („0850“), damit Anzeige und Eingabe zueinander passen.
- **Eingabeformate:** „12.06.1920“, „06.1920“, „1920“, „12. Juni 1920“,
  „Juni 1920“ und „unbekannt“. Jahre sind immer vierstellig; zweistellige
  Jahre werden abgelehnt statt geraten. Eine **leere Eingabe** gilt als
  „unbekannt“.

### Hinweis (Folge einer bestätigten Entscheidung, keine offene Frage)

- Tag und Monat ohne Jahr (z. B. bekannter Geburtstag bei unbekanntem Jahr)
  sind mit den vier bestätigten Präzisionsstufen nicht darstellbar und werden
  bei der Eingabe abgelehnt. Bei Bedarf wäre das eine spätere, additive
  Erweiterung.

## Aus P2 – Domain-Typen & Schemas

Code: `src/domain/person.ts`, `src/domain/eltern-kind-beziehung.ts`,
`src/domain/partnerschaft.ts`, `src/domain/lebensereignis.ts` und
`src/domain/schema-bausteine.ts`.

### Offene Fachentscheidungen

1. **Pflichtangaben einer Person.** DOMAIN_MODEL legt den Felderkatalog fest,
   aber keine Pflichtfelder. Derzeit ist außer der ID keine Angabe Pflicht;
   eine Person ohne Namen ist also möglich. Zu entscheiden ist, ob zum
   Beispiel mindestens Vor- oder Nachname nötig ist – und falls nicht, was die
   Box der klassischen Ansicht („Box zeigt nur den Namen“) dann anzeigt.
   Relevant ab P6 und P11.
2. **Vorbelegung neuer Beziehungen.** Bestätigt ist nur der Standardwert
   `unbekannt` für das Lebend-Kennzeichen. Der Typ einer Eltern-Kind-Beziehung
   sowie Art und Status einer Partnerschaft sind derzeit Pflichtangaben ohne
   Vorbelegung. Zu entscheiden ist, ob jeweils `unbekannt` vorbelegt wird.
   Relevant ab P7 und P11.
3. **Doppelte Eltern-Kind-Beziehung gleichen Typs.** Das Modell erlaubt
   beliebig viele Elternbeziehungen, auch mehrere zwischen denselben zwei
   Personen (z. B. biologisch und adoptiert). Offen ist, ob eine weitere
   Beziehung mit gleicher Eltern- und Kindperson **und gleichem Typ**
   abgelehnt, gewarnt oder zugelassen wird. Relevant für P3 und P7.

### Vorläufige Annahmen (zur Bestätigung)

- **ID-Format:** Stabile IDs sind UUIDs in Kleinbuchstaben
  (`xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`), wie `crypto.randomUUID()` sie
  erzeugt. Andere Schreibweisen werden abgelehnt statt umgeschrieben, damit
  eine ID über Speicherung, Export und Import zeichengleich bleibt. Vergeben
  werden IDs außerhalb der Domain-Funktionen (z. B. in den Use-Cases), damit
  diese deterministisch testbar bleiben.
- **Nicht erfasste Angaben:** Leerraum am Rand von Texten wird entfernt; ein
  leerer Text wird als `null` gespeichert, ein nicht erfasstes Datum als
  Teildatum `unbekannt`. Jede gespeicherte Person hat damit stets alle Felder.
- **Vollständige Datensätze:** Die Entitätsschemas verlangen jedes Feld. Ein
  unvollständiger Datensatz (z. B. beim Import) wird mit einer Meldung je
  fehlender Angabe abgelehnt statt still ergänzt. Standardwerte setzt nur das
  Anlegen einer neuen Person (`neuePersonSchema` und `erstellePerson`).
- **Werte der Auswahllisten** exakt wie in DOMAIN_MODEL, einschließlich der
  Schreibweise: `Ehe`, `Partnerschaft`, `Heirat`, `Scheidung` und `Trennung`
  groß, alle übrigen Werte (`ja`, `bestehend`, `biologisch`, `unbekannt` …)
  klein. Damit werden sie Teil des Austauschformats (P9).
- **Archiv-Kennzeichen** als Feld `archiviert` der Person; eine neue Person
  ist nicht archiviert. Abgeleitet aus „Personen können im MVP archiviert
  werden“.
- **Beteiligte einer Partnerschaft** als Paar `personIds` ohne Rollen. Die
  Reihenfolge hat keine fachliche Bedeutung, wird aber unverändert
  gespeichert.

### Hinweis (Abgrenzung laut ROADMAP, keine offene Frage)

- Die Schemas prüfen nur die Struktur einzelner Datensätze. Selbstbezug,
  Zyklen und „zwei verschiedene Personen“ in einer Partnerschaft sind laut
  ROADMAP Regeln der Domain-Validierung (P3). Eine Beziehung ohne Elternperson
  lehnt bereits das Schema ab, weil es eine gültige Elternteil-ID verlangt.
