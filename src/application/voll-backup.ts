/**
 * Voll-Backup: Export des gesamten Bestands in ein eigenes, versioniertes
 * JSON-Format und Import in eine leere Datenbank.
 *
 * Grundlage: docs/MVP.md („Bestätigter MVP-Umfang“, „Datenschutz“),
 * docs/DOMAIN_MODEL.md („Gemeinsame Datenbasis und Darstellung“) und
 * docs/ARCHITECTURE.md („Datenhaltung“).
 *
 * - Vollständige Sicherung zur Wiederherstellung, ohne Maskierung: Sie
 *   enthält alle Angaben, auch zu lebenden Personen. Datenschutz-Export,
 *   Zusammenführen mit einem bestehenden Bestand und GEDCOM sind spätere
 *   Erweiterungen.
 * - Format: ein JSON-Objekt mit der Formatversion `schemaVersion` und den
 *   Listen `personen`, `elternKindBeziehungen`, `partnerschaften` und
 *   `lebensereignisse`. Jeder Datensatz hat genau die Form seines
 *   Domain-Typs: stabile IDs unverändert, jedes Feld vorhanden (nicht
 *   Erfasstes in seiner leeren Form), Teildaten mit ihrer Präzision.
 * - Erfassungsreihenfolge: Der Export schreibt jede Liste in der Reihenfolge
 *   der Repositories, der Import legt die Einträge in dieser Reihenfolge an.
 *   Die Laufnummer selbst gehört nicht ins Format.
 * - Der Export liest alle Listen auf einem einheitlichen Stand, damit die
 *   Verweise auch bei gleichzeitigem Speichern zusammenpassen.
 * - Der Import prüft zuerst die ganze Eingabe, ohne die Datenbank zu
 *   berühren: Struktur und Werte mit den Domain-Schemas (ein unvollständiger
 *   Datensatz wird mit einer Meldung je fehlender Angabe abgelehnt, nicht
 *   ergänzt), dann eindeutige IDs je Liste, Verweise und die blockierenden
 *   Regeln der Domain wie bei jeder anderen Eingabe. Mängel ergeben den
 *   Fehler „ungueltige-eingabe“ mit Fundstelle je Mangel.
 * - Geschrieben wird nur in eine leere Datenbank, sonst kommt der Fehler
 *   „bestand-nicht-leer“; Prüfung und Schreiben laufen in einer Transaktion,
 *   ganz oder gar nicht. Warnungen meldet der Import nicht.
 */

import { z } from "zod";

import {
  type ElternKindBeziehung,
  elternKindBeziehungSchema,
} from "@/domain/eltern-kind-beziehung";
import {
  type Lebensereignis,
  lebensereignisSchema,
} from "@/domain/lebensereignis";
import {
  type Partnerschaft,
  partnerschaftSchema,
} from "@/domain/partnerschaft";
import { type Person, personSchema } from "@/domain/person";
import { feldFehler, idSchema, objektFehler } from "@/domain/schema-bausteine";
import {
  pruefeElternKindBeziehung,
  pruefePartnerschaft,
} from "@/domain/validierung";

import {
  type BestandNichtLeer,
  type Eingabefehler,
  erfolg,
  type Ergebnis,
  fehlschlag,
  type UngueltigeEingabe,
  ungueltigeEingabe,
} from "./anwendungsfall";
import type { Repositories } from "./repositories";

/** Formatversion, die der Export schreibt und der Import annimmt. */
export const VOLL_BACKUP_SCHEMA_VERSION = 1;

/** Ein Voll-Backup: der gesamte Bestand, jede Liste in Erfassungsreihenfolge. */
export interface VollBackup {
  readonly schemaVersion: typeof VOLL_BACKUP_SCHEMA_VERSION;
  readonly personen: readonly Person[];
  readonly elternKindBeziehungen: readonly ElternKindBeziehung[];
  readonly partnerschaften: readonly Partnerschaft[];
  readonly lebensereignisse: readonly Lebensereignis[];
}

/** Umfang eines Voll-Backups. */
export interface VollBackupUmfang {
  readonly personen: number;
  readonly archiviertePersonen: number;
  readonly elternKindBeziehungen: number;
  readonly partnerschaften: number;
  readonly lebensereignisse: number;
}

/** Ergebnis eines gelungenen Imports. */
export interface ImportiertesVollBackup {
  readonly umfang: VollBackupUmfang;
  /** Für Benutzer verständliche Zusammenfassung. */
  readonly meldung: string;
}

/**
 * Exportiert den gesamten Bestand als Voll-Backup, zum Speichern mit
 * `vollBackupAlsText`. Alle Listen stammen vom selben Stand der Datenbank.
 */
export function exportiereVollBackup(
  repositories: Repositories,
): Promise<VollBackup> {
  return repositories.transaktion(
    async (tx) => {
      const [
        personen,
        elternKindBeziehungen,
        partnerschaften,
        lebensereignisse,
      ] = await Promise.all([
        tx.personen.alle(),
        tx.elternKindBeziehungen.alle(),
        tx.partnerschaften.alle(),
        tx.lebensereignisse.alle(),
      ]);
      return {
        schemaVersion: VOLL_BACKUP_SCHEMA_VERSION,
        personen,
        elternKindBeziehungen,
        partnerschaften,
        lebensereignisse,
      };
    },
    { nurLesend: true },
  );
}

const EINLEITUNG = "Das Voll-Backup kann nicht importiert werden.";

/**
 * Importiert ein Voll-Backup in eine leere Datenbank, etwa den mit
 * `JSON.parse` gelesenen Inhalt einer Sicherungsdatei. Ist die Eingabe
 * fehlerhaft, kommt „ungueltige-eingabe“ mit allen gefundenen Mängeln;
 * enthält die Datenbank bereits Daten, kommt „bestand-nicht-leer“. In beiden
 * Fällen wird nichts geschrieben.
 */
export async function importiereVollBackup(
  repositories: Repositories,
  eingabe: unknown,
): Promise<
  Ergebnis<ImportiertesVollBackup, UngueltigeEingabe | BestandNichtLeer>
> {
  const geprueft = pruefeVollBackup(eingabe);
  if (!geprueft.ok) {
    return geprueft;
  }
  const backup = geprueft.wert;
  return repositories.transaktion(
    async (tx): Promise<Ergebnis<ImportiertesVollBackup, BestandNichtLeer>> => {
      if (!(await istLeer(tx))) {
        return fehlschlag({
          code: "bestand-nicht-leer",
          meldung:
            `${EINLEITUNG} Die Datenbank enthält bereits Daten. Ein Voll-Backup wird nur in eine leere Datenbank ` +
            "importiert, damit es sich nicht mit vorhandenen Angaben vermischt; es wurde nichts geändert.",
        });
      }
      // Nacheinander und Liste für Liste: So erhält jeder Eintrag seinen
      // Platz in der Erfassungsreihenfolge, und jeder Verweis zeigt auf einen
      // bereits angelegten Datensatz.
      for (const person of backup.personen) {
        await tx.personen.legeAn(person);
      }
      for (const beziehung of backup.elternKindBeziehungen) {
        await tx.elternKindBeziehungen.legeAn(beziehung);
      }
      for (const partnerschaft of backup.partnerschaften) {
        await tx.partnerschaften.legeAn(partnerschaft);
      }
      for (const ereignis of backup.lebensereignisse) {
        await tx.lebensereignisse.legeAn(ereignis);
      }
      const umfang = umfangVon(backup);
      return erfolg({ umfang, meldung: zusammenfassung(umfang) });
    },
  );
}

// ---------------------------------------------------------------------------
// Prüfung der Eingabe
// ---------------------------------------------------------------------------

type Liste = Exclude<keyof VollBackup, "schemaVersion">;

const LISTEN: readonly Liste[] = [
  "personen",
  "elternKindBeziehungen",
  "partnerschaften",
  "lebensereignisse",
];

/** Bezeichnung eines Eintrags je Liste, für Fundstellen in Meldungen. */
const EINTRAG: Readonly<Record<Liste, string>> = {
  personen: "Person",
  elternKindBeziehungen: "Eltern-Kind-Beziehung",
  partnerschaften: "Partnerschaft",
  lebensereignisse: "Lebensereignis",
};

/**
 * Angaben, deren Meldungen ihren Namen nicht selbst nennen: Die Meldungen
 * eines Teildatums sprechen nur von Tag, Monat oder Jahr.
 */
const TEILDATUM_BEZEICHNUNGEN: Readonly<Record<string, string>> = {
  geburtsdatum: "Geburtsdatum",
  sterbedatum: "Sterbedatum",
  datum: "Datum",
};

function listeSchema<S extends z.ZodType>(liste: Liste, eintrag: S) {
  return z.array(eintrag, {
    error: feldFehler(liste, `Die Angabe „${liste}“ muss eine Liste sein.`),
  });
}

/**
 * Schema des Formats. Wie bei den Datensätzen werden unbekannte Angaben
 * abgelehnt statt verworfen.
 */
const vollBackupSchema = z.strictObject(
  {
    schemaVersion: z.literal(VOLL_BACKUP_SCHEMA_VERSION),
    personen: listeSchema("personen", personSchema),
    elternKindBeziehungen: listeSchema(
      "elternKindBeziehungen",
      elternKindBeziehungSchema,
    ),
    partnerschaften: listeSchema("partnerschaften", partnerschaftSchema),
    lebensereignisse: listeSchema("lebensereignisse", lebensereignisSchema),
  },
  { error: objektFehler("ein Voll-Backup") },
) satisfies z.ZodType<VollBackup>;

/** Prüft die ganze Eingabe, ohne auf die Datenbank zuzugreifen. */
function pruefeVollBackup(
  eingabe: unknown,
): Ergebnis<VollBackup, UngueltigeEingabe> {
  const format = pruefeFormat(eingabe);
  if (format !== undefined) {
    return ungueltigeEingabe(EINLEITUNG, [format]);
  }
  const ergebnis = vollBackupSchema.safeParse(eingabe);
  if (!ergebnis.success) {
    return ungueltigeEingabe(
      EINLEITUNG,
      ergebnis.error.issues.map((issue) => mangelAusSchema(issue, eingabe)),
    );
  }
  const maengel = pruefeZusammenhang(ergebnis.data);
  return maengel.length > 0
    ? ungueltigeEingabe(EINLEITUNG, maengel)
    : erfolg(ergebnis.data);
}

/**
 * Prüft, ob die Eingabe ein Voll-Backup in der unterstützten Formatversion
 * ist. Erst dann lohnt die Prüfung der einzelnen Datensätze.
 */
function pruefeFormat(eingabe: unknown): Eingabefehler | undefined {
  if (!istObjekt(eingabe)) {
    return {
      feld: "",
      meldung: "Erwartet wird ein Voll-Backup als JSON-Objekt.",
    };
  }
  const version = eingabe.schemaVersion;
  const unterstuetzt = `Importiert werden kann ein Voll-Backup der Formatversion ${VOLL_BACKUP_SCHEMA_VERSION}.`;
  if (version === undefined) {
    return {
      feld: "schemaVersion",
      meldung: `Die Angabe „schemaVersion“ fehlt. ${unterstuetzt}`,
    };
  }
  if (version !== VOLL_BACKUP_SCHEMA_VERSION) {
    return {
      feld: "schemaVersion",
      meldung:
        typeof version === "number"
          ? `Die Formatversion ${version} wird nicht unterstützt. ${unterstuetzt}`
          : `Die Angabe „schemaVersion“ muss eine Zahl sein. ${unterstuetzt}`,
    };
  }
  return undefined;
}

/** Ein Mangel aus der Schemaprüfung, mit Fundstelle. */
function mangelAusSchema(
  issue: z.core.$ZodIssue,
  eingabe: unknown,
): Eingabefehler {
  const feld = issue.path.map(String).join(".");
  const [liste, index, angabe] = issue.path;
  if (!istListe(liste) || typeof index !== "number") {
    // Das Voll-Backup als Ganzes oder eine seiner Listen.
    return { feld, meldung: issue.message };
  }
  const fundstelle = fundstelleVon(
    liste,
    index,
    wertBei(eingabe, [liste, index]),
  );
  const bezeichnung =
    typeof angabe === "string" ? TEILDATUM_BEZEICHNUNGEN[angabe] : undefined;
  if (angabe === undefined || bezeichnung === undefined) {
    return { feld, meldung: `${fundstelle}: ${issue.message}` };
  }
  return {
    feld,
    meldung:
      wertBei(eingabe, [liste, index, angabe]) === undefined
        ? `${fundstelle}: Die Angabe „${bezeichnung}“ fehlt.`
        : `${fundstelle}, ${bezeichnung}: ${issue.message}`,
  };
}

/**
 * Prüft die Datensätze im Zusammenhang, wie die Anwendungsfälle beim Anlegen:
 * jede ID nur einmal je Liste, Verweise nur auf Datensätze des Voll-Backups
 * und die blockierenden Regeln der Domain. Jede Eltern-Kind-Beziehung wird
 * gegen die vor ihr stehenden geprüft, als würden die Einträge nacheinander
 * angelegt; so meldet etwa ein Kreis sich bei der Beziehung, die ihn schließt.
 */
function pruefeZusammenhang(backup: VollBackup): Eingabefehler[] {
  const maengel: Eingabefehler[] = [];
  function mangel(
    liste: Liste,
    index: number,
    meldung: string,
    angabe?: string,
  ): void {
    maengel.push({
      feld: [liste, index, ...(angabe === undefined ? [] : [angabe])].join("."),
      meldung: `${fundstelleVon(liste, index, backup[liste][index])}: ${meldung}`,
    });
  }

  for (const liste of LISTEN) {
    const erstesVorkommen = new Map<string, number>();
    backup[liste].forEach(({ id }, index) => {
      const erstes = erstesVorkommen.get(id);
      if (erstes === undefined) {
        erstesVorkommen.set(id, index);
      } else {
        mangel(
          liste,
          index,
          `Die ID ist bereits bei ${EINTRAG[liste]} Nr. ${erstes + 1} vergeben; jede ID darf je Liste nur einmal vorkommen.`,
          "id",
        );
      }
    });
  }

  const personIds = new Set(backup.personen.map((person) => person.id));
  backup.elternKindBeziehungen.forEach((beziehung, index) => {
    const verstoesse = pruefeElternKindBeziehung(beziehung, {
      personIds,
      elternKindBeziehungen: backup.elternKindBeziehungen.slice(0, index),
    });
    for (const verstoss of verstoesse) {
      mangel("elternKindBeziehungen", index, verstoss.meldung);
    }
  });
  backup.partnerschaften.forEach((partnerschaft, index) => {
    for (const verstoss of pruefePartnerschaft(partnerschaft, { personIds })) {
      mangel("partnerschaften", index, verstoss.meldung);
    }
  });
  const partnerschaftIds = new Set(
    backup.partnerschaften.map((partnerschaft) => partnerschaft.id),
  );
  backup.lebensereignisse.forEach((ereignis, index) => {
    if (!partnerschaftIds.has(ereignis.partnerschaftId)) {
      mangel(
        "lebensereignisse",
        index,
        `Es ist keine Partnerschaft mit der ID ${ereignis.partnerschaftId} erfasst.`,
        "partnerschaftId",
      );
    }
  });
  return maengel;
}

const gueltigeId = idSchema("ID");

/** Fundstelle eines Eintrags, z. B. „Person Nr. 3 (ID …)“. */
function fundstelleVon(liste: Liste, index: number, eintrag: unknown): string {
  const id = istObjekt(eintrag) ? eintrag.id : undefined;
  const mitId = gueltigeId.safeParse(id).success ? ` (ID ${String(id)})` : "";
  return `${EINTRAG[liste]} Nr. ${index + 1}${mitId}`;
}

function istObjekt(wert: unknown): wert is Record<string, unknown> {
  return typeof wert === "object" && wert !== null && !Array.isArray(wert);
}

function istListe(wert: unknown): wert is Liste {
  return LISTEN.some((liste) => liste === wert);
}

/** Der Wert an einem Pfad der Eingabe; `undefined`, wenn es ihn nicht gibt. */
function wertBei(eingabe: unknown, pfad: readonly PropertyKey[]): unknown {
  let wert = eingabe;
  for (const schritt of pfad) {
    if (
      typeof wert !== "object" ||
      wert === null ||
      !Object.hasOwn(wert, schritt)
    ) {
      return undefined;
    }
    wert = (wert as Record<PropertyKey, unknown>)[schritt];
  }
  return wert;
}

// ---------------------------------------------------------------------------
// Datenbank und Ergebnis
// ---------------------------------------------------------------------------

async function istLeer(repositories: Repositories): Promise<boolean> {
  const listen = await Promise.all([
    repositories.personen.alle(),
    repositories.elternKindBeziehungen.alle(),
    repositories.partnerschaften.alle(),
    repositories.lebensereignisse.alle(),
  ]);
  return listen.every((liste) => liste.length === 0);
}

export function umfangVon(backup: VollBackup): VollBackupUmfang {
  return {
    personen: backup.personen.length,
    archiviertePersonen: backup.personen.filter((person) => person.archiviert)
      .length,
    elternKindBeziehungen: backup.elternKindBeziehungen.length,
    partnerschaften: backup.partnerschaften.length,
    lebensereignisse: backup.lebensereignisse.length,
  };
}

function anzahl(zahl: number, einzahl: string, mehrzahl: string): string {
  return `${zahl} ${zahl === 1 ? einzahl : mehrzahl}`;
}

/**
 * Der Umfang in Worten, z. B. „12 Personen (davon 1 archiviert),
 * 15 Eltern-Kind-Beziehungen, 5 Partnerschaften und 5 Lebensereignisse“.
 */
export function beschreibeUmfang(umfang: VollBackupUmfang): string {
  return (
    `${anzahl(umfang.personen, "Person", "Personen")} ` +
    `(davon ${umfang.archiviertePersonen} archiviert), ` +
    `${anzahl(umfang.elternKindBeziehungen, "Eltern-Kind-Beziehung", "Eltern-Kind-Beziehungen")}, ` +
    `${anzahl(umfang.partnerschaften, "Partnerschaft", "Partnerschaften")} und ` +
    `${anzahl(umfang.lebensereignisse, "Lebensereignis", "Lebensereignisse")}`
  );
}

function zusammenfassung(umfang: VollBackupUmfang): string {
  return `Voll-Backup importiert: ${beschreibeUmfang(umfang)}.`;
}

// ---------------------------------------------------------------------------
// Sicherungsdatei
// ---------------------------------------------------------------------------

/**
 * Das Voll-Backup als Inhalt einer Sicherungsdatei: JSON mit zwei
 * Leerzeichen Einrückung und abschließendem Zeilenumbruch. Derselbe Bestand
 * ergibt so dieselbe Datei (docs/ARCHITECTURE.md, „Sichern und
 * Wiederherstellen im MVP“). Gespeichert wird der Text als UTF-8.
 */
export function vollBackupAlsText(backup: VollBackup): string {
  return `${JSON.stringify(backup, null, 2)}\n`;
}

/**
 * Vorgegebener Dateiname einer Sicherung mit Datum und Uhrzeit in Ortszeit,
 * z. B. „stammbaum-2026-11-28-203015.json“.
 */
export function vollBackupDateiname(zeitpunkt: Date): string {
  const zweistellig = (zahl: number) => String(zahl).padStart(2, "0");
  const datum = [
    String(zeitpunkt.getFullYear()).padStart(4, "0"),
    zweistellig(zeitpunkt.getMonth() + 1),
    zweistellig(zeitpunkt.getDate()),
  ].join("-");
  const uhrzeit = [
    zeitpunkt.getHours(),
    zeitpunkt.getMinutes(),
    zeitpunkt.getSeconds(),
  ]
    .map(zweistellig)
    .join("");
  return `stammbaum-${datum}-${uhrzeit}.json`;
}
