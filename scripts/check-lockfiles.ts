// Repository guard (PROJECT-STRUCTURE §5, FRONTEND-DATA-STRATEGY §10):
// pnpm is the only package manager [C-33]; no Supabase packages in Phase 1A [C-31].
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export function findRepoProblems(root: string): string[] {
  const problems: string[] = [];
  for (const file of ["package-lock.json", "npm-shrinkwrap.json", "yarn.lock", "bun.lockb", "bun.lock"]) {
    if (existsSync(join(root, file))) problems.push(`${file} must not exist: use pnpm only (C-33).`);
  }
  if (!existsSync(join(root, "pnpm-lock.yaml"))) problems.push("pnpm-lock.yaml is missing (C-33).");

  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as Record<string, unknown>;
  const deps = { ...(pkg.dependencies as object), ...(pkg.devDependencies as object), ...(pkg.optionalDependencies as object) };
  for (const name of Object.keys(deps)) {
    if (name.startsWith("@supabase/") || name === "supabase") {
      problems.push(`${name} is not allowed in Phase 1A: Supabase is deferred (C-31).`);
    }
  }
  if (typeof pkg.packageManager !== "string" || !pkg.packageManager.startsWith("pnpm@10.")) {
    problems.push('package.json "packageManager" must pin pnpm 10 (C-39).');
  }
  return problems;
}

// Run only when executed directly (`node scripts/check-lockfiles.ts`), not when imported by tests.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const problems = findRepoProblems(process.cwd());
  if (problems.length > 0) {
    for (const p of problems) console.error(`✖ ${p}`);
    process.exit(1);
  }
  console.log("✔ Repository checks passed (pnpm only, no Supabase packages).");
}
