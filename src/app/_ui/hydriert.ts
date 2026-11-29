import { useSyncExternalStore } from "react";

const ohneAenderungen = () => () => {};

/**
 * Ob die Seite im Browser bedienbar ist. Auf dem Server und bis zur
 * Hydrierung ist das nicht der Fall: Was vorher in ein Feld getippt wird,
 * übernimmt React nicht und es ginge still verloren. Formulare sperren ihre
 * Eingaben deshalb so lange.
 */
export function useHydriert(): boolean {
  return useSyncExternalStore(
    ohneAenderungen,
    () => true,
    () => false,
  );
}
