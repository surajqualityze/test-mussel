"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { coachingAction, useMine } from "@/features/admin-coaching/data";
import { acceptInvite, inspectInvite, signOut, useSession } from "@/features/auth/data";
import type { InvitePreview } from "@/services/contracts/auth";
import type { Session } from "@/types/domain/identity";
import { Details, Pill, Saved, time } from "../(shell)/desk";
import { Actions, displayDate, Field, panel, primary, secondary } from "../(shell)/members/controls";

const problems: Record<Exclude<InvitePreview["status"], "valid">, [string, string]> = {
  expired: ["This link has expired", "Invitations work for 24 hours. Ask the gym owner for a new link."],
  used: ["This link was already used", "Your account exists. Sign in with your email and the password you chose."],
  replaced: ["A newer invitation was sent", "Use the link in the latest email. Earlier links stop working."],
  revoked: ["This invitation is no longer valid", "Contact the gym owner if you think this is a mistake."],
  invalid: ["This link is incomplete or wrong", "Open the link from the email again, or ask the gym owner for a new one."],
};

function Frame({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-bg px-4 py-10 text-adm-body text-fg">
      <section className={panel + " w-full max-w-md"} aria-labelledby="invite-title">
        <header className="space-y-1.5"><p className="text-xs font-medium text-fg-muted">MuscleHub · Trainer</p><h1 id="invite-title" className="text-adm-display">{title}</h1>{text && <p className="text-fg-muted">{text}</p>}</header>
        {children}
      </section>
    </main>
  );
}

/**
 * First access for a trainer: password, then the username once, then the owner's approval.
 * shortcut: hosted under /admin because the Trainer Portal's own set-up lives on another branch; remove this page when /trainer/invite lands.
 */
export function TrainerInvite() {
  // Kept in memory only: the effect below takes the token out of the address bar.
  const [token] = useState(useSearchParams().get("token") ?? "");
  const session = useSession();
  const [invite, set] = useState<InvitePreview>();
  const [failure, fail] = useState("");
  const [joined, join] = useState(false);
  useEffect(() => {
    if (!token) return;
    window.history.replaceState(null, "", "/admin/trainer-invite");
    void inspectInvite(token).then((res) => (res.ok ? set(res.data) : fail(res.message)));
  }, [token]);
  if (failure) return <Frame title="We couldn’t check this link" text={failure}><button className={primary} onClick={() => window.location.reload()}>Try again</button></Frame>;
  if ((!token || joined) && session.status === "ready" && session.session?.staffRoles.includes("trainer")) return <Setup session={session.session} />;
  if (session.status === "loading" || (token && !invite) || joined) return <Frame title="Checking your invitation…" />;
  const status = invite?.status ?? "invalid";
  if (invite?.status !== "valid") {
    const [title, text] = problems[status as keyof typeof problems];
    return <Frame title={title} text={text}>{status === "used" && <Link className={primary} href="/trainer/login">Sign in</Link>}</Frame>;
  }
  return <Password invite={invite} token={token} done={() => join(true)} />;
}

function Password({ invite, token, done }: { invite: Extract<InvitePreview, { status: "valid" }>; token: string; done: () => void }) {
  const [busy, wait] = useState(false);
  const [error, report] = useState("");
  const [fields, mark] = useState<Record<string, string>>({});
  async function accept(data: FormData) {
    wait(true);
    const res = await acceptInvite({ token, password: String(data.get("password")), confirmPassword: String(data.get("confirm")) });
    wait(false);
    if (res.ok) return done();
    mark(res.fieldErrors ?? {});
    report(res.code === "INVITE_EXPIRED" ? "This link stopped working while the page was open. Open the latest invitation, or sign in if you already set a password." : res.fieldErrors?.password || res.fieldErrors?.confirmPassword ? "" : res.message);
  }
  return (
    <Frame title={"Welcome, " + invite.fullName.split(" ")[0]} text={invite.gym + " invited you as a trainer. Choose a password to create your account."}>
      <Details values={{ Email: invite.email, "Link works until": displayDate(invite.expiresAt) + ", " + time(invite.expiresAt) }} />
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void accept(new FormData(e.currentTarget)); }}>
        <input type="hidden" name="username" autoComplete="username" value={invite.email} readOnly />
        <Field title="Password" name="password" type="password" required minLength={10} maxLength={72} autoComplete="new-password" hint="10 to 72 characters" error={fields.password} />
        <Field title="Confirm password" name="confirm" type="password" required autoComplete="new-password" error={fields.confirmPassword} />
        <Actions error={error} busy={busy}><button className={primary} disabled={busy}>{busy ? "Saving…" : "Set password"}</button></Actions>
      </form>
    </Frame>
  );
}

const waiting = {
  invited: "",
  setup_incomplete: "",
  pending_approval: "The gym owner reviews your account next. You can sign in at any time to see where it stands.",
  active: "Your account is approved.",
  suspended: "Your account is paused. Contact the gym owner.",
  inactive: "Your account is closed. Contact the gym owner if this is a mistake.",
};

function Setup({ session }: { session: Session }) {
  const mine = useMine({ session });
  const [busy, wait] = useState(false);
  const [error, report] = useState("");
  if (mine.status !== "ready") return <Frame title={mine.status === "error" ? "Your account didn’t load" : "Opening your account…"} text={mine.status === "error" ? mine.failure.message : undefined} />;
  const { status, username, fullName } = mine.data;
  async function confirm(data: FormData) {
    wait(true);
    const res = await coachingAction((api) => api.finishSetup(session.gymId, String(data.get("username"))));
    wait(false);
    report(res.ok ? "" : res.fieldErrors?.username ?? Object.values(res.fieldErrors ?? {})[0] ?? res.message);
  }
  if (status === "setup_incomplete")
    return (
      <Frame title="Choose your username" text="Members find you by this. The gym suggested one; keep it or change it now.">
        <Saved text="Password saved. You’re signed in." />
        <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); void confirm(new FormData(e.currentTarget)); }}>
          <Field title="Username" name="username" required defaultValue={username} autoCapitalize="none" autoComplete="off" spellCheck={false} error={error} hint="3 to 30 letters, numbers, dots or underscores. After this, only the gym owner can change it." />
          <Actions busy={busy}><button className={primary} disabled={busy}>{busy ? "Saving…" : "Confirm and send for approval"}</button></Actions>
        </form>
      </Frame>
    );
  return (
    <Frame title={status === "pending_approval" ? "Account pending approval" : status === "active" ? "You’re approved" : "Account " + status} text={waiting[status]}>
      <Details values={{ Name: fullName, Username: "@" + username, Status: <Pill tone={status === "active" ? "success" : status === "pending_approval" ? "warning" : "danger"} dot>{status === "pending_approval" ? "Pending approval" : status[0]!.toUpperCase() + status.slice(1)}</Pill> }} />
      <div className="flex flex-wrap gap-2.5">
        {status === "active" && <Link className={primary} href="/trainer">Open the Trainer Portal</Link>}
        <button className={secondary} onClick={async () => { await signOut(); window.location.replace("/trainer/login"); }}>Sign out</button>
      </div>
    </Frame>
  );
}
