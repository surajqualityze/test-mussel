import Link from "next/link";
import { clsx as cn } from "clsx";
import { prefetchFor } from "@/content/site/home";

const tones = {
  primary: "h-12 bg-accent px-5.5 text-accent-fg hover:bg-accent-hover active:bg-accent-pressed",
  dark: "h-12 bg-bg-inverse px-5.5 text-fg-inverse hover:bg-bg-inverse/85",
  // `fg` and `border-strong` follow the surface, so this is also Figma's "Outline inverse" on ink.
  outline: "h-12 border border-border-strong px-5.5 text-fg hover:bg-fg/5",
  link: "min-h-6 text-fg underline-offset-4 hover:underline",
} as const;

export type ButtonTone = keyof typeof tones;

/** Figma Web/Button (190:7189): 48 px pill, 14 px medium. For a `<button>`, use the classes directly. */
export const buttonClass = (tone: ButtonTone, className?: string) =>
  cn(
    "inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full text-web-label whitespace-nowrap transition-[background-color,transform] duration-150 ease-out-quart select-none active:scale-[0.97]",
    tones[tone],
    className,
  );

export function SiteButton({
  href,
  tone = "outline",
  className,
  children,
  onClick,
}: {
  href: string;
  tone?: ButtonTone;
  className?: string;
  children: React.ReactNode;
  onClick?: () => void;
}) {
  return (
    <Link href={href} prefetch={prefetchFor(href)} onClick={onClick} className={buttonClass(tone, className)}>
      {children}
    </Link>
  );
}
