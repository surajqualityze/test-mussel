"use client";

import { useRouter } from "next/navigation";
import { loginPath, safeNext } from "@/features/auth/access";
import { signOut } from "@/features/auth/data";
import { useSearchParam } from "@/features/auth/use-search-param";
import { SiteButton, buttonClass, type ButtonTone } from "../../../(site)/_components/SiteButton";

/** To the right sign-in screen, returning to `?next=` afterwards when it is a safe address in an app. */
export function SignIn({ tone = "dark", children }: { tone?: ButtonTone; children: React.ReactNode }) {
  const next = safeNext(useSearchParam("next"));
  return (
    <SiteButton href={next ? loginPath(next) : "/login"} tone={tone}>
      {children}
    </SiteButton>
  );
}

/** Signs this account out first: the sign-in screen sends a signed-in person straight back. */
export function SwitchAccount() {
  const router = useRouter();
  return (
    <button type="button" className={buttonClass("link")} onClick={() => void signOut().finally(() => router.push("/login"))}>
      Switch account
    </button>
  );
}
