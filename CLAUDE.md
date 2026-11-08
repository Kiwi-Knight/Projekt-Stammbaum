# Projektleitlinien

## Produktkontext

Dieses Projekt ist eine private Stammbaum-Webanwendung. Das MVP wird lokal von
einem einzelnen Benutzer verwendet. Benutzerkonten, Anmeldung, Rollen,
Freigaben und öffentliche Profile gehören nicht zum MVP.

Die Architektur soll einen späteren Betrieb mit mehreren Benutzern oder auf
externem Hosting ermöglichen, ohne diese Funktionen vorwegzunehmen. Bevorzugt
wird ein kleiner, verlässlicher MVP gegenüber vorzeitiger Komplexität.

Die klassische und die interaktive Stammbaumansicht verwenden dieselbe
fachliche Datenbasis. Sie dürfen keine eigenen Regeln für Personen oder
Beziehungen einführen.

## Arbeitsregeln

- Vor Änderungen die betroffenen Dokumente und den vorhandenen Kontext lesen.
- Eine zusammenhängende Änderung nach der anderen umsetzen.
- Bestehendes Verhalten erhalten, sofern der Auftrag es nicht ausdrücklich
  ändert.
- Fachlogik von UI-Komponenten und Infrastruktur trennen.
- Ungeklärte fachliche Fragen als **offene Fachentscheidungen** kennzeichnen;
  sie dürfen nicht stillschweigend als Anforderungen umgesetzt werden.
- Annahmen, Nicht-Ziele und verbleibende Risiken im Arbeitsergebnis benennen.
- Keine Abhängigkeiten ohne begründeten Nutzen ergänzen.
- Niemals Geheimnisse oder reale Familien- beziehungsweise Personendaten im
  Repository speichern.
- Für Code bevorzugt deterministische Testdaten und automatisierte Tests
  verwenden.
- Projektdokumentation wird auf Deutsch und in UTF-8 gepflegt.

## Abschlusskriterien

Für Codeänderungen gilt:

1. Das beauftragte Verhalten ist umgesetzt.
2. Ungültige Eingaben erhalten einen expliziten, für Benutzer verständlichen
   Fehlerpfad.
3. Fokussierte Tests decken das geänderte Verhalten ab.
4. Der dokumentierte lokale Befehl funktioniert weiterhin.
5. Auswirkungen auf Import, Export und Datenschutz sind geprüft, soweit sie
   relevant sind.

Für reine Dokumentationsaufträge gilt stattdessen:

1. Bestätigte Entscheidungen, offene Fachentscheidungen und Nicht-Ziele sind
   klar voneinander getrennt.
2. Verweise, Dateipfade, Sprache und UTF-8-Darstellung sind geprüft.
3. Die Dokumentation schreibt keine unbestätigten fachlichen Regeln fest.

## Daten, Datenschutz und Portabilität

- Datenbankzugriffe bleiben hinter einer kleinen Repository- oder
  Service-Grenze.
- Dateispeicher bleibt konfigurierbar und austauschbar.
- Deployment-spezifische Werte kommen aus Umgebungsvariablen.
- Migrationen sowie ein dokumentierter Backup-, Export- und Importpfad sind
  Teil des Produkts. Austauschformat ist ein eigenes, versioniertes JSON mit
  stabilen IDs und verlustfreier Rundreise. Im MVP gibt es ein Voll-Backup
  (ohne Maskierung); der Import erfolgt nur in eine leere Datenbank.
  Datenschutz-Export mit Maskierung, Merge-Import und GEDCOM sind spätere
  Erweiterungen. Die Anwendung ist im MVP nur über `localhost` erreichbar.
- Angaben zu lebenden Personen sind besonders schützenswert. Jede Person trägt
  ein Lebend-Kennzeichen (Standardwert `unbekannt`); lokal sind Angaben voll
  sichtbar. Im MVP steuert der Status nur Anzeige und Warnungen; eine
  Export-Maskierung (dann zentral für beide Ansichten) ist spätere Erweiterung.
- Das MVP benötigt keine Benutzer-, Rollen- oder Session-Logik. Eine spätere
  Mehrbenutzerfähigkeit wird durch klare Schichtengrenzen vorbereitet, nicht
  durch vorgezogene Authentifizierungsfunktionen.

## Architekturrahmen

Die technische Ausgangsbasis und die Schichtengrenzen sind in
docs/ARCHITECTURE.md beschrieben. Das fachliche Datenmodell steht in
docs/DOMAIN_MODEL.md; Anforderungen an die beiden Stammbaumansichten stehen in
docs/UI_SPEC.md. Bei widersprüchlichen oder fehlenden Fachregeln wird die
Entscheidung zuerst dort als offen dokumentiert, bevor Implementierungsarbeit
beginnt.

Die Codierung ist in kleine Aufgabenpakete zerlegt; Einstieg und Kickoff-Regel
für jede Session stehen in docs/ROADMAP.md.
