import { describe, expect, it } from "vitest";

import type { VerweiseAufPerson } from "@/application/personen";
import { elternKindBeziehungIdSchema } from "@/domain/eltern-kind-beziehung";
import { lebensereignisIdSchema } from "@/domain/lebensereignis";
import { partnerschaftIdSchema } from "@/domain/partnerschaft";
import { erstellePerson, personIdSchema } from "@/domain/person";

import { verweiseZurAnzeige } from "./verweise";

const id = (nummer: number) =>
  `00000000-0000-4000-8000-${String(nummer).padStart(12, "0")}`;
const personId = (nummer: number) => personIdSchema().parse(id(nummer));

const ICH = personId(1);
const VATER = erstellePerson(personId(2), {
  vorname: "Karl",
  nachname: "Muster",
});
const KIND = erstellePerson(personId(3), { vorname: "Paula" });
const PARTNERIN = erstellePerson(personId(4), {
  vorname: "Erika",
  nachname: "Beispiel",
  geburtsname: "Musterfrau",
});
const PARTNERSCHAFT_ID = partnerschaftIdSchema().parse(id(30));

const VERWEISE: VerweiseAufPerson = {
  elternKindBeziehungen: [
    {
      id: elternKindBeziehungIdSchema().parse(id(20)),
      elternteilId: VATER.id,
      kindId: ICH,
      typ: "biologisch",
    },
    {
      id: elternKindBeziehungIdSchema().parse(id(21)),
      elternteilId: ICH,
      kindId: KIND.id,
      typ: "unbekannt",
    },
  ],
  partnerschaften: [
    {
      id: PARTNERSCHAFT_ID,
      personIds: [PARTNERIN.id, ICH],
      art: "Ehe",
      status: "beendet",
    },
  ],
  lebensereignisse: [
    {
      id: lebensereignisIdSchema().parse(id(40)),
      typ: "Heirat",
      partnerschaftId: PARTNERSCHAFT_ID,
      datum: { praezision: "monat", jahr: 1950, monat: 6 },
    },
    {
      id: lebensereignisIdSchema().parse(id(41)),
      typ: "Scheidung",
      partnerschaftId: PARTNERSCHAFT_ID,
      datum: { praezision: "unbekannt" },
    },
  ],
  personen: [VATER, KIND, PARTNERIN],
};

describe("verweiseZurAnzeige", () => {
  it("nennt jede Beziehung mit der Rolle der Person, der anderen Person und dem Typ", () => {
    expect(verweiseZurAnzeige(ICH, VERWEISE).beziehungen).toEqual([
      {
        id: id(20),
        rolle: "Kind von",
        person: { id: VATER.id, name: "Karl Muster" },
        typ: "biologisch",
      },
      {
        id: id(21),
        rolle: "Elternteil von",
        person: { id: KIND.id, name: "Paula N. N." },
        typ: "Art der Beziehung unbekannt",
      },
    ]);
  });

  it("nennt jede Partnerschaft mit der anderen Person und ihren Lebensereignissen", () => {
    expect(verweiseZurAnzeige(ICH, VERWEISE).partnerschaften).toEqual([
      {
        id: PARTNERSCHAFT_ID,
        art: "Ehe",
        person: { id: PARTNERIN.id, name: "Erika Beispiel, geb. Musterfrau" },
        status: "beendet",
        ereignisse: [
          { id: id(40), text: "Heirat (Juni 1950)" },
          { id: id(41), text: "Scheidung (Datum unbekannt)" },
        ],
      },
    ]);
  });

  it("bleibt verständlich, falls eine beteiligte Person fehlt", () => {
    const anzeige = verweiseZurAnzeige(ICH, { ...VERWEISE, personen: [] });
    expect(anzeige.beziehungen[0]?.person).toEqual({
      id: VATER.id,
      name: "unbekannte Person",
    });
  });
});
