"use client";

import Link from "next/link";
import { Dialog } from "radix-ui";
import { AnimatePresence, LazyMotion, MotionConfig, domAnimation, m } from "motion/react";
import { X } from "lucide-react";
import { duration, spring, stagger } from "@/lib/motion/tokens";
import { usePrefersReducedMotion } from "@/lib/motion/use-prefers-reduced-motion";
import { plansHref, prefetchFor, siteCtas, siteNav } from "@/content/site/home";
import { isActive } from "./nav";
import { SiteButton } from "./SiteButton";
import { Logo } from "@/components/shared/Logo";

/** The header links, plus Plans: the phone header has no other way to it. */
const links = [{ label: "Plans", href: plansHref }, ...siteNav];

/**
 * Full-screen mobile menu sheet (COMPONENT-SYSTEM § SiteNav). Loaded on first open.
 * Enters and exits along the same path (y −16 px + fade, M-4); reduced motion → fade only.
 */
export function MobileMenu({
  open,
  onOpenChange,
  pathname,
  returnFocusTo,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pathname: string;
  returnFocusTo: React.RefObject<HTMLButtonElement | null>;
}) {
  // Reduced motion: Motion drops the transform; the fade itself must also stay ≤ 150 ms (M-10).
  const reduce = usePrefersReducedMotion();
  const sheetTransition = reduce ? { duration: duration.fast } : spring.sheet;
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user" transition={spring.default}>
        <Dialog.Root open={open} onOpenChange={onOpenChange}>
          <AnimatePresence>
            {open && (
              <Dialog.Portal forceMount>
                <Dialog.Content
                  forceMount
                  asChild
                  aria-describedby={undefined}
                  onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    returnFocusTo.current?.focus();
                  }}
                >
                  <m.div
                    data-surface="site"
                    className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-bg text-fg"
                    initial={{ opacity: 0, y: -16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -16, transition: { duration: 0.15 } }}
                    transition={sheetTransition}
                  >
                    <Dialog.Title className="sr-only">Site menu</Dialog.Title>
                    <div className="mx-auto flex h-16 w-full max-w-[1680px] shrink-0 items-center justify-between px-5 sm:px-8">
                      <Logo web />
                      <Dialog.Close
                        aria-label="Close menu"
                        className="grid size-11 place-items-center rounded-full border border-border-strong transition-transform duration-150 active:scale-[0.97]"
                      >
                        <X aria-hidden className="size-5" />
                      </Dialog.Close>
                    </div>

                    <nav aria-label="Primary" className="mx-auto w-full max-w-[1680px] flex-1 px-5 pt-8 sm:px-8">
                      <ul className="flex flex-col">
                        {links.map((link, i) => (
                          <m.li
                            key={link.href}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={reduce ? { duration: duration.fast } : { ...spring.default, delay: 0.05 + i * stagger.tight }}
                            className="border-b border-border"
                          >
                            <Link
                              href={link.href}
                              prefetch={prefetchFor(link.href)}
                              onClick={() => onOpenChange(false)}
                              aria-current={isActive(pathname, link.href) ? "page" : undefined}
                              className="flex items-center justify-between py-4 text-heading-xl aria-[current=page]:text-fg-muted"
                            >
                              {link.label}
                            </Link>
                          </m.li>
                        ))}
                      </ul>
                    </nav>

                    <div className="mx-auto flex w-full max-w-[1680px] flex-col gap-3 px-5 pt-10 pb-[max(24px,env(safe-area-inset-bottom))] sm:px-8">
                      <SiteButton href={siteCtas.trialDay.href} tone="primary" onClick={() => onOpenChange(false)}>
                        {siteCtas.trialDay.label}
                      </SiteButton>
                      <SiteButton href={siteCtas.login.href} onClick={() => onOpenChange(false)}>
                        {siteCtas.login.label}
                      </SiteButton>
                    </div>
                  </m.div>
                </Dialog.Content>
              </Dialog.Portal>
            )}
          </AnimatePresence>
        </Dialog.Root>
      </MotionConfig>
    </LazyMotion>
  );
}
