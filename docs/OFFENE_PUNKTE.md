# Offene Punkte aus der Umsetzung

Diese Datei sammelt fachliche Fragen und vorläufige Annahmen, die bei der
Umsetzung der Roadmap-Pakete aufgefallen sind. Sie sind **nicht bestätigt**.
Nach Konsolidierung durch den Benutzer werden sie in die Fachdokumente
(`docs/DOMAIN_MODEL.md`, `docs/MVP.md`, `docs/UI_SPEC.md`, technische Punkte in
`docs/ARCHITECTURE.md`) übernommen und hier entfernt. Was im MVP bewusst
einfach bleibt und danach überprüft oder erweitert werden kann, steht in
`docs/NACH_MVP.md`.

Am 14.11.2026 wurden alle offenen Fachentscheidungen und Annahmen aus P1 bis P4
entschieden und in die Fachdokumente übernommen, am 28.11.2026 die aus P5 bis
P7 sowie die Zusammensetzung des Anzeigenamens. Die Annahme und der technische
Punkt aus P8 sind am selben Tag entschieden und stehen in
`docs/ARCHITECTURE.md`. Die Fachentscheidungen und Annahmen aus P9 und P10 hat
der Benutzer am selben Tag zur Entscheidung an Claude übergeben; die
Ergebnisse stehen in `docs/DOMAIN_MODEL.md`, `docs/MVP.md`,
`docs/ARCHITECTURE.md` und `docs/ROADMAP.md` (neues Paket P11b), spätere
Erweiterungen in `docs/NACH_MVP.md`. Ebenso übergeben und am 29.11.2026
entschieden sind die Annahmen aus P11 (`docs/UI_SPEC.md`,
„Personenverwaltung“; `docs/ARCHITECTURE.md`, „Oberfläche“), die
Fachentscheidung und die Annahmen aus P11b (`docs/UI_SPEC.md`, „Beziehungen
einer Person“; `docs/DOMAIN_MODEL.md`, „Eltern-Kind-Beziehung“ und
„Partnerschaft“; `docs/ARCHITECTURE.md`, „API-Routen“, „Datenhaltung“ und
„Oberfläche“) sowie die Fachentscheidung und die Annahmen aus P12
(`docs/DOMAIN_MODEL.md`, „Gemeinsame Datenbasis und Darstellung“;
`docs/UI_SPEC.md`, „Klassische Stammbaumansicht“; `docs/ARCHITECTURE.md`,
„API-Routen“, „Datenhaltung“ und „Oberfläche“; spätere Erweiterungen in
`docs/NACH_MVP.md`). Offene Fachentscheidungen gibt es damit derzeit keine.
Zur Bestätigung stehen die Annahmen aus P13 an; die übrigen Abschnitte
enthalten Hinweise ohne Entscheidungsbedarf.

## Aus P1 – Teildatum-Wertobjekt

### Hinweis (Folge einer bestätigten Entscheidung, keine offene Frage)

- Tag und Monat ohne Jahr (z. B. bekannter Geburtstag bei unbekanntem Jahr)
  sind mit den vier bestätigten Präzisionsstufen nicht darstellbar und werden
  bei der Eingabe abgelehnt. Bei Bedarf wäre das eine spätere, additive
  Erweiterung (siehe `docs/NACH_MVP.md`).

## Aus P2 – Domain-Typen & Schemas

### Hinweis (Abgrenzung laut ROADMAP, keine offene Frage)

- Die Schemas prüfen nur die Struktur einzelner Datensätze. Selbstbezug,
  Zyklen, doppelte Elternbeziehungen und „zwei verschiedene Personen“ in einer
  Partnerschaft sind Regeln der Domain-Validierung, umgesetzt in P3
  (`src/domain/validierung.ts`). Eine Beziehung ohne Elternperson lehnt bereits
  das Schema ab, weil es eine gültige Elternteil-ID verlangt.

## Aus P5 – Repository-Schicht

Die Regeln der Personensuche und die technischen Annahmen aus P5 sind am
28.11.2026 entschieden und stehen in `docs/DOMAIN_MODEL.md` („Person“) bzw.
`docs/ARCHITECTURE.md` („Datenhaltung“). Seit P6 folgt die Suche diesen
Regeln.

### Hinweise

- **Migration `0001` setzt leere Tabellen voraus.** Die neue Pflichtspalte
  `laufnummer` hat keinen Standardwert; enthielte eine Tabelle schon Zeilen,
  bräche die Migration ab. Die lokale PostgreSQL wurde am 28.11.2026 zum
  ersten Mal migriert, mit leeren Tabellen; `0001` lief dabei fehlerfrei.
  Eine Datenbank, die schon Daten vor `0001` enthält, gibt es damit nicht.

## Aus P8 – Seed-/Beispieldaten

### Hinweis

- `scripts/db-migrate.mjs` behält seine eigene Prüfung von `DATABASE_URL` und
  seine eigenen Fehlermeldungen; `src/infrastructure/db/verbindung.ts`
  übernimmt dieselben Texte. Ändert sich eine Meldung, sind beide Stellen
  anzupassen.

## Aus P11b – UI: Beziehungen, Partnerschaften und Lebensereignisse

### Hinweis

- Der Test in `src/infrastructure/db/verbindung.test.ts`, der eine eigene
  PGlite-Instanz startet, hat jetzt 60 Sekunden Zeit wie die übrigen
  PGlite-Tests. Mit zwei weiteren PGlite-Testdateien dauerte der Start bei
  parallelem Lauf gelegentlich länger als die üblichen fünf Sekunden. Neue
  Tests, die PGlite selbst starten, brauchen ebenso eine längere Zeitgrenze.

## Aus P13 – UI: Interaktive Ansicht

### Annahmen zur Bestätigung

docs/UI_SPEC.md („Interaktive Stammbaumansicht“) legt den Umfang fest, aber
keine Gesten, keine Bedienelemente und keine Technik. So ist es umgesetzt:

1. **Adresse und Einstieg:** Die interaktive Ansicht liegt unter
   `/stammbaum/{id}/interaktiv`. Beide Stammbaumansichten bieten oben den
   Wechsel „Klassische Ansicht“ / „Interaktive Ansicht“ um dieselbe Person.
   Die Seite einer Person führt wie bisher nur mit „Im Stammbaum zeigen“ zur
   klassischen Ansicht; ein eigener Knopf für die interaktive Ansicht dort
   wäre die Alternative.
2. **Navigation zu einer anderen Person:** über „Sanduhr um diese Person“ im
   Detailpanel. Jede Ansicht bleibt dabei bei sich: Die interaktive öffnet
   die neue Sanduhr interaktiv, die klassische klassisch. Die neue Sanduhr
   beginnt wieder bei 100 % mit der neuen Person in der Mitte.
3. **Wählen und Zentrieren:** Anfangs steht die gewählte Person in
   Originalgröße (100 %) in der Mitte des Fensters, wie in der klassischen
   Ansicht. Ein Klick oder Enter auf eine Box wählt die Person nur für das
   Detailpanel; der Ausschnitt bleibt, wo er ist. Ein Name im Detailpanel
   wählt die Person und rückt sie in die Mitte, ebenso der Knopf „Auswahl
   zentrieren“ für die Person im Panel.
4. **Zoomen:** von 20 bis 200 %. Die Knöpfe − und + springen in Stufen
   (20, 30, 40, 50, 67, 80, 100, 125, 150, 200 %) um die Mitte des Fensters;
   Strg (⌘) mit Mausrad, das Spreizen auf dem Touchpad und zwei Finger zoomen
   stufenlos um den Mauszeiger bzw. die Mitte der Finger. Die Anzeige nennt
   den Maßstab in Prozent. „Ganzen Baum zeigen“ passt die Sanduhr ins
   Fenster, ohne über 100 % zu vergrößern.
5. **Verschieben:** Ziehen mit Maus oder einem Finger, das Mausrad (mit
   Umschalt waagrecht) und im Fenster die Pfeiltasten (48 Pixel je Druck).
   Ein Ziehen, das auf einer Box beginnt, wählt sie nicht. Von der Zeichnung
   bleiben im Fenster immer mindestens 48 Pixel sichtbar, damit sie nicht
   verloren geht.
6. **Fenster und Seite:** Das Fenster hat eine feste Höhe (drei Viertel der
   Fensterhöhe, höchstens 48 rem, mindestens 18 rem). Steht der Mauszeiger
   darin, verschiebt das Mausrad die Sanduhr, und die Seite rollt nicht mit;
   gerollt wird die Seite außerhalb des Fensters. Bei Berührung zoomt der
   Browser im Fenster nicht selbst.
7. **Tastatur:** Das Fenster ist mit Tab erreichbar; dort verschieben die
   Pfeiltasten, Plus und Minus zoomen. Tasten mit Strg, Alt oder ⌘ bleiben
   dem Browser (etwa Strg + Plus für die Seitengröße). Eine mit Tab erreichte
   Box außerhalb des Bildes rückt ins Bild. Sprünge per Knopf oder Taste
   gleiten in 0,2 Sekunden, bei eingestellter reduzierter Bewegung ohne
   Übergang.
8. **Ausschnitt nicht gespeichert:** Zoom, Lage und die gewählte Box stehen
   weder in der Adresse noch im Speicher des Browsers; nach dem Neuladen
   beginnt die Ansicht wie beim ersten Öffnen.
9. **Technik** (für docs/ARCHITECTURE.md, „Oberfläche“ und „Bewusst offene
   Architekturfragen“, sowie „Diagrammtechnik“ in docs/UI_SPEC.md):
   Eigenlösung ohne Bibliothek. Die interaktive Ansicht übernimmt die
   Anordnung aus P12 unverändert und legt die Zeichnung auf eine Ebene, die
   ein CSS-Transform verschiebt und vergrößert. Die Rechnung
   (`src/app/stammbaum/_ui/ausschnitt.ts`) ist rein und ohne Browser
   getestet; die Komponente misst nur die Fenstergröße und die Pixel je rem.

### Hinweise (verbleibende Risiken)

- Das Spreizen auf dem Touchpad kommt nur in Browsern an, die es als Strg
  mit Mausrad melden (Chrome, Edge, Firefox); Safari meldet es anders. Dort
  zoomen die Knöpfe, Strg mit Mausrad sowie Plus und Minus.
- Bei 1280 × 900 Pixeln beginnt das Fenster unter Überschrift, Hinweis und
  Legende und reicht über den unteren Rand hinaus; um es ganz zu sehen, rollt
  man die Seite außerhalb des Fensters.
- Geprüft wurde im Browser nur mit Chrome (headless); die Berührung wurde
  über das DevTools-Protokoll nachgestellt.
