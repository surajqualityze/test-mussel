import { describe, expect, it } from "vitest";
import { wrongPortalProblem } from "@/features/auth/use-portal-sign-in";

// The "wrong sign-in screen" note (C-84; Figma 311:38321 for the trainer screen).
describe("wrongPortalProblem", () => {
  it("names the member account on the trainer screen, as Figma does", () => {
    expect(wrongPortalProblem("trainer", "member", "sara@musclehub.com")).toEqual({
      tone: "warning",
      text: "sara@musclehub.com is a member account. Members sign in in the MuscleHub app. Trainer sign-in only accepts trainer accounts approved by the gym.",
      href: "/login",
      linkLabel: "Member sign-in",
    });
  });
  it("points staff and trainers to their own screen", () => {
    expect(wrongPortalProblem("member", "admin", "x")).toMatchObject({ text: "This is a staff account. Owners and reception sign in on the Admin dashboard.", href: "/admin/login" });
    expect(wrongPortalProblem("admin", "trainer", "x")).toMatchObject({ text: "This is a trainer account. Trainers sign in on the Trainer portal.", href: "/trainer/login" });
  });
});
