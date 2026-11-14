# Architekturentscheidung für das MVP

## Kontext und Leitplanken

Das MVP ist eine lokale Anwendung für genau einen Benutzer. Es enthält keine
Benutzerkonten, Anmeldung, Rollen, Sitzungen, Freigaben oder öffentlichen
Profile. Eine spätere Mehrbenutzer- und Hosting-Variante ist ein
Architekturziel, aber kein gegenwärtiger Funktionsumfang.

Die Anwendung stellt denselben fachlichen Datenbestand in zwei gleichwertigen
Stammbaumansichten dar: einer klassischen und einer interaktiven Ansicht.
Personen, Eltern-Kind-Beziehungen, Partnerschaften und Lebensereignisse werden
zentral modelliert und persistiert. Keine Ansicht besitzt eine eigene
Beziehungslogik oder eine abweichende Datenhaltung.

## Technische Ausgangsbasis

- **Sprache und UI:** TypeScript und React
- **Webframework:** Next.js mit serverseitigen Routen für Datenzugriffe
- **Datenbank:** PostgreSQL, lokal über Docker Compose
- **Datenzugriff:** Drizzle ORM mit versionierten Migrationen
- **Validierung:** eine gemeinsame Schema-Schicht, zum Beispiel Zod
- **Stammbaumdarstellung:** zunächst eine eigene einfache Darstellung; eine
  Diagramm-Bibliothek erst nach stabiler Beziehungslogik
- **Deployment:** Container und Umgebungsvariablen ohne
  anbieterabhängige Kern-APIs

PostgreSQL wird von Beginn an verwendet, damit Beziehungen, Transaktionen,
Migrationen und Backups unter produktionsnahen Bedingungen geprüft werden
können. Docker ist für die Entwicklung optional; die Anwendungsgrenzen bleiben
unabhängig davon gleich.

## Schichtengrenzen

1. **Domain**  
   Enthält die fachlichen Konzepte Person, Eltern-Kind-Beziehung,
   Partnerschaft und Lebensereignis sowie Validierung, Traversierung und
   Import-/Exportregeln. Sie importiert weder React noch Datenbankcode. Die
   verbindliche fachliche Beschreibung steht in docs/DOMAIN_MODEL.md.

2. **Application**  
   Orchestriert Anwendungsfälle wie Person anlegen, Beziehung ändern,
   Stammbaumausschnitt laden, archivieren sowie importieren oder exportieren.
   Sie verbindet Domain und Repositories und liefert beiden Ansichten dieselbe
   fachlich validierte Datengrundlage.

3. **Infrastructure**  
   Stellt PostgreSQL-Repositories, Migrationen, Dateispeicher und Konfiguration
   bereit. Sie implementiert die von der Application-Schicht benötigten
   Schnittstellen, ohne fachliche Regeln zu duplizieren.

4. **UI**  
   Umfasst Formulare, Suche, Navigation sowie die klassische und die
   interaktive Stammbaumansicht. Sie nutzt gemeinsame Anwendungsfälle und
   Daten, speichert keine eigene Baumstruktur und enthält keine eigenen Regeln
   für Verwandtschaft, Validierung oder Datenschutz. Anforderungen an beide
   Ansichten stehen in docs/UI_SPEC.md.

## Gemeinsame Datenbasis der Stammbaumansichten

Beide Ansichten laden denselben fachlich gültigen Personen- und
Beziehungsbestand über die Application-Schicht. Erst anschließend wählen sie
eine ansichtsspezifische Darstellung. Ein UI-spezifischer Zustand wie ein
ausgewählter Ausschnitt, eine Zoomstufe oder ein geöffnetes Detail darf keine
fachlichen Daten verändern.

Die Darstellung darf unvollständige historische Angaben oder noch nicht
abschließend festgelegte Beziehungstypen nicht in andere Fakten umdeuten. Sie
muss sich an die zentrale Domain-Validierung und die später festzulegenden
Datenschutzregeln halten.

## Datenschutz, Portabilität und spätere Erweiterung

- Angaben zu lebenden Personen sind auch bei lokaler Nutzung besonders
  schützenswert. Der Lebend-Status wird je Person erfasst; im MVP steuert er nur
  Anzeige und Warnungen. Eine Export-Maskierung (Datenschutz-Export) wird später
  zentral umgesetzt, nicht pro UI-Ansicht.
- Datenbankverbindung, Storage und spätere Hosting-Konfiguration stammen aus
  der Umgebung; gespeicherte Daten enthalten keine lokalen absoluten Pfade. Die
  Anwendung ist im MVP nur über `localhost` erreichbar.
- Migrationen sowie ein dokumentierter Backup-, Export- und Importpfad gehören
  zum Produkt. Im MVP gibt es ein Voll-Backup (ohne Maskierung); der Import
  erfolgt nur in eine leere Datenbank. Als Austauschformat dient ein eigenes,
  versioniertes JSON-Format mit stabilen IDs; Datenschutz-Export, Merge-Import
  und GEDCOM sind spätere Erweiterungen.
- Medien werden hinter einer Storage-Schnittstelle gekapselt. Eine
  Medienverwaltung ist nicht Teil des MVP.
- Eine spätere Mehrbenutzerfähigkeit wird durch die Trennung von Domain, UI
  und Infrastruktur erleichtert. Identitäten, Rollen und
  Zugriffskontrollmechanismen werden im MVP nicht vorwegimplementiert.

## Datenhaltung

Diese technischen Festlegungen gelten für das Datenbankschema
(`src/infrastructure/db/schema.ts`) und seine Migrationen:

- **IDs:** Personen, Eltern-Kind-Beziehungen, Partnerschaften und
  Lebensereignisse tragen UUIDs in Kleinbuchstaben. Die Application-Schicht
  vergibt sie beim Anlegen, nicht die Datenbank; Export und Import übernehmen
  sie unverändert.
- **Standardwerte:** Die Datenbank setzt keine Standardwerte. Standardwerte und
  Vorbelegungen (z. B. Lebend-Kennzeichen `unbekannt`) setzt die Domain.
- **Teildatum:** Ein Teildatum wird als ein JSON-Wert (`jsonb`) in genau der
  Form des Domain-Werts gespeichert, nicht in getrennten Spalten für Präzision,
  Jahr, Monat und Tag. Die Präzision bleibt so erhalten, und ein späterer
  Qualifizierer (ca./vor/nach/zwischen) braucht keine Schemaänderung. Sortiert
  wird in der Domain.
- **Fachregeln:** Die Datenbank sichert Datentypen, Pflichtspalten sowie
  Primär- und Fremdschlüssel. Wertelisten, Selbstbezug, Zyklen und „zwei
  verschiedene Personen“ prüft ausschließlich die Domain; ein neuer Auswahlwert
  braucht so keine Migration. Deshalb wird nur über die Anwendungsfälle
  geschrieben, und die Repositories prüfen gelesene Datensätze mit den
  Domain-Schemas.
- **Löschen:** Alle Verweise sind eingeschränkt (`ON DELETE RESTRICT`); nichts
  wird automatisch mitgelöscht. Einen blockierten Löschversuch meldet die
  Datenbank mit SQLSTATE `23001`. Welche Verweise ein Löschen blockieren,
  ermittelt die Anwendung für das geführte Löschen selbst.
- **Partnerschaft:** Die beiden Personen stehen in den Spalten `person_1_id`
  und `person_2_id`; die Nummerierung hat keine fachliche Bedeutung.

## Qualitäts- und Entscheidungsstrategie

- Änderungen bearbeiten jeweils einen klar abgegrenzten Anwendungsfall.
- Jede Aufgabe benennt betroffene Dateien, Akzeptanzkriterien und eine passende
  Prüfung.
- Domain- und Repository-Logik werden vor der UI geprüft.
- Technische Entscheidungen stehen in dieser Datei; fachliche Regeln und
  offene Fachentscheidungen stehen im Domänenmodell.
- Nach jedem Meilenstein werden Status, offene Entscheidungen und das nächste
  kleinste Arbeitspaket festgehalten.

## Bewusst offene Architekturfragen

- Die spätere technische Ausgestaltung von Authentifizierung und
  Autorisierung, falls Mehrbenutzerbetrieb erforderlich wird.
- Eine Diagramm-Bibliothek oder konkrete Interaktionstechnik für die
  Stammbaumansichten. Der funktionale Rahmen der interaktiven Ansicht
  (Navigation, Zoom/Verschieben, Zentrieren, Detailpanel; keine Filter im MVP)
  ist festgelegt; die technische Umsetzung bleibt offen.
- Ein späterer GEDCOM-Export zusätzlich zum versionierten JSON-Format.
- Die genaue Storage-Strategie für Medien, falls diese später in den Umfang
  aufgenommen werden.

Diese Punkte dürfen die Schichtengrenzen nicht unterlaufen, werden aber erst
bei bestätigtem Bedarf entschieden. Technische Hinweise für die Zeit nach dem
MVP sammelt docs/NACH_MVP.md.
