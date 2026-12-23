"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { Lead } from "@/types/domain/leads";
import { useLeads } from "@/features/admin-desk/data";
import type { Gate } from "@/features/auth/components/SessionGate";
import { Pending } from "../../desk";
import { Suspense, useState } from "react";
import { useGate } from "@/features/auth/components/SessionGate";
import { memberAction } from "@/features/admin-members/data";
import { NavIcon } from "../../../_components/AdminNavList";
import { genders } from "@/types/enums";
import { back, Credentials, Field, inputStyle, panel, PasswordField, primary, secondary, type Handoff } from "../controls";

export default function AddMember() {
  const gate = useGate();
  return (
    gate && (
      <Suspense fallback={<p>Loading registration…</p>}>
        <Registration gate={gate} />
      </Suspense>
    )
  );
}

function Registration({ gate }: { gate: Gate }) {
  const id = useSearchParams().get("lead");
  return id ? <Conversion gate={gate} id={id} /> : <Form gate={gate} />;
}

function Conversion({ gate, id }: { gate: Gate; id: string }) {
  const leads = useLeads(gate);
  if (leads.status !== "ready") return <Pending query={leads} />;
  const lead = leads.data.find((entry) => entry.id === id);
  return lead ? <Form gate={gate} lead={lead} /> : <p>Lead not found.</p>;
}

function Form({ gate, lead }: { gate: Gate; lead?: Lead }) {
  const router = useRouter();
  const [more, expand] = useState(false);
  const [issued, setIssued] = useState<Handoff>();
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, report] = useState("");
  if (!gate?.permissions.includes("members.create")) return null;
  const gym = gate.session.gymId;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const read = (name: string) => String(form.get(name) ?? "");
    const password = read("password");
    setBusy(true);
    const result = await memberAction((service) =>
      service.register(gym, {
        fullName: read("fullName"),
        email: read("email"),
        phone: read("phone"),
        password,
        leadId: lead?.id,
        dateOfBirth: read("dateOfBirth") || null,
        gender: genders.find((g) => g === read("gender")) ?? null,
        address: read("address"),
        staffNotes: read("staffNotes"),
        emergencyContact: { name: read("emergencyName"), phone: read("emergencyPhone") },
      }),
    );
    setBusy(false);
    if (!result.ok) {
      const fields = result.fieldErrors ?? {};
      setErrors(fields);
      if (Object.keys(fields).some((key) => !["fullName", "email", "phone", "password"].includes(key))) expand(true);
      report(result.message);
      return;
    }
    setIssued({ ...result.data, password });
  }

  if (issued)
    return (
      <Credentials
        account={issued}
        done={(assign) => {
          router.replace("/admin/members/profile?member=" + issued.id + (assign ? "&tab=Membership&assign=1" : ""));
          setIssued(undefined);
        }}
      />
    );

  return (
    <form onSubmit={submit} noValidate className="space-y-6 text-adm-body">
      {back}
      <div>
        <h1 className="text-[32px] leading-tight font-semibold tracking-[-1px]">Add member</h1>
        <p className="mt-1.5 text-fg-muted">Staff register members at the desk. Members can’t create their own accounts.</p>
      </div>
      {message && (
        <p role="alert" className="rounded-[12px] bg-danger-bg p-4 text-danger">
          {message}
        </p>
      )}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          <section className={panel}>
            <h2 className="text-adm-section">Identity</h2>
            <div className="grid gap-4 md:grid-cols-2">
              <Field
                title="Full name"
                name="fullName"
                defaultValue={lead?.fullName ?? ""}
                required
                autoComplete="off"
                error={errors.fullName}
              />
              <Field
                title="Email"
                name="email"
                defaultValue={lead?.email ?? ""}
                type="email"
                required
                autoComplete="off"
                hint="Used to sign in. Must be unique."
                error={errors.email}
              />
              <Field
                title="Phone"
                name="phone"
                defaultValue={lead?.phone ?? ""}
                type="tel"
                hint="Optional. Used for receipts."
                error={errors.phone}
              />
            </div>
          </section>
          <section className={panel}>
            <h2 className="text-adm-section">App access</h2>
            <p className="text-xs text-fg-muted">The member signs in with this email and a temporary password.</p>
            <PasswordField error={errors.password} />
          </section>
          <section className={panel}>
            <button
              className="flex w-full items-center justify-between gap-3 text-start"
              type="button"
              aria-expanded={more}
              onClick={() => expand(!more)}
            >
              <span className="text-adm-section">More details (optional)</span>
              <span className="text-xs font-medium text-accent-text">{more ? "Collapse" : "Expand"}</span>
            </button>
            <p className="text-xs text-fg-muted">
              Date of birth, gender, emergency contact, address and staff notes. Add them now or later.
            </p>
            <div className={more ? "grid gap-4 md:grid-cols-2" : "hidden"}>
              <Field title="Date of birth" type="date" name="dateOfBirth" error={errors.dateOfBirth} />
              <label className="text-xs text-fg-muted">
                Gender
                <select className={inputStyle} name="gender">
                  <option value="">Select</option>
                  {genders.map((g) => (
                    <option key={g} value={g}>
                      {g.replaceAll("_", " ")}
                    </option>
                  ))}
                </select>
              </label>
              <Field title="Emergency contact" name="emergencyName" error={errors["emergencyContact.name"]} />
              <Field title="Emergency phone" name="emergencyPhone" error={errors["emergencyContact.phone"]} />
              <Field title="Address" name="address" error={errors.address} />
              <Field title="Staff notes" name="staffNotes" error={errors.staffNotes} />
            </div>
          </section>
        </div>
        <aside className={panel}>
          <h2 className="text-adm-section">When you create</h2>
          {[
            "A member ID is assigned and never reused.",
            "A QR credential is created for the member app.",
            "The temporary password is shown once. Hand it to the member in person.",
            "Next, if needed, assign a membership. The account works without one.",
          ].map((line) => (
            <p key={line} className="flex items-center gap-2">
              <span className="text-accent-text">
                <NavIcon name="Confirm" />
              </span>
              {line}
            </p>
          ))}
        </aside>
      </div>
      <footer className="flex flex-col gap-3 rounded-[20px] border border-border bg-surface p-5 shadow-md md:flex-row md:items-center">
        <span className="me-auto text-xs text-fg-muted">Demo only. The account is saved in this browser.</span>
        <Link href="/admin/members" className={secondary}>
          Cancel
        </Link>
        <button disabled={busy} className={primary}>
          <NavIcon name="Confirm" />
          {busy ? "Creating…" : "Create account"}
        </button>
      </footer>
    </form>
  );
}
