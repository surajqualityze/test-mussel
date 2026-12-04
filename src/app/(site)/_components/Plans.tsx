import Link from "next/link";
import { ArrowUpRight, Check } from "lucide-react";
import { clsx as cn } from "clsx";
import { prefetchFor } from "@/content/site/home";
import {
  enquireHref,
  formatPlanPrice,
  includedInEveryPlan,
  monthlyEquivalent,
  plans,
  plansHeading,
} from "@/content/site/membership";
import { PlaceholderNote } from "./PlaceholderNote";

/**
 * Home §12 membership plans (PUBLIC-WEBSITE §3 row 12). Phase 1A reads a static placeholder
 * fixture [C-44]; F2 swaps in `PlansService`. Each card leads with its length as a large numeral;
 * what every plan includes is said once, above the cards. A highlighted plan becomes the black
 * card with a lime CTA; none is highlighted until the owner chooses one.
 */
export function Plans() {
  return (
    <section aria-labelledby="plans-title" className="mx-auto max-w-[1680px] px-5 py-24 sm:px-8 md:py-32 lg:px-12 lg:py-40">
      <header className="max-w-4xl">
        <p className="text-eyebrow text-accent-text uppercase">{plansHeading.eyebrow}</p>
        <h2 id="plans-title" className="mt-4 text-display-lg text-balance">
          {plansHeading.title} <span className="text-fg-muted">{plansHeading.titleMuted}</span>
        </h2>
      </header>

      <div className="mt-12 flex flex-col gap-4 border-y border-border py-5 lg:mt-16 lg:flex-row lg:items-center lg:justify-between">
        <p className="text-label text-fg-muted">Every plan includes</p>
        <ul className="flex flex-wrap gap-2">
          {includedInEveryPlan.map((f) => (
            <li key={f} className="inline-flex h-9 items-center gap-2 rounded-full border border-border-strong px-4 text-body-sm">
              <Check aria-hidden className="size-4 text-fg-muted" strokeWidth={2} />
              {f}
            </li>
          ))}
        </ul>
      </div>

      <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:mt-8 lg:grid-cols-4 lg:gap-4">
        {plans.map((plan) => {
          const perMonth = monthlyEquivalent(plan);
          return (
            <li
              key={plan.slug}
              data-plan={plan.slug}
              data-reveal="up"
              {...(plan.highlighted && { "data-tone": "inverse", "data-tone-canvas": "none" })}
              className={cn(
                "flex flex-col rounded-xl border p-6 lg:p-7",
                plan.highlighted ? "border-transparent bg-bg text-fg" : "border-border bg-surface",
              )}
            >
              <h3 className="text-heading-md">{plan.name}</h3>
              <p className="mt-6 flex items-baseline gap-2 sm:mt-10">
                <span className="text-stat-xl tabular-nums">{String(plan.durationMonths).padStart(2, "0")}</span>
                <span className="text-body-sm text-fg-muted">{plan.durationMonths === 1 ? "month" : "months"}</span>
              </p>
              <ul className="mt-3 text-body-sm text-fg-muted">
                {plan.features.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>

              <div className="mt-6 border-t border-border pt-5 sm:mt-10">
                <p className="text-heading-md">{formatPlanPrice(plan.price)}</p>
                {perMonth && <p className="mt-1 text-body-sm text-fg-muted">{perMonth}</p>}
              </div>

              <Link
                href={enquireHref(plan.slug)}
                prefetch={prefetchFor("/plans")}
                aria-label={`Enquire about the ${plan.name} plan`}
                className={cn(
                  "group mt-6 inline-flex h-11 items-center justify-between rounded-full pr-1.5 pl-5 text-label transition-[background-color,transform] duration-150 active:scale-[0.97]",
                  plan.highlighted ? "bg-accent text-accent-fg hover:bg-accent-hover" : "bg-bg-inverse text-fg-inverse hover:bg-bg-inverse/85",
                )}
              >
                Enquire
                <span
                  aria-hidden
                  className={cn(
                    "grid size-8 place-items-center rounded-full transition-transform duration-200 group-hover:rotate-45",
                    plan.highlighted ? "bg-bg-inverse text-fg-inverse" : "bg-accent text-accent-fg",
                  )}
                >
                  <ArrowUpRight className="size-4" strokeWidth={2} />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <PlaceholderNote id="plans">{plansHeading.unconfirmed}</PlaceholderNote>
        <p className="text-body-sm text-fg-muted lg:text-right">{plansHeading.paymentNote}</p>
      </div>
    </section>
  );
}
