"use client";

import { useRouter } from "next/navigation";
import { buttonClass } from "../SiteButton";

/** Back to the previous page, or home when this tab has none. */
export function GoBack() {
  const router = useRouter();
  return (
    <button type="button" className={buttonClass("outline")} onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}>
      Go back
    </button>
  );
}

/** Asks for the same address again. */
export function Reload({ children }: { children: React.ReactNode }) {
  return (
    <button type="button" className={buttonClass("dark")} onClick={() => window.location.reload()}>
      {children}
    </button>
  );
}
