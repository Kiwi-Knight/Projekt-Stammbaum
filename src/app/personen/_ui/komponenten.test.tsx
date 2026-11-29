import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { LoeschenBlockiert } from "@/application/personen";
import { elternKindBeziehungIdSchema } from "@/domain/eltern-kind-beziehung";
import { erstellePerson, type Person, personIdSchema } from "@/domain/person";

import { RueckmeldungAnzeige } from "../../_ui/meldungen";
import { formularwerteAus, leereFormularwerte } from "./formular";
import { PersonAngaben } from "./person-angaben";
import { DATUMSHINWEIS, PersonFormular } from "./person-formular";
import { Trefferliste } from "./trefferliste";
import { Verweisliste } from "./verweisliste";

// Die Komponenten als HTML, wie der Server sie zuerst ausliefert. Alle Daten
// sind erfunden.

const id = (nummer: number) =>
  personIdSchema().parse(
    `00000000-0000-4000-8000-${String(nummer).padStart(12, "0")}`,
  );

const ERIKA: Person = erstellePerson(id(1), {
  vorname: "Erika",
  nachname: "Musterfrau",
  geburtsdatum: { praezision: "monat", jahr: 1950, monat: 6 },
  sterbedatum: { praezision: "jahr", jahr: 2020 },
  notizen: "Erste Zeile\nZweite Zeile",
  lebend: "nein",
});
const OHNE_NAMEN: Person = {
  ...erstellePerson(id(2), { geburtsname: "Muster" }),
  archiviert: true,
};

/** Sichtbarer Text ohne Auszeichnung. */
function text(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

describe("Trefferliste", () => {
  const html = renderToStaticMarkup(
    <Trefferliste personen={[ERIKA, OHNE_NAMEN]} />,
  );

  it("zeigt jede Person unter ihrem Anzeigenamen mit Verweis auf ihre Seite", () => {
    expect(html).toContain(
      `<a href="/personen/${ERIKA.id}">Erika Musterfrau</a>`,
    );
    expect(html).toContain(
      `<a href="/personen/${OHNE_NAMEN.id}">N. N., geb. Muster</a>`,
    );
  });

  it("zeigt Lebensdaten nur so genau, wie sie bekannt sind", () => {
    expect(text(html)).toContain("Erika Musterfrau * Juni 1950 · † 2020");
  });

  it("markiert archivierte Personen", () => {
    expect(html).toContain(
      '<li class="archiviert"><a href="/personen/00000000-0000-4000-8000-000000000002">N. N., geb. Muster</a><span class="marke">archiviert</span></li>',
    );
    expect(html.match(/archiviert<\/span>/g)).toHaveLength(1);
  });

  it("sagt, wenn nichts gefunden wurde", () => {
    expect(text(renderToStaticMarkup(<Trefferliste personen={[]} />))).toBe(
      "Keine Person gefunden.",
    );
  });
});

describe("PersonAngaben", () => {
  const anzeige = text(renderToStaticMarkup(<PersonAngaben person={ERIKA} />));

  it("zeigt Daten mit ihrer Genauigkeit, ohne einen Tag zu erfinden", () => {
    expect(anzeige).toContain("Geburtsdatum Juni 1950");
    expect(anzeige).toContain("Sterbedatum 2020");
    expect(anzeige).not.toMatch(/\d+\. Juni 1950/);
  });

  it("nennt nicht Erfasstes ausdrücklich und zeigt das Lebend-Kennzeichen", () => {
    expect(anzeige).toContain("Geburtsname nicht erfasst");
    expect(anzeige).toContain("Lebend-Kennzeichen nein");
  });

  it("zeigt ein unbekanntes Datum als „unbekannt“", () => {
    expect(
      text(renderToStaticMarkup(<PersonAngaben person={OHNE_NAMEN} />)),
    ).toContain("Geburtsdatum unbekannt");
  });
});

describe("PersonFormular", () => {
  const speichern = () => Promise.resolve(undefined);

  it("beginnt für eine neue Person leer, mit dem Lebend-Kennzeichen „unbekannt“", () => {
    const html = renderToStaticMarkup(
      <PersonFormular
        anfang={leereFormularwerte()}
        nurGeaenderte={false}
        aktion="Person anlegen"
        speichern={speichern}
        abbrechen={null}
      />,
    );
    expect(html).toContain(
      '<option value="unbekannt" selected="">unbekannt</option>',
    );
    expect(text(html)).toContain(`Geburtsdatum ${DATUMSHINWEIS}`);
    expect(html).toContain(">Person anlegen</button>");
  });

  it("kommt vom Server gesperrt, damit vor der Hydrierung nichts getippt wird", () => {
    const html = renderToStaticMarkup(
      <PersonFormular
        anfang={leereFormularwerte()}
        nurGeaenderte={false}
        aktion="Person anlegen"
        speichern={speichern}
        abbrechen={null}
      />,
    );
    expect(html).toContain('<fieldset class="huelle" disabled="">');
  });

  it("zeigt gespeicherte Daten so unscharf, wie sie sind, und wie sie gespeichert bleiben", () => {
    const html = renderToStaticMarkup(
      <PersonFormular
        anfang={formularwerteAus(ERIKA)}
        nurGeaenderte
        aktion="Änderungen speichern"
        speichern={speichern}
        abbrechen={null}
      />,
    );
    expect(html).toMatch(
      /<input [^>]*name="geburtsdatum" [^>]*value="Juni 1950"/,
    );
    expect(text(html)).toContain(
      "Wird gespeichert als „Juni 1950“ (nur Monat und Jahr).",
    );
    expect(text(html)).toContain("Wird gespeichert als „2020“ (nur Jahr).");
  });
});

describe("Verweisliste", () => {
  const KARL = erstellePerson(id(3), { vorname: "Karl", nachname: "Muster" });
  const blockiert: LoeschenBlockiert = {
    code: "verweise-bestehen",
    meldung:
      "Die Person kann nicht gelöscht werden, solange Verweise auf sie bestehen: 1 Eltern-Kind-Beziehung. …",
    verweise: {
      elternKindBeziehungen: [
        {
          id: elternKindBeziehungIdSchema().parse(
            "00000000-0000-4000-8000-000000000020",
          ),
          elternteilId: KARL.id,
          kindId: ERIKA.id,
          typ: "adoptiert",
        },
      ],
      partnerschaften: [],
      lebensereignisse: [],
      personen: [KARL],
    },
  };

  it("zeigt die Meldung und jeden blockierenden Verweis mit Anzeigenamen", () => {
    const html = renderToStaticMarkup(
      <Verweisliste personId={ERIKA.id} blockiert={blockiert} />,
    );
    expect(html).toContain('role="alert"');
    expect(text(html)).toContain(blockiert.meldung);
    expect(text(html)).toContain(
      "Eltern-Kind-Beziehungen Kind von Karl Muster (adoptiert)",
    );
    expect(html).toContain(`<a href="/personen/${KARL.id}">Karl Muster</a>`);
    expect(text(html)).not.toContain("Partnerschaften");
  });
});

describe("RueckmeldungAnzeige", () => {
  it("zeigt die Meldung und darunter die Warnungen", () => {
    const html = renderToStaticMarkup(
      <RueckmeldungAnzeige
        rueckmeldung={{
          meldung: "„Erika Musterfrau“ ist angelegt.",
          warnungen: [
            {
              code: "lebend-trotz-todesangaben",
              meldung: "Das Lebend-Kennzeichen steht auf „ja“, …",
              personId: ERIKA.id,
            },
          ],
        }}
      />,
    );
    expect(text(html)).toBe(
      "„Erika Musterfrau“ ist angelegt. Hinweise Das Lebend-Kennzeichen steht auf „ja“, …",
    );
  });

  it("zeigt ohne Warnungen keinen Hinweisblock", () => {
    const html = renderToStaticMarkup(
      <RueckmeldungAnzeige rueckmeldung={{ meldung: "Gespeichert." }} />,
    );
    expect(html).not.toContain("Hinweise");
  });
});
