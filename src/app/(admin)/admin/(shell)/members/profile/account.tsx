"use client";

import { useState } from "react";
import { memberAction } from "@/features/admin-members/data";
import type { DirectoryMember, UpdateMemberInput } from "@/services/contracts/members";
import type { StaffMemberDetail } from "@/types/domain/members";
import { danger, Pill } from "../../desk";
import {
  Credentials,
  displayDate,
  Field,
  type Handoff,
  inputStyle,
  Overlay,
  panel,
  PasswordField,
  primary,
  secondary,
} from "../controls";

export type AccountAction =
  | "Edit member"
  | "Deactivate account"
  | "Reactivate account"
  | "Reset password"
  | "Issue new credentials";

export function Security({ row, owner, open }: { row: DirectoryMember; owner: boolean; open: (action: AccountAction) => void }) {
  const { account } = row;
  const active = row.status === "active";
  const pending = account.state === "issued";
  const expired = account.state === "expired";
  const title =
    account.state === "revoked"
      ? "Temporary password revoked"
      : expired
        ? "Temporary password expired"
        : pending
          ? "Awaiting first sign-in"
          : account.state === "none"
            ? "No sign-in account"
            : "Set by member";
  return (
    <>
      <section className={panel}>
        <div>
          <h2 className="text-adm-section">Account</h2>
          <p className="text-xs text-fg-muted">How this member signs in to the member app.</p>
        </div>
        <dl className="space-y-5">
          {Object.entries({
            "Account status": pending ? <Pill tone="info" dot>Awaiting first sign-in</Pill> : <Pill tone={active ? "success" : "neutral"} dot>{active ? "Active" : "Inactive"}</Pill>,
            "Sign-in email": row.email ?? "—",
            "Member since": displayDate(row.joinedOn),
          }).map(([k, value]) => (
            <div key={k} className="grid gap-2 md:grid-cols-[208px_1fr]">
              <dt className="text-xs text-fg-muted">{k}</dt>
              <dd className="wrap-anywhere">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className={panel}>
        <div>
          <h2 className="text-adm-section">Password</h2>
          <p className="text-xs text-fg-muted">
            Staff never see a member’s own password. A temporary password is shown once, when it’s issued.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <span className="w-52 text-xs text-fg-muted">Password status</span>
          <Pill tone={expired ? "warning" : pending ? "info" : "neutral"} dot>{pending ? "Temporary · issued" : title}</Pill>
        </div>
        {account.expiresAt && (
          <p>
            {expired ? "Expired" : "Expires"} {displayDate(account.expiresAt)}
          </p>
        )}
        {account.setAt && <p>Password set on {displayDate(account.setAt)}</p>}
        {active && row.email && account.state !== "none" && (
          <>
            <button
              className={secondary}
              onClick={() => open(expired || account.state === "revoked" ? "Issue new credentials" : "Reset password")}
            >
              {expired || account.state === "revoked" ? "Issue new credentials" : "Reset password"}
            </button>
            <p className="text-xs text-fg-muted">
              Resetting issues a new temporary password and signs the member out everywhere. Their current password stops working.
            </p>
          </>
        )}
      </section>
      {owner && (
        <section className={panel}>
          <div>
            <h2 className="text-adm-section">Account access</h2>
            <p className="text-xs text-fg-muted">Owner only.</p>
          </div>
          <p>Deactivation blocks sign-in and check-in. Membership dates don’t change. You can reactivate at any time.</p>
          <button
            className={active ? danger : primary}
            onClick={() => open(active ? "Deactivate account" : "Reactivate account")}
          >
            {active ? "Deactivate account" : "Reactivate account"}
          </button>
        </section>
      )}
    </>
  );
}

export function AccountDialog({
  action,
  member,
  finish,
}: {
  action: AccountAction;
  member: StaffMemberDetail;
  finish: (message?: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, report] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [issued, setIssued] = useState<Handoff>();
  const editing = action === "Edit member";
  const reset = action === "Reset password" || action === "Issue new credentials";
  const deactivate = action === "Deactivate account";
  const title = editing
    ? action
    : reset
      ? action === "Reset password" ? "Reset " + member.fullName + "’s password?" : "Issue new credentials for " + member.fullName + "?"
      : (deactivate ? "Deactivate " : "Reactivate ") + member.fullName + "’s account?";
  const first = member.fullName.split(" ")[0];
  const gym = member.gymId;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const read = (key: string) => String(form.get(key) ?? "");
    setBusy(true);
    const result = await memberAction(async (api) => {
      if (reset) return api.issuePassword(gym, member.id, read("password"));
      if (editing) {
        const patch = {
          fullName: read("fullName"),
          email: read("email"),
          address: read("address") || null,
          ...(read("phone") !== (member.phone ?? "") && { phone: read("phone") }),
          emergencyContact: { name: read("name") || null, phone: read("emergencyPhone") || null },
        } as UpdateMemberInput["patch"];
        await api.update(gym, { memberId: member.id, patch });
      } else {
        await api.setStatus(gym, {
          memberId: member.id,
          status: deactivate ? "inactive" : "active",
          reason: [read("reason"), read("note")].filter(Boolean).join(" — "),
        });
      }
      return null;
    });
    setBusy(false);
    if (!result.ok) {
      setFields(result.fieldErrors ?? {});
      report(
        result.code === "DUPLICATE_EMAIL"
          ? "This email is already in use."
          : Object.values(result.fieldErrors ?? {}).join(" ") ||
              (reset ? "Couldn’t issue new credentials. Nothing changed. Try again." : result.message),
      );
      return;
    }
    if (result.data) setIssued({ ...result.data, password: read("password") });
    else finish(editing ? "Changes saved." : deactivate ? "Account deactivated." : "Account reactivated.");
  }

  if (issued) return <Credentials account={issued} reset done={() => finish("Credentials issued.")} />;
  return (
    <Overlay
      title={title}
      subtitle={member.memberCode + (editing ? "" : reset ? " · owner or reception" : " · owner only")}
      drawer={editing}
      close={() => {
        if (!busy) finish();
      }}
    >
      <form onSubmit={submit} className="flex flex-1 flex-col">
        <div className="flex-1 space-y-4 p-6">
          {editing ? (
            <>
              <Field
                title="Full name"
                name="fullName"
                required
                defaultValue={member.fullName}
                hint="Members see their name as read-only. Staff can correct it here."
              />
              <Field title="Phone" type="tel" name="phone" defaultValue={member.phone ?? ""} />
              <Field
                title="Email"
                name="email"
                required
                type="email"
                defaultValue={member.email ?? ""}
                error={fields.email}
                hint={`Changing the email changes how ${first} signs in. Must be unique.`}
              />
              <Field title="Emergency contact" name="name" defaultValue={member.emergencyContact.name ?? ""} />
              <Field
                title="Emergency phone"
                name="emergencyPhone"
                type="tel"
                defaultValue={member.emergencyContact.phone ?? ""}
              />
              <Field title="Address" name="address" defaultValue={member.address ?? ""} />
            </>
          ) : reset ? (
            <>
              <p>
                {first} gets new credentials. The current password stops working at once and {first} is signed out on every
                device.
              </p>
              <PasswordField reset error={fields.password} />
              <p className="text-xs text-fg-muted">The audit log records who issued it, never the password.</p>
            </>
          ) : (
            <>
              <p>
                {first}{" "}
                {deactivate
                  ? "can’t sign in or check in until you reactivate the account."
                  : "can sign in again. Check-in still requires a valid membership."}{" "}
                Membership dates don’t change.
              </p>
              <Field title="Reason" name="reason" required minLength={5} maxLength={200} />
              <label className="block text-xs text-fg-muted">
                Note (optional)
                <textarea name="note" className={inputStyle} rows={3} maxLength={95} />
              </label>
            </>
          )}
          {error && (
            <p role="alert" className="rounded-[12px] bg-danger-bg p-3 text-danger">
              {error}
            </p>
          )}
        </div>
        <footer className="flex flex-wrap justify-end gap-2 border-t border-border px-6 py-4">
          <button type="button" className={secondary} disabled={busy} onClick={() => finish()}>
            Cancel
          </button>
          <button disabled={busy} className={deactivate ? danger : primary}>
            {busy ? "Saving…" : editing ? "Save changes" : reset ? (action === "Reset password" ? "Reset" : "Issue") + " and show credentials" : action}
          </button>
        </footer>
      </form>
    </Overlay>
  );
}
