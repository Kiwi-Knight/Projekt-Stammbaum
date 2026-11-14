import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Schichtengrenzen aus docs/ARCHITECTURE.md als Lint-Regeln.
const REACT_UND_NEXT = [
  "react",
  "react/*",
  "react-dom",
  "react-dom/*",
  "next",
  "next/*",
];
const DATENBANKCODE = [
  "drizzle-orm",
  "drizzle-orm/*",
  "drizzle-kit",
  "pg",
  "pg/*",
  "postgres",
  "@electric-sql/pglite",
  "@electric-sql/pglite/*",
];

/** Erkennt Importe aus anderen Schichten über den Alias `@/` oder relative Pfade. */
const importAusSchicht = (...schichten) =>
  `^(@/|(\\.\\./)+)(${schichten.join("|")})(/|$)`;

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/domain/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: REACT_UND_NEXT,
              message:
                "Die Domain-Schicht importiert weder React noch Next.js (docs/ARCHITECTURE.md).",
            },
            {
              group: DATENBANKCODE,
              message:
                "Die Domain-Schicht importiert keinen Datenbankcode (docs/ARCHITECTURE.md).",
            },
            {
              regex: importAusSchicht("application", "infrastructure", "app"),
              message:
                "Die Domain-Schicht hängt von keiner anderen Schicht ab (docs/ARCHITECTURE.md).",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/application/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: REACT_UND_NEXT,
              message:
                "Die Application-Schicht importiert weder React noch Next.js (docs/ARCHITECTURE.md).",
            },
            {
              group: DATENBANKCODE,
              message:
                "Datenbankcode gehört in die Infrastructure-Schicht; die Application-Schicht nutzt Schnittstellen (docs/ARCHITECTURE.md).",
            },
            {
              regex: importAusSchicht("infrastructure", "app"),
              message:
                "Die Application-Schicht hängt weder von Infrastructure noch von der UI ab (docs/ARCHITECTURE.md).",
            },
          ],
        },
      ],
    },
  },
  // Standard-Ausnahmen von eslint-config-next.
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);

export default eslintConfig;
