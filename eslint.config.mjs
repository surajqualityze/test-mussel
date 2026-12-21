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

// The browser demo's UI (badge, dev tools) belongs to the dev pages and, from F4, the app shells:
// never the public website, shared components or the root layout (C-57 E5).
const demoFeatureBan = {
  group: ["@/features/demo", "@/features/demo/*"],
  message: "The browser demo's UI is for the dev pages (and the F4 app shells) only, never the website (C-57 E5).",
};
// The demo password stays with mock sign-in and the dev tools (C-53 D1, C-57 E7).
const demoPasswordBan = {
  group: ["@/services/fixtures/demo-password"],
  message: "Only mock sign-in and the demo data layer use the demo password (C-53 D1).",
};
// Website routes reach demo data through one command only: submitWebsiteEnquiry() (C-57 E7).
const siteFeatureBan = {
  group: ["@/features/*", "!@/features/leads", "!@/features/leads/data"],
  message: "The website may import only @/features/leads/data (submitWebsiteEnquiry, C-57 E7); it loads demo code on submit.",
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
      "no-restricted-imports": restrictedImports([dataLayerBan, gsapBan, demoFeatureBan, demoPasswordBan]),
      "@typescript-eslint/no-explicit-any": "error",
    },
  },
  {
    // The website may use GSAP; it still must not touch service implementations, the demo UI or
    // any feature except the enquiry command. Indirect imports: tests/unit/website-boundary.test.ts.
    files: ["src/app/(site)/**"],
    rules: { "no-restricted-imports": restrictedImports([dataLayerBan, demoPasswordBan, siteFeatureBan]) },
  },
  {
    // The data boundary itself may import implementations; the demo password only where needed.
    files: ["src/services/**", "src/features/*/data.ts"],
    rules: { "no-restricted-imports": restrictedImports([gsapBan, demoFeatureBan, demoPasswordBan]) },
  },
  {
    // The website's enquiry command loads the demo with import() on submit, never statically.
    files: ["src/features/leads/data.ts"],
    rules: { "no-restricted-imports": restrictedImports([dataLayerBan, gsapBan, demoFeatureBan, demoPasswordBan]) },
  },
  {
    // The demo's own UI and the dev pages.
    files: ["src/features/demo/**", "src/app/(admin)/admin/%5Fdev/**"],
    rules: { "no-restricted-imports": restrictedImports([dataLayerBan, gsapBan]) },
  },
  {
    // The sign-in screens and the app shells use demo data, so they show the "Demo data" badge
    // (AC-FDS-03, C-57 E5). They still reach data only through feature data layers.
    files: [
      "src/app/(auth)/**",
      "src/app/(signin)/**",
      "src/app/(trainer)/**",
      "src/app/(admin)/admin/login/**",
      "src/app/(admin)/admin/(shell)/**",
      "src/app/(admin)/admin/_components/**",
      "src/app/(member)/**",
    ],
    rules: { "no-restricted-imports": restrictedImports([dataLayerBan, gsapBan, demoPasswordBan]) },
  },
  {
    // Mock sign-in and the demo data layer use the demo password; the auth data layer hands the
    // public demo admin sign-in to /login (C-60); tests may import anything.
    files: ["src/services/mock/services/auth.ts", "src/features/demo/data.ts", "src/features/auth/data.ts"],
    rules: { "no-restricted-imports": restrictedImports([gsapBan]) },
  },
  {
    files: ["tests/**"],
    rules: { "no-restricted-imports": restrictedImports([gsapBan]) },
  },
  {
    // The Member and Trainer screens use Plus Jakarta Sans from Figma (TYPOGRAPHY, C-81), loaded
    // only here; everything else keeps Geist.
    files: ["src/lib/fonts/plus-jakarta.ts", "src/lib/fonts/member-jakarta.ts"],
    rules: { "no-restricted-imports": ["error", { patterns: [supabaseBan] }] },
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
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "playwright-report/**", "test-results/**", "blob-report/**", "coverage/**", ".local-testing/**"]),
]);

export default eslintConfig;
