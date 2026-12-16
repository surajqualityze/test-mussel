import { describe, expect, it } from "vitest";
import { accessFor, homeFor, landingAfterSignIn, loginHref, loginPath, ruleFor, safeNext, type RouteRule } from "@/features/auth/access";
import { permissionsFor } from "@/lib/permissions/matrix";
import type { AppRole } from "@/types/enums";
import type { Session } from "@/types/domain/identity";

// Role routing (AUTHENTICATION §3, §7a; ADMIN-DASHBOARD §2; C-53 D7). Personas mirror the demo
// ones; "inactive" is a member whose record was deactivated (signs in with memberId null).

const base = { email: "x@example.test", fullName: "X", gymId: "g1", expiresAt: "2026-12-04T00:00:00.000Z" } as const;
const session = (staffRoles: AppRole[], memberId: string | null, memberStatus: Session["memberStatus"]): Session =>
  ({ ...base, userId: `u-${staffRoles.join("-")}-${memberId}`, staffRoles, memberId, memberStatus }) as unknown as Session;

const owner = session(["owner"], null, null);
const receptionist = session(["receptionist"], null, null);
const member = session([], "m1", "active");
const inactive = session([], null, "inactive");
const dual = session(["owner"], "m2", "active");
const trainer = session(["trainer"], null, null);

const rules: RouteRule[] = [
  { href: "/admin", permission: "dashboard.operational" },
  { href: "/admin/scanner", permission: "attendance.scan" },
  { href: "/admin/expenses", permission: "expenses.manage" },
];
const perms = (s: Session) => permissionsFor(s.staffRoles);
const admin = (path: string, s: Session | null, search = "") => accessFor({ surface: "admin", path, search, session: s, permissions: s ? perms(s) : [], rules });
const app = (path: string, s: Session | null) => accessFor({ surface: "app", path, session: s, permissions: s ? perms(s) : [], rules: [] });
const trainerArea = (path: string, s: Session | null) => accessFor({ surface: "trainer", path, session: s, permissions: [], rules: [] });

describe("homeFor: where each persona lands", () => {
  it("sends the owner to Overview, the receptionist to Scanner and members to the app", () => {
    expect(homeFor(owner)).toBe("/admin");
    expect(homeFor(receptionist)).toBe("/admin/scanner");
    expect(homeFor(member)).toBe("/app");
    expect(homeFor(inactive)).toBe("/app");
    expect(homeFor(trainer)).toBe("/trainer");
  });
  it("sends a dual-role user to the admin side (no chooser in Phase 1A)", () => {
    expect(homeFor(dual)).toBe("/admin");
  });
});

describe("accessFor: admin shell", () => {
  it("sends a signed-out visitor to sign in and keeps where they were going", () => {
    expect(admin("/admin/scanner", null, "?tab=today")).toEqual({ kind: "redirect", to: "/admin/login?next=%2Fadmin%2Fscanner%3Ftab%3Dtoday" });
  });
  it("lets both staff roles into the pages their permissions allow", () => {
    for (const s of [owner, receptionist]) {
      expect(admin("/admin", s)).toEqual({ kind: "allow" });
      expect(admin("/admin/scanner", s)).toEqual({ kind: "allow" });
    }
  });
  it("shows the receptionist a 403 on an owner-only page, deep links included", () => {
    expect(admin("/admin/expenses", receptionist)).toEqual({ kind: "forbidden" });
    expect(admin("/admin/expenses/new", receptionist)).toEqual({ kind: "forbidden" });
    expect(admin("/admin/expenses", owner)).toEqual({ kind: "allow" });
  });
  it("sends members, active or not, to the member app", () => {
    expect(admin("/admin", member)).toEqual({ kind: "redirect", to: "/app" });
    expect(admin("/admin/scanner", inactive)).toEqual({ kind: "redirect", to: "/app" });
  });
});

describe("accessFor: member shell", () => {
  it("sends a signed-out visitor to sign in", () => {
    expect(app("/app", null)).toEqual({ kind: "redirect", to: "/login?next=%2Fapp" });
  });
  it("lets an active member in", () => {
    expect(app("/app", member)).toEqual({ kind: "allow" });
    expect(app("/app/workout", member)).toEqual({ kind: "allow" });
  });
  it("shows an inactive member only the notice, and brings deeper links back to it", () => {
    expect(app("/app", inactive)).toEqual({ kind: "inactive" });
    expect(app("/app/workout", inactive)).toEqual({ kind: "redirect", to: "/app" });
  });
  it("sends staff with no member record to their admin home", () => {
    expect(app("/app", owner)).toEqual({ kind: "redirect", to: "/admin" });
    expect(app("/app", receptionist)).toEqual({ kind: "redirect", to: "/admin/scanner" });
  });
});

describe("ruleFor", () => {
  it("picks the most specific rule and never matches a prefix of a longer word", () => {
    expect(ruleFor("/admin/scanner", rules)?.href).toBe("/admin/scanner");
    expect(ruleFor("/admin/scannerx", rules)?.href).toBe("/admin");
    expect(ruleFor("/elsewhere", rules)).toBeNull();
  });
});

describe("safeNext: only same-origin app paths", () => {
  it.each([
    ["/admin", "/admin"],
    ["/admin/scanner?tab=today#top", "/admin/scanner?tab=today#top"],
    ["/app/workout", "/app/workout"],
    ["/admin/../app", "/app"],
  ])("accepts %s", (input, out) => expect(safeNext(input)).toBe(out));

  it.each([
    null,
    "",
    "admin",
    "https://evil.example/admin",
    "//evil.example/admin",
    "/\\evil.example",
    "/\t/evil.example",
    "javascript:alert(1)",
    "/login",
    "/admin/login",
    "/trainer/login?next=%2Ftrainer",
    "/about",
    "/administrator",
    "/admin/../about",
  ])("rejects %s", (input) => expect(safeNext(input)).toBeNull());
});

describe("landingAfterSignIn", () => {
  it("honours a safe next path that suits the user", () => {
    expect(landingAfterSignIn(owner, "/admin/scanner")).toBe("/admin/scanner");
    expect(landingAfterSignIn(member, "/app/progress")).toBe("/app/progress");
  });
  it("ignores next for the wrong surface or an unsafe value", () => {
    expect(landingAfterSignIn(member, "/admin")).toBe("/app");
    expect(landingAfterSignIn(receptionist, "/app")).toBe("/admin/scanner");
    expect(landingAfterSignIn(owner, "//evil.example/admin")).toBe("/admin");
    expect(landingAfterSignIn(owner, null)).toBe("/admin");
  });
});

describe("trainer surface and per-role sign-in screens (C-84)", () => {
  it("lets only trainers into /trainer and sends everyone else home", () => {
    expect(trainerArea("/trainer", trainer)).toEqual({ kind: "allow" });
    expect(trainerArea("/trainer", null)).toEqual({ kind: "redirect", to: "/trainer/login?next=%2Ftrainer" });
    expect(trainerArea("/trainer", member)).toEqual({ kind: "redirect", to: "/app" });
    expect(trainerArea("/trainer", owner)).toEqual({ kind: "redirect", to: "/admin" });
  });
  it("keeps a trainer out of the admin and the member app", () => {
    expect(admin("/admin", trainer)).toEqual({ kind: "redirect", to: "/trainer" });
    expect(app("/app", trainer)).toEqual({ kind: "redirect", to: "/trainer" });
  });
  it("sends each surface to its own sign-in screen", () => {
    expect(loginHref("app")).toBe("/login");
    expect(loginHref("trainer")).toBe("/trainer/login");
    expect(loginHref("admin")).toBe("/admin/login");
    expect(loginPath("/app/workout")).toBe("/login?next=%2Fapp%2Fworkout");
    expect(loginPath("/admin?x=1")).toBe("/admin/login?next=%2Fadmin%3Fx%3D1");
  });
  it("honours next only on the trainer's own surface", () => {
    expect(landingAfterSignIn(trainer, "/trainer/schedule")).toBe("/trainer/schedule");
    expect(landingAfterSignIn(trainer, "/admin")).toBe("/trainer");
    expect(landingAfterSignIn(owner, "/trainer")).toBe("/admin");
  });
});
