import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  type ElternKindBeziehung,
  elternKindBeziehungIdSchema,
  type ElternKindTyp,
} from "@/domain/eltern-kind-beziehung";
import { lebensereignisIdSchema } from "@/domain/lebensereignis";
import {
  erstellePartnerschaft,
  type Partnerschaft,
  partnerschaftIdSchema,
} from "@/domain/partnerschaft";
import { erstellePerson, type Person, personIdSchema } from "@/domain/person";
import { bildeSanduhr, type Sanduhr } from "@/domain/sanduhr";
import type { Teildatum } from "@/domain/teildatum";

import { ordneAn } from "./anordnung";
import { Ansichtswahl, ansichtsPfad } from "./ansichtswahl";
import { Detailpanel } from "./detailpanel";
import { InteraktiveAnsicht } from "./interaktive-ansicht";
import { Legende } from "./legende";
import { SanduhrZeichnung } from "./sanduhr-zeichnung";
import { SanduhrAnsicht, SanduhrFehler } from "./stammbaum-seite";

// Die Komponenten der klassischen und der interaktiven Ansicht als HTML, wie
// der Server sie zuerst ausliefert. Alle Daten sind erfunden; der Aufbau folgt
// dem Beispielstammbaum.

const uuid = (nummer: number) =>
  `00000000-0000-4000-8000-${String(nummer).padStart(12, "0")}`;
const jahr = (wert: number): Teildatum => ({ praezision: "jahr", jahr: wert });

let nummer = 0;
function person(
  vorname: string,
  angaben: Partial<Pick<Person, "geburtsdatum" | "geburtsort">> = {},
  archiviert = false,
): Person {
  nummer += 1;
  return {
    ...erstellePerson(personIdSchema().parse(uuid(nummer)), {
      vorname,
      nachname: "Muster",
      ...angaben,
    }),
    archiviert,
  };
}
function beziehung(
  elternteil: Person,
  kind: Person,
  typ: ElternKindTyp = "biologisch",
): ElternKindBeziehung {
  nummer += 1;
  return {
    id: elternKindBeziehungIdSchema().parse(uuid(nummer)),
    elternteilId: elternteil.id,
    kindId: kind.id,
    typ,
  };
}
function partnerschaft(
  erste: Person,
  zweite: Person,
  status: Partnerschaft["status"] = "unbekannt",
): Partnerschaft {
  nummer += 1;
  return erstellePartnerschaft(partnerschaftIdSchema().parse(uuid(nummer)), {
    personIds: [erste.id, zweite.id],
    art: "Ehe",
    status,
  });
}

const KARL = person("Karl", { geburtsdatum: jahr(1890) });
const ERIKA = person("Erika");
const HANS = person("Hans", {
  geburtsdatum: { praezision: "tag", jahr: 1921, monat: 11, tag: 2 },
  geburtsort: "Musterstadt",
});
const LIESE = person("Liese", { geburtsdatum: jahr(1923) });
const ERICH = person("Erich", { geburtsdatum: jahr(1926) }, true);
const GRETE = person("Grete");
const JUERGEN = person("Jürgen", { geburtsdatum: jahr(1950) });
const PAULA = person("Paula", { geburtsdatum: jahr(1958) });
const LANGER_NAME: Person = {
  ...person("Maria-Theresia Augusta"),
  nachname: "Schmidt-Rottluff",
  geburtsname: "Müller-Lüdenscheidt",
};

const ERSTE_EHE = partnerschaft(HANS, GRETE, "beendet");
const BESTAND = {
  personen: [
    KARL,
    ERIKA,
    HANS,
    LIESE,
    ERICH,
    GRETE,
    JUERGEN,
    PAULA,
    LANGER_NAME,
  ],
  elternKindBeziehungen: [
    beziehung(KARL, HANS),
    beziehung(ERIKA, HANS),
    beziehung(KARL, LIESE),
    beziehung(KARL, ERICH),
    // Paula ist vor Jürgen erfasst, aber jünger.
    beziehung(LIESE, PAULA),
    beziehung(HANS, PAULA, "adoptiert"),
    beziehung(GRETE, PAULA, "adoptiert"),
    beziehung(HANS, JUERGEN),
    beziehung(GRETE, JUERGEN),
    beziehung(HANS, LANGER_NAME, "sozial"),
  ],
  partnerschaften: [ERSTE_EHE, partnerschaft(GRETE, HANS)],
  lebensereignisse: [
    {
      id: lebensereignisIdSchema().parse(uuid(900)),
      typ: "Heirat" as const,
      partnerschaftId: ERSTE_EHE.id,
      datum: jahr(1948),
    },
  ],
};

function sanduhrUm(mitte: Person): Sanduhr {
  const sanduhr = bildeSanduhr(mitte.id, BESTAND);
  if (sanduhr === undefined) {
    throw new Error("Erwartet wurde eine Sanduhr.");
  }
  return sanduhr;
}

/** Sichtbarer Text ohne Auszeichnung. */
function text(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const ohneAuswahl = () => undefined;

describe("SanduhrZeichnung", () => {
  const sanduhr = sanduhrUm(HANS);
  const html = renderToStaticMarkup(
    <SanduhrZeichnung
      anordnung={ordneAn(sanduhr)}
      titel="Sanduhr um Hans Muster"
      gewaehlt={PAULA.id}
      waehle={ohneAuswahl}
    />,
  );

  it("zeigt jede Person genau einmal in einer Box, die nur den Anzeigenamen enthält", () => {
    const namen = [...html.matchAll(/<span class="name">([^<]*)<\/span>/g)].map(
      (treffer) => treffer[1],
    );
    expect(namen).toStrictEqual([
      "Karl Muster",
      "Erika Muster",
      "Liese Muster",
      "Hans Muster",
      "Grete Muster",
      "Jürgen Muster",
      "Paula Muster",
      "Maria-Theresia Augusta Schmidt-Rottluff, geb. Müller-Lüdenscheidt",
    ]);
    // Keine Lebensdaten in den Boxen; die archivierte Person fehlt.
    expect(html).not.toContain("1921");
    expect(html).not.toContain("Erich");
  });

  it("nennt den vollständigen Namen im Tooltip, hebt die Mitte hervor und markiert die gewählte Person", () => {
    expect(html).toContain(
      'title="Maria-Theresia Augusta Schmidt-Rottluff, geb. Müller-Lüdenscheidt"',
    );
    expect(html.match(/class="box mitte"/g)).toHaveLength(1);
    expect(html).toMatch(
      /class="box mitte" title="Hans Muster" aria-pressed="false"/,
    );
    expect(html).toMatch(/title="Paula Muster" aria-pressed="true"/);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
  });

  it("unterscheidet die Art jeder Eltern-Kind-Beziehung am Linienmuster und beschreibt jede Linie", () => {
    expect(html.match(/class="linie eltern-kind biologisch"/g)).toHaveLength(6);
    expect(html.match(/class="linie eltern-kind adoptiert"/g)).toHaveLength(2);
    expect(html.match(/class="linie eltern-kind sozial"/g)).toHaveLength(1);
    expect(html.match(/class="linie partnerschaft"/g)).toHaveLength(1);
    expect(html).toContain(
      "<title>Hans Muster ist Elternteil von Paula Muster (adoptiert)</title>",
    );
    expect(html).toContain(
      "<title>Hans Muster und Grete Muster: Ehe, beendet; Ehe, Status unbekannt</title>",
    );
    // Die Linien sind reine Grafik.
    expect(html).toMatch(/<svg class="sanduhr-linien"[^>]*aria-hidden="true"/);
  });

  it("gliedert die Boxen nach Generationen", () => {
    expect(
      [...html.matchAll(/<ul class="generation" aria-label="([^"]*)"/g)].map(
        (treffer) => treffer[1],
      ),
    ).toStrictEqual([
      "Eltern",
      "Gewählte Person mit Partnern und Geschwistern",
      "Kinder",
    ]);
  });
});

describe("Detailpanel", () => {
  it("zeigt zur Mitte Lebensdaten, alle Angaben und ihre Beziehungen in dieser Ansicht", () => {
    const html = renderToStaticMarkup(
      <Detailpanel
        sanduhr={sanduhrUm(HANS)}
        personId={HANS.id}
        waehle={ohneAuswahl}
      />,
    );

    expect(html).toContain(
      '<h2 id="detailpanel-titel" aria-live="polite">Hans Muster</h2>',
    );
    expect(text(html)).toContain("* 2. November 1921");
    expect(text(html)).toContain("Geburtsort Musterstadt");
    expect(text(html)).toContain("Sterbeort nicht erfasst");
    expect(html).toContain(
      `<a href="/personen/${HANS.id}">Seite der Person</a>`,
    );
    expect(html).not.toContain("Sanduhr um diese Person");
    expect(text(html)).toContain(
      "Eltern Karl Muster biologisch Erika Muster biologisch",
    );
    // Kinder in Geburtsfolge, mit der Art der Beziehung.
    expect(text(html)).toContain(
      "Kinder Jürgen Muster biologisch Paula Muster adoptiert Maria-Theresia Augusta Schmidt-Rottluff, geb. Müller-Lüdenscheidt sozial",
    );
    expect(text(html)).toContain(
      "Partnerschaften Grete Muster Ehe, beendet Heirat (1948) Grete Muster Ehe, Status unbekannt",
    );
  });

  it("bietet zu anderen Personen die Sanduhr um sie an und zeigt alle Elternbeziehungen", () => {
    const html = renderToStaticMarkup(
      <Detailpanel
        sanduhr={sanduhrUm(HANS)}
        personId={PAULA.id}
        waehle={ohneAuswahl}
      />,
    );

    expect(html).toContain(
      `<a href="/stammbaum/${PAULA.id}">Sanduhr um diese Person</a>`,
    );
    expect(text(html)).toContain(
      "Eltern Liese Muster biologisch Hans Muster adoptiert Grete Muster adoptiert",
    );
    expect(html).toContain(
      '<button type="button" class="verweis" title="In der Ansicht wählen">Liese Muster</button>',
    );
  });

  it("sagt, wenn eine Person in dieser Ansicht keine Beziehungen hat", () => {
    const allein = person("Ina");
    const sanduhr = bildeSanduhr(allein.id, { ...BESTAND, personen: [allein] });
    if (sanduhr === undefined) {
      throw new Error("Erwartet wurde eine Sanduhr.");
    }

    const html = renderToStaticMarkup(
      <Detailpanel
        sanduhr={sanduhr}
        personId={allein.id}
        waehle={ohneAuswahl}
      />,
    );

    expect(text(html)).toContain("Keine weiteren Personen in dieser Ansicht.");
  });
});

describe("Legende", () => {
  it("erklärt die Linienmuster und dass archivierte Personen ausgeblendet sind", () => {
    const html = renderToStaticMarkup(<Legende />);

    expect(text(html)).toContain(
      "biologisch adoptiert sozial Art der Beziehung unbekannt Partnerschaft",
    );
    expect(html).toContain('class="linie eltern-kind unbekannt"');
    expect(text(html)).toContain("Archivierte Personen sind ausgeblendet.");
  });
});

describe("SanduhrAnsicht", () => {
  it("zeigt Überschrift, Legende, Sanduhr und anfangs die Mitte im Detailpanel", () => {
    const html = renderToStaticMarkup(
      <SanduhrAnsicht sanduhr={sanduhrUm(PAULA)} />,
    );

    expect(html).toContain("<h1>Sanduhr um Paula Muster</h1>");
    expect(html).toContain(
      `<a href="/personen/${PAULA.id}">← Seite der Person</a>`,
    );
    expect(html).toContain(
      `<a aria-current="page" href="/stammbaum/${PAULA.id}">Klassische Ansicht</a>`,
    );
    expect(html).toContain(
      `<a href="/stammbaum/${PAULA.id}/interaktiv">Interaktive Ansicht</a>`,
    );
    expect(html).toContain('<section class="legende"');
    expect(html).toContain('aria-label="Sanduhr um Paula Muster"');
    expect(html).toContain(
      '<h2 id="detailpanel-titel" aria-live="polite">Paula Muster</h2>',
    );
    // Karl ist über Hans und über Liese Großvater, hat aber nur eine Box.
    expect(html.match(/<span class="name">Karl Muster<\/span>/g)).toHaveLength(
      1,
    );
  });
});

describe("SanduhrFehler", () => {
  it("nennt bei einer archivierten Person den Weg zu ihrer Seite", () => {
    const html = renderToStaticMarkup(
      <SanduhrFehler
        id={ERICH.id}
        fehler={{
          code: "archiviert",
          meldung: "„Erich Muster“ ist archiviert.",
        }}
      />,
    );

    expect(html).toContain('role="alert">„Erich Muster“ ist archiviert.</p>');
    expect(html).toContain(
      `<a href="/personen/${ERICH.id}">Zur Seite der Person</a>`,
    );
  });

  it("zeigt andere Fehler mit dem Weg zur Personenliste", () => {
    const html = renderToStaticMarkup(
      <SanduhrFehler
        id="abc"
        fehler={{ code: "nicht-gefunden", meldung: "Nicht erfasst." }}
      />,
    );

    expect(html).toContain('role="alert">Nicht erfasst.</p>');
    expect(html).not.toContain("Zur Seite der Person");
    expect(html).toContain('<a href="/personen">Zur Personenliste</a>');
  });
});

/** Name und Kennung jeder Box in der Reihenfolge der Zeichnung. */
function boxen(html: string): string[] {
  return [
    ...html.matchAll(
      /data-person="([^"]*)"[^>]*><span class="name">([^<]*)<\/span>/g,
    ),
  ].map((treffer) => `${treffer[1]} ${treffer[2]}`);
}

/** Die Linien der Zeichnung als SVG. */
function linien(html: string): string {
  return /<svg class="sanduhr-linien".*?<\/svg>/s.exec(html)?.[0] ?? "";
}

describe("InteraktiveAnsicht", () => {
  const sanduhr = sanduhrUm(HANS);
  const html = renderToStaticMarkup(<InteraktiveAnsicht sanduhr={sanduhr} />);

  it("zeigt Überschrift, Ansichtswechsel, Bedienhinweis, Legende, Werkzeuge und anfangs die Mitte im Detailpanel", () => {
    expect(html).toContain("<h1>Sanduhr um Hans Muster</h1>");
    expect(html).toContain(
      `<a href="/personen/${HANS.id}">← Seite der Person</a>`,
    );
    expect(html).toContain(
      `<a href="/stammbaum/${HANS.id}">Klassische Ansicht</a>`,
    );
    expect(html).toContain(
      `<a aria-current="page" href="/stammbaum/${HANS.id}/interaktiv">Interaktive Ansicht</a>`,
    );
    expect(text(html)).toContain(
      "In der Zeichnung verschieben die Pfeiltasten, Plus und Minus zoomen.",
    );
    expect(html).toContain('<section class="legende"');
    for (const knopf of [
      'aria-label="Verkleinern"',
      'aria-label="Vergrößern"',
      ">Ganzen Baum zeigen</button>",
      ">Auswahl zentrieren</button>",
    ]) {
      expect(html).toContain(knopf);
    }
    expect(html).toContain('<output aria-label="Zoom">100 %</output>');
    expect(html).toContain(
      '<h2 id="detailpanel-titel" aria-live="polite">Hans Muster</h2>',
    );
  });

  it("legt die Sanduhr in ein mit der Tastatur erreichbares Fenster, das nur eine verschobene Ebene zeigt", () => {
    expect(html).toMatch(
      /<div class="sanduhr-fenster" role="region" aria-label="Ausschnitt der Sanduhr" aria-describedby="sanduhr-bedienung" tabindex="0">/,
    );
    expect(html).toContain('id="sanduhr-bedienung"');
    expect(html).toContain(
      '<div class="ebene" style="transform:translate(0px, 0px) scale(1)"><div class="sanduhr" role="group" aria-label="Sanduhr um Hans Muster"',
    );
  });

  it("zeigt dieselben Boxen und Linien wie die klassische Ansicht, jede Person genau einmal", () => {
    const klassisch = renderToStaticMarkup(
      <SanduhrAnsicht sanduhr={sanduhr} />,
    );

    expect(boxen(html)).toStrictEqual(boxen(klassisch));
    expect(boxen(html)).toHaveLength(sanduhr.knoten.length);
    expect(new Set(boxen(html)).size).toBe(sanduhr.knoten.length);
    expect(html).not.toContain("Erich");
    expect(linien(html)).not.toBe("");
    expect(linien(html)).toBe(linien(klassisch));
    // Die Box zeigt nur den Namen, die Mitte ist hervorgehoben.
    const fenster = html.slice(
      html.indexOf('class="sanduhr-fenster"'),
      html.indexOf("<aside"),
    );
    expect(fenster).not.toBe("");
    expect(fenster).not.toContain("1921");
    expect(html.match(/class="box mitte"/g)).toHaveLength(1);
  });
});

describe("Beide Ansichten", () => {
  // Lebend-Kennzeichen in allen drei Werten.
  const bestand = {
    ...BESTAND,
    personen: BESTAND.personen.map((eintrag) =>
      eintrag.id === KARL.id
        ? { ...eintrag, lebend: "nein" as const }
        : eintrag.id === JUERGEN.id
          ? { ...eintrag, lebend: "ja" as const }
          : eintrag,
    ),
  };
  const sanduhr = bildeSanduhr(HANS.id, bestand);
  if (sanduhr === undefined) {
    throw new Error("Erwartet wurde eine Sanduhr.");
  }

  it("zeigen im Detailpanel zu jeder Person dieselben Angaben samt Lebend-Kennzeichen", () => {
    for (const { person } of sanduhr.knoten) {
      const [klassisch, interaktiv] = (
        ["klassisch", "interaktiv"] as const
      ).map((ansicht) =>
        renderToStaticMarkup(
          <Detailpanel
            sanduhr={sanduhr}
            personId={person.id}
            waehle={ohneAuswahl}
            ansicht={ansicht}
          />,
        ),
      );

      expect(text(interaktiv ?? "")).toBe(text(klassisch ?? ""));
      expect(text(interaktiv ?? "")).toContain(
        `Lebend-Kennzeichen ${person.lebend}`,
      );
    }
    expect(
      new Set(sanduhr.knoten.map(({ person }) => person.lebend)),
    ).toStrictEqual(new Set(["ja", "nein", "unbekannt"]));
  });

  it("öffnen die Sanduhr um eine andere Person jeweils in derselben Ansicht", () => {
    const interaktiv = renderToStaticMarkup(
      <Detailpanel
        sanduhr={sanduhr}
        personId={PAULA.id}
        waehle={ohneAuswahl}
        ansicht="interaktiv"
      />,
    );

    expect(interaktiv).toContain(
      `<a href="/stammbaum/${PAULA.id}/interaktiv">Sanduhr um diese Person</a>`,
    );
    expect(interaktiv).toContain(
      `<a href="/personen/${PAULA.id}">Seite der Person</a>`,
    );
  });
});

describe("Ansichtswahl", () => {
  it("führt zu beiden Ansichten um dieselbe Person und markiert die aktuelle", () => {
    const html = renderToStaticMarkup(
      <Ansichtswahl id={PAULA.id} aktuell="interaktiv" />,
    );

    expect(html).toBe(
      `<nav class="ansichtswahl" aria-label="Stammbaumansicht"><a href="/stammbaum/${PAULA.id}">Klassische Ansicht</a><a aria-current="page" href="/stammbaum/${PAULA.id}/interaktiv">Interaktive Ansicht</a></nav>`,
    );
  });

  it("kodiert die Kennung in der Adresse", () => {
    expect(ansichtsPfad("klassisch", "a/b?c")).toBe("/stammbaum/a%2Fb%3Fc");
    expect(ansichtsPfad("interaktiv", "a/b?c")).toBe(
      "/stammbaum/a%2Fb%3Fc/interaktiv",
    );
  });
});
