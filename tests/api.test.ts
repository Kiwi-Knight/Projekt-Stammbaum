import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { type Api, erstelleApi, type MitId } from "@/app/api/_api/api";
import { api as serverApi } from "@/app/api/_api/server";
import * as elternKindBeziehungRoute from "@/app/api/eltern-kind-beziehungen/[id]/route";
import * as elternKindBeziehungenRoute from "@/app/api/eltern-kind-beziehungen/route";
import * as exportRoute from "@/app/api/export/route";
import * as lebensereignisRoute from "@/app/api/lebensereignisse/[id]/route";
import * as lebensereignisseRoute from "@/app/api/lebensereignisse/route";
import * as partnerschaftRoute from "@/app/api/partnerschaften/[id]/route";
import * as partnerschaftenRoute from "@/app/api/partnerschaften/route";
import * as personArchivierenRoute from "@/app/api/personen/[id]/archivieren/route";
import * as personBeziehungenRoute from "@/app/api/personen/[id]/beziehungen/route";
import * as personRoute from "@/app/api/personen/[id]/route";
import * as personSanduhrRoute from "@/app/api/personen/[id]/sanduhr/route";
import * as personWiederherstellenRoute from "@/app/api/personen/[id]/wiederherstellen/route";
import * as personenRoute from "@/app/api/personen/route";
import { vollBackupAlsText } from "@/application/voll-backup";
import type { ElternKindBeziehung } from "@/domain/eltern-kind-beziehung";
import type { Lebensereignis } from "@/domain/lebensereignis";
import type { Partnerschaft } from "@/domain/partnerschaft";
import type { Person } from "@/domain/person";

import { erstelleTestdatenbank, type Testdatenbank } from "./testdatenbank";

// API-Routen (ROADMAP P10) über `erstelleApi`, verbunden mit PostgreSQL in
// WebAssembly (PGlite) statt mit DATABASE_URL. Die Anfragen sind echte
// `Request`-Objekte wie im Server. Alle Daten sind erfunden.

let testdatenbank: Testdatenbank;
let api: Api;

beforeAll(async () => {
  testdatenbank = await erstelleTestdatenbank();
  api = erstelleApi({
    repositories: () => testdatenbank.repositories,
    meldungZu: (fehler) => `Unerwartet: ${String(fehler)}`,
    jetzt: () => new Date(2026, 10, 28, 9, 5, 7),
  });
}, 60_000);

beforeEach(async () => {
  await testdatenbank.leere();
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await testdatenbank.schliesse();
});

// ---------------------------------------------------------------------------
// Hilfen
// ---------------------------------------------------------------------------

/** Eine Anfrage; ein Inhalt außer Text wird als JSON gesendet. */
function anfrage(methode: string, pfad: string, inhalt?: unknown): Request {
  return new Request(`http://localhost${pfad}`, {
    method: methode,
    ...(inhalt === undefined
      ? {}
      : {
          body: typeof inhalt === "string" ? inhalt : JSON.stringify(inhalt),
          headers: { "Content-Type": "application/json" },
        }),
  });
}

const mitId = (id: string): MitId => ({ params: Promise.resolve({ id }) });

interface Fehler {
  readonly code: string;
  readonly meldung: string;
  readonly [weitere: string]: unknown;
}

/** Status und Ergebnis einer Antwort. */
async function gelesen<T = unknown>(antwort: Response) {
  return {
    status: antwort.status,
    ergebnis: (await antwort.json()) as
      | { readonly ok: true; readonly wert: T }
      | { readonly ok: false; readonly fehler: Fehler },
  };
}

/** Der Wert eines gelungenen Aufrufs; prüft dabei den Status. */
async function wert<T>(antwort: Promise<Response>, status = 200): Promise<T> {
  const { status: erhalten, ergebnis } = await gelesen<T>(await antwort);
  if (!ergebnis.ok) {
    throw new Error(`Unerwarteter Fehler: ${ergebnis.fehler.meldung}`);
  }
  expect(erhalten).toBe(status);
  return ergebnis.wert;
}

/** Der Fehler eines gescheiterten Aufrufs; prüft dabei den Status. */
async function fehler(antwort: Promise<Response>, status: number) {
  const { status: erhalten, ergebnis } = await gelesen(await antwort);
  if (ergebnis.ok) {
    throw new Error("Erwartet wurde ein Fehler.");
  }
  expect(erhalten).toBe(status);
  return ergebnis.fehler;
}

async function legePersonAn(angaben: Record<string, unknown>) {
  const { person } = await wert<{ person: Person }>(
    api.personen.POST(anfrage("POST", "/api/personen", angaben)),
    201,
  );
  return person;
}

// ---------------------------------------------------------------------------
// Durchstich
// ---------------------------------------------------------------------------

describe("Durchstich über die API", () => {
  it("Person anlegen → suchen → exportieren", async () => {
    const angelegt = await wert<{ person: Person; warnungen: unknown[] }>(
      api.personen.POST(
        anfrage("POST", "/api/personen", {
          vorname: "Erika",
          nachname: "Müller",
          geburtsdatum: { praezision: "monat", jahr: 1950, monat: 6 },
          lebend: "ja",
        }),
      ),
      201,
    );
    const { person } = angelegt;

    const treffer = await wert<Person[]>(
      api.personen.GET(anfrage("GET", "/api/personen?suche=Mueller")),
    );
    const antwort = await api.export.GET(anfrage("GET", "/api/export"));

    expect(angelegt.warnungen).toEqual([]);
    expect(person).toMatchObject({
      vorname: "Erika",
      nachname: "Müller",
      geburtsdatum: { praezision: "monat", jahr: 1950, monat: 6 },
      lebend: "ja",
      archiviert: false,
    });
    expect(treffer).toEqual([person]);
    expect(antwort.status).toBe(200);
    expect(Object.fromEntries(antwort.headers)).toMatchObject({
      "content-type": "application/json; charset=utf-8",
      "content-disposition":
        'attachment; filename="stammbaum-2026-11-28-090507.json"',
      "cache-control": "no-store",
    });
    expect(await antwort.text()).toBe(
      vollBackupAlsText({
        schemaVersion: 1,
        personen: [person],
        elternKindBeziehungen: [],
        partnerschaften: [],
        lebensereignisse: [],
      }),
    );
  });
});

// ---------------------------------------------------------------------------
// Routen
// ---------------------------------------------------------------------------

describe("Personen", () => {
  it("findet, bearbeitet, archiviert, stellt wieder her und löscht eine Person", async () => {
    const anna = await legePersonAn({ vorname: "Anna", nachname: "Beispiel" });
    const pfad = `/api/personen/${anna.id}`;

    const gefunden = await wert<Person>(
      api.person.GET(anfrage("GET", pfad), mitId(anna.id)),
    );
    const bearbeitet = await wert<{ person: Person }>(
      api.person.PATCH(
        anfrage("PATCH", pfad, { beruf: "Lehrerin" }),
        mitId(anna.id),
      ),
    );
    const archiviert = await wert<Person>(
      api.personArchivieren.POST(
        anfrage("POST", `${pfad}/archivieren`),
        mitId(anna.id),
      ),
    );
    const alle = await wert<Person[]>(
      api.personen.GET(anfrage("GET", "/api/personen")),
    );
    const wiederhergestellt = await wert<Person>(
      api.personWiederherstellen.POST(
        anfrage("POST", `${pfad}/wiederherstellen`),
        mitId(anna.id),
      ),
    );
    const geloescht = await wert<Person>(
      api.person.DELETE(anfrage("DELETE", pfad), mitId(anna.id)),
    );

    expect(gefunden).toEqual(anna);
    expect(bearbeitet.person).toEqual({ ...anna, beruf: "Lehrerin" });
    expect(archiviert.archiviert).toBe(true);
    expect(alle).toEqual([archiviert]);
    expect(wiederhergestellt.archiviert).toBe(false);
    expect(geloescht).toEqual(wiederhergestellt);
    await expect(
      fehler(api.person.GET(anfrage("GET", pfad), mitId(anna.id)), 404),
    ).resolves.toMatchObject({ code: "nicht-gefunden" });
  });

  it("blockiert das Löschen, solange Verweise bestehen (409), und nennt sie", async () => {
    const anna = await legePersonAn({ vorname: "Anna" });
    const carl = await legePersonAn({ vorname: "Carl" });
    const { elternKindBeziehung } = await wert<{
      elternKindBeziehung: ElternKindBeziehung;
    }>(
      api.elternKindBeziehungen.POST(
        anfrage("POST", "/api/eltern-kind-beziehungen", {
          elternteilId: anna.id,
          kindId: carl.id,
        }),
      ),
      201,
    );

    const blockiert = await fehler(
      api.person.DELETE(
        anfrage("DELETE", `/api/personen/${anna.id}`),
        mitId(anna.id),
      ),
      409,
    );

    expect(blockiert).toMatchObject({
      code: "verweise-bestehen",
      verweise: {
        elternKindBeziehungen: [elternKindBeziehung],
        partnerschaften: [],
        lebensereignisse: [],
        personen: [carl],
      },
    });
  });
});

describe("Beziehungen einer Person", () => {
  it("liefert Eltern, Kinder und Partnerschaften samt Ereignissen und beteiligten Personen", async () => {
    const anna = await legePersonAn({ vorname: "Anna" });
    const carl = await legePersonAn({ vorname: "Carl" });
    const dora = await legePersonAn({ vorname: "Dora" });
    const { elternKindBeziehung } = await wert<{
      elternKindBeziehung: ElternKindBeziehung;
    }>(
      api.elternKindBeziehungen.POST(
        anfrage("POST", "/api/eltern-kind-beziehungen", {
          elternteilId: anna.id,
          kindId: carl.id,
          typ: "adoptiert",
        }),
      ),
      201,
    );
    const { partnerschaft } = await wert<{ partnerschaft: Partnerschaft }>(
      api.partnerschaften.POST(
        anfrage("POST", "/api/partnerschaften", {
          personIds: [dora.id, carl.id],
        }),
      ),
      201,
    );
    const { lebensereignis } = await wert<{ lebensereignis: Lebensereignis }>(
      api.lebensereignisse.POST(
        anfrage("POST", "/api/lebensereignisse", {
          typ: "Heirat",
          partnerschaftId: partnerschaft.id,
          datum: { praezision: "monat", jahr: 1950, monat: 6 },
        }),
      ),
      201,
    );
    const pfad = `/api/personen/${carl.id}/beziehungen`;

    const beziehungen = await wert(
      api.personBeziehungen.GET(anfrage("GET", pfad), mitId(carl.id)),
    );

    expect(beziehungen).toStrictEqual({
      eltern: [elternKindBeziehung],
      kinder: [],
      partnerschaften: [{ partnerschaft, lebensereignisse: [lebensereignis] }],
      personen: [anna, dora],
    });
  });

  it("meldet eine nicht erfasste Person (404), eine ungültige ID und Suchparameter (400)", async () => {
    const unbekannt = "00000000-0000-4000-8000-000000000099";
    const pfad = (id: string) => `/api/personen/${id}/beziehungen`;

    await expect(
      fehler(
        api.personBeziehungen.GET(
          anfrage("GET", pfad(unbekannt)),
          mitId(unbekannt),
        ),
        404,
      ),
    ).resolves.toMatchObject({ code: "nicht-gefunden" });
    await expect(
      fehler(
        api.personBeziehungen.GET(anfrage("GET", pfad("abc")), mitId("abc")),
        400,
      ),
    ).resolves.toMatchObject({
      code: "ungueltige-eingabe",
      eingabefehler: [{ feld: "id" }],
    });
    await expect(
      fehler(
        api.personBeziehungen.GET(
          anfrage("GET", `${pfad(unbekannt)}?tiefe=2`),
          mitId(unbekannt),
        ),
        400,
      ),
    ).resolves.toMatchObject({
      code: "ungueltige-eingabe",
      meldung:
        "Die Anfrage kann nicht verarbeitet werden. Nicht vorgesehene Suchparameter: tiefe.",
    });
  });
});

describe("Sanduhr um eine Person", () => {
  it("liefert Mitte, Vorfahren, Nachkommen, Partner und Geschwister samt Beziehungen", async () => {
    const anna = await legePersonAn({ vorname: "Anna" });
    const carl = await legePersonAn({ vorname: "Carl" });
    const dora = await legePersonAn({ vorname: "Dora" });
    const emil = await legePersonAn({ vorname: "Emil" });
    const fine = await legePersonAn({ vorname: "Fine" });
    const beziehung = async (elternteil: Person, kind: Person) =>
      (
        await wert<{ elternKindBeziehung: ElternKindBeziehung }>(
          api.elternKindBeziehungen.POST(
            anfrage("POST", "/api/eltern-kind-beziehungen", {
              elternteilId: elternteil.id,
              kindId: kind.id,
              typ: "biologisch",
            }),
          ),
          201,
        )
      ).elternKindBeziehung;
    const annaCarl = await beziehung(anna, carl);
    const carlEmil = await beziehung(carl, emil);
    const annaFine = await beziehung(anna, fine);
    const { partnerschaft } = await wert<{ partnerschaft: Partnerschaft }>(
      api.partnerschaften.POST(
        anfrage("POST", "/api/partnerschaften", {
          personIds: [carl.id, dora.id],
        }),
      ),
      201,
    );
    const pfad = `/api/personen/${carl.id}/sanduhr`;

    const sanduhr = await wert(
      api.personSanduhr.GET(anfrage("GET", pfad), mitId(carl.id)),
    );

    expect(sanduhr).toStrictEqual({
      mitteId: carl.id,
      knoten: [
        { person: carl, rolle: "mitte", generation: 0, ueber: null },
        { person: anna, rolle: "vorfahr", generation: -1, ueber: carl.id },
        { person: emil, rolle: "nachkomme", generation: 1, ueber: carl.id },
        { person: dora, rolle: "partner", generation: 0, ueber: carl.id },
        { person: fine, rolle: "geschwister", generation: 0, ueber: anna.id },
      ],
      elternKindBeziehungen: [annaCarl, carlEmil, annaFine],
      partnerschaften: [{ partnerschaft, lebensereignisse: [] }],
    });
  });

  it("meldet eine archivierte Person (409), eine nicht erfasste (404), eine ungültige ID und Suchparameter (400)", async () => {
    const anna = await legePersonAn({ vorname: "Anna" });
    await wert(
      api.personArchivieren.POST(
        anfrage("POST", `/api/personen/${anna.id}/archivieren`),
        mitId(anna.id),
      ),
    );
    const unbekannt = "00000000-0000-4000-8000-000000000099";
    const pfad = (id: string) => `/api/personen/${id}/sanduhr`;

    await expect(
      fehler(
        api.personSanduhr.GET(anfrage("GET", pfad(anna.id)), mitId(anna.id)),
        409,
      ),
    ).resolves.toStrictEqual({
      code: "archiviert",
      meldung:
        "Die Sanduhr kann nicht gezeigt werden. „Anna N. N.“ ist archiviert und deshalb in den Stammbaumansichten ausgeblendet. Nach dem Wiederherstellen erscheint die Person dort wieder.",
    });
    await expect(
      fehler(
        api.personSanduhr.GET(
          anfrage("GET", pfad(unbekannt)),
          mitId(unbekannt),
        ),
        404,
      ),
    ).resolves.toMatchObject({ code: "nicht-gefunden" });
    await expect(
      fehler(
        api.personSanduhr.GET(anfrage("GET", pfad("abc")), mitId("abc")),
        400,
      ),
    ).resolves.toMatchObject({
      code: "ungueltige-eingabe",
      eingabefehler: [{ feld: "id" }],
    });
    await expect(
      fehler(
        api.personSanduhr.GET(
          anfrage("GET", `${pfad(anna.id)}?tiefe=2`),
          mitId(anna.id),
        ),
        400,
      ),
    ).resolves.toMatchObject({
      code: "ungueltige-eingabe",
      meldung:
        "Die Anfrage kann nicht verarbeitet werden. Nicht vorgesehene Suchparameter: tiefe.",
    });
  });
});

describe("Beziehungen, Partnerschaften und Lebensereignisse", () => {
  it("legt eine Eltern-Kind-Beziehung an, ändert und entfernt sie; ein Selbstbezug ergibt 422", async () => {
    const anna = await legePersonAn({ vorname: "Anna" });
    const carl = await legePersonAn({ vorname: "Carl" });

    const selbstbezug = await fehler(
      api.elternKindBeziehungen.POST(
        anfrage("POST", "/api/eltern-kind-beziehungen", {
          elternteilId: anna.id,
          kindId: anna.id,
        }),
      ),
      422,
    );
    const { elternKindBeziehung } = await wert<{
      elternKindBeziehung: ElternKindBeziehung;
    }>(
      api.elternKindBeziehungen.POST(
        anfrage("POST", "/api/eltern-kind-beziehungen", {
          elternteilId: anna.id,
          kindId: carl.id,
          typ: "biologisch",
        }),
      ),
      201,
    );
    const pfad = `/api/eltern-kind-beziehungen/${elternKindBeziehung.id}`;
    const geaendert = await wert<{ elternKindBeziehung: ElternKindBeziehung }>(
      api.elternKindBeziehung.PATCH(
        anfrage("PATCH", pfad, { typ: "adoptiert" }),
        mitId(elternKindBeziehung.id),
      ),
    );
    const entfernt = await wert<ElternKindBeziehung>(
      api.elternKindBeziehung.DELETE(
        anfrage("DELETE", pfad),
        mitId(elternKindBeziehung.id),
      ),
    );

    expect(selbstbezug).toMatchObject({
      code: "regel-verletzt",
      verstoesse: [{ code: "selbstbezug" }],
    });
    expect(geaendert.elternKindBeziehung.typ).toBe("adoptiert");
    expect(entfernt).toEqual(geaendert.elternKindBeziehung);
    expect(
      await testdatenbank.repositories.elternKindBeziehungen.alle(),
    ).toEqual([]);
  });

  it("entfernt eine Partnerschaft mit Ereignissen erst nach Bestätigung (409, dann 200)", async () => {
    const anna = await legePersonAn({ vorname: "Anna" });
    const ben = await legePersonAn({ vorname: "Ben" });
    const { partnerschaft } = await wert<{ partnerschaft: Partnerschaft }>(
      api.partnerschaften.POST(
        anfrage("POST", "/api/partnerschaften", {
          personIds: [anna.id, ben.id],
          art: "Ehe",
        }),
      ),
      201,
    );
    const ereignis = async (typ: string) =>
      (
        await wert<{ lebensereignis: Lebensereignis }>(
          api.lebensereignisse.POST(
            anfrage("POST", "/api/lebensereignisse", {
              typ,
              partnerschaftId: partnerschaft.id,
              datum: { praezision: "jahr", jahr: 1950 },
            }),
          ),
          201,
        )
      ).lebensereignis;
    const heirat = await ereignis("Heirat");
    const scheidung = await ereignis("Scheidung");
    const pfad = `/api/partnerschaften/${partnerschaft.id}`;

    const genauer = await wert<{ lebensereignis: Lebensereignis }>(
      api.lebensereignis.PATCH(
        anfrage("PATCH", `/api/lebensereignisse/${heirat.id}`, {
          datum: { praezision: "monat", jahr: 1950, monat: 5 },
        }),
        mitId(heirat.id),
      ),
    );
    await wert(
      api.lebensereignis.DELETE(
        anfrage("DELETE", `/api/lebensereignisse/${scheidung.id}`),
        mitId(scheidung.id),
      ),
    );
    await wert(
      api.partnerschaft.PATCH(
        anfrage("PATCH", pfad, { status: "bestehend" }),
        mitId(partnerschaft.id),
      ),
    );
    const rueckfrage = await fehler(
      api.partnerschaft.DELETE(
        anfrage("DELETE", pfad),
        mitId(partnerschaft.id),
      ),
      409,
    );
    const entfernt = await wert<{
      partnerschaft: Partnerschaft;
      lebensereignisse: Lebensereignis[];
    }>(
      api.partnerschaft.DELETE(
        anfrage("DELETE", pfad, { bestaetigteLebensereignisIds: [heirat.id] }),
        mitId(partnerschaft.id),
      ),
    );

    expect(genauer.lebensereignis.datum).toEqual({
      praezision: "monat",
      jahr: 1950,
      monat: 5,
    });
    expect(rueckfrage).toMatchObject({
      code: "bestaetigung-erforderlich",
      lebensereignisse: [genauer.lebensereignis],
    });
    expect(entfernt).toEqual({
      partnerschaft: { ...partnerschaft, status: "bestehend" },
      lebensereignisse: [genauer.lebensereignis],
    });
    expect(await testdatenbank.repositories.partnerschaften.alle()).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Fehlerpfade an der Grenze
// ---------------------------------------------------------------------------

describe("Fehlerpfade", () => {
  it("lehnt fehlendes und ungültiges JSON mit 400 ab", async () => {
    const ungueltig = await fehler(
      api.personen.POST(anfrage("POST", "/api/personen", '{ "vorname": ')),
      400,
    );
    const ohneInhalt = await fehler(
      api.personen.POST(anfrage("POST", "/api/personen")),
      400,
    );

    expect(ungueltig).toEqual({
      code: "ungueltige-eingabe",
      meldung:
        "Die Anfrage kann nicht verarbeitet werden. Der Inhalt der Anfrage ist kein gültiges JSON.",
      eingabefehler: [
        { feld: "", meldung: "Der Inhalt der Anfrage ist kein gültiges JSON." },
      ],
    });
    expect(ohneInhalt).toMatchObject({
      code: "ungueltige-eingabe",
      eingabefehler: [
        {
          feld: "",
          meldung: "Die Anfrage enthält keine Angaben; erwartet wird JSON.",
        },
      ],
    });
    expect(await testdatenbank.repositories.personen.alle()).toEqual([]);
  });

  it("gibt ungültige Angaben mit Feldpfad zurück (400), auch eine ungültige ID im Pfad", async () => {
    const angaben = await fehler(
      api.personen.POST(
        anfrage("POST", "/api/personen", {
          vorname: 5,
          geburtsdatum: { praezision: "tag", jahr: 1950, monat: 2, tag: 30 },
        }),
      ),
      400,
    );
    const id = await fehler(
      api.person.GET(anfrage("GET", "/api/personen/123"), mitId("123")),
      400,
    );

    expect(angaben).toMatchObject({
      code: "ungueltige-eingabe",
      eingabefehler: [
        {
          feld: "vorname",
          meldung: "Die Angabe „Vorname“ muss ein Text sein.",
        },
        {
          feld: "geburtsdatum.tag",
          meldung:
            "Geburtsdatum: Der Tag muss im Februar 1950 zwischen 1 und 28 liegen.",
        },
      ],
    });
    expect(id).toMatchObject({
      code: "ungueltige-eingabe",
      eingabefehler: [{ feld: "id" }],
    });
  });

  it("lehnt nicht vorgesehene Suchparameter und Angaben ab (400)", async () => {
    const suche = await fehler(
      api.personen.GET(anfrage("GET", "/api/personen?such=Anna")),
      400,
    );
    const exportiert = await fehler(
      api.export.GET(anfrage("GET", "/api/export?format=csv")),
      400,
    );
    const entfernen = await fehler(
      api.partnerschaft.DELETE(
        anfrage(
          "DELETE",
          "/api/partnerschaften/00000000-0000-4000-8000-000000000001",
          { bestaetigt: [] },
        ),
        mitId("00000000-0000-4000-8000-000000000001"),
      ),
      400,
    );

    expect(suche.meldung).toBe(
      "Die Anfrage kann nicht verarbeitet werden. Nicht vorgesehene Suchparameter: such.",
    );
    expect(exportiert.meldung).toBe(
      "Die Anfrage kann nicht verarbeitet werden. Nicht vorgesehene Suchparameter: format.",
    );
    expect(entfernen.meldung).toBe(
      "Die Partnerschaft kann nicht entfernt werden. Für das Entfernen einer Partnerschaft nicht vorgesehene Angabe(n): bestaetigt.",
    );
  });

  it("antwortet bei einem unerwarteten Fehler mit 500 und einer verständlichen Meldung", async () => {
    const protokoll = vi.spyOn(console, "error").mockImplementation(() => {});
    const ohneDatenbank = erstelleApi({
      repositories: () => {
        throw new Error("Datenbank nicht erreichbar");
      },
      meldungZu: (grund) =>
        `Verständlich: ${grund instanceof Error ? grund.message : ""}`,
    });

    const antwort = await ohneDatenbank.personen.GET(
      anfrage("GET", "/api/personen"),
    );

    expect(antwort.status).toBe(500);
    expect(antwort.headers.get("cache-control")).toBe("no-store");
    expect(await antwort.json()).toEqual({
      ok: false,
      fehler: {
        code: "unerwarteter-fehler",
        meldung: "Verständlich: Datenbank nicht erreichbar",
      },
    });
    expect(protokoll).toHaveBeenCalledOnce();
  });
});

// ---------------------------------------------------------------------------
// Verdrahtung
// ---------------------------------------------------------------------------

describe("Routen-Dateien", () => {
  it.each([
    ["/api/personen", personenRoute, serverApi.personen],
    ["/api/personen/[id]", personRoute, serverApi.person],
    [
      "/api/personen/[id]/archivieren",
      personArchivierenRoute,
      serverApi.personArchivieren,
    ],
    [
      "/api/personen/[id]/wiederherstellen",
      personWiederherstellenRoute,
      serverApi.personWiederherstellen,
    ],
    [
      "/api/personen/[id]/beziehungen",
      personBeziehungenRoute,
      serverApi.personBeziehungen,
    ],
    ["/api/personen/[id]/sanduhr", personSanduhrRoute, serverApi.personSanduhr],
    [
      "/api/eltern-kind-beziehungen",
      elternKindBeziehungenRoute,
      serverApi.elternKindBeziehungen,
    ],
    [
      "/api/eltern-kind-beziehungen/[id]",
      elternKindBeziehungRoute,
      serverApi.elternKindBeziehung,
    ],
    ["/api/partnerschaften", partnerschaftenRoute, serverApi.partnerschaften],
    ["/api/partnerschaften/[id]", partnerschaftRoute, serverApi.partnerschaft],
    [
      "/api/lebensereignisse",
      lebensereignisseRoute,
      serverApi.lebensereignisse,
    ],
    [
      "/api/lebensereignisse/[id]",
      lebensereignisRoute,
      serverApi.lebensereignis,
    ],
    ["/api/export", exportRoute, serverApi.export],
  ])("%s bietet genau die Methoden der API an", (_, route, erwartet) => {
    expect({ ...route }).toStrictEqual({ ...erwartet });
  });
});
