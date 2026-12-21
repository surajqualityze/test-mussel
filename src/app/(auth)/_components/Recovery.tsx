import Link from "next/link";
import Image from "next/image";

export function RecoveryHeader({ children, hint }: { children: React.ReactNode; hint: string }) {
  return <header>
    <Link className="mb-6 grid size-11 place-items-center rounded-full border border-border bg-surface backdrop-blur-[12px]" href="/login" aria-label="Back to sign in">
      <Image alt="" width={20} height={20} src="/images/member/account/back.svg" />
    </Link>
    <h1 className="text-glass-title">{children}</h1>
    <p className="mt-2 text-glass-body text-fg-muted">{hint}</p>
  </header>;
}

const primary = "flex min-h-[52px] w-full items-center justify-between rounded-full bg-fg py-1 pr-1.5 pl-6 text-glass-label text-bg";
function Arrow() {
  return <span className="grid size-11 place-items-center rounded-full bg-accent-fg"><Image alt="" width={20} height={20} src="/images/member/auth/arrow.svg" /></span>;
}

export function SubmitRecovery({ busy, children }: { busy: boolean; children: React.ReactNode }) {
  return <button type="submit" disabled={busy} className={primary}>{children}<Arrow /></button>;
}

export function RecoveryResult({ children, sent = false }: { children: React.ReactNode; sent?: boolean }) {
  return <div className="flex flex-col items-center gap-5 pt-[min(17dvh,148px)] text-center">
    <span className={"grid size-[88px] place-items-center rounded-full " + (sent ? "border border-border bg-surface backdrop-blur-[16px]" : "bg-warning/10")}>
      <Image alt="" width={32} height={32} src={sent ? "/images/member/auth/reset-mail.svg" : "/images/member/auth/reset-check.svg"} />
    </span>
    <h1 className="text-glass-title">{sent ? <>Check your <strong className="font-semibold">email</strong></> : "Password updated"}</h1>
    <p role="status" className="text-fg-muted">{sent ? "If an account exists for that email, we've sent a link. It works once, for 1 hour." : "Your password is changed."}</p>
    <Link href="/login" className={sent ? "grid min-h-[52px] w-full place-items-center rounded-full border border-border bg-surface backdrop-blur-[12px]" : primary}>
      Back to sign in{!sent && <Arrow />}
    </Link>
    {children}
  </div>;
}
