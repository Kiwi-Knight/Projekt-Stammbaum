import { api } from "@/app/api/_api/server";

// Person finden, bearbeiten und geführt löschen (src/app/api/_api/api.ts).
export const GET = api.person.GET;
export const PATCH = api.person.PATCH;
export const DELETE = api.person.DELETE;
