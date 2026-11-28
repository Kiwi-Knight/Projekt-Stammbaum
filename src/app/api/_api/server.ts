/**
 * Die API mit dem Datenbankzugang des laufenden Servers (DATABASE_URL). Die
 * Dateien `route.ts` übernehmen ihre Funktionen von hier; beschrieben sind
 * die Routen in `api.ts`.
 */

import { serverzugang } from "@/infrastructure/db/serverzugang";

import { erstelleApi } from "./api";

export const api = erstelleApi(serverzugang);
