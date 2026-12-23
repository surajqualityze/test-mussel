"use client";

import { useId, useState } from "react";
import { reportPage } from "@/content/site/support";
import { DemoFormNote, Field, FieldError, SentCard } from "../_components/FormParts";
import { InfoPage } from "../_components/InfoPage";
import { SiteButton, buttonClass } from "../_components/SiteButton";
import { email, required, useDemoForm } from "../_components/useDemoForm";

const rules = {
  details: required("Tell us what happened."),
  attachment: (name: string) => (!name || /\.(png|jpe?g)$/i.test(name) ? undefined : "Choose a PNG or JPG image."),
  email: email(),
};

/** /report (Figma 205:9472, 205:10041) and its sent state (205:9593, 205:10152). */
export function ReportScreen() {
  const { errors, sent, again, formProps } = useDemoForm(rules);

  if (sent) {
    return (
      <SentCard
        title="Your report wasn’t sent"
        note="Demo: no report is sent or saved, so there is no reference number."
        actions={
          <>
            <SiteButton href="/help" tone="dark">
              Back to Help Center
            </SiteButton>
            <button type="button" onClick={again} className={buttonClass("outline")}>
              Report another problem
            </button>
          </>
        }
      >
        Everything was filled in correctly, but this form isn’t connected yet. Please tell your gym’s front desk for now.
      </SentCard>
    );
  }

  return (
    <InfoPage eyebrow={reportPage.eyebrow} title={reportPage.title} intro={reportPage.intro}>
      <form {...formProps} aria-label="Problem report" className="flex w-full max-w-[720px] flex-col gap-5 rounded-xl border border-border p-5 lg:p-10">
        <div className="flex flex-col gap-4 md:flex-row">
          <Field kind="select" label="Category" name="category" options={reportPage.categories} />
          <Field kind="select" label="Where it happened" name="place" options={reportPage.places} />
        </div>
        <Field
          kind="area"
          label="What happened?"
          name="details"
          placeholder="My pass didn’t refresh at the front desk…"
          help="Include the steps you took and what you expected."
          error={errors.details}
        />
        <Attachment error={errors.attachment} />
        <Field label="Email for follow-up" name="email" type="email" autoComplete="email" placeholder="sara@example.com" error={errors.email} />
        <DemoFormNote />
        <button type="submit" className={buttonClass("dark", "md:self-start")}>
          Send report
        </button>
        <p className="text-web-caption text-fg-muted">Security issue? Don’t include passwords or card details. Mark the category as “Security”.</p>
      </form>
    </InfoPage>
  );
}

/** Figma's dashed drop zone over a real file input, so clicking, dropping and the keyboard all work. */
function Attachment({ error }: { error?: string }) {
  const id = useId();
  const [file, setFile] = useState("");
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-web-label">
        Attachment (optional)
      </label>
      <div className="relative flex flex-col items-center gap-1 rounded-md border border-dashed border-border-strong px-1.5 py-6 text-center has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
        <p className="max-w-full text-web-label break-words">{file || "Add a screenshot"}</p>
        <p id={`${id}-help`} className="text-web-caption text-fg-muted">
          PNG or JPG · [maximum file size to be confirmed]
        </p>
        <input
          id={id}
          name="attachment"
          type="file"
          accept="image/png,image/jpeg"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error ${id}-help` : `${id}-help`}
          onChange={(e) => setFile(e.target.files?.[0]?.name ?? "")}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
      </div>
      <FieldError id={`${id}-error`} error={error} />
    </div>
  );
}
