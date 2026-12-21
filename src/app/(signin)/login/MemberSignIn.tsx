"use client";

import Image from "next/image";
import Link from "next/link";
import { MemberAuthBackdrop } from "@/features/auth/components/MemberAuthBackdrop";
import { Button } from "@/components/ui/button";
import { GlassField, GlassNote, GlassSubmit } from "@/features/auth/components/glass";
import { usePortalSignIn } from "@/features/auth/use-portal-sign-in";
import { DemoBadge } from "@/features/demo/components/DemoBadge";
import { plusJakarta } from "@/lib/fonts/member-jakarta";
import { cn } from "@/lib/utils";

/**
 * Member sign-in, Figma "Auth / Sign in" 22:408 (393 × 852): the kick photo with two masks, the
 * MH mark, and a raised glass sheet anchored to the bottom. From 768 px the photo fills the
 * screen and the sheet becomes a centred floating card (no tablet frame in Figma; C-83).
 */
export function MemberSignIn({ photo }: { photo: string }) {
  const { form, onSubmit, problem, session, signedIn } = usePortalSignIn("member");
  const { errors, isSubmitting } = form.formState;

  const attempts = problem?.tone === "danger" ? problem.attemptsLeft : undefined;
  const invalid = attempts !== undefined;
  const hint = !invalid ? undefined : attempts === 0 ? "Sign-in paused. Try again in a few minutes." :
    `${attempts} ${attempts === 1 ? "attempt" : "attempts"} left before a short lock.`;

  return (
    <div data-surface="glass" className={cn(plusJakarta.variable, "relative isolate min-h-dvh overflow-x-clip font-glass")}>
      {invalid ? <MemberAuthBackdrop photo={photo} /> : <div aria-hidden className="absolute inset-x-0 top-0 -z-10 aspect-[393/600] md:fixed md:inset-0 md:aspect-auto">
        <Image src={photo} alt="" fill priority sizes="100vw" className="object-cover md:object-[50%_22%]" />
        <div className="absolute inset-x-0 top-0 h-[140px] bg-linear-to-b from-bg/85 to-bg/0 opacity-70" />
        <div className="absolute inset-0 bg-linear-to-b from-bg/0 via-bg/35 via-55% to-bg md:via-bg/20 md:to-bg/80" />
      </div>}

      <main className="flex min-h-dvh flex-col px-0 md:items-center md:justify-center md:px-10 md:py-24">
        <div className={cn("flex items-start justify-between gap-4 md:absolute md:inset-x-10 md:top-10 md:p-0", invalid ? "px-4 pt-[min(120px,14dvh)]" : "px-6 pt-[70px]")}>
          {/* Figma 22:412: a logotype, so WCAG 1.4.3 doesn't apply to its #0A0A0A on 13% white. */}
          <p
            role="img"
            aria-label="MuscleHub"
            data-logotype
            className="flex size-14 items-center justify-center rounded-[18px] border border-border bg-surface text-glass-mark text-accent-fg backdrop-blur-[12px]"
          >
            <span aria-hidden>MH</span>
          </p>
          {/* AC-FDS-03: the "Demo data" pill on every demo page; top-right keeps the sheet where Figma puts it. */}
          <DemoBadge />
        </div>
        {!invalid && <div aria-hidden className="min-h-6 flex-1 md:hidden" />}

        <form
          noValidate
          onSubmit={onSubmit}
          className={invalid ? "relative flex w-full flex-col gap-5 px-4 pt-5 pb-10 md:max-w-[420px]" : "relative flex w-full flex-col gap-[18px] overflow-clip rounded-t-[32px] border border-border-strong px-6 pt-7 pb-11 shadow-glass-strong md:max-w-[420px] md:rounded-[32px] md:pb-9"}
        >
          {!invalid && <div aria-hidden className="absolute inset-0 -z-10 bg-surface-raised backdrop-blur-[24px]" />}
          <div className="flex flex-col gap-2">
            <h1 className="text-glass-title text-fg">
              Welcome <span className="font-semibold">back</span>
            </h1>
            <p className="text-glass-body text-fg-muted">Sign in to see your plan, progress and membership.</p>
          </div>

          {session.status === "error" && (
            // The demo runtime didn't download (C-63). Signing in also tries again.
            <GlassNote look="member" problem={{ tone: "danger", text: "Sign-in couldn’t finish loading. Check your connection, then try again." }}>
              {" "}
              <Button type="button" size="sm" variant="secondary" onClick={session.retry} className="mt-2">
                Try again
              </Button>
            </GlassNote>
          )}
          {problem && <GlassNote look="member" problem={problem} />}
          {signedIn && (
            <p role="status" className="text-glass-body text-fg-muted">
              Signed in as {signedIn.fullName ?? signedIn.email}. Taking you to the right place…
            </p>
          )}

          <div className="flex flex-col gap-3.5">
            <GlassField label="Email" type="email" autoComplete="email" inputMode="email" error={errors.email?.message} {...form.register("email")} />
            <GlassField label="Password" type="password" autoComplete="current-password" error={errors.password?.message ?? hint} {...form.register("password")} />
            <Link href="/forgot-password" className="-my-3 inline-flex min-h-11 items-center self-end rounded-xs text-glass-label text-accent-text hover:underline">
              Forgot password?
            </Link>
          </div>
          <GlassSubmit size="member" busy={isSubmitting || signedIn !== null}>
            {isSubmitting ? "Signing in…" : "Sign in"}
          </GlassSubmit>
          {!invalid && <p className="text-center text-glass-body-sm text-fg-muted">New member? Your gym gives you your email and a temporary password.</p>}
        </form>
        <div aria-hidden className="h-[30px] shrink-0 md:hidden" />
      </main>
    </div>
  );
}
