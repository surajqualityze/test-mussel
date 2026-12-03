import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { findRepoProblems } from "../../scripts/check-lockfiles";

function fixture(files: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), "mh-repo-"));
  for (const [name, body] of Object.entries(files)) writeFileSync(join(dir, name), body);
  return dir;
}
const pkg = (extra: object = {}) => JSON.stringify({ packageManager: "pnpm@10.33.0", dependencies: {}, ...extra });

describe("repository checks (C-31, C-33, C-39)", () => {
  it("passes a pnpm-only repo", () => {
    expect(findRepoProblems(fixture({ "package.json": pkg(), "pnpm-lock.yaml": "" }))).toEqual([]);
  });

  it("flags npm and yarn lockfiles", () => {
    const problems = findRepoProblems(
      fixture({ "package.json": pkg(), "pnpm-lock.yaml": "", "package-lock.json": "{}", "yarn.lock": "" }),
    );
    expect(problems).toHaveLength(2);
  });

  it("flags Supabase packages in Phase 1A", () => {
    const problems = findRepoProblems(
      fixture({ "package.json": pkg({ dependencies: { "@supabase/ssr": "1.0.0" } }), "pnpm-lock.yaml": "" }),
    );
    expect(problems.join()).toMatch(/Supabase is deferred/);
  });

  it("requires pnpm 10 in packageManager", () => {
    const problems = findRepoProblems(
      fixture({ "package.json": pkg({ packageManager: "npm@11.0.0" }), "pnpm-lock.yaml": "" }),
    );
    expect(problems.join()).toMatch(/pnpm 10/);
  });
});
