"use client";

import { useState } from "react";
import type { Gate } from "@/features/auth/components/SessionGate";
import type { TrainerView } from "@/services/contracts/trainer";
import { photoOf } from "./portal";
import { Avatar, Btn, Card, Checklist, Pill, Title } from "./ui/base";
import { Sheet } from "./ui/overlay";

const states = {
  pending_approval: {
    pill: "Pending approval", tone: "warning", icon: "clock", light: "Pending", bold: "approval",
    text: "Your account is set up. The gym owner reviews new trainer profiles before you can take clients or bookings.",
    items: [{ state: "yes", text: "Edit your profile, photo and specialisations" }, { state: "yes", text: "Preview how members will see you" }, { state: "no", text: "Clients, bookings and packages appear after approval" }, { state: "no", text: "You are not listed to members yet" }],
  },
  suspended: {
    pill: "Account suspended", tone: "danger", icon: "lock", light: "Account", bold: "suspended",
    text: "The gym owner has paused your trainer account. Your clients’ bookings are held for the owner to review and reassign.",
    items: [{ state: "no", text: "No access to clients, schedule or bookings" }, { state: "no", text: "QR attendance is disabled" }, { state: "yes", text: "Your past sessions and attendance are kept" }, { state: "yes", text: "Contact the gym owner to resolve this" }],
  },
  inactive: {
    pill: "Account inactive", tone: "neutral", icon: "info", light: "Account", bold: "inactive",
    text: "You are no longer an active trainer at MuscleHub. Your clients have been reassigned by the owner.",
    items: [{ state: "no", text: "You can’t sign in to client or booking data" }, { state: "yes", text: "Your completed-session history stays on record" }, { state: "yes", text: "The owner can reactivate the account" }],
  },
} as const;

/** What a trainer sees when the owner hasn't approved, or has paused or closed, the account (Figma 311:38696…38846). */
export function AccountState({ gate, view }: { gate: Gate; view: TrainerView }) {
  const [contact, setContact] = useState(false);
  if (view.status === "active" || view.status === "setup_incomplete") return null;
  const s = states[view.status];
  const signOut = () => void gate.signOut();
  return (
    <Card tone="strong" className="flex flex-col gap-3 rounded-[32px] p-6 pt-5">
      <div className="flex items-center gap-3">
        <Avatar name={view.name} photo={photoOf(view)} size={48} />
        <p><span className="block text-glass-body font-medium">{view.name}</span><span className="text-glass-caption text-fg-muted">@{view.profile.username} · {view.gym}</span></p>
      </div>
      <Pill tone={s.tone} icon={s.icon}>{s.pill}</Pill>
      <Title light={s.light} bold={s.bold} className="px-0" />
      <p className="text-glass-lead text-fg-muted">{s.text}</p>
      <Checklist items={s.items} />
      {view.status === "pending_approval" && <Btn href="/trainer/profile/edit">Edit my profile</Btn>}
      {view.status === "suspended" && <Btn onClick={() => setContact(true)}>Contact gym</Btn>}
      <Btn look={view.status === "inactive" ? "white" : "ghost"} onClick={signOut}>Sign out</Btn>
      {contact && (
        <Sheet center title="Contact the gym" onClose={() => setContact(false)}>
          <p className="text-glass-lead text-fg-muted">Speak to the gym owner at the MuscleHub front desk. The gym hasn’t added a phone number or email to the portal yet.</p>
          <Btn onClick={() => setContact(false)}>Close</Btn>
        </Sheet>
      )}
    </Card>
  );
}
