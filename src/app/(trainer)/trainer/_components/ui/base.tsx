import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { trainerIconPaths, type TrainerIconName } from "@/features/trainer/icon-paths";
import { initials, type Tone } from "@/features/trainer/format";
import { cn } from "@/lib/utils";

// White Glass building blocks for the Trainer Portal, measured from the Figma "TRAINER PORTAL"
// frames. Tokens only (src/styles/tokens.css § glass, src/styles/trainer.css).

export type { TrainerIconName };

export function Icon({ name, size = 20, stroke = 1.75, className }: { name: TrainerIconName; size?: number; stroke?: number; className?: string }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" className={cn("shrink-0", className)}>
      <path d={trainerIconPaths[name]} />
    </svg>
  );
}

/** Glass cards: "strong" for heroes and status cards, "plain" for lists and details. */
export function Card({ tone = "plain", className, ...props }: React.HTMLAttributes<HTMLElement> & { tone?: "plain" | "strong" }) {
  return <section className={cn("border border-border-strong", tone === "strong" ? "rounded-[28px] bg-surface-glass p-5 shadow-glass-strong backdrop-blur-[40px]" : "rounded-[24px] bg-surface p-4 backdrop-blur-[24px]", className)} {...props} />;
}

/** A card whose children are rows with hairlines between them. */
export const List = ({ className, ...props }: React.HTMLAttributes<HTMLElement>) => <Card className={cn("divide-y divide-divider py-1", className)} {...props} />;

const pillTone: Record<Tone, string> = {
  success: "bg-success-bg text-success", info: "bg-info-bg text-info-text", warning: "bg-warning-bg text-warning-text", danger: "bg-danger-bg text-danger-text", neutral: "bg-surface text-fg-muted",
};
export function Pill({ tone = "neutral", icon, className, children }: { tone?: Tone | "white"; icon?: TrainerIconName | undefined; className?: string; children: ReactNode }) {
  return (
    <span className={cn("inline-flex h-[26px] w-fit shrink-0 items-center gap-1.5 rounded-full pr-2.5 pl-2 text-glass-chip whitespace-nowrap", tone === "white" ? "bg-accent text-accent-fg" : pillTone[tone], className)}>
      {icon ? <Icon name={icon} size={14} /> : <span aria-hidden className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

export function Avatar({ name, photo, size = 40, className }: { name: string; photo?: string | null; size?: 40 | 44 | 46 | 48 | 64 | 72; className?: string }) {
  return (
    <span aria-hidden className={cn("relative grid shrink-0 place-items-center overflow-hidden rounded-full border border-border bg-surface-raised", size === 44 || size >= 48 ? "text-glass-body font-medium" : "text-glass-chip", className)} style={{ width: size, height: size }}>
      {photo ? <Image src={photo} alt="" fill unoptimized className="object-cover object-[50%_15%]" /> : initials(name)}
    </span>
  );
}

const button = "inline-flex min-w-0 cursor-pointer items-center justify-center text-center outline-offset-2 transition-colors focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:opacity-40";
const looks = {
  white: "bg-accent text-accent-fg enabled:hover:bg-accent-hover enabled:active:bg-accent-pressed [a]:hover:bg-accent-hover",
  glass: "border border-border bg-surface-raised text-fg backdrop-blur-[12px] enabled:hover:bg-surface-glass [a]:hover:bg-surface-glass",
  ghost: "text-fg enabled:hover:bg-surface [a]:hover:bg-surface",
  danger: "text-danger-text enabled:hover:bg-danger-bg",
};
type Action = { children: ReactNode; className?: string; look?: keyof typeof looks } & ({ href: string; onClick?: never; disabled?: never; type?: never } | { href?: never; onClick?: () => void; disabled?: boolean; type?: "button" | "submit" });

/** The 56 px pill button (Figma "Button"). */
export function Btn({ children, look = "white", className, href, ...rest }: Action) {
  const style = cn(button, "h-14 w-full rounded-full px-5 text-glass-body font-medium", looks[look], className);
  return href ? <Link href={href} className={style}>{children}</Link> : <button type="button" {...rest} className={style}>{children}</button>;
}

/** The main action: a white pill ending in the black arrow circle (Figma "CTA"). */
export function Cta({ children, className, href, ...rest }: Omit<Action, "look">) {
  const style = cn(button, "h-14 w-full justify-between gap-3 rounded-full py-1.5 pr-1.5 pl-6 text-left text-glass-button", looks.white, className);
  const body = <><span className="min-w-0">{children}</span><span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-fg text-accent"><Icon name="arrow-right" stroke={2.1} /></span></>;
  return href ? <Link href={href} className={style}>{body}</Link> : <button type="button" {...(rest as { onClick?: () => void })} className={style}>{body}</button>;
}

/** The 44 px round glass key. `label` names it for screen readers. */
export function RoundButton({ icon, label, href, onClick, dot, className }: { icon: TrainerIconName; label: string; href?: string; onClick?: () => void; dot?: boolean; className?: string }) {
  const style = cn(button, "relative size-11 shrink-0 rounded-full", looks.glass, className);
  const body = <><Icon name={icon} stroke={2.1} />{dot && <span aria-hidden className="absolute top-2.5 right-3 size-2 rounded-full bg-info" />}</>;
  return href ? <Link href={href} aria-label={label} className={style}>{body}</Link> : <button type="button" aria-label={label} onClick={onClick} className={style}>{body}</button>;
}

/** A page heading: light text ending in one semibold word. */
export function Title({ light, bold, overline, sub, className }: { light?: string; bold: string; overline?: string | undefined; sub?: ReactNode; className?: string }) {
  return (
    <header className={cn("min-w-0 space-y-0.5 px-0.5", className)}>
      {overline && <p className="text-glass-overline text-fg-overline uppercase">{overline}</p>}
      <h1 className="text-glass-title text-balance">{light && <>{light} </>}<span className="font-semibold">{bold}</span></h1>
      {sub && <p className="text-glass-note text-fg-muted">{sub}</p>}
    </header>
  );
}

/** A section title with an optional "see more" link. */
export function Section({ title, link, children, className }: { title: string; link?: { label: string; href: string } | undefined; children: ReactNode; className?: string }) {
  return (
    <section className={cn("space-y-3.5", className)}>
      <div className="flex items-center justify-between gap-3 px-0.5">
        <h2 className="text-glass-heading">{title}</h2>
        {link && <Link href={link.href} className="-my-3 flex min-h-11 items-center gap-2 rounded-xs text-glass-note text-fg-muted hover:text-fg">{link.label}<Icon name="chevron-right" size={16} /></Link>}
      </div>
      {children}
    </section>
  );
}

const noteTone = { neutral: "border border-border bg-surface text-fg-muted", info: "bg-info-bg text-info-text", warning: "bg-warning-bg text-warning-text", danger: "bg-danger-bg text-danger-text" };
export function Note({ tone = "neutral", icon = tone === "warning" || tone === "danger" ? "alert" : "info", live, children }: { tone?: keyof typeof noteTone; icon?: TrainerIconName; live?: boolean; children: ReactNode }) {
  return <div role={live ? "alert" : undefined} className={cn("flex gap-2.5 rounded-[18px] px-3.5 py-3 text-glass-note", noteTone[tone])}><Icon name={icon} size={18} /><div className="min-w-0 flex-1">{children}</div></div>;
}

export function Meter({ value, tone = "white", label }: { value: number; tone?: "white" | "warning" | "danger" | "muted"; label: string }) {
  return (
    <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)} className="h-1.5 overflow-hidden rounded-full bg-track">
      <div className={cn("h-full rounded-full", { white: "bg-fg", warning: "bg-warning", danger: "bg-danger", muted: "bg-fg-subtle" }[tone])} style={{ width: `${Math.min(1, value) * 100}%` }} />
    </div>
  );
}

/** A label and its value on one line; `icon` marks read-only or linked rows. */
export function KV({ label, icon, children }: { label: ReactNode; icon?: TrainerIconName | undefined; children: ReactNode }) {
  return <div className="flex items-start justify-between gap-4 py-2.5"><dt className="text-glass-lead text-fg-muted">{label}</dt><dd className="flex min-w-0 items-center gap-2 text-right text-glass-body font-medium">{children}{icon && <Icon name={icon} size={14} className="text-fg-subtle" />}</dd></div>;
}

/** The hover tint of a linked row. A layer of its own, so the hairlines between rows stay straight. */
export const rowLink = "relative before:pointer-events-none before:absolute before:-inset-x-2 before:inset-y-1 before:rounded-[14px] hover:before:bg-surface";

/** Name, details and something at the end; the whole row is a link when `href` is set. */
export function Row({ lead, title, sub, extra, end, href, className }: { lead?: ReactNode; title: ReactNode; sub?: ReactNode; extra?: ReactNode; end?: ReactNode; href?: string | undefined; className?: string }) {
  const body = (
    <>
      {lead}
      <span className="min-w-0 flex-1 space-y-0.5">
        <span className="block text-glass-body font-medium wrap-break-word">{title}</span>
        {sub && <span className="block text-glass-caption text-fg-muted wrap-break-word">{sub}</span>}
        {extra}
      </span>
      {end ?? (href && <Icon name="chevron-right" size={18} className="text-fg-subtle" />)}
    </>
  );
  const style = cn("flex min-h-14 items-center gap-3 py-3", className);
  return href ? <Link href={href} className={cn(rowLink, style)}>{body}</Link> : <div className={style}>{body}</div>;
}

export function IconDisc({ name, size = 40, tone }: { name: TrainerIconName; size?: 28 | 36 | 40 | 44 | 52 | 56 | 64; tone?: "success" | "danger" | "warning" }) {
  return <span aria-hidden className={cn("grid shrink-0 place-items-center rounded-full", tone ? { success: "bg-success-bg text-success", danger: "bg-danger-bg text-danger-text", warning: "bg-warning-bg text-warning-text" }[tone] : "border border-border bg-surface-raised")} style={{ width: size, height: size }}><Icon name={name} size={size >= 56 ? 28 : size >= 40 ? 20 : size === 28 ? 14 : 18} /></span>;
}

/** Green ticks, red crosses and waiting clocks in a short list. */
export function Checklist({ items }: { items: readonly { state: "yes" | "no" | "wait" | "warn"; text: string; sub?: string | undefined }[] }) {
  const look = { yes: ["check", "text-success", "Done"], no: ["close", "text-danger-text", "Not available"], wait: ["clock", "text-fg-muted", "Waiting"], warn: ["alert", "text-danger-text", "Problem"] } as const;
  return (
    <ul className="space-y-2">
      {items.map(({ state, text, sub }) => (
        <li key={text} className="flex gap-2 text-glass-note">
          <Icon name={look[state][0]} size={16} className={look[state][1]} />
          <span className="min-w-0"><span className="sr-only">{look[state][2]}: </span>{text}{sub && <span className="block text-glass-caption text-fg-muted">{sub}</span>}</span>
        </li>
      ))}
    </ul>
  );
}

/** Empty, error and finished states share one centred card. */
export function StateCard({ icon, tone, title, children, actions, className, heading: Heading = "h2" }: { className?: string; icon: TrainerIconName; tone?: "success" | "danger" | "warning"; title: ReactNode; children?: ReactNode; actions?: ReactNode; heading?: "h1" | "h2" }) {
  return (
    <Card tone="strong" className={cn("flex flex-col items-center gap-4 rounded-[32px] p-[22px] pt-7 text-center", className)}>
      <IconDisc name={icon} size={64} {...(tone && { tone })} />
      <Heading className="text-glass-heading">{title}</Heading>
      {children && <div className="space-y-3 text-glass-note text-fg-muted">{children}</div>}
      {actions && <div className="flex w-full flex-col gap-2">{actions}</div>}
    </Card>
  );
}

export function Skeleton({ heights = [120, 90, 240] }: { heights?: readonly number[] }) {
  return <div role="status" className="space-y-3.5"><span className="sr-only">Loading…</span>{heights.map((h, i) => <div key={i} className="animate-pulse rounded-[24px] bg-surface motion-reduce:animate-none" style={{ height: h }} />)}</div>;
}
