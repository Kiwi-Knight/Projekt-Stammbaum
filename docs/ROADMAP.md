# Coding-Roadmap

Diese Datei zerlegt die Umsetzung in kleine, einzeln abschließbare
Aufgabenpakete. Sie ist der zentrale Einstieg für jede Coding-Session und wird
nach jedem Paket fortgeschrieben.

Die fachlichen Entscheidungen stehen in `docs/DOMAIN_MODEL.md`, `docs/MVP.md`,
`docs/ARCHITECTURE.md` und `docs/UI_SPEC.md`; die Arbeitsregeln in `CLAUDE.md`.

## Kickoff-Konvention (pro Coding-Session)

Ziel ist ein minimaler Token-Verbrauch je Session. Deshalb:

1. Lies **diese Datei** und das im Paket genannte **Doku-Kapitel** — nicht die
   gesamte Chat-Historie und nicht alle Dokumente.
2. Bestätige die Akzeptanzkriterien („Verify") des Pakets.
3. Setze **genau ein** Paket um, mit fokussierten automatisierten Tests.
4. Führe die Prüfung aus und halte die Abschlusskriterien aus `CLAUDE.md` ein.
5. Trage den neuen Status unten ein (offen → in Arbeit → erledigt).

Grundsätze: Reihenfolge ist bottom-up (keine UI vor Application/Infrastructure).
Fachlogik bleibt getrennt von UI und Infrastruktur. Keine Abhängigkeit ohne
begründeten Nutzen. Keine realen Personendaten im Repository.

## Session-Start (Copy & Paste)

Für jedes Paket eine **neue** Chatsession öffnen und diesen Text einfügen, nur
die Paketnummer anpassen:

```
Arbeite am Projekt Stammbaum. Setze Paket P1 um.

Vorgehen:
1. Lies docs/ROADMAP.md und das dort bei P1 genannte Doku-Kapitel – sonst nichts.
2. Prüfe zuerst, was im Code schon existiert, und mach von dort weiter.
3. Bestätige die Akzeptanzkriterien ("Verify") von P1, setze genau dieses eine
   Paket um und schreibe fokussierte automatisierte Tests.
4. Führe die Prüfung aus und halte die Abschlusskriterien aus CLAUDE.md ein.
5. Setze den Status von P1 in docs/ROADMAP.md auf "erledigt".
6. Committe das Ergebnis mit der Nachricht "P1: <kurzbeschreibung>" und pushe
   es anschließend mit "git push".

Halte dich strikt an die bestätigten Entscheidungen in den Docs. Triff keine
neuen Fachentscheidungen eigenständig – offene Punkte bleiben offen.
```

**Nach einem Abbruch (z. B. Tokens weg):** nicht die alte Session fortsetzen,
sondern eine neue mit demselben Text starten. Der wahre Stand liegt im Code, in
den Tests und in der Statusspalte unten – nicht im Chatverlauf.

## Statusübersicht

| ID | Paket | Status |
| --- | --- | --- |
| P0 | Projektgerüst & Werkzeuge | offen |
| P1 | Teildatum-Wertobjekt | offen |
| P2 | Domain-Typen & Schemas | offen |
| P3 | Domain-Validierung | offen |
| P4 | DB-Schema & Migrationen | offen |
| P5 | Repository-Schicht | offen |
| P6 | Use-Cases: Personen | offen |
| P7 | Use-Cases: Beziehungen & Ereignisse | offen |
| P8 | Seed-/Beispieldaten | offen |
| P9 | Export/Import (JSON) | offen |
| P10 | API-Routen | offen |
| P11 | UI: Personenverwaltung | offen |
| P12 | UI: Klassische Ansicht | offen |
| P13 | UI: Interaktive Ansicht | offen |

## Pakete

### P0 — Projektgerüst & Werkzeuge
- **Inhalt:** Next.js + TypeScript aufsetzen; Ordnerstruktur `src/domain`,
  `src/application`, `src/infrastructure`, `src/app` (UI/Routen); ESLint und
  Prettier; Test-Runner (z. B. Vitest); npm-Scripts `dev`, `build`, `test`,
  `lint`, `db:up`, `db:migrate`; Docker-Compose für PostgreSQL; `.env.example`
  mit `DATABASE_URL` u. a. ohne absolute Pfade.
- **Verify:** `npm run dev` startet die (leere) App; `npm test` ist grün (ein
  trivialer Test); `docker compose up` bringt PostgreSQL hoch.
- **Abhängigkeit:** —
- **Doku-Kapitel:** ARCHITECTURE (Technische Ausgangsbasis, Schichtengrenzen).

### P1 — Teildatum-Wertobjekt
- **Inhalt:** Wertobjekt für Teildatum mit den Präzisionsstufen exakt (Tag,
  Monat, Jahr) / nur Monat+Jahr / nur Jahr / unbekannt; Funktionen zum Parsen,
  Formatieren, Vergleichen und Sortieren; erfindet keine Genauigkeit; Zod-Schema.
  Rein, ohne DB oder React.
- **Verify:** Unit-Tests für Sortierung gemischter Präzisionen und Round-trip,
  der nie ein Tagesdatum erfindet.
- **Abhängigkeit:** P0.
- **Doku-Kapitel:** DOMAIN_MODEL (Datumsangaben und historische Unsicherheit).

### P2 — Domain-Typen & Schemas
- **Inhalt:** Typen für Person (inkl. Lebend-Status `ja`/`nein`/`unbekannt`),
  Eltern-Kind-Beziehung (typ: biologisch/adoptiert/sozial/unbekannt),
  Partnerschaft (art: Ehe/Partnerschaft/unbekannt; status:
  bestehend/beendet/unbekannt) und Lebensereignis (Starterkatalog: Heirat,
  Scheidung, Trennung); stabile IDs; Zod-Schemas je Entität. Keine DB/React.
- **Verify:** Schema-Tests mit gültigen und ungültigen Beispielen.
- **Abhängigkeit:** P1.
- **Doku-Kapitel:** DOMAIN_MODEL (Fachliche Konzepte).

### P3 — Domain-Validierung
- **Inhalt:** Regeln als reine Funktionen mit klaren Fehlerobjekten: keine
  Person als eigener Elternteil (Selbstbezug), keine Zyklen in
  Eltern-Kind-Beziehungen, Partnerschaft braucht zwei verschiedene Personen,
  Duplikat-Warnung (kein harter Block).
- **Verify:** Unit-Tests je Regel, inklusive Zyklus-Erkennung.
- **Abhängigkeit:** P2.
- **Doku-Kapitel:** DOMAIN_MODEL (Eltern-Kind-Beziehung, Partnerschaft).

### P4 — DB-Schema & Migrationen
- **Inhalt:** Drizzle-Tabellen `person`, `eltern_kind`, `partnerschaft`,
  `ereignis`; Fremdschlüssel; Teildatum so speichern, dass die Präzision
  erhalten bleibt; erste versionierte Migration.
- **Verify:** `db:migrate` läuft gegen die lokale PostgreSQL; Schema deckt die
  Domain-Typen ab.
- **Abhängigkeit:** P0, P2.
- **Doku-Kapitel:** ARCHITECTURE (Infrastructure), DOMAIN_MODEL.

### P5 — Repository-Schicht
- **Inhalt:** Repository-Interfaces (in der Application-Schicht definiert) und
  ihre PostgreSQL-Implementierungen; Mapping zwischen DB und Domain, das das
  Teildatum erhält; CRUD, Suche und Archiv-Kennzeichen.
- **Verify:** Integrationstests gegen eine Test-DB (anlegen/lesen/aktualisieren,
  Präzision bleibt erhalten).
- **Abhängigkeit:** P4 (und P2).
- **Doku-Kapitel:** ARCHITECTURE (Application, Infrastructure).

### P6 — Use-Cases: Personen
- **Inhalt:** Person anlegen, bearbeiten, suchen, archivieren und löschen.
  Löschen ist ein eigener Schritt und wird blockiert bzw. warnt, solange
  Beziehungen oder Ereignisse auf die Person zeigen (verständlicher Fehlerpfad).
  Orchestriert Domain-Validierung und Repository.
- **Verify:** Use-Case-Tests inklusive Lösch-Blockierung bei Verweisen.
- **Abhängigkeit:** P5, P3.
- **Doku-Kapitel:** MVP (Bestätigter MVP-Umfang), DOMAIN_MODEL (Person).

### P7 — Use-Cases: Beziehungen & Ereignisse
- **Inhalt:** Eltern-Kind-Beziehung anlegen/ändern/entfernen; Partnerschaft
  anlegen/ändern (Status manuell gesetzt); Heirat, Scheidung und Trennung als
  Lebensereignis anlegen und mit einer Partnerschaft verknüpfen. Datum lebt nur
  im Ereignis. Zentrale Validierung aus P3 nutzen.
- **Verify:** Tests inklusive Validierungsfälle (Selbstbezug, Zyklus,
  Partnerschaft mit zwei verschiedenen Personen).
- **Abhängigkeit:** P6.
- **Doku-Kapitel:** DOMAIN_MODEL (Eltern-Kind, Partnerschaft, Lebensereignis).

### P8 — Seed-/Beispieldaten
- **Inhalt:** Deterministische, nicht-reale Beispieldaten über die Use-Cases;
  Script `db:seed`.
- **Verify:** Seed läuft idempotent und erzeugt einen kleinen Beispielstammbaum.
- **Abhängigkeit:** P7.
- **Doku-Kapitel:** MVP, CLAUDE (Arbeitsregeln, Daten/Datenschutz).

### P9 — Export/Import (JSON)
- **Inhalt:** Export in ein eigenes, versioniertes JSON-Format (`schemaVersion`,
  stabile IDs, erhält Teildatum-Präzision) mit standardmäßiger Reduktion der
  Angaben lebender Personen (umschaltbar). Import mit Validierung und
  verlustfreier Rundreise des unterstützten Umfangs.
- **Verify:** Round-trip-Test (Export → frische DB → Import ergibt denselben
  Bestand); die Lebend-Reduktion greift im Export.
- **Abhängigkeit:** P7.
- **Doku-Kapitel:** MVP (Export/Import, Datenschutz), DOMAIN_MODEL (Gemeinsame
  Datenbasis).

### P10 — API-Routen
- **Inhalt:** Serverseitige Next.js-Routen, die die Use-Cases aufrufen; Zod-
  Validierung an der Grenze; explizite Fehlerpfade für ungültige Eingaben.
- **Verify:** Durchstich über die API: Person anlegen → suchen → exportieren.
- **Abhängigkeit:** P7 (Export-Route zusätzlich P9).
- **Doku-Kapitel:** ARCHITECTURE (Application, UI-Grenze).

### P11 — UI: Personenverwaltung
- **Inhalt:** Formulare zum Anlegen/Bearbeiten (schlanker Kern inkl.
  Teildatum-Eingabe ohne erfundene Präzision), Suche, Liste, Archivieren und
  Löschen. Nutzt die API; keine eigene Fachlogik.
- **Verify:** Manueller Browser-Durchstich; Teildatum bleibt unscharf.
- **Abhängigkeit:** P10.
- **Doku-Kapitel:** UI_SPEC (Gemeinsame Datenbasis, Umgang mit Personendaten).

### P12 — UI: Klassische Ansicht
- **Inhalt:** Eigene einfache Darstellung aus der gemeinsamen Datenbasis;
  wählbarer Ausgangspunkt (z. B. eine Person); zeigt Personen und gültige
  Beziehungen; unvollständige Angaben ehrlich, ohne Erfindung.
- **Verify:** Beispielstammbaum wird korrekt dargestellt; dieselben Daten wie
  die Datenquelle.
- **Abhängigkeit:** P11.
- **Doku-Kapitel:** UI_SPEC (Klassische Stammbaumansicht).

### P13 — UI: Interaktive Ansicht
- **Inhalt:** Navigation zu einer Person, Zoomen/Verschieben, Zentrieren/
  Fokussieren und ein Detailpanel. Gleiche Datenbasis und Datenschutzregel wie
  die klassische Ansicht; keine Filter im MVP. Start als Eigenlösung, keine
  Diagrammbibliothek festgelegt.
- **Verify:** Beide Ansichten sind konsistent; der Lebend-Status und die
  Datenschutzregel wirken einheitlich.
- **Abhängigkeit:** P12.
- **Doku-Kapitel:** UI_SPEC (Interaktive Stammbaumansicht, Datenschutz).

## Querschnittliche Hinweise

- Der Lebend-Status existiert ab P2; die Datenschutzregel (lokal sichtbar, im
  Export reduziert) wird in P9 sowie P11/P13 umgesetzt.
- Datum-Doppelpflege ist durch den Grundsatz „Datum nur im Ereignis" (P2/P7)
  ausgeschlossen.
- Bewusst noch offen und erst bei bestätigtem Bedarf relevant: vollständiger
  Ereigniskatalog, GEDCOM-Export, Medien, erweiterte Validierung und eine
  konkrete Diagrammbibliothek. Diese Punkte gehören nicht zu P0–P13.
