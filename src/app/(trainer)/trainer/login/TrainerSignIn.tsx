"use client";

import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { GlassField, GlassNote, GlassSubmit } from "@/features/auth/components/glass";
import { usePortalSignIn } from "@/features/auth/use-portal-sign-in";
import { DemoBadge } from "@/features/demo/components/DemoBadge";

/**
 * Trainer sign-in, Figma "Trainer · Sign in" 311:38226 (393 × 852): the coaching photo under a
 * scrim, the MH mark with the "Trainer portal" chip, and a strong glass panel. The iOS status bar
 * and home indicator in the frame are device chrome, not page content. From 768 px the panel is a
 * centred card (no tablet frame in Figma; C-83).
 */
export function TrainerSignIn({ photo }: { photo: string }) {
  const { form, onSubmit, problem, session, signedIn } = usePortalSignIn("trainer");
  const { errors, isSubmitting } = form.formState;
  const invalid = problem?.tone === "danger" && problem.attemptsLeft !== undefined;

  return (
    <div className="relative isolate min-h-dvh overflow-x-clip">
      <div aria-hidden className="fixed inset-0 -z-10">
        <Image src={photo} alt="" fill priority sizes="100vw" className="object-cover md:object-[50%_30%]" />
        <div className="absolute inset-0 bg-linear-to-b from-bg/15 from-20% to-bg" />
      </div>

      <main className="flex min-h-dvh flex-col gap-4 px-4 pt-[74px] pb-10 md:items-center md:justify-center md:px-10 md:py-24">
        <div className="flex items-center gap-2.5 md:absolute md:inset-x-10 md:top-10">
          <p role="img" aria-label="MuscleHub" data-logotype className="flex size-[52px] items-center justify-center rounded-[14px] border border-border-strong bg-surface text-glass-heading text-fg backdrop-blur-[12px]">
            <span aria-hidden>MH</span>
          </p>
          <p className="rounded-full bg-accent py-[5px] pr-2.5 pl-2 text-glass-chip text-accent-fg">Trainer portal</p>
          {/* AC-FDS-03: the "Demo data" pill, kept out of the panel's Figma layout. */}
          <div className="ml-auto">
            <DemoBadge />
          </div>
        </div>
        <div aria-hidden className="min-h-6 flex-1 md:hidden" />

        <form
          noValidate
          onSubmit={onSubmit}
          className="relative flex w-full flex-col gap-3.5 rounded-[32px] border border-border-strong px-5 py-[22px] shadow-glass md:max-w-[420px]"
        >
          <div aria-hidden className="absolute inset-0 -z-10 rounded-[32px] bg-surface-glass backdrop-blur-[20px]" />
          <h1 className="text-glass-title text-fg">
            Trainer <span className="font-semibold">sign in</span>
          </h1>
          <p className="text-glass-lead text-fg-muted">Your clients, sessions and shift in one place.</p>
          {session.status === "error" && (
            <GlassNote look="trainer" problem={{ tone: "danger", text: "Sign-in couldn’t finish loading. Check your connection, then try again." }}>
              {" "}
              <Button type="button" size="sm" variant="secondary" onClick={session.retry} className="mt-2">
                Try again
              </Button>
            </GlassNote>
          )}
          {signedIn && (
            <p role="status" className="text-glass-lead text-fg-muted">
              Signed in as {signedIn.fullName ?? signedIn.email}. Taking you to the right place…
            </p>
          )}
          <GlassField label="Username or email" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} {...(invalid && { "aria-invalid": true })} error={errors.email?.message} {...form.register("email")} />
          <GlassField label="Password" type="password" autoComplete="current-password" {...(invalid && { "aria-invalid": true })} error={errors.password?.message ?? (invalid ? "Username or password is incorrect." : undefined)} {...form.register("password")} />
          <Link href="/trainer/forgot-password" className="self-end rounded-xs text-glass-note text-fg hover:underline">
            Forgot password?
          </Link>
          {problem && <GlassNote look="trainer" problem={problem} />}
          <GlassSubmit size="trainer" busy={isSubmitting || signedIn !== null}>
            {isSubmitting ? "Signing in…" : "Sign in"}
          </GlassSubmit>
          <p className="text-glass-caption text-fg-muted">
            Trainer accounts are created by your gym. Members sign in in the MuscleHub app; owners and reception use the Admin dashboard.
          </p>
        </form>
      </main>
    </div>
  );
}
