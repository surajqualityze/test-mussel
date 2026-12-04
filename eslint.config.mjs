import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import jsxA11y from "eslint-plugin-jsx-a11y";

// Arbitrary colour values in class strings, e.g. bg-[#fff] or text-[rgb(…)] (COLOR-TOKENS).
const ARBITRARY_COLOUR =
  /(?:^|[\s:])(?:bg|text|border|ring|outline|fill|stroke|decoration|shadow|from|via|to|caret|accent|divide|placeholder)-\[(?:#|rgb|hsl|oklch|oklab|color)/;
const HEX_COLOUR = /#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3}(?:[0-9a-fA-F]{2})?)?\b/;

const noRawColours = [
  "error",
  {
    selector: `Literal[value=${ARBITRARY_COLOUR}]`,
    message: "Use semantic token classes (bg-surface, text-fg-muted…), never arbitrary colour values (COLOR-TOKENS).",
  },
  {
    selector: `TemplateElement[value.raw=${ARBITRARY_COLOUR}]`,
    message: "Use semantic token classes, never arbitrary colour values (COLOR-TOKENS).",
  },
  {
    selector: `JSXAttribute[name.name='style'] Literal[value=${HEX_COLOUR}]`,
    message: "No hex colours in inline styles: use CSS variables from tokens.css.",
  },
];

const supabaseBan = {
  group: ["@supabase/*", "supabase"],
  message: "Supabase is deferred to Phase 1B (decision C-31). Use the service contracts in src/services.",
};

const restrictedImports = (extraPatterns = []) => [
  "error",
  {
    paths: [{ name: "next/font/google", message: "Fonts come from the geist package (TYPOGRAPHY)." }],
    patterns: [supabaseBan, ...extraPatterns],
  },
];

const dataLayerBan = {
  group: ["@/services/mock", "@/services/mock/*", "@/services/supabase", "@/services/supabase/*"],
  message:
    "UI must not import service implementations. Go through src/features/<feature>/data.ts (FRONTEND-DATA-STRATEGY §3).",
};
const gsapBan = {
  group: ["@/lib/gsap", "@/lib/gsap/*", "gsap", "gsap/*", "@gsap/*"],
  message: "GSAP is for the public website only (GSAP-GUIDELINES).",
};

const contractBoundaryBan = {
  group: [
    "react",
    "react/*",
    "react-dom",
    "react-dom/*",
    "next",
    "next/*",
    "@/services/fixtures",
    "@/services/fixtures/*",
    "@/features/*",
    "@/components/*",
    "@/app/*",
  ],
  message:
    "Contracts, domain types and the error/result helpers must stay independent of React, Next.js, fixtures and UI (FRONTEND-DATA-STRATEGY §7).",
};
const storageGlobals = ["localStorage", "sessionStorage", "window", "document", "indexedDB"].map((name) => ({
  name,
  message: "Contracts and domain types must not touch browser storage or the DOM (FRONTEND-DATA-STRATEGY §5).",
}));

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      ...jsxA11y.flatConfigs.recommended.rules,
      "no-restricted-syntax": noRawColours,
      "no-restricted-imports": restrictedImports([dataLayerBan, gsapBan]),
      "@typescript-eslint/no-explicit-any": "error",
    },
  },
  {
    // The website may use GSAP; it still must not touch service implementations.
    files: ["src/app/(site)/**"],
    rules: { "no-restricted-imports": restrictedImports([dataLayerBan]) },
  },
  {
    // The data boundary itself and tests may import implementations.
    files: ["src/services/**", "src/features/*/data.ts", "tests/**"],
    rules: { "no-restricted-imports": restrictedImports([gsapBan]) },
  },
  {
    // Contracts and domain types are permanent and framework-free (FRONTEND-DATA-STRATEGY §7):
    // no React/Next, no browser storage, no demo implementation or fixtures.
    files: ["src/types/**", "src/services/contracts/**", "src/lib/errors.ts", "src/lib/result.ts", "src/lib/iso-date.ts", "src/lib/money.ts", "src/lib/permissions/keys.ts"],
    rules: {
      "no-restricted-imports": restrictedImports([dataLayerBan, gsapBan, contractBoundaryBan]),
      "no-restricted-globals": ["error", ...storageGlobals],
    },
  },
  {
    // Seed data is read on the server (public plans, gym profile): no demo store, mock code,
    // React or browser storage (FRONTEND-DATA-STRATEGY §2).
    files: ["src/services/fixtures/**"],
    rules: {
      "no-restricted-imports": restrictedImports([dataLayerBan, gsapBan, contractBoundaryBan]),
      "no-restricted-globals": ["error", ...storageGlobals],
    },
  },
  {
    // Mock business rules are pure functions (FRONTEND-DATA-STRATEGY §6): no React/Next, no
    // browser storage or DOM, no fixtures. "Today" and "now" are always passed in.
    files: ["src/services/mock/rules/**"],
    rules: {
      "no-restricted-imports": restrictedImports([gsapBan, contractBoundaryBan]),
      "no-restricted-globals": ["error", ...storageGlobals],
    },
  },
  {
    files: ["src/lib/gsap/**"],
    rules: { "no-restricted-imports": restrictedImports([dataLayerBan]) },
  },
  {
    // Token definitions legitimately contain hex values.
    files: ["src/styles/**"],
    rules: { "no-restricted-syntax": "off" },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "playwright-report/**", "test-results/**"]),
]);

export default eslintConfig;
