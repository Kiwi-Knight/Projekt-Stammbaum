import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { elternKindBeziehungIdSchema } from "@/domain/eltern-kind-beziehung";
import { lebensereignisIdSchema } from "@/domain/lebensereignis";
import {
  erstellePartnerschaft,
  partnerschaftIdSchema,
} from "@/domain/partnerschaft";
import { erstellePerson, type Person, personIdSchema } from "@/domain/person";

import { beziehungenZurAnzeige } from "./beziehungen";
import {
  ElternKindFormular,
  EreignisFormular,
  PartnerschaftFormular,
  Rueckfrage,
} from "./beziehungsformulare";
import { Beziehungsliste, type Offen, platzVon } from "./beziehungsliste";

// Die Komponenten als HTML, wie der Server sie zuerst ausliefert. Alle Daten
// sind erfunden.

const uuid = (nummer: number) =>
  `00000000-0000-4000-8000-${String(nummer).padStart(12, "0")}`;
const person = (nummer: number, angaben: Partial<Person>): Person => ({
  ...erstellePerson(personIdSchema().parse(uuid(nummer)), {}),
  ...angaben,
});

const PAULA = person(1, { vorname: "Paula", nachname: "Beispiel" });
const LIESE = person(2, {
  vorname: "Liese",
  nachname: "Beispiel",
  geburtsdatum: { praezision: "jahr", jahr: 1925 },
});
const HANS = person(3, { vorname: "Hans", nachname: "Beispiel" });
const GRETE = person(4, {
  vorname: "Grete",
  nachname: "Beispiel",
  archiviert: true,
});
const TIM = person(5, { vorname: "Tim", nachname: "Beispiel" });

const beziehung = (
  nummer: number,
  elternteil: Person,
  kind: Person,
  typ: "biologisch" | "adoptiert",
) => ({
  id: elternKindBeziehungIdSchema().parse(uuid(100 + nummer)),
  elternteilId: elternteil.id,
  kindId: kind.id,
  typ,
});
const EHE = erstellePartnerschaft(partnerschaftIdSchema().parse(uuid(200)), {
  personIds: [PAULA.id, TIM.id],
  art: "Ehe",
});
const HEIRAT = {
  id: lebensereignisIdSchema().parse(uuid(300)),
  typ: "Heirat" as const,
  partnerschaftId: EHE.id,
  datum: { praezision: "jahr" as const, jahr: 1948 },
};

const ANZEIGE = beziehungenZurAnzeige(PAULA.id, {
  eltern: [
    beziehung(1, LIESE, PAULA, "biologisch"),
    beziehung(2, HANS, PAULA, "adoptiert"),
    beziehung(3, GRETE, PAULA, "adoptiert"),
  ],
  kinder: [],
  partnerschaften: [{ partnerschaft: EHE, lebensereignisse: [HEIRAT] }],
  personen: [LIESE, HANS, GRETE, TIM],
});

const nichts = () => {};

/** Sichtbarer Text ohne Auszeichnung. */
function text(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function liste(
  anzeige = ANZEIGE,
  optionen: {
    gesperrt?: boolean;
    platz?: (schluessel: string) => string | null;
  } = {},
) {
  return renderToStaticMarkup(
    <Beziehungsliste
      anzeige={anzeige}
      gesperrt={optionen.gesperrt ?? false}
      oeffne={nichts}
      platz={optionen.platz ?? (() => null)}
    />,
  );
}

describe("Beziehungsliste", () => {
  it("zeigt alle drei Elternbeziehungen mit Typ und Verweis, aber keinen dritten Elternplatz", () => {
    const html = liste();

    expect(html).toContain(
      `<a href="/personen/${LIESE.id}">Liese Beispiel</a>`,
    );
    expect(text(html)).toContain("Liese Beispiel * 1925 (biologisch)");
    expect(text(html)).toContain("Hans Beispiel (adoptiert)");
    expect(text(html)).toContain("Grete Beispiel archiviert (adoptiert)");
    expect(text(html)).toContain(
      "Erfasst sind 3 Elternbeziehungen. Die Oberfläche bietet im MVP zwei Elternplätze",
    );
    expect(html).not.toContain("Elternteil hinzufügen");
    expect(html).toContain("Kind hinzufügen");
  });

  it("zeigt Partnerschaften mit Art, Status und ihren Lebensereignissen", () => {
    const html = liste();

    expect(text(html)).toContain(
      "Ehe mit Tim Beispiel (Status unbekannt) Ändern Entfernen …",
    );
    expect(text(html)).toContain("Heirat (1948)");
    expect(html).toContain(
      'aria-label="Lebensereignis „Heirat (1948)“ entfernen"',
    );
    expect(html).toContain("Lebensereignis hinzufügen");
  });

  it("bietet einen Elternplatz an und nennt fehlende Angaben ausdrücklich", () => {
    const leer = beziehungenZurAnzeige(PAULA.id, {
      eltern: [],
      kinder: [],
      partnerschaften: [],
      personen: [],
    });
    const html = liste(leer);

    expect(html).toContain("Elternteil hinzufügen");
    expect(text(html)).toContain("Keine Elternbeziehung erfasst.");
    expect(text(html)).toContain("Keine Kinder erfasst.");
    expect(text(html)).toContain("Keine Partnerschaft erfasst.");
  });

  it("sperrt alle Schaltflächen, solange etwas offen ist", () => {
    const html = liste(ANZEIGE, { gesperrt: true });
    const knoepfe = html.match(/<button[^>]*>/g) ?? [];

    expect(knoepfe.length).toBeGreaterThan(0);
    for (const knopf of knoepfe) {
      expect(knopf).toContain('disabled=""');
    }
  });

  it("setzt Formulare und Rückfragen an ihren Platz", () => {
    const offen: Offen = {
      art: "ereignis-entfernen",
      eintrag: ANZEIGE.partnerschaften[0]!.ereignisse[0]!,
      partnerschaft: ANZEIGE.partnerschaften[0]!,
    };
    const html = liste(ANZEIGE, {
      platz: (schluessel) =>
        schluessel === platzVon(offen) ? "PLATZHALTER" : null,
    });

    expect(platzVon(offen)).toBe(`ereignis:${HEIRAT.id}`);
    expect(text(html)).toContain(
      "Heirat (1948) Ändern Entfernen … PLATZHALTER",
    );
  });
});

describe("Beziehungsformulare", () => {
  it("bietet beim neuen Elternteil die Suche und den vorbelegten Typ „unbekannt“", () => {
    const html = renderToStaticMarkup(
      <ElternKindFormular
        titel="Elternteil hinzufügen"
        aktion="Elternteil eintragen"
        rolle="elternteil"
        ohne={PAULA.id}
        anfang={{ person: undefined, typ: "unbekannt" }}
        speichern={async () => undefined}
        abbrechen={nichts}
      />,
    );

    expect(text(html)).toContain("Elternteil hinzufügen Elternteil");
    expect(html).toContain('type="search"');
    expect(html).toContain('<option value="unbekannt" selected="">');
    expect(html).toContain(
      '<button type="submit">Elternteil eintragen</button>',
    );
  });

  it("zeigt beim Ändern die bisherige Person mit der Möglichkeit, eine andere zu wählen", () => {
    const html = renderToStaticMarkup(
      <PartnerschaftFormular
        titel="Partnerschaft mit „Tim Beispiel“ ändern"
        aktion="Änderungen speichern"
        ohne={PAULA.id}
        anfang={{
          person: ANZEIGE.partnerschaften[0]!.person,
          art: "Ehe",
          status: "beendet",
        }}
        speichern={async () => undefined}
        abbrechen={nichts}
      />,
    );

    expect(text(html)).toContain(
      "Partnerin oder Partner Tim Beispiel Andere Person wählen",
    );
    expect(html).not.toContain('type="search"');
    expect(html).toContain('<option value="Ehe" selected="">');
    expect(html).toContain('<option value="beendet" selected="">');
  });

  it("verlangt bei einem neuen Lebensereignis die Wahl des Typs und erklärt das Datum", () => {
    const neu = renderToStaticMarkup(
      <EreignisFormular
        titel="Lebensereignis hinzufügen"
        aktion="Lebensereignis anlegen"
        speichern={async () => undefined}
        abbrechen={nichts}
      />,
    );
    const aendern = renderToStaticMarkup(
      <EreignisFormular
        titel="Lebensereignis ändern"
        aktion="Änderungen speichern"
        anfang={{ typ: "Heirat", datum: "Juni 1950" }}
        speichern={async () => undefined}
        abbrechen={nichts}
      />,
    );

    expect(neu).toContain(
      '<option value="" selected="">– bitte wählen –</option>',
    );
    expect(text(neu)).toContain(
      "Zum Beispiel 12.06.1920, Juni 1920 oder 1920; leer lassen, wenn unbekannt.",
    );
    expect(aendern).not.toContain("bitte wählen");
    expect(aendern).toContain('value="Juni 1950"');
    expect(text(aendern)).toContain(
      "Wird gespeichert als „Juni 1950“ (nur Monat und Jahr).",
    );
  });

  it("fragt vor dem Entfernen nach", () => {
    const html = renderToStaticMarkup(
      <Rueckfrage
        frage="Partnerschaft mit „Tim Beispiel“ entfernen?"
        aktion="Partnerschaft und Lebensereignisse entfernen"
        sendet={false}
        bestaetigen={nichts}
        abbrechen={nichts}
      >
        <p>Dabei wird auch ihr Lebensereignis entfernt: Heirat (1948).</p>
      </Rueckfrage>,
    );

    expect(text(html)).toBe(
      "Partnerschaft mit „Tim Beispiel“ entfernen? Dabei wird auch ihr Lebensereignis entfernt: Heirat (1948). Partnerschaft und Lebensereignisse entfernen Abbrechen",
    );
  });
});
