// What the member app and the sign-in screens load with the page, and what they load later (C-63).
//
// Following every static import (type-only imports are erased and skipped) from the routes'
// layouts and pages, the first JavaScript must not reach the demo runtime, zod (member app; the
// sign-in forms validate with it), the demo-badge
// menu or the member drawer. They load with `import()`: the runtime through
// `src/services/mock/load.ts` when data is first needed, the menu and drawer on first open.
// Positive controls prove the walk can see each of them where they are expected.
// The built chunks are measured in .design-system/08-engineering/PERFORMANCE.md (C-63).

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const ROOT = resolve(__dirname, "../..");
const rel = (file: string) => relative(ROOT, file).replaceAll("\\", "/");
const EXTENSIONS = [".ts", ".tsx", ".json"];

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

function importsOf(file: string): { static: string[]; dynamic: string[] } {
  const out = { static: [] as string[], dynamic: [] as string[] };
  if (!/\.tsx?$/.test(file)) return out;
  const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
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
      if (arg && ts.isStringLiteral(arg)) out.dynamic.push(resolveImport(file, arg.text) ? rel(resolveImport(file, arg.text)!) : arg.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return out;
}

/** Repo files and packages loaded with the entries, plus the `import()` targets they contain. */
function firstLoad(entries: string[]) {
  const files = new Set<string>();
  const packages = new Set<string>();
  const lazy = new Set<string>();
  const queue = entries.map((e) => resolve(ROOT, e));
  while (queue.length) {
    const file = queue.pop()!;
    if (files.has(rel(file))) continue;
    files.add(rel(file));
    const { static: deps, dynamic } = importsOf(file);
    dynamic.forEach((d) => lazy.add(d));
    for (const spec of deps) {
      const target = resolveImport(file, spec);
      if (target) queue.push(target);
      else packages.add(spec);
    }
  }
  return { files, packages, lazy };
}

const routeFiles = (dir: string): string[] =>
  readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? routeFiles(join(dir, d.name)) : /^(layout|page|template|loading|error|not-found)\.tsx?$/.test(d.name) ? [join(dir, d.name)] : [],
  );

const MEMBER = firstLoad(["src/app/layout.tsx", ...routeFiles("src/app/(member)")]);
const SIGN_IN = firstLoad(["src/app/layout.tsx", ...routeFiles("src/app/(auth)")]);

const DEFERRED = [
  { name: "demo runtime entry", file: "src/services/mock/index.ts" },
  { name: "demo store", file: "src/services/mock/store/browser-store.ts" },
  { name: "demo seed", file: "src/services/mock/seed/generate.ts" },
  { name: "demo data layer (dev tools)", file: "src/features/demo/data.ts" },
  { name: "demo menu", file: "src/features/demo/components/DemoMenu.tsx" },
];

describe("member app first load (C-63)", () => {
  it.each(DEFERRED)("does not load the $name with the page", ({ file }) => {
    expect(existsSync(join(ROOT, file))).toBe(true); // control: the file exists to be found
    expect(MEMBER.files.has(file)).toBe(false);
    expect(SIGN_IN.files.has(file)).toBe(false);
  });

  it("does not load zod (member app), or Radix Dialog or Popover, with the page", () => {
    // Small Radix parts (Slot in Button, Label) are fine; the dialog and popover machinery is not.
    const overlay = /import\s*\{[^}]*\b(?:Dialog|Popover)\b[^}]*\}\s*from\s*["']radix-ui["']/;
    expect(MEMBER.packages.has("zod")).toBe(false);
    // The sign-in forms validate as you type with the contract schemas, so zod is needed there.
    expect(SIGN_IN.packages.has("zod")).toBe(true);
    for (const graph of [MEMBER, SIGN_IN]) {
      expect([...graph.files].filter((f) => overlay.test(readFileSync(join(ROOT, f), "utf8")))).toEqual([]);
    }
    // Control: the pattern finds the drawer's Dialog import.
    expect(overlay.test(readFileSync(join(ROOT, "src/app/(member)/app/_components/AppDrawer.tsx"), "utf8"))).toBe(true);
  });

  it("does not load the member drawer with the page", () => {
    expect(MEMBER.files.has("src/app/(member)/app/_components/AppDrawer.tsx")).toBe(false);
  });

  it("loads them later, through the one runtime loader and on first open", () => {
    // Positive controls: the walk sees the shell, Home and the loader…
    for (const f of ["src/app/(member)/app/_components/MemberShell.tsx", "src/app/(member)/app/_components/MemberHome.tsx", "src/services/mock/load.ts", "src/features/member/data.ts", "src/features/auth/data.ts"]) {
      expect(MEMBER.files.has(f)).toBe(true);
    }
    // …and the deferred pieces are reached with import().
    expect([...MEMBER.lazy]).toEqual(
      expect.arrayContaining([
        "src/services/mock/index.ts",
        "src/services/mock/store/browser-store.ts",
        "src/app/(member)/app/_components/AppDrawer.tsx",
        "src/features/demo/components/DemoMenu.tsx",
        "src/features/demo/components/DemoBadgeStatus.tsx",
      ]),
    );
    // A control that the zod check works: the deferred runtime does import it.
    expect(firstLoad(["src/services/mock/index.ts"]).packages.has("zod")).toBe(true);
  });

  it("keeps the photo manifest on the server", () => {
    const client = firstLoad(["src/app/(member)/app/_components/MemberHome.tsx", "src/app/(member)/app/_components/MemberShell.tsx"]);
    expect(client.files.has("src/content/placeholders.json")).toBe(false);
    expect(MEMBER.files.has("src/content/placeholders.json")).toBe(true); // control: the server page uses it
  });
});
