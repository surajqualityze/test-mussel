"use client";

import Image from "next/image";
import Link from "next/link";
import { createContext, use, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MemberAuthBackdrop } from "@/features/auth/components/MemberAuthBackdrop";

const Photo = createContext("");

export function StatusPhoto({ value, children }: { value: string; children: React.ReactNode }) {
  return <Photo value={value}>{children}</Photo>;
}

const messages = {
  login: ["lock", "Sign in to continue", "This link opens part of your account. Sign in and we’ll take you straight there.", "Sign in"],
  expired: ["lock", "Your session has expired", "For security you were signed out. Sets you already logged are saved. Sign in again to continue where you left off.", "Sign in again"],
  forbidden: ["shield", "This isn’t available to your account", "You’re signed in, but this account can’t open this page. If you think it should, ask reception.", "Return home"],
  missing: ["search", "This page doesn’t exist", "The link may be out of date or the page may have moved.", "Go home"],
  failed: ["alert", "Something went wrong", "We hit a problem on our side. Your logged sets are safe. Please try again.", "Try again"],
  unavailable: ["clock", "Back shortly", "MuscleHub is temporarily unavailable, possibly for maintenance. Your pass and history are safe.", "Retry"],
} as const;

export function MemberStatus({ kind, retry, href }: { kind: keyof typeof messages; retry?: () => void; href?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [icon, title, message, label] = messages[kind];
  const action = "flex min-h-[52px] w-full items-center justify-between rounded-full bg-fg py-1 pr-1.5 pl-6 text-glass-label text-bg";
  const content = <>{pending ? "Retrying…" : label}<span className="grid size-11 place-items-center rounded-full bg-accent-fg"><Image alt="" src="/images/member/workout/arrow.svg" width={20} height={20} /></span></>;
  return <main data-surface="glass" className="relative isolate min-h-dvh bg-bg px-4 pt-[max(env(safe-area-inset-top),min(24.65dvh,210px))] pb-12 font-glass text-fg">
    <MemberAuthBackdrop photo={use(Photo)} />
    <div role="alert" className="mx-auto flex max-w-[361px] flex-col items-center gap-5 text-center text-glass-body">
      <div className="grid size-[88px] place-items-center rounded-full bg-warning/10">
        <Image alt="" src={"/images/member/system/" + icon + ".svg"} width={32} height={32} />
      </div>
      <h1 className="text-glass-title">{title}</h1>
      <p className="text-fg-muted">{message}</p>
      {retry ? <button disabled={pending} className={action} onClick={() => start(retry)}>{content}</button> :
        <Link className={action} href={href ?? "/app"}>{content}</Link>}
      {kind === "missing" && <button className="min-h-[52px]" onClick={() => window.history.length > 1 ? router.back() : router.replace("/app")}>Go back</button>}
      {kind === "forbidden" && <Link className="py-4" href="/app/help/contact">Contact front desk</Link>}
      {kind === "failed" && <>
        <Link href="/app" className="grid min-h-[52px] w-full place-items-center rounded-full border border-border bg-surface">Return home</Link>
        <Link href="/app/help/report" className="py-4">Report a problem</Link>
      </>}
    </div>
  </main>;
}
