// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
import { deskInviteSchema, type StaffService, type DeskStaff } from "@/services/contracts/staff";
import { reasonSchema, userIdSchema } from "@/services/contracts/common";
import type { GymId } from "@/types/primitives";
import { fail } from "../rules/fail";
import type { Runtime } from "../runtime/context";
import { expiredInvite } from "../rules/invites";
import { snapshot } from "./coaching";
import { addToOutbox, linkToken, readOutbox } from "../runtime/outbox";

const trainerStatus = { invited: "Invited", setup_incomplete: "Setting up", pending_approval: "Pending approval", active: "Active", suspended: "Suspended", inactive: "Inactive" } as const;

export function createStaff(rt: Runtime): StaffService {
  async function owner(gym: GymId) {
    await rt.enter();
    const a = rt.actor(gym);
    rt.need(a, "staff.manage");
    return a;
  }
  return {
    async directory(gym) {
      const a = await owner(gym);
      const d = rt.data();
      const { coaches } = snapshot(d);
      const rows: DeskStaff[] = d.staff.map((s) => {
        const u = d.users.find((user) => user.id === s.userId)!;
        return {
          userId: s.userId,
          fullName: u.fullName,
          email: u.email,
          role: s.role,
          // A trainer's account state has one source; their staff row stays on so they can see it.
          status: (s.role === "trainer" && trainerStatus[coaches.find((c) => c.id === s.userId)?.status ?? "inactive"]) || (s.isActive ? "Active" : "Inactive"),
        };
      });
      for (const c of coaches)
        if (c.status === "invited")
          rows.push({ userId: null, fullName: c.fullName, role: "trainer", email: c.email, status: c.invite && a.now < c.invite.expiresAt ? "Invited" : "Expired", invitedAt: c.invite?.sentAt });
      const seen = new Set(d.users.map((u) => u.email));
      for (const invite of readOutbox(rt.storage).reverse()) {
        if (invite.gymId !== gym || invite.template !== "staff_invite" || seen.has(invite.toEmail)) continue;
        seen.add(invite.toEmail);
        rows.push({
          userId: null,
          fullName: String(invite.payload.fullName),
          role: "receptionist",
          email: invite.toEmail,
          status: expiredInvite(invite.createdAt, a.now) ? "Expired" : "Invited",
          invitedAt: invite.createdAt,
        });
      }
      return rows;
    },
    async invite(gymId, input) {
      const a = await owner(gymId);
      const { email, fullName } = rt.parse(deskInviteSchema, input);
      if (rt.data().users.some((u) => u.email === email)) fail("DUPLICATE_EMAIL");
      const token = linkToken(rt.randomBytes);
      addToOutbox(rt.storage, {
        id: rt.newId(),
        gymId,
        toEmail: email,
        template: "staff_invite",
        now: a.now,
        payload: { token, fullName, link: "/auth/accept-invite?token=" + token, demoNotice: "Demo only. No email was sent." },
      });
    },
    async setReceptionAccess(gymId, user, active, reason) {
      const a = await owner(gymId);
      const id = rt.parse(userIdSchema, user);
      const note = rt.parse(reasonSchema(), reason);
      if (id === a.user.id || typeof active !== "boolean") fail("FORBIDDEN");
      rt.write((d) => {
        rt.sameGym(d, gymId);
        const role = d.staff.find((s) => s.userId === id && s.role === "receptionist");
        const account = d.users.find((u) => u.id === id);
        if (!role || !account) fail("NOT_FOUND");
        if (role.isActive === active) fail("VALIDATION");
        role.isActive = active;
        (account.accountEvents ??= []).push({
          at: a.now,
          action: active ? "Reception access restored" : "Reception access removed",
          actor: a.user.id,
          reason: note,
        });
      });
    },
  };
}
