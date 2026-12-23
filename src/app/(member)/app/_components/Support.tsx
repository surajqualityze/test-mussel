"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useGate } from "@/features/auth/components/SessionGate";
import { GlassField, GlassSubmit } from "@/features/auth/components/glass";
import { updateAccount, useSettings } from "@/features/member/data";
import type { GymId } from "@/types/primitives";
import { AccountIcon, roundButton } from "./AccountUI";

const help = [
  ["help", "Help Center", "Guides for membership, check-in and workouts", "/app/help/guides"],
  ["faq", "Frequently asked questions", "Quick answers to common questions", "/app/help/faqs"],
  ["contact", "Contact support", "Send a message to the MuscleHub team", "/app/help/contact"],
  ["problem", "Report a problem", "Something not working? Tell us", "/app/help/report"],
  ["feedback", "Send feedback", "Share an idea", "/app/help/feedback"],
  ["safety", "Safety guidelines", "Train safely in the gym", "/app/help/safety"],
  ["legal", "Legal & information", "Policies and About MuscleHub", "/app/help/legal"],
] as const;
const legal = [
  ["legal","Privacy Policy","How your information is used","/privacy"],
  ["legal","Terms & Conditions","Rules for using MuscleHub","/terms"],
  ["faq","About MuscleHub","What the app does","/about"],
] as const;

const texts = {
  help: ["Help & support", "Find answers, tell us about a problem or share an idea."],
  legal: ["Legal & information", "Policies are drafts and will be reviewed by qualified legal counsel before launch."],
  password: ["Change password","Demo only. The new password is checked and discarded. Keep using your demo credentials."],
  report: ["Report a problem","Tell us what happened. Include what you were doing when it went wrong."],
  contact: ["Contact support","Send a message to the MuscleHub team."],
  feedback: ["Send feedback","What’s working well, and what could be better?"],
  guides: ["Help Center","Guides for membership, check-in and workouts"],
  faqs: ["Frequently asked questions","Quick answers to common questions"],
  safety: ["Safety guidelines","Train safely in the gym"],
  delete: ["Delete your account?","This planned feature is available for demo review only. No data will be deleted and no request will leave this browser."],
} as const;
export type Topic = keyof typeof texts;

export function Support({ topic }: { topic: Topic }) {
  const session = useGate()?.session;
  return session ? <Content topic={topic} gymId={session.gymId} /> : null;
}

function Content({ topic, gymId }: { topic: Topic; gymId: GymId }) {
  const [title,text] = texts[topic];
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const account = topic === "password" || topic === "delete";
  const back = account ? "/app/settings" : topic === "help" ? "/app/profile" : "/app/help";
  const settings = useSettings(gymId);
  const deleting = topic === "delete";
  const feedback = topic === "feedback";
  // The published demo accounts keep their password (C-53 D2); an account with its own really changes it.
  const own = topic === "password" && settings.status === "ready" && settings.data.ownPassword;
  const detail = topic === "password" && settings.status === "loading" ? "" : own ? "Demo only. Your new password works in this browser, from your next sign-in." : text;
  const success = sent || (deleting && settings.status === "ready" && settings.data.requested);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const data = new FormData(e.currentTarget);
    const field = (name: string) => String(data.get(name) ?? "");
    setError("");
    setBusy(true);
    try {
      const category = field("category");
      const message = field("message").trim();
      const password = field("password");
      const confirmPassword = field("confirm");
      const current = field("current");
      if (topic === "password" && confirmPassword !== password) return setError("Passwords don’t match.");
      if (topic === "password" && current === password) return setError("Choose a different password.");
      const file = data.get("screenshot");
      let attachment: string | null = null;
      if (file instanceof File && file.size) {
        if (file.size > 500000 || !["image/png","image/jpeg","image/webp"].includes(file.type)) return setError("Choose a JPEG, PNG or WebP file under 500 KB.");
        attachment = await new Promise<string>((resolve,reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
      }
      const result = await updateAccount(gymId, deleting ? {type:"delete"} :
        topic === "password" ? { type:"password", current, password, confirmPassword } :
        feedback ? { type:"feedback", category, message, rating:Number(field("rating")) } :
        { type:"report", category, message, attachment });
      if (!result.ok) return setError(result.code === "INVALID_CREDENTIALS" ? "Check your current password." : Object.values(result.fieldErrors ?? {})[0] ?? result.message);
      setSent(true);
    } catch {
      setError("Couldn’t save this request. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (success || deleting) return <section className="flex flex-col items-center gap-5 pt-[min(148px,17dvh)] text-center">
    <span className="grid size-[88px] place-items-center rounded-full bg-warning-bg"><Image alt="" width={36} height={36} src={success ? "/images/member/support/check.svg" : "/images/member/support/delete.svg"} /></span>
    <h1 className="text-glass-title">{success ? deleting ? "Deletion requested" : feedback ? "Thanks for the feedback" : topic === "password" ? own ? "Password updated" : "Password checked" : "Thanks, we’ve got it" : title}</h1>
    <p className="text-glass-body text-fg-muted">{success ? account && !deleting ? detail : "Saved in this demo only. Nothing was sent outside your browser." : detail}</p>
    {error && <p role="alert">{error}</p>}
    {success ? <Link href={back} className="flex h-[52px] w-full items-center justify-between rounded-full bg-accent ps-6 pe-1 text-glass-label text-accent-fg">
      {account ? "Back to settings" : "Done"}<span className="grid size-11 place-items-center rounded-full bg-accent-fg"><Image src="/images/member/auth/arrow.svg" width={20} height={20} alt="" /></span>
    </Link> : <form onSubmit={submit} className="w-full"><button disabled={busy || settings.status !== "ready"} className="min-h-14 w-full text-glass-label text-danger-text">Request deletion</button><Link className="grid min-h-14 place-items-center text-glass-label" href={back}>Cancel</Link></form>}
  </section>;

  return <>
    <Link aria-label="Back" href={back} className={roundButton}><AccountIcon name="back" /></Link>
    <header className="space-y-2"><h1 className="text-glass-title">{title}</h1><p className="text-glass-body text-fg-muted">{detail}</p></header>
    {(topic === "help" || topic === "legal") ? (topic === "help" ? help : legal).map(([icon,label,caption,href]) =>
      <Link key={label} href={href} className="flex min-h-[66px] items-center gap-3 rounded-[20px] border border-border bg-surface px-3 py-2.5 backdrop-blur-[12px]">
        <span className={roundButton}><Image alt="" src={"/images/member/support/"+icon+".svg"} width={20} height={20} /></span>
        <span className="min-w-0 flex-1 text-glass-label">{label}<span className="mt-1 block text-glass-caption text-fg-muted">{caption}</span></span>
        <Image alt="" src="/images/member/support/next.svg" width={18} height={18} />
      </Link>) :
      topic === "faqs" || topic === "guides" || topic === "safety" ? <Articles topic={topic} /> :
      <form className="flex flex-col gap-6" onSubmit={submit}>
        {topic === "password" ? <>
          <GlassField label="Current password" name="current" type="password" autoComplete="current-password" required />
          <GlassField label="New password" name="password" type="password" autoComplete="new-password" minLength={10} maxLength={72} required />
          <GlassField label="Confirm new password" name="confirm" type="password" autoComplete="new-password" required />
        </> : <>
          <label className="space-y-2 text-glass-label">Category
            <select name="category" defaultValue={feedback ? "Workouts" : "QR check-in"} className="mt-2 block h-[54px] w-full rounded-[16px] border border-border-strong bg-surface-raised px-4 text-glass-body">
              {["QR check-in","Workouts","Membership","Account","Other"].map((v) => <option className="bg-bg" key={v}>{v}</option>)}
            </select>
          </label>
          <label className="text-glass-label">{feedback ? "Your feedback" : topic === "contact" ? "Message" : "What happened?"}
            <textarea name="message" required maxLength={2000} rows={1} className="mt-2 block min-h-[54px] w-full rounded-[16px] border border-border-strong bg-surface-raised p-4 text-glass-body" />
          </label>
          {feedback ? <fieldset><legend className="mb-4 text-glass-body">How satisfied are you with MuscleHub?</legend><div className="flex gap-2">
            {[1,2,3,4,5].map((n) => <label key={n} className="grid h-11 flex-1 cursor-pointer place-items-center rounded-full border border-border bg-surface has-checked:bg-accent has-checked:text-accent-fg has-focus-visible:outline"><input type="radio" name="rating" value={n} required className="sr-only" />{n}</label>)}
          </div></fieldset> : topic === "report" && <label className="flex min-h-[66px] items-center gap-3 rounded-[20px] border border-border bg-surface px-3 py-2.5">
            <span className={roundButton}><Image src="/images/member/support/camera.svg" alt="" width={20} height={20} /></span>
            <span className="min-w-0 text-glass-label">Add a screenshot<input type="file" name="screenshot" accept="image/jpeg,image/png,image/webp" className="mt-1 block w-full text-glass-caption" /></span>
          </label>}
          <p className="text-glass-caption text-fg-muted">Demo only. Use fictional details. Nothing is sent.</p>
        </>}
        {error && <p role="alert" className="text-glass-body-sm text-danger-text">{error}</p>}
        <GlassSubmit busy={busy} size="member">{topic === "password" ? "Update password" : feedback ? "Send feedback" : topic === "contact" ? "Send message" : "Send report"}</GlassSubmit>
      </form>}
  </>;
}

function Articles({ topic }: { topic: "faqs" | "guides" | "safety" }) {
  const articles = topic === "safety" ? [
    ["Before you train","Ask a trainer for a demonstration before using unfamiliar equipment."],
    ["Hygiene","Wipe down equipment after use and return it to the rack."],
    ["In an emergency","Alert gym staff and follow the posted emergency procedures."],
  ] : [
    ["How do I get a MuscleHub account?","Your gym creates your account and gives you a temporary password. Choose your own password the first time you sign in."],
    ["How does QR check-in work?","Open the QR pass in the dock and show it at reception."],
    ["How do I change my membership?","Contact your gym’s front desk. Staff manage plans, payments and renewals."],
    ["Where can I find my plan?","Open the drawer and choose Workouts to see your assigned days and exercise details."],
  ];
  return <div className="space-y-3">{articles.map(([q,a]) => <details key={q} className="rounded-[20px] border border-border bg-surface p-4"><summary className="cursor-pointer text-glass-label">{q}</summary><p className="mt-3 text-glass-body text-fg-muted">{a}</p></details>)}</div>;
}
