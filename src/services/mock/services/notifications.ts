import { formatPaise } from "@/lib/money";
import { pageRequestSchema } from "@/services/contracts/common";
import { markReadSchema, type NotificationsService } from "@/services/contracts/notifications";
import type { Notification } from "@/types/domain/communications";
import type { IsoInstant, NotificationId } from "@/types/primitives";
import { gymDate } from "../rules/calendar";
import { fail } from "../rules/fail";
import type { Actor, Runtime } from "../runtime/context";
import { paginate } from "../runtime/mappers";

// The mock derives each alert from a member's own visit, workout or payment.
export function createMemberNotifications(rt: Runtime): Pick<NotificationsService, "myNotifications" | "markRead"> {
  function alerts(a: Actor) {
    const { memberId, userId, gymId } = a.session;
    if (!memberId || a.user.onboarding === "password") fail("FORBIDDEN");
    const rows: Notification[] = [];
    function add(id: string, createdAt: IsoInstant, kind: string, title: string, body: string, link: string) {
      if (Date.parse(createdAt) > Date.parse(a.now)) return;
      rows.push({ id: id as NotificationId, gymId, recipientUserId: userId, kind, title, body, link, createdAt,
        data: { day: gymDate(createdAt) }, readAt: a.user.notificationReads?.[id] ?? null });
    }
    const d = rt.data();
    for (const s of d.sessions) {
      if (s.memberId !== memberId || s.status === "voided") continue;
      if (s.status === "auto_closed" && s.checkOutAt) add(s.id,s.checkOutAt,"clock","Checked out at closing","You were checked out automatically.","/app/attendance");
      else add(s.id,s.checkInAt,"attendance","Checked in","Your visit was recorded.","/app/attendance");
    }
    for (const p of d.payments) {
      if (p.memberId === memberId && p.kind === "payment" && !p.reversedByPaymentId) add(p.id,p.createdAt,"card","Payment received",formatPaise(p.amount)+" · receipt "+p.receiptNumber,"/app/membership");
    }
    for (const w of d.workoutSessions) {
      if (w.memberId === memberId && w.status === "completed" && w.completedAt) add(w.id,w.completedAt,"trophy","Workout complete","View your workout history.","/app/history");
    }
    return rows.sort((l,r) => Date.parse(r.createdAt)-Date.parse(l.createdAt));
  }
  return {
    async myNotifications(gymId,page) {
      await rt.enter();
      return paginate(alerts(rt.actor(gymId)),rt.parse(pageRequestSchema,page));
    },
    async markRead(gymId,input) {
      await rt.enter();
      const a = rt.actor(gymId);
      const { notificationIds } = rt.parse(markReadSchema,input);
      const allowed = new Set(alerts(a).map((n) => n.id));
      if (notificationIds.some((id) => !allowed.has(id))) fail("NOT_FOUND");
      rt.write((d) => {
        const user = d.users.find((u) => u.id === a.user.id);
        if (!user) fail("UNAUTHENTICATED");
        const read = user.notificationReads ??= {};
        for (const id of notificationIds) read[id] ??= a.now;
      });
    },
  };
}
