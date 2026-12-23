"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signInSchema, trainerSignInSchema, type SignInInput } from "@/services/contracts/auth";
import type { Portal } from "@/types/enums";
import { landingAfterSignIn, loginHref } from "./access";
import { signIn, useSession } from "./data";
import { replaceTo } from "./navigate";
import { useSearchParam } from "./use-search-param";

/** A failed sign-in, ready for the screen's note. */
export type SignInProblem =
  | { tone: "danger"; text: string; attemptsLeft?: number }
  /** Right credentials, wrong screen (C-84): points to the account's own sign-in screen. */
  | { tone: "warning"; text: string; href: string; linkLabel: string };

const portalName: Record<Portal, { where: string; link: string; href: string }> = {
  member: { where: "Members sign in in the MuscleHub app.", link: "Member sign-in", href: loginHref("app") },
  trainer: { where: "Trainers sign in on the Trainer portal.", link: "Trainer sign-in", href: loginHref("trainer") },
  admin: { where: "Owners and reception sign in on the Admin dashboard.", link: "Admin sign-in", href: loginHref("admin") },
};
const kindName: Record<Portal, string> = { member: "a member account", trainer: "a trainer account", admin: "a staff account" };

/** The note for an account that belongs on another sign-in screen. Exported for tests. */
export function wrongPortalProblem(portal: Portal, account: Portal, email: string): SignInProblem {
  const target = portalName[account];
  // Figma 311:38321 names the account on the trainer screen; the others say "This is…".
  const lead = portal === "trainer" ? `${email} is ${kindName[account]}.` : `This is ${kindName[account]}.`;
  const tail = portal === "trainer" && account === "member" ? " Trainer sign-in only accepts trainer accounts approved by the gym." : "";
  return { tone: "warning", text: `${lead} ${target.where}${tail}`, href: target.href, linkLabel: target.link };
}

const invalidText: Record<Portal, string> = {
  member: "That email and password don’t match. Check them or reset your password.",
  trainer: "Check your username and password. After repeated failed attempts, sign-in pauses for a short time to protect your account.",
  admin: "That email and password don’t match. Check them or reset your password.",
};

/**
 * One role's sign-in screen (AUTHENTICATION §3–4, C-84): validates, signs in for `portal` only,
 * and sends a signed-in user (now, or already on arrival) to their home or a safe `?next=`.
 */
export function usePortalSignIn(portal: Portal) {
  const router = useRouter();
  const next = useSearchParam("next");
  const session = useSession();
  const [problem, setProblem] = useState<SignInProblem | null>(null);
  const form = useForm<SignInInput>({ resolver: zodResolver(portal === "trainer" ? trainerSignInSchema : signInSchema), defaultValues: { email: "", password: "" } });

  const signedIn = session.status === "ready" ? session.session : null;
  useEffect(() => {
    if (signedIn && next !== undefined) replaceTo(router, landingAfterSignIn(signedIn, next));
  }, [signedIn, next, router]);

  async function submit(values: SignInInput) {
    setProblem(null);
    const result = await signIn({ ...values, portal });
    if (result.ok) return; // the effect above redirects once the session updates
    if (result.fieldErrors) {
      for (const [field, message] of Object.entries(result.fieldErrors)) {
        if (field === "email" || field === "password") form.setError(field, { message });
      }
      return;
    }
    const account = result.details?.account;
    if (result.code === "FORBIDDEN" && (account === "member" || account === "trainer" || account === "admin")) {
      setProblem(wrongPortalProblem(portal, account, values.email));
    } else if (result.code === "INVALID_CREDENTIALS") {
      const attemptsLeft = result.details?.attemptsLeft;
      setProblem({ tone: "danger", text: invalidText[portal], ...(typeof attemptsLeft === "number" && { attemptsLeft }) });
    } else {
      setProblem({ tone: "danger", text: result.message });
    }
  }

  return { form, onSubmit: form.handleSubmit(submit), problem, session, signedIn, next };
}
