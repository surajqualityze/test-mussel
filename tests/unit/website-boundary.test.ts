// The public website and the browser demo stay apart (C-57; C-37; FRONTEND-DATA-STRATEGY §3).
//
// 1. Import graph: everything the website's routes, root layout and proxy load, followed through
//    every static import (type-only imports are erased and skipped), reaches no mock runtime,
//    demo UI or demo password. The one way in is `import()` of `@/services/mock/website` from
//    `submitWebsiteEnquiry()`, which happens on submit only.
// 2. The on-demand enquiry code carries the leads service alone: no sign-in, demo password,
//    dev tools or demo UI.
// 3. The lint rules that stop such an import being written in the first place.
//
// Every check has a positive control that proves it can see the thing it says is absent.
// The built pages' scripts are checked in the browser: tests/e2e/site-boundary.spec.ts.

import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { ESLint } from "eslint";
import ts from "typescript";
import { beforeAll, describe, expect, it } from "vitest";

const ROOT = resolve(__dirname, "../..");
const rel = (file: string) => relative(ROOT, file).replaceAll("\\", "/");

const EXTENSIONS = [".ts", ".tsx", ".mts", ".js", ".mjs", ".mdx", ".json"];

/** `@/x` and relative specifiers to a file in the repo; packages return null (not followed). */
function resolveImport(from: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith("@/")) base = join(ROOT, "src", spec.slice(2));
  else if (spec.startsWith(".")) base = resolve(dirname(from), spec);
  else return null;
  for (const candidate of [base, ...EXTENSIONS.map((e) => base + e), ...EXTENSIONS.map((e) => join(base, "index" + e))]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  throw new Error(`Unresolved import "${spec}" in ${rel(from)}`);
}

interface Imports {
  /** Specifiers loaded with the module (value imports and re-exports). */
  static: string[];
  /** Specifiers loaded later with `import()`. */
  dynamic: string[];
}

function importsOf(file: string): Imports {
  const text = readFileSync(file, "utf8");
  const out: Imports = { static: [], dynamic: [] };
  // Styles, images and data import nothing.
  if (!/\.(m?tsx?|m?js|mdx)$/.test(file)) return out;
  if (file.endsWith(".mdx")) {
    // MDX: ESM import lines at the top level.
    for (const m of text.matchAll(/^import\s(?!type\s)[^;]*?from\s+["']([^"']+)["']/gm)) out.static.push(m[1]);
    return out;
  }
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const clause = node.importClause;
      const typeOnly =
        clause?.isTypeOnly ||
        (clause && !clause.name && clause.namedBindings && ts.isNamedImports(clause.namedBindings) && clause.namedBindings.elements.length > 0 && clause.namedBindings.elements.every((e) => e.isTypeOnly));
      if (!typeOnly) out.static.push(node.moduleSpecifier.text);
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      if (!node.isTypeOnly) out.static.push(node.moduleSpecifier.text);
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const [arg] = node.arguments;
      out.dynamic.push(arg && ts.isStringLiteral(arg) ? arg.text : "<computed>");
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return out;
}

interface Graph {
  /** Every repo file loaded with the entries, as repo-relative paths. */
  files: Set<string>;
  /** `import()` calls found in those files: who calls, and what. */
  dynamic: { from: string; spec: string }[];
}

function staticGraph(entries: string[]): Graph {
  const files = new Set<string>();
  const dynamic: Graph["dynamic"] = [];
  const queue = entries.map((e) => resolve(ROOT, e));
  while (queue.length) {
    const file = queue.pop()!;
    if (files.has(rel(file))) continue;
    files.add(rel(file));
    const { static: deps, dynamic: lazy } = importsOf(file);
    for (const spec of lazy) dynamic.push({ from: rel(file), spec });
    for (const spec of deps) {
      const target = resolveImport(file, spec);
      if (target) queue.push(target);
    }
  }
  return { files, dynamic };
}

function walk(dir: string): string[] {
  return readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? walk(join(dir, d.name)) : /\.(tsx?|mdx)$/.test(d.name) ? [join(dir, d.name)] : [],
  );
}

/** Everything a public page request can run: the website routes, the root layout, the proxy. */
const WEBSITE_ENTRIES = [...walk("src/app/(site)"), "src/app/layout.tsx", "src/app/not-found.tsx", "src/app/error.tsx", "src/app/global-error.tsx", "src/app/sitemap.ts", "src/proxy.ts"];

/** Code the website must never load with a page. */
const FORBIDDEN = [
  { name: "mock runtime", test: (f: string) => f.startsWith("src/services/mock/") },
  { name: "demo UI", test: (f: string) => f.startsWith("src/features/demo/") },
  { name: "demo password", test: (f: string) => f === "src/services/fixtures/demo-password.ts" },
];
const forbiddenIn = (files: Set<string>) => [...files].flatMap((f) => FORBIDDEN.filter((x) => x.test(f)).map((x) => `${x.name}: ${f}`));

/** The only `import()` the website may reach (C-57 E7). */
const ALLOWED_LAZY = [{ from: "src/features/leads/data.ts", spec: "@/services/mock/website" }];

describe("website import graph", () => {
  const site = staticGraph(WEBSITE_ENTRIES);

  it("covers the website: routes, sections, layout, proxy and content", () => {
    expect(WEBSITE_ENTRIES.length).toBeGreaterThan(20);
    for (const f of ["src/app/(site)/page.tsx", "src/app/(site)/_components/Plans.tsx", "src/app/layout.tsx", "src/proxy.ts", "src/content/site/membership.ts"]) {
      expect(site.files.has(f), f).toBe(true);
    }
  });

  it("loads no mock runtime, demo UI or demo password with any public page", () => {
    expect(forbiddenIn(site.files)).toEqual([]);
  });

  it("reaches demo code only through submitWebsiteEnquiry()'s import() on submit", () => {
    for (const lazy of site.dynamic) {
      const allowed = ALLOWED_LAZY.some((a) => a.from === lazy.from && a.spec === lazy.spec);
      // Any other import() must not lead to demo code either.
      if (!allowed && lazy.spec !== "<computed>") {
        const target = resolveImport(resolve(ROOT, lazy.from), lazy.spec);
        if (target) expect(forbiddenIn(staticGraph([target]).files), `${lazy.from} → ${lazy.spec}`).toEqual([]);
      }
      expect(lazy.spec, `computed import() in ${lazy.from}`).not.toBe("<computed>");
    }
  });

  it("positive control: the same walk finds the mock runtime, demo UI and demo password from the dev page", () => {
    const dev = staticGraph(["src/app/(admin)/admin/%5Fdev/page.tsx"]);
    const found = forbiddenIn(dev.files);
    expect(found).toContain("mock runtime: src/services/mock/index.ts");
    expect(found).toContain("demo UI: src/features/demo/components/DemoBadge.tsx");
    expect(found).toContain("demo password: src/services/fixtures/demo-password.ts");
  });

  it("positive control: it follows indirect imports, re-exports and import() calls", () => {
    // leads/data.ts loads the mock only with import(): seen as a dynamic import, not a static one.
    const leads = staticGraph(["src/features/leads/data.ts"]);
    expect(forbiddenIn(leads.files)).toEqual([]);
    expect(leads.dynamic).toEqual([{ from: "src/features/leads/data.ts", spec: "@/services/mock/website" }]);
    // Indirect: the dev page reaches the store only through features/demo/data.ts and the mock entry.
    const dev = staticGraph(["src/app/(admin)/admin/%5Fdev/page.tsx"]);
    expect(dev.files.has("src/services/mock/store/demo-store.ts")).toBe(true);
    // Type-only imports are erased by the compiler and not followed.
    expect(importsOf(resolve(ROOT, "src/features/leads/data.ts")).static).not.toContain("@/services/contracts/leads");
  });
});

describe("the on-demand enquiry code", () => {
  const chunk = staticGraph(["src/services/mock/website.ts"]);

  it("is the mock runtime, and carries its marker (C-37)", () => {
    expect(chunk.files.has("src/services/mock/marker.ts")).toBe(true);
    expect(chunk.files.has("src/services/mock/services/leads.ts")).toBe(true);
  });

  it("carries the leads service alone: no sign-in, demo password, dev tools or demo UI", () => {
    const unwanted = [...chunk.files].filter(
      (f) =>
        f === "src/services/fixtures/demo-password.ts" ||
        f === "src/services/mock/index.ts" ||
        f.startsWith("src/features/") ||
        /src\/services\/mock\/services\/(auth|permissions|payments|attendance|memberships|plans|gym)\.ts$/.test(f) ||
        f === "src/services/mock/runtime/devtools.ts",
    );
    expect(unwanted).toEqual([]);
  });

  it("positive control: the full mock entry does carry sign-in, the demo password and the dev tools", () => {
    const full = staticGraph(["src/services/mock/index.ts"]);
    for (const f of ["src/services/mock/services/auth.ts", "src/services/fixtures/demo-password.ts", "src/services/mock/runtime/devtools.ts"]) {
      expect(full.files.has(f), f).toBe(true);
    }
  });
});

describe("lint boundary (eslint.config.mjs)", () => {
  let eslint: ESLint;
  beforeAll(async () => {
    eslint = new ESLint({ cwd: ROOT });
    // The first lint loads every plugin in the config (several seconds under a full test run):
    // do it once here, so each case below measures only its own lint.
    await eslint.lintText("export {};\n", { filePath: join(ROOT, "src/app/(site)/warm-up.tsx") });
  }, 60_000);

  /** Messages from no-restricted-imports for one import written in a file at `path`. */
  async function restricted(path: string, code: string): Promise<string[]> {
    const [result] = await eslint.lintText(code, { filePath: join(ROOT, path) });
    return result.messages.filter((m) => m.ruleId === "no-restricted-imports").map((m) => m.message);
  }

  const use = (spec: string) => `import * as x from "${spec}";\nexport const y = x;\n`;

  it.each([
    ["src/app/(site)/_components/Example.tsx", "@/features/demo/components/DemoBadge"],
    ["src/app/(site)/_components/Example.tsx", "@/features/demo/data"],
    ["src/app/(site)/about/page.tsx", "@/features/demo"],
    ["src/app/(site)/_components/Example.tsx", "@/services/mock/website"],
    ["src/app/(site)/_components/Example.tsx", "@/services/mock"],
    ["src/app/(site)/_components/Example.tsx", "@/services/fixtures/demo-password"],
    ["src/app/(site)/_components/Example.tsx", "@/features/members/data"],
    ["src/app/layout.tsx", "@/features/demo/components/DemoBadge"],
    ["src/components/shared/Example.tsx", "@/features/demo/data"],
    ["src/content/site/example.ts", "@/features/demo/data"],
    ["src/features/leads/data.ts", "@/services/mock/website"],
    ["src/features/leads/data.ts", "@/services/fixtures/demo-password"],
    ["src/services/mock/services/leads.ts", "@/services/fixtures/demo-password"],
    ["src/app/(auth)/login/LoginForm.tsx", "@/services/fixtures/demo-password"],
  ])("refuses %s importing %s", async (path, spec) => {
    expect(await restricted(path, use(spec))).toHaveLength(1);
  });

  it.each([
    ["src/app/(site)/plans/page.tsx", "@/features/leads/data"],
    ["src/app/(admin)/admin/%5Fdev/page.tsx", "@/features/demo/components/DevToolsShell"],
    ["src/features/demo/components/DemoBadge.tsx", "@/features/demo/data"],
    ["src/features/demo/data.ts", "@/services/fixtures/demo-password"],
    ["src/services/mock/services/auth.ts", "@/services/fixtures/demo-password"],
    ["src/features/auth/data.ts", "@/services/fixtures/demo-password"],
  ])("allows %s importing %s", async (path, spec) => {
    expect(await restricted(path, use(spec))).toEqual([]);
  });
});
