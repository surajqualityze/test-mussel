import Image from "next/image";

export function AccountIcon({ name, size = 20 }: { name: string; size?: number }) {
  return <Image alt="" src={"/images/member/account/" + name + ".svg"} width={size} height={size} />;
}

export function MemberPhoto({ name }: { name: "detail" | "kavya" | "rohan" | "progress" | "membership" | "attendance" | "profile" | "notifications" | "workout" | "settings" }) {
  if (process.env.NODE_ENV !== "development") return null;
  return <div aria-hidden className="fixed inset-0 -z-10">
    <Image src={"/local-member-photo/" + name} unoptimized loading="eager" alt="" fill className="object-cover" />
    <div className="absolute inset-0 bg-linear-to-b from-transparent from-30% to-scrim" />
  </div>;
}

export const accountColumn = "mx-auto flex max-w-[425px] flex-col gap-4 px-4 pt-[max(62px,env(safe-area-inset-top))]";
export const roundButton = "grid size-11 shrink-0 place-items-center rounded-full border border-border bg-surface backdrop-blur-[12px]";
export const groupTitle = "mb-3.5 text-glass-overline text-fg-muted uppercase";
export const groupCard = "divide-y divide-border rounded-[20px] border border-border-strong bg-surface-glass px-4 py-1 backdrop-blur-[20px]";
