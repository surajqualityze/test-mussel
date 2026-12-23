"use client";

import { feedbackPage } from "@/content/site/support";
import { DemoFormNote, Field, FieldError, SentCard } from "../_components/FormParts";
import { InfoPage } from "../_components/InfoPage";
import { SiteButton, buttonClass } from "../_components/SiteButton";
import { email, required, useDemoForm } from "../_components/useDemoForm";

const rules = { rating: required("Choose a rating from 1 to 5."), feedback: required("Write your feedback."), email: email({ optional: true }) };

/** /feedback (Figma 205:9631, 205:10180) and its sent state (205:9755, 205:10294). */
export function FeedbackScreen() {
  const { errors, sent, formProps } = useDemoForm(rules);

  if (sent) {
    return (
      <SentCard
        title="Your feedback wasn’t sent"
        note="Demo: no feedback is sent or saved."
        actions={
          <>
            <SiteButton href="/" tone="dark">
              Back to home
            </SiteButton>
            <SiteButton href="/help">Visit Help Center</SiteButton>
          </>
        }
      >
        Everything was filled in correctly, but this form isn’t connected yet. Please share it at your gym’s front desk for now.
      </SentCard>
    );
  }

  return (
    <InfoPage eyebrow={feedbackPage.eyebrow} title={feedbackPage.title} intro={feedbackPage.intro}>
      <form {...formProps} aria-label="Feedback form" className="flex w-full max-w-[720px] flex-col gap-5 rounded-xl border border-border p-5 lg:p-10">
        <Field kind="select" label="Category" name="category" options={feedbackPage.categories} />

        <fieldset aria-describedby={errors.rating && "rating-error"} className="flex flex-col">
          <legend className="mb-2.5 text-web-label">How would you rate MuscleHub?</legend>
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <label
                key={n}
                className="relative grid h-11.5 flex-1 cursor-pointer place-items-center rounded-[12px] border border-border-strong text-web-label has-checked:border-bg-inverse has-checked:bg-bg-inverse has-checked:text-fg-inverse has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
              >
                <input
                  type="radio"
                  name="rating"
                  value={n}
                  aria-label={n === 1 ? "1, poor" : n === 5 ? "5, excellent" : String(n)}
                  className="absolute inset-0 cursor-pointer appearance-none rounded-[12px] outline-none"
                />
                {n}
              </label>
            ))}
          </div>
          <p aria-hidden className="mt-2.5 flex justify-between text-web-caption text-fg-muted">
            <span>Poor</span>
            <span>Excellent</span>
          </p>
          <FieldError id="rating-error" error={errors.rating} />
        </fieldset>

        <Field kind="area" label="Your feedback" name="feedback" placeholder="It would be great if…" error={errors.feedback} />
        <Field label="Email (optional)" name="email" type="email" autoComplete="email" placeholder="sara@example.com" help="Only if you’d like a reply." error={errors.email} />
        <DemoFormNote />
        <button type="submit" className={buttonClass("dark", "md:self-start")}>
          Send feedback
        </button>
      </form>
    </InfoPage>
  );
}
