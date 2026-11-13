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
