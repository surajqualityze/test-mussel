"use client";

// The demo outbox (FRONTEND-DATA-STRATEGY §6, C-57 E11): invite and password-reset messages that
// were recorded, never sent. Links are shown with a copy button; they become followable once F4
// builds the screens they open.

import { useEffect, useRef, useState } from "react";
import { CircleCheck, CircleX, Clock, Copy, Mail, Replace, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmAction } from "./ConfirmAction";
import { clearDemoOutbox, formatGymTime, useOutbox, type OutboxLinkStatus } from "../data";

const STATUS: Record<OutboxLinkStatus, { label: string; variant: "success" | "secondary" | "warning" | "danger"; Icon: typeof CircleCheck }> = {
  valid: { label: "Valid", variant: "success", Icon: CircleCheck },
  used: { label: "Used", variant: "secondary", Icon: CircleX },
  replaced: { label: "Replaced", variant: "warning", Icon: Replace },
  expired: { label: "Expired", variant: "danger", Icon: Clock },
};

const TEMPLATES: Record<string, string> = { member_invite: "Member invite", password_reset: "Password reset" };

/** The link, with a copy button; links aren't followable until F4 (E11). */
function LinkCell({ id, link, toEmail, copied, onCopied }: { id: string; link: string | null; toEmail: string; copied: boolean; onCopied: (id: string | null) => void }) {
  if (!link) return <span className="text-fg-muted">None</span>;
  return (
    <span className="flex min-w-0 items-center gap-2">
      <code className="min-w-0 truncate font-mono text-adm-mono sm:max-w-56" title={link}>
        {link}
      </code>
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label={`Copy link for ${toEmail}`}
        onClick={() =>
          void navigator.clipboard.writeText(link).then(
            () => onCopied(id),
            () => onCopied(null),
          )
        }
      >
        <Copy aria-hidden />
      </Button>
      {copied && (
        <span role="status" className="text-success">
          Copied
        </span>
      )}
    </span>
  );
}

function StatusBadge({ status }: { status: OutboxLinkStatus }) {
  const s = STATUS[status];
  return (
    <Badge variant={s.variant}>
      <s.Icon aria-hidden />
      {s.label}
    </Badge>
  );
}

export function OutboxTable() {
  const rows = useOutbox();
  const [copied, setCopied] = useState<string | null>(null);
  const [cleared, setCleared] = useState(false);
  const emptyRef = useRef<HTMLParagraphElement>(null);
  /** Set only by "Confirm clear": the next empty render takes focus, so it never falls to the body. */
  const focusEmpty = useRef(false);

  useEffect(() => {
    if (focusEmpty.current && rows?.length === 0) {
      emptyRef.current?.focus();
      focusEmpty.current = false;
    }
  }, [rows]);

  if (rows === null) return <Skeleton className="h-40 w-full" />;

  const clear = () => {
    focusEmpty.current = true;
    setCleared(true);
    clearDemoOutbox();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <ConfirmAction label="Clear outbox" icon={<Trash2 aria-hidden />} confirmLabel="Confirm clear" disabled={rows.length === 0} onConfirm={clear} />
        <p className="text-adm-body-sm text-fg-muted">Recorded in this browser only. Nothing is emailed in Phase 1A. Links open screens that arrive in F4.</p>
      </div>
      {rows.length === 0 ? (
        <p ref={emptyRef} tabIndex={-1} role="status" className="flex items-center gap-2 text-adm-body-sm text-fg-muted">
          <Mail aria-hidden className="size-4" />
          {cleared ? "Outbox cleared." : "The outbox is empty."} Member invites and password-reset requests appear here.
        </p>
      ) : (
        <>
          {/* Narrow screens: one card per message, nothing hidden off to the side. */}
          <ul className="space-y-3 sm:hidden" aria-label="Demo outbox, newest first">
            {rows.map(({ entry, link, status }) => (
              <li key={entry.id} className="space-y-2 rounded-md border border-border p-3 text-adm-body-sm text-fg">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-medium">{TEMPLATES[entry.template] ?? entry.template}</span>
                  <StatusBadge status={status} />
                </div>
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                  <dt className="text-fg-muted">To</dt>
                  <dd className="min-w-0 break-all">{entry.toEmail}</dd>
                  <dt className="text-fg-muted">Recorded</dt>
                  <dd className="tabular-nums">{formatGymTime(entry.createdAt)}</dd>
                  <dt className="text-fg-muted">Link</dt>
                  <dd className="min-w-0">
                    <LinkCell id={entry.id} link={link} toEmail={entry.toEmail} copied={copied === entry.id} onCopied={setCopied} />
                  </dd>
                </dl>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto rounded-md border border-border sm:block">
            <table className="w-full text-left text-adm-body-sm text-fg">
              <caption className="sr-only">Demo outbox, newest first</caption>
              <thead className="bg-bg-subtle text-fg-muted">
                <tr>
                  {["Recorded", "Message", "To", "Link", "Status"].map((h) => (
                    <th key={h} scope="col" className="px-3 py-2 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map(({ entry, link, status }) => (
                  <tr key={entry.id}>
                    <td className="px-3 py-2 tabular-nums whitespace-nowrap">{formatGymTime(entry.createdAt)}</td>
                    <td className="px-3 py-2">{TEMPLATES[entry.template] ?? entry.template}</td>
                    <td className="px-3 py-2">{entry.toEmail}</td>
                    <td className="px-3 py-2">
                      <LinkCell id={entry.id} link={link} toEmail={entry.toEmail} copied={copied === entry.id} onCopied={setCopied} />
                    </td>
                    <td className="px-3 py-2">
                      <StatusBadge status={status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
