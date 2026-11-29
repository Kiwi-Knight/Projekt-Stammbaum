import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { Abruf } from "@/app/_ui/api-client";
import { type Api, erstelleApi, type MitId } from "@/app/api/_api/api";
import {
  angabenAus,
  FELDNAMEN,
  formularfehlerAus,
  type Formularwerte,
  formularwerteAus,
  geaenderteFelder,
  leereFormularwerte,
} from "@/app/personen/_ui/formular";
import {
  erstellePersonenApi,
  type PersonenApi,
} from "@/app/personen/_ui/personen-api";
import { verweiseZurAnzeige } from "@/app/personen/_ui/verweise";
import { erstelleElternKindVerwaltung } from "@/application/eltern-kind-beziehungen";
import { erstelleEreignisverwaltung } from "@/application/lebensereignisse";
import { erstellePartnerschaftsverwaltung } from "@/application/partnerschaften";
import { anzeigename } from "@/domain/anzeigename";
import type { Person } from "@/domain/person";

import { erstelleTestdatenbank, type Testdatenbank } from "./testdatenbank";

// Die Personenverwaltung der Oberfläche (ROADMAP P11) über ihren API-Zugriff,
// verbunden mit den echten API-Routen (`erstelleApi`) und PostgreSQL in
// WebAssembly (PGlite) statt mit DATABASE_URL. Alle Daten sind erfunden.

let testdatenbank: Testdatenbank;
let personen: PersonenApi;

/** Leitet die Abrufe der Oberfläche an die Personen-Routen weiter, wie der Server. */
function abrufUeber(api: Api): Abruf {
  return (pfad, init) => {
    const anfrage = new Request(`http://localhost${pfad}`, init);
    const [, bereich, id, zusatz] = new URL(anfrage.url).pathname
      .split("/")
      .filter((teil) => teil !== "");
    if (bereich !== "personen") {
      throw new Error(`Keine Personen-Route: ${pfad}`);
    }
    if (id === undefined) {
      return anfrage.method === "GET"
        ? api.personen.GET(anfrage)
        : api.personen.POST(anfrage);
    }
    const mitId: MitId = {
      params: Promise.resolve({ id: decodeURIComponent(id) }),
    };
    if (zusatz === "archivieren") {
      return api.personArchivieren.POST(anfrage, mitId);
    }
    if (zusatz === "wiederherstellen") {
      return api.personWiederherstellen.POST(anfrage, mitId);
    }
    switch (anfrage.method) {
      case "GET":
        return api.person.GET(anfrage, mitId);
      case "PATCH":
        return api.person.PATCH(anfrage, mitId);
      default:
        return api.person.DELETE(anfrage, mitId);
    }
  };
}

beforeAll(async () => {
  testdatenbank = await erstelleTestdatenbank();
  personen = erstellePersonenApi(
    abrufUeber(
      erstelleApi({
        repositories: () => testdatenbank.repositories,
        meldungZu: (fehler) => `Unerwartet: ${String(fehler)}`,
      }),
    ),
  );
}, 60_000);

beforeEach(async () => {
  await testdatenbank.leere();
});

afterAll(async () => {
  await testdatenbank.schliesse();
});

function formular(werte: Partial<Formularwerte>): Formularwerte {
  return { ...leereFormularwerte(), ...werte };
}

/** Legt eine Person so an, wie das Formular „Neue Person“ es tut. */
async function legeAn(werte: Partial<Formularwerte>): Promise<Person> {
  const pruefung = angabenAus(formular(werte), FELDNAMEN);
  if (!pruefung.ok) {
    throw new Error(`Ungültiges Formular: ${JSON.stringify(pruefung.fehler)}`);
  }
  const antwort = await personen.legeAn(pruefung.angaben);
  if (!antwort.ok) {
    throw new Error(antwort.fehler.meldung);
  }
  return antwort.wert.person;
}

describe("Personenverwaltung der Oberfläche über die API", () => {
  it("Durchstich: anlegen, finden, suchen – Daten bleiben so unscharf wie eingegeben", async () => {
    const eingaben = formular({
      vorname: "Erika",
      nachname: "Müller",
      geburtsdatum: "Juni 1950",
      sterbedatum: "2020",
      lebend: "nein",
    });
    const pruefung = angabenAus(eingaben, FELDNAMEN);
    expect(pruefung.ok).toBe(true);
    const angelegt = await personen.legeAn(pruefung.ok ? pruefung.angaben : {});
    expect(angelegt.ok && angelegt.wert.warnungen).toEqual([]);
    const id = angelegt.ok ? angelegt.wert.person.id : "";

    const gefunden = await personen.finde(id);
    expect(gefunden.ok).toBe(true);
    const person = gefunden.ok ? gefunden.wert : undefined;
    expect(person?.geburtsdatum).toEqual({
      praezision: "monat",
      jahr: 1950,
      monat: 6,
    });
    expect(person?.sterbedatum).toEqual({ praezision: "jahr", jahr: 2020 });
    // Das Bearbeitungsformular zeigt genau die eingegebenen Daten wieder.
    expect(person && formularwerteAus(person)).toEqual(eingaben);

    const treffer = await personen.suche("Mueller");
    expect(treffer.ok && treffer.wert.map(anzeigename)).toEqual([
      "Erika Müller",
    ]);
  });

  it("liefert in der Suche archivierte Personen mit, erkennbar markiert", async () => {
    const erika = await legeAn({ vorname: "Erika", nachname: "Muster" });
    const karl = await legeAn({ vorname: "Karl", nachname: "Muster" });

    const archiviert = await personen.archiviere(karl.id);
    expect(archiviert.ok && archiviert.wert.archiviert).toBe(true);

    const alle = await personen.suche("");
    expect(
      alle.ok && alle.wert.map((p) => [anzeigename(p), p.archiviert]),
    ).toEqual([
      ["Erika Muster", false],
      ["Karl Muster", true],
    ]);

    const wieder = await personen.stelleWiederHer(karl.id);
    expect(wieder.ok && wieder.wert.archiviert).toBe(false);
    expect(erika.archiviert).toBe(false);
  });

  it("sendet beim Bearbeiten nur Geändertes; Notizen bleiben Zeichen für Zeichen", async () => {
    const notiz = "  Erste Zeile\r\nZweite Zeile  ";
    const person = await legeAn({ vorname: "Erika", notizen: notiz });
    const anfang = formularwerteAus(person);
    const geaendert = { ...anfang, beruf: "Lehrerin", geburtsdatum: "1950" };

    const felder = geaenderteFelder(anfang, geaendert);
    expect(felder).toEqual(["beruf", "geburtsdatum"]);
    const pruefung = angabenAus(geaendert, felder);
    const antwort = await personen.bearbeite(
      person.id,
      pruefung.ok ? pruefung.angaben : {},
    );

    expect(antwort.ok).toBe(true);
    const neu = antwort.ok ? antwort.wert.person : undefined;
    expect(neu?.beruf).toBe("Lehrerin");
    expect(neu?.geburtsdatum).toEqual({ praezision: "jahr", jahr: 1950 });
    expect(neu?.notizen).toBe(notiz);
  });

  it("liefert Warnungen mit, etwa zu einer möglichen Doppelerfassung", async () => {
    await legeAn({
      vorname: "Maria",
      nachname: "Schmidt",
      geburtsname: "Müller",
      geburtsdatum: "1901",
    });

    const pruefung = angabenAus(
      formular({ vorname: "Maria", nachname: "Müller", geburtsdatum: "1901" }),
      FELDNAMEN,
    );
    const antwort = await personen.legeAn(pruefung.ok ? pruefung.angaben : {});

    expect(antwort.ok && antwort.wert.warnungen.map((w) => w.meldung)).toEqual([
      expect.stringContaining(
        "Möglicherweise doppelt erfasst: „Maria Schmidt, geb. Müller“ (geboren 1901)",
      ),
    ]);
  });

  it("ordnet abgelehnte Angaben ihren Feldern zu", async () => {
    const antwort = await personen.legeAn({ vorname: 7, lebend: "vielleicht" });

    expect(antwort.ok).toBe(false);
    expect(antwort.ok ? undefined : formularfehlerAus(antwort.fehler)).toEqual({
      felder: {
        vorname: "Die Angabe „Vorname“ muss ein Text sein.",
        lebend:
          "Die Angabe „Lebend-Kennzeichen“ muss „ja“, „nein“ oder „unbekannt“ sein.",
      },
      allgemein: "Bitte die markierten Angaben prüfen.",
    });
  });

  it("meldet eine ungültige und eine nicht erfasste ID verständlich", async () => {
    const ungueltig = await personen.finde("keine-id");
    expect(ungueltig.ok ? undefined : ungueltig.fehler.code).toBe(
      "ungueltige-eingabe",
    );

    const fehlt = await personen.finde("00000000-0000-4000-8000-000000000999");
    expect(fehlt.ok ? undefined : fehlt.fehler).toEqual({
      code: "nicht-gefunden",
      meldung:
        "Die Person kann nicht geladen werden. Es ist keine Person mit der ID 00000000-0000-4000-8000-000000000999 erfasst.",
    });
  });
});

describe("Geführtes Löschen in der Oberfläche", () => {
  it("zeigt die blockierenden Verweise mit Anzeigenamen; Archivieren bleibt möglich", async () => {
    const erika = await legeAn({ vorname: "Erika", nachname: "Muster" });
    const karl = await legeAn({ vorname: "Karl", nachname: "Muster" });
    const paula = await legeAn({ vorname: "Paula" });
    const umgebung = { repositories: testdatenbank.repositories };
    await erstelleElternKindVerwaltung(umgebung).legeAn({
      elternteilId: erika.id,
      kindId: paula.id,
      typ: "adoptiert",
    });
    const partnerschaft = await erstellePartnerschaftsverwaltung(
      umgebung,
    ).legeAn({ personIds: [erika.id, karl.id], art: "Ehe" });
    if (!partnerschaft.ok) {
      throw new Error(partnerschaft.fehler.meldung);
    }
    await erstelleEreignisverwaltung(umgebung).legeAn({
      typ: "Heirat",
      partnerschaftId: partnerschaft.wert.partnerschaft.id,
      datum: { praezision: "monat", jahr: 1975, monat: 6 },
    });

    const antwort = await personen.loesche(erika.id);

    expect(antwort.ok).toBe(false);
    if (antwort.ok || antwort.fehler.code !== "verweise-bestehen") {
      throw new Error("Erwartet: verweise-bestehen");
    }
    expect(antwort.fehler.meldung).toContain(
      "1 Eltern-Kind-Beziehung und 1 Partnerschaft mit 1 Lebensereignis",
    );
    expect(verweiseZurAnzeige(erika.id, antwort.fehler.verweise)).toEqual({
      beziehungen: [
        expect.objectContaining({
          rolle: "Elternteil von",
          person: { id: paula.id, name: "Paula N. N." },
          typ: "adoptiert",
        }),
      ],
      partnerschaften: [
        expect.objectContaining({
          art: "Ehe",
          person: { id: karl.id, name: "Karl Muster" },
          status: "Status unbekannt",
          ereignisse: [expect.objectContaining({ text: "Heirat (Juni 1975)" })],
        }),
      ],
    });
    // Nichts wurde gelöscht; die Alternative Archivieren funktioniert.
    expect((await personen.finde(erika.id)).ok).toBe(true);
    const archiviert = await personen.archiviere(erika.id);
    expect(archiviert.ok && archiviert.wert.archiviert).toBe(true);
  });

  it("löscht eine Person ohne Verweise; danach ist sie nicht mehr erfasst", async () => {
    const person = await legeAn({ vorname: "Fritz" });

    const antwort = await personen.loesche(person.id);

    expect(antwort.ok && anzeigename(antwort.wert)).toBe("Fritz N. N.");
    const danach = await personen.finde(person.id);
    expect(danach.ok ? undefined : danach.fehler.code).toBe("nicht-gefunden");
  });
});
