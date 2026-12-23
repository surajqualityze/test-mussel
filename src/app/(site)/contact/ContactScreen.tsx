"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { contactPage } from "@/content/site/informational";
import { plans } from "@/content/site/membership";
import { DemoFormNote, Field, SentCard } from "../_components/FormParts";
import { InfoPage } from "../_components/InfoPage";
import { SiteButton, buttonClass } from "../_components/SiteButton";
import { email, required, useDemoForm } from "../_components/useDemoForm";

const { subjects } = contactPage;
const rules = { name: required("Enter your name."), email: email(), message: required("Write your message.") };

/** Reads the subject and plan that the trial and plan links carry. */
export function ContactFromLink() {
  const params = useSearchParams();
  const topic = params.get("topic") ?? "";
  const plan = plans.find((p) => p.slug === params.get("plan"));
  return (
    <ContactScreen
      key={params.toString()}
      subject={Object.hasOwn(subjects, topic) ? subjects[topic as keyof typeof subjects] : undefined}
      message={plan && `I’d like to know more about the ${plan.name} plan.`}
    />
  );
}

/** /contact (Figma 203:8790, 203:9188) and its sent state (203:8922, 203:9310). */
export function ContactScreen({ subject, message }: { subject?: string; message?: string }) {
  const { errors, sent, again, formProps } = useDemoForm(rules);

  if (sent) {
    return (
      <SentCard
        title="Your message wasn’t sent"
        note="Demo: no message is sent or saved."
        actions={
          <>
            <SiteButton href="/" tone="dark">
              Back to home
            </SiteButton>
            <button type="button" onClick={again} className={buttonClass("outline")}>
              Send another message
            </button>
          </>
        }
      >
        Thanks, {sent.name.trim().split(/\s+/)[0]}. Everything was filled in correctly, but this form isn’t connected yet. Please ask at your gym’s front desk for now.
      </SentCard>
    );
  }

  return (
    <InfoPage eyebrow={contactPage.eyebrow} title={contactPage.title} intro={contactPage.intro} spacious>
      <div className="flex flex-col gap-10 lg:flex-row lg:gap-16">
        <form {...formProps} aria-label="Contact form" className="flex w-full max-w-[680px] flex-col gap-5 rounded-xl border border-border p-5 lg:p-10">
          <div className="flex flex-col gap-4 md:flex-row">
            <Field label="Name" name="name" autoComplete="name" placeholder="Sara Shah" error={errors.name} />
            <Field label="Email" name="email" type="email" autoComplete="email" placeholder="sara@example.com" error={errors.email} />
          </div>
          <Field kind="select" label="Subject" name="subject" options={Object.values(subjects)} defaultValue={subject} />
          <Field
            kind="area"
            label="Message"
            name="message"
            placeholder="Hi, I’d like to know…"
            help="Please don’t include payment card details."
            defaultValue={message}
            error={errors.message}
          />
          <DemoFormNote />
          <button type="submit" className={buttonClass("dark", "md:self-start")}>
            Send message
          </button>
          <p className="text-web-caption text-fg-muted">
            We use your details only to reply to this message. See the{" "}
            <Link href="/privacy" className="underline underline-offset-2 hover:text-fg">
              Privacy Policy
            </Link>
            .
          </p>
        </form>

        <div className="flex flex-1 flex-col gap-6">
          <dl data-placeholder="contact" className="flex flex-col gap-6">
            {contactPage.details.map((d) => (
              <div key={d.label} className="flex flex-col gap-1">
                <dt className="text-web-label">{d.label}</dt>
                <dd className="text-body text-fg-muted">{d.value}</dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-col gap-1.5 rounded-[16px] bg-bg-subtle p-5">
            <h2 className="text-web-h4">{contactPage.note.title}</h2>
            <p className="text-body-sm text-fg-muted">{contactPage.note.body}</p>
          </div>
        </div>
      </div>
    </InfoPage>
  );
}
