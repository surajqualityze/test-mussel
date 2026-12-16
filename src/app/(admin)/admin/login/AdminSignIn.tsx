"use client";

import { useId } from "react";
import Link from "next/link";
import { QrCode, UserRound, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { safeNext } from "@/features/auth/access";
import { usePortalSignIn, type SignInProblem } from "@/features/auth/use-portal-sign-in";
import { DemoBadge } from "@/features/demo/components/DemoBadge";
import { cn } from "@/lib/utils";
import { personas } from "@/services/fixtures/people";
import { adminTitleFor } from "../_components/nav";

const owner = personas.find((p) => p.key === "owner")!;
const desk = personas.find((p) => p.key === "receptionist")!;
const firstName = (fullName: string) => fullName.split(" ")[0];

/**
 * Figma 267:25732: the demo accounts and where each lands. Choosing one fills its email. The
 * Figma frame squeezes these buttons to ~22 px (a fixed 43 px row); they keep a 31 px target.
 */
const demoRoles: { label: string; email: string; icon: LucideIcon }[] = [
  { label: `Owner · ${firstName(owner.fullName)} → Overview`, email: owner.email, icon: UserRound },
  { label: `Receptionist · ${firstName(desk.fullName)} → Scanner`, email: desk.email, icon: QrCode },
];

/**
 * Admin sign-in, Figma 200:7724 (1440 × 900): navy brand panel (560 px) and the form card (400 px)
 * on the pale canvas. Below 1024 px the panel becomes a slim brand bar above the card (Figma has
 * no tablet or phone frame; C-83). Staff tokens: `data-surface="staff"` (DESIGN-TOKENS §4).
 */
export function AdminSignIn() {
  const { form, onSubmit, problem, session, signedIn, next } = usePortalSignIn("admin");
  const { errors, isSubmitting } = form.formState;
  const returnTo = next ? safeNext(next) : null;
  const section = returnTo?.startsWith("/admin") ? adminTitleFor(returnTo.split(/[?#]/)[0]!) : null;

  return (
    <div data-surface="staff" className="flex min-h-dvh flex-col lg:flex-row">
      <aside className="flex shrink-0 flex-col justify-between bg-bg-inverse px-6 py-5 lg:w-[clamp(400px,39vw,560px)] lg:p-14">
        <div className="flex items-center justify-between gap-4">
          <p className="flex items-center gap-2">
            {/* The Figma dot is bound to admin/fg, the panel's own colour (FQ-01). */}
            <span aria-hidden className="size-2.5 rounded-full bg-bg-inverse" />
            <span className="text-adm-brand text-fg-inverse">musclehub</span>
            <span className="rounded-[6px] border border-border-inverse px-2 py-0.5 text-adm-label text-fg-inverse-tag">Admin</span>
          </p>
          {/* AC-FDS-03: the "Demo data" pill, kept out of the card's Figma layout. */}
          <DemoBadge />
        </div>
        <div className="hidden max-w-[440px] flex-col gap-3 lg:flex">
          <p className="text-adm-display text-fg-inverse">Run the front desk, members and payments from one place.</p>
          <p className="text-adm-body text-fg-inverse-muted">For gym owners and staff. Accounts are created by the gym owner.</p>
        </div>
      </aside>

      <main className="flex flex-1 items-center justify-center bg-bg px-4 py-10 sm:px-6">
        <form
          noValidate
          onSubmit={onSubmit}
          className="flex w-full max-w-[400px] flex-col gap-5 rounded-[20px] border border-border bg-surface-raised p-6 shadow-md sm:p-8"
        >
          {section && !problem && <Notice tone="info">Sign in to continue to {section}. You’ll return there afterwards.</Notice>}
          {session.status === "error" && (
            <Notice tone="danger">
              Sign-in couldn’t finish loading. Check your connection, then try again.{" "}
              <Button type="button" size="sm" variant="secondary" onClick={session.retry} className="mt-2">
                Try again
              </Button>
            </Notice>
          )}
          {problem && <ProblemNotice problem={problem} />}
          <div className="flex flex-col gap-1.5">
            <h1 className="text-adm-title text-fg">Sign in</h1>
            <p className="text-adm-body text-fg-muted">Use your staff email and password.</p>
          </div>
          {signedIn && (
            <p role="status" className="text-adm-body text-fg-muted">
              Signed in as {signedIn.fullName ?? signedIn.email}. Taking you to the right place…
            </p>
          )}
          <StaffField label="Email" type="email" autoComplete="email" inputMode="email" error={errors.email?.message} {...form.register("email")} />
          <StaffField label="Password" type="password" autoComplete="current-password" error={errors.password?.message} {...form.register("password")} />
          <Link href="/forgot-password" className="self-start rounded-[10px] py-2.5 text-adm-body font-medium text-accent-text hover:underline">
            Forgot password?
          </Link>
          <button
            type="submit"
            disabled={isSubmitting || signedIn !== null}
            aria-busy={isSubmitting || undefined}
            className="w-full cursor-pointer rounded-[10px] bg-accent px-4 py-2.5 pointer-coarse:min-h-11 text-adm-body font-medium text-accent-fg shadow-xs transition-colors outline-offset-2 hover:bg-accent-hover focus-visible:outline-[3px] focus-visible:outline-ring active:bg-accent-pressed disabled:cursor-wait"
          >
            {isSubmitting ? "Signing in…" : "Sign in"}
          </button>
          <div className="flex flex-col gap-2.5 rounded-[20px] border border-border bg-surface-glass p-4">
            <p className="text-adm-label text-fg-muted">Demo: each role lands on its own start page</p>
            {demoRoles.map(({ label, email, icon: Icon }) => (
              <button
                key={email}
                type="button"
                onClick={() => {
                  form.setValue("email", email, { shouldValidate: false });
                  form.setFocus("password");
                }}
                aria-label={`${label}: use this account`}
                className="inline-flex cursor-pointer items-center gap-2 self-start rounded-[10px] border border-border-strong bg-surface px-3 py-1 text-adm-body font-medium pointer-coarse:min-h-11 text-fg shadow-sm outline-offset-2 hover:bg-bg-subtle focus-visible:outline-[3px] focus-visible:outline-ring"
              >
                <Icon aria-hidden size={20} strokeWidth={1.75} absoluteStrokeWidth />
                {label}
              </button>
            ))}
            <p className="text-adm-note text-fg-subtle">In the product the account decides the start page; there is no role picker.</p>
          </div>
          <p className="text-adm-note text-fg-subtle">Demo data · no real accounts. Single sign-on is not part of Phase 1.</p>
        </form>
      </main>
    </div>
  );
}

function StaffField({ label, error, ...input }: React.ComponentProps<"input"> & { label: string; error?: string | undefined }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-adm-label text-fg">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className="w-full rounded-[10px] border border-border-input bg-surface px-3 py-[11px] text-adm-body text-fg outline-none pointer-coarse:min-h-11 pointer-coarse:text-[16px] transition-[border-color,box-shadow] placeholder:text-fg-subtle focus:border-accent focus:ring-[3px] focus:ring-ring aria-invalid:border-danger"
        {...input}
      />
      {error && (
        <p id={`${id}-error`} className="text-adm-note text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

function Notice({ tone, children }: { tone: "info" | "danger" | "warning"; children: React.ReactNode }) {
  return (
    <div
      role={tone === "info" ? "status" : "alert"}
      className={cn(
        "rounded-[10px] px-3.5 py-3 text-adm-body",
        tone === "info" ? "bg-info-bg text-info" : tone === "danger" ? "bg-danger-bg text-danger" : "bg-warning-bg text-warning",
      )}
    >
      {children}
    </div>
  );
}

function ProblemNotice({ problem }: { problem: SignInProblem }) {
  return (
    <Notice tone={problem.tone}>
      {problem.text}
      {problem.tone === "warning" && (
        <>
          {" "}
          <Link href={problem.href} className="font-medium underline underline-offset-2">
            {problem.linkLabel}
          </Link>
        </>
      )}
    </Notice>
  );
}
