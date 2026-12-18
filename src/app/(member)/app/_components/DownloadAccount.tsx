"use client";

import { useState } from "react";
import { downloadAccount } from "@/features/member/data";
import type { GymId } from "@/types/primitives";
import { AccountIcon } from "./AccountUI";

export function DownloadAccount({ gymId }: { gymId: GymId }) {
  const [error,setError] = useState("");
  async function download() {
    const result = await downloadAccount(gymId);
    if (!result.ok) return setError(result.message);
    setError("");
    const url = URL.createObjectURL(new Blob([result.data], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "musclehub-member.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <>
    <button className="flex min-h-[66px] w-full items-center gap-3 rounded-[20px] border border-border bg-surface-glass px-3 text-start" onClick={download}>
      <AccountIcon name="lock" /><span className="flex-1 text-glass-label">Download my data<span className="block text-glass-caption text-fg-muted">A copy of your profile, visits and workouts</span></span><AccountIcon name="chevron" />
    </button>
    {error && <p role="alert">{error}</p>}
  </>;
}
