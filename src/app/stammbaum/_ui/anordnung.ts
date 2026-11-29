/**
 * Anordnung der Sanduhr für die klassische Ansicht: wo jede Person steht und
 * wie die Linien verlaufen. Rein und ohne Browser, daher ohne Messen testbar.
 *
 * Grundlage: docs/UI_SPEC.md („Klassische Stammbaumansicht“). Wer zur
 * Sanduhr gehört, in welcher Generation und Reihenfolge, liefert die Domain
 * (`bildeSanduhr`); hier wird nur angeordnet.
 *
 * - Eine Zeile je Generation: Vorfahren oben, Nachkommen unten. In der Zeile
 *   der gewählten Person stehen rechts ihre Partner, links ihre Geschwister.
 * - Jede Person hat genau eine Box. Ihren Platz bestimmt der Weg, über den
 *   die Domain sie zuerst erreicht hat (`ueber`): Eltern stehen über ihrem
 *   Kind, Kinder unter ihrem Elternteil; die Kinder der gewählten Person
 *   unter ihr und ihren Partnern. Jede Beziehung erhält eine eigene Linie,
 *   auch jeder weitere Weg zur selben Person.
 * - Eltern-Kind-Linien führen vom Elternteil zum Kind; ihre Art (biologisch,
 *   adoptiert, sozial, unbekannt) unterscheidet das Linienmuster
 *   (globals.css). Mehrere Partnerschaften desselben Paares teilen sich eine
 *   Linie.
 * - Alle Maße in rem. Boxen haben eine feste Größe; lange Namen brechen in
 *   der Box um (globals.css).
 */

import { anzeigename } from "@/domain/anzeigename";
import type { ElternKindTyp } from "@/domain/eltern-kind-beziehung";
import type { Person, PersonId } from "@/domain/person";
import type { Sanduhr, SanduhrKnoten, SanduhrRolle } from "@/domain/sanduhr";

import {
  ELTERN_KIND_TYP_TEXT,
  PARTNERSCHAFT_ART_TEXT,
  PARTNERSCHAFT_STATUS_TEXT,
} from "../../_ui/darstellung";

/** Maße in rem. */
export const MASSE = {
  boxBreite: 10,
  boxHoehe: 4.5,
  /** Waagrechter Abstand zwischen Boxen einer Zeile. */
  abstandX: 1.5,
  /** Senkrechter Abstand zwischen den Zeilen, Raum für die Linien. */
  abstandY: 3.5,
  /** Rand um die ganze Sanduhr. */
  rand: 1.5,
  /** Höhe der Bögen zwischen Boxen derselben Zeile. */
  bogen: 1.25,
} as const;

/** Eine Person an ihrem Platz. */
export interface Box {
  readonly person: Person;
  readonly rolle: SanduhrRolle;
  readonly name: string;
  /** Linke obere Ecke in rem. */
  readonly x: number;
  readonly y: number;
}

/** Eine Generation, die Boxen von links nach rechts. */
export interface Zeile {
  readonly generation: number;
  readonly bezeichnung: string;
  readonly boxen: readonly Box[];
}

export type Linie =
  | {
      readonly art: "eltern-kind";
      readonly id: string;
      readonly typ: ElternKindTyp;
      /** SVG-Pfad in rem. */
      readonly pfad: string;
      readonly beschreibung: string;
    }
  | {
      readonly art: "partnerschaft";
      readonly id: string;
      readonly pfad: string;
      readonly beschreibung: string;
    };

export interface Anordnung {
  readonly breite: number;
  readonly hoehe: number;
  /** Von oben nach unten. */
  readonly zeilen: readonly Zeile[];
  readonly linien: readonly Linie[];
}

const {
  boxBreite: B,
  boxHoehe: H,
  abstandX: AX,
  abstandY: AY,
  rand: R,
  bogen: BOGEN,
} = MASSE;

/** Ordnet die Sanduhr an. */
export function ordneAn(sanduhr: Sanduhr): Anordnung {
  const mitte = sanduhr.knoten.find((knoten) => knoten.rolle === "mitte");
  if (mitte === undefined) {
    throw new Error("Die Sanduhr hat keine Mitte.");
  }
  const partner = sanduhr.knoten.filter((knoten) => knoten.rolle === "partner");
  const geschwister = sanduhr.knoten.filter(
    (knoten) => knoten.rolle === "geschwister",
  );

  // Waagrechte Mitte jeder Box, bezogen auf die Mitte der gewählten Person.
  const zentrum = new Map<PersonId, number>([[mitte.person.id, 0]]);
  const oben = baumlage(sanduhr.knoten, mitte.person.id, "vorfahr", B);
  for (const [id, x] of oben.zentren) {
    zentrum.set(id, x - oben.wurzel);
  }
  // Die Kinder stehen unter der gewählten Person und ihren Partnern.
  const gruppe = B + partner.length * (B + AX);
  const unten = baumlage(sanduhr.knoten, mitte.person.id, "nachkomme", gruppe);
  for (const [id, x] of unten.zentren) {
    zentrum.set(id, x - (unten.wurzel - gruppe / 2 + B / 2));
  }
  partner.forEach((knoten, index) => {
    zentrum.set(knoten.person.id, (index + 1) * (B + AX));
  });
  geschwister.forEach((knoten, index) => {
    zentrum.set(knoten.person.id, -(geschwister.length - index) * (B + AX));
  });

  const generationen = sanduhr.knoten.map((knoten) => knoten.generation);
  const oberste = Math.min(...generationen);
  const unterste = Math.max(...generationen);
  const verschiebung =
    R - Math.min(...[...zentrum.values()].map((x) => x - B / 2));
  const zeileY = (generation: number) => R + (generation - oberste) * (H + AY);

  const boxen = new Map<PersonId, Box>();
  for (const knoten of sanduhr.knoten) {
    boxen.set(knoten.person.id, {
      person: knoten.person,
      rolle: knoten.rolle,
      name: anzeigename(knoten.person),
      x: runde((zentrum.get(knoten.person.id) ?? 0) - B / 2 + verschiebung),
      y: zeileY(knoten.generation),
    });
  }

  const zeilen: Zeile[] = [];
  for (let generation = oberste; generation <= unterste; generation += 1) {
    zeilen.push({
      generation,
      bezeichnung: generationsbezeichnung(generation),
      boxen: sanduhr.knoten
        .filter((knoten) => knoten.generation === generation)
        .map((knoten) => boxen.get(knoten.person.id))
        .filter((box) => box !== undefined)
        .sort((a, b) => a.x - b.x),
    });
  }

  return {
    breite: runde(Math.max(...[...boxen.values()].map((box) => box.x)) + B + R),
    hoehe: zeileY(unterste) + H + R,
    zeilen: zeilen.filter((zeile) => zeile.boxen.length > 0),
    linien: [
      ...elternKindLinien(sanduhr, boxen),
      ...partnerschaftslinien(sanduhr, boxen, zeilen),
    ],
  };
}

/**
 * Bezeichnung einer Generation für Vorlesehilfen, z. B. „Großeltern“; ab der
 * vierten Generation „Vorfahren, 4. Generation“.
 */
export function generationsbezeichnung(generation: number): string {
  if (generation === 0) {
    return "Gewählte Person mit Partnern und Geschwistern";
  }
  const abstand = Math.abs(generation);
  const stufen =
    generation < 0
      ? ["Eltern", "Großeltern", "Urgroßeltern"]
      : ["Kinder", "Enkel", "Urenkel"];
  return (
    stufen[abstand - 1] ??
    `${generation < 0 ? "Vorfahren" : "Nachkommen"}, ${abstand}. Generation`
  );
}

/**
 * Lage eines Teilbaums der Sanduhr – Vorfahren nach oben oder Nachkommen nach
 * unten – nach den Wegen, über die die Domain jede Person zuerst erreicht
 * hat. Jeder Teilbaum bekommt so viel Breite, wie seine Boxen brauchen; eine
 * Person steht mittig über (oder unter) den Personen, die über sie erreicht
 * wurden. `wurzelbreite` ist die Breite der Wurzel selbst, unten samt
 * Partnern.
 */
function baumlage(
  knoten: readonly SanduhrKnoten[],
  wurzelId: PersonId,
  rolle: "vorfahr" | "nachkomme",
  wurzelbreite: number,
): {
  readonly wurzel: number;
  readonly zentren: ReadonlyMap<PersonId, number>;
} {
  const zweige = new Map<PersonId, SanduhrKnoten[]>();
  for (const eintrag of knoten) {
    if (eintrag.rolle === rolle && eintrag.ueber !== null) {
      zweige.set(eintrag.ueber, [
        ...(zweige.get(eintrag.ueber) ?? []),
        eintrag,
      ]);
    }
  }
  const breiten = new Map<PersonId, number>();
  function breite(id: PersonId, eigene: number): number {
    const bekannt = breiten.get(id);
    if (bekannt !== undefined) {
      return bekannt;
    }
    const kinder = zweige.get(id) ?? [];
    const ergebnis = Math.max(
      eigene,
      kinder.reduce((summe, kind) => summe + breite(kind.person.id, B), 0) +
        AX * (kinder.length - 1),
    );
    breiten.set(id, ergebnis);
    return ergebnis;
  }

  const zentren = new Map<PersonId, number>();
  function platziere(id: PersonId, links: number, eigene: number): number {
    const gesamt = breite(id, eigene);
    const kinder = zweige.get(id) ?? [];
    if (kinder.length === 0) {
      return links + gesamt / 2;
    }
    const belegt =
      kinder.reduce((summe, kind) => summe + breite(kind.person.id, B), 0) +
      AX * (kinder.length - 1);
    let start = links + (gesamt - belegt) / 2;
    const mitten = kinder.map((kind) => {
      const mittig = platziere(kind.person.id, start, B);
      zentren.set(kind.person.id, mittig);
      start += breite(kind.person.id, B) + AX;
      return mittig;
    });
    return ((mitten[0] ?? 0) + (mitten[mitten.length - 1] ?? 0)) / 2;
  }

  return { wurzel: platziere(wurzelId, 0, wurzelbreite), zentren };
}

function elternKindLinien(
  sanduhr: Sanduhr,
  boxen: ReadonlyMap<PersonId, Box>,
): Linie[] {
  return sanduhr.elternKindBeziehungen.flatMap((beziehung): Linie[] => {
    const von = boxen.get(beziehung.elternteilId);
    const nach = boxen.get(beziehung.kindId);
    if (von === undefined || nach === undefined) {
      return [];
    }
    return [
      {
        art: "eltern-kind",
        id: beziehung.id,
        typ: beziehung.typ,
        pfad: elternKindPfad(von, nach),
        beschreibung: `${von.name} ist Elternteil von ${nach.name} (${ELTERN_KIND_TYP_TEXT[beziehung.typ]})`,
      },
    ];
  });
}

/**
 * Vom unteren Rand des Elternteils zum oberen Rand des Kindes. Steht das Kind
 * ausnahmsweise nicht tiefer – etwa wenn ein kürzerer Weg es höher stellt –,
 * verbindet ein Bogen die Boxen von unten oder von oben.
 */
function elternKindPfad(von: Box, nach: Box): string {
  const x1 = von.x + B / 2;
  const x2 = nach.x + B / 2;
  if (von.y === nach.y) {
    const y = von.y + H;
    return pfad(["M", x1, y], ["C", x1, y + BOGEN, x2, y + BOGEN, x2, y]);
  }
  const [y1, y2] = von.y < nach.y ? [von.y + H, nach.y] : [von.y, nach.y + H];
  const mittig = (y1 + y2) / 2;
  return pfad(["M", x1, y1], ["C", x1, mittig, x2, mittig, x2, y2]);
}

function partnerschaftslinien(
  sanduhr: Sanduhr,
  boxen: ReadonlyMap<PersonId, Box>,
  zeilen: readonly Zeile[],
): Linie[] {
  const paare = new Map<
    string,
    { links: Box; rechts: Box; id: string; angaben: string[] }
  >();
  for (const { partnerschaft } of sanduhr.partnerschaften) {
    const [erste, zweite] = partnerschaft.personIds.map((id) => boxen.get(id));
    if (erste === undefined || zweite === undefined) {
      continue;
    }
    const [links, rechts] =
      erste.x <= zweite.x ? [erste, zweite] : [zweite, erste];
    const schluessel = `${links.person.id}|${rechts.person.id}`;
    const paar = paare.get(schluessel) ?? {
      links,
      rechts,
      id: partnerschaft.id,
      angaben: [],
    };
    paar.angaben.push(
      `${PARTNERSCHAFT_ART_TEXT[partnerschaft.art]}, ${PARTNERSCHAFT_STATUS_TEXT[partnerschaft.status]}`,
    );
    paare.set(schluessel, paar);
  }
  return [...paare.values()].map(({ links, rechts, id, angaben }) => ({
    art: "partnerschaft",
    id,
    pfad: partnerschaftspfad(links, rechts, zeilen),
    beschreibung: `${links.name} und ${rechts.name}: ${angaben.join("; ")}`,
  }));
}

/**
 * Nebeneinander stehende Partner verbindet eine waagrechte Linie zwischen den
 * Boxen; steht eine Box dazwischen, ein Bogen darüber. Partner in
 * verschiedenen Zeilen verbindet eine gerade Linie.
 */
function partnerschaftspfad(
  links: Box,
  rechts: Box,
  zeilen: readonly Zeile[],
): string {
  if (links.y !== rechts.y) {
    const [oben, unten] =
      links.y < rechts.y ? [links, rechts] : [rechts, links];
    return pfad(
      ["M", oben.x + B / 2, oben.y + H],
      ["L", unten.x + B / 2, unten.y],
    );
  }
  const dazwischen = zeilen.some((zeile) =>
    zeile.boxen.some(
      (box) => box.y === links.y && box.x > links.x && box.x < rechts.x,
    ),
  );
  if (!dazwischen) {
    const y = links.y + H / 2;
    return pfad(["M", links.x + B, y], ["L", rechts.x, y]);
  }
  const x1 = links.x + B / 2;
  const x2 = rechts.x + B / 2;
  const y = links.y;
  return pfad(["M", x1, y], ["C", x1, y - BOGEN, x2, y - BOGEN, x2, y]);
}

/** SVG-Pfad aus Befehlen mit Zahlen, auf Tausendstel gerundet. */
function pfad(...befehle: readonly (string | number)[][]): string {
  return befehle
    .map((befehl) =>
      befehl
        .map((teil) => (typeof teil === "number" ? String(runde(teil)) : teil))
        .join(" "),
    )
    .join(" ");
}

function runde(zahl: number): number {
  return Math.round(zahl * 1000) / 1000;
}
