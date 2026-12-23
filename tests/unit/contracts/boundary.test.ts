// Contracts and domain types stay framework-free and barrel-free (complements the ESLint rule,
// which can't see re-exports or file layout).

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(import.meta.dirname, "../../../src");
const filesIn = (dir: string): string[] =>
  readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? filesIn(join(dir, e.name)) : e.name.endsWith(".ts") ? [join(dir, e.name)] : [],
  );

const files = [
  ...filesIn("types"),
  ...filesIn("services/contracts"),
  "lib/errors.ts",
  "lib/result.ts",
  "lib/iso-date.ts",
  "lib/money.ts",
  "lib/permissions/keys.ts",
];

describe("contract boundary (FRONTEND-DATA-STRATEGY §7)", () => {
  it.each(files)("%s imports only zod, contracts, types and pure helpers", (file) => {
    const src = readFileSync(join(root, file), "utf8");
    const specifiers = [...src.matchAll(/from\s+"([^"]+)"/g)].map((m) => m[1]);
    for (const s of specifiers) {
      expect(s, `${file} imports ${s}`).toMatch(/^(zod|\.\/[\w-]+|@\/types\/[\w/-]+|@\/lib\/(errors|result|iso-date|money|permissions\/keys))$/);
    }
    const code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    expect(code).not.toMatch(/\b(localStorage|sessionStorage|window\.|document\.)/);
    expect(src).not.toMatch(/^"use (client|server)"/m);
  });

  it("has no barrel files", () => {
    for (const file of files) expect(file).not.toMatch(/(^|[\\/])index\.ts$/);
    for (const file of files) expect(readFileSync(join(root, file), "utf8")).not.toMatch(/^export \* from/m);
  });

  it("has a contract for every v1 service", () => {
    expect(filesIn("services/contracts").map((f) => f.split(/[\\/]/).pop()).sort()).toEqual(
      [
        "admin-activity.ts", "admin-library.ts", "attendance.ts", "audit.ts", "auth.ts", "coaching.ts", "common.ts", "desk-scanner.ts", "expenses.ts", "gym.ts", "leads.ts", "member-account.ts", "members.ts", "memberships.ts",
        "notifications.ts", "payments.ts", "permissions.ts", "plans.ts", "progress.ts", "public-site.ts", "reports.ts",
        "services.ts", "staff.ts", "trainer.ts", "training.ts", "workouts.ts",
      ],
    );
  });
});
