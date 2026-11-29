"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { anzeigename } from "@/domain/anzeigename";

import { hinterlegeRueckmeldung } from "../../_ui/rueckmeldung";
import { formularfehlerAus, leereFormularwerte } from "./formular";
import { PersonFormular } from "./person-formular";
import { personenApi } from "./personen-api";

/** Neue Person anlegen; danach geht es zur Seite der Person, mit den Warnungen. */
export function PersonAnlegen() {
  const router = useRouter();

  async function speichern(angaben: Readonly<Record<string, unknown>>) {
    const antwort = await personenApi.legeAn(angaben);
    if (!antwort.ok) {
      return formularfehlerAus(antwort.fehler);
    }
    const { person, warnungen } = antwort.wert;
    const pfad = `/personen/${person.id}`;
    hinterlegeRueckmeldung(pfad, {
      meldung: `„${anzeigename(person)}“ ist angelegt.`,
      warnungen,
    });
    router.replace(pfad);
    return undefined;
  }

  return (
    <>
      <h1>Neue Person</h1>
      <p>
        Keine Angabe ist Pflicht. Ein Datum wird nur so genau gespeichert, wie
        es eingegeben ist.
      </p>
      <PersonFormular
        anfang={leereFormularwerte()}
        nurGeaenderte={false}
        aktion="Person anlegen"
        speichern={speichern}
        abbrechen={<Link href="/personen">Abbrechen</Link>}
      />
    </>
  );
}
