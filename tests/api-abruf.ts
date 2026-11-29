/**
 * Leitet die Abrufe der Oberfläche (`Abruf`) an die API-Routen
 * (`erstelleApi`) weiter, wie der Server es tut: Pfad und Methode wählen die
 * Route, die ID im Pfad wird wie bei Next.js übergeben. So prüfen Tests den
 * API-Zugriff der Oberfläche gegen die echten Routen, ohne Server.
 */

import type { Abruf } from "@/app/_ui/api-client";
import type { Api, MitId } from "@/app/api/_api/api";

type Route = (anfrage: Request, mitId: MitId) => Promise<Response>;

export function abrufUeber(api: Api): Abruf {
  /** Die Routen nach Pfadmuster und Methode, wie unter src/app/api. */
  const routen: Readonly<Record<string, Readonly<Record<string, Route>>>> = {
    personen: api.personen,
    "personen/[id]": api.person,
    "personen/[id]/archivieren": api.personArchivieren,
    "personen/[id]/wiederherstellen": api.personWiederherstellen,
    "personen/[id]/beziehungen": api.personBeziehungen,
    "personen/[id]/sanduhr": api.personSanduhr,
    "eltern-kind-beziehungen": api.elternKindBeziehungen,
    "eltern-kind-beziehungen/[id]": api.elternKindBeziehung,
    partnerschaften: api.partnerschaften,
    "partnerschaften/[id]": api.partnerschaft,
    lebensereignisse: api.lebensereignisse,
    "lebensereignisse/[id]": api.lebensereignis,
  };

  return (pfad, init) => {
    const anfrage = new Request(`http://localhost${pfad}`, init);
    const [api_, bereich, id, ...rest] = new URL(anfrage.url).pathname
      .split("/")
      .filter((teil) => teil !== "");
    const muster = [bereich, id === undefined ? [] : ["[id]"], rest]
      .flat()
      .join("/");
    const route = routen[muster]?.[anfrage.method];
    if (api_ !== "api" || route === undefined) {
      throw new Error(`Keine Route für ${anfrage.method} ${pfad}`);
    }
    return route(anfrage, {
      params: Promise.resolve({ id: decodeURIComponent(id ?? "") }),
    });
  };
}
