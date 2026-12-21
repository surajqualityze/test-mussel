"use client";

import Image from "next/image";
import { useEffect, useRef, type ReactNode } from "react";
import { useGate } from "@/features/auth/components/SessionGate";
import { useTraining } from "@/features/workout/data";
import type { GymId, MemberId } from "@/types/primitives";
import { BlockError, BlockSkeleton } from "../home/BlockState";
import { MemberPhoto } from "../AccountUI";

export type TrainingData = Extract<ReturnType<typeof useTraining>, { status: "ready" }>["data"];
export const panel = "rounded-[20px] border border-border-strong bg-surface-glass p-4 backdrop-blur-[20px]";
export const pill = "min-h-11 rounded-full border border-border bg-surface px-4 text-glass-body";
export const primary = "flex min-h-14 items-center justify-between gap-1 rounded-full bg-fg py-1.5 pr-1.5 pl-5 text-glass-label text-bg disabled:opacity-60";
export const timer = (s: number) => [Math.floor(s / 60), s % 60].map(n => String(n).padStart(2, "0")).join(":");

export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return <Image alt="" width={size} height={size} src={"/images/member/workout/" + name + ".svg"} />;
}

export function Arrow() {
  return <span className="grid size-11 shrink-0 place-items-center rounded-full bg-bg"><Icon name="arrow" /></span>;
}

export function Training({ children, history = false }: { children: (data: TrainingData, gymId: GymId, memberId: MemberId) => ReactNode; history?: boolean }) {
  const gate = useGate();
  if (!gate?.session.memberId) return null;
  return <div className="mx-auto flex max-w-[433px] flex-col gap-3 px-5 pt-[max(62px,env(safe-area-inset-top))] pb-24">
    <MemberPhoto name={history ? "settings" : "workout"} />
    <Load gymId={gate.session.gymId} memberId={gate.session.memberId}>{children}</Load>
  </div>;
}

function Load({ gymId, memberId, children }: { gymId: GymId; memberId: MemberId; children: (data: TrainingData, gymId: GymId, memberId: MemberId) => ReactNode }) {
  const query = useTraining(gymId, memberId);
  if (query.status === "loading") return <BlockSkeleton lines={5} />;
  if (query.status === "error") return <BlockError what="your workouts" onRetry={query.retry} />;
  return children(query.data, gymId, memberId);
}

export function Overlay({ title, close, children, center, glass }: { glass?: boolean; title: string; close: () => void; children: ReactNode; center?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return <dialog ref={ref} aria-label={title} onCancel={close} className={"mx-auto max-h-[90dvh] overflow-y-auto rounded-[32px] border border-border-strong p-5 text-fg backdrop-blur-[28px] backdrop:bg-overlay backdrop:backdrop-blur-[12px] " + (glass ? "bg-glass-prominent " : "bg-bg/80 ") + (center ? "my-auto w-[88%] max-w-[345px] text-center" : "mt-auto mb-0 w-full max-w-[433px] pb-[max(24px,env(safe-area-inset-bottom))]")}>
    <div className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">{title}</h2>{children}
      <button type="button" className="min-h-11" onClick={close}>{center ? "Keep logging" : "Cancel"}</button>
    </div>
  </dialog>;
}
