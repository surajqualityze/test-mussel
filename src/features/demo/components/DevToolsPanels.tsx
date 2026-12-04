"use client";

// The `/admin/_dev` panels (C-57, F2e): clock, simulated failures and latency, data (reset,
// export, import, check), diagnostics and the "Inside now" helper. Every control is labelled demo
// or simulated; nothing here is real.

import { useId, useRef, useState, type ReactNode } from "react";
import { CircleCheck, CircleX, Clock, Copy, Download, LogIn, LogOut, RefreshCw, RotateCcw, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  checkDemoData,
  checkInNextMember,
  checkOutSession,
  demoClockAfterClosing,
  exportDemo,
  formatGymTime,
  gymLocalToInstant,
  importDemo,
  instantToGymLocal,
  MAX_IMPORT_BYTES,
  mhErrorCodes,
  resetDemo,
  runAutoCheckoutNow,
  setDemoClock,
  setSimulatedFaults,
  setSimulatedLatency,
  stepDemoClock,
  useDemoClock,
  useDiagnostics,
  useInsideNow,
  useSimulation,
  type DataCheck,
  type DemoProblem,
  type ImportResult,
  type LatencyPreset,
} from "../data";
import { ConfirmAction } from "./ConfirmAction";
import { downloadText } from "./download";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
/** The screen lists this many problems; "Copy full report" has all of them (up to the check's cap). */
const SHOWN_PROBLEMS = 20;

function Panel({ title, description, children }: { title: string; description: ReactNode; children: ReactNode }) {
  const id = useId();
  return (
    <Card aria-labelledby={id} role="region">
      <CardHeader>
        <CardTitle id={id} className="text-adm-section text-fg">
          {title}
        </CardTitle>
        <CardDescription className="text-adm-body-sm text-fg-muted">{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-adm-body-sm text-fg">{children}</CardContent>
    </Card>
  );
}

/** One line of feedback after a command: success or failure, announced to screen readers. */
function Feedback({ result }: { result: { ok: boolean; text: string } | null }) {
  if (!result) return null;
  return (
    <p role={result.ok ? "status" : "alert"} className={`flex items-start gap-2 ${result.ok ? "text-success" : "text-danger"}`}>
      {result.ok ? <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0" /> : <CircleX aria-hidden className="mt-0.5 size-4 shrink-0" />}
      {result.text}
    </p>
  );
}

// Clock -------------------------------------------------------------------------------------------

export function ClockPanel() {
  const clock = useDemoClock();
  const diag = useDiagnostics();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [pinValue, setPinValue] = useState("");
  const inputId = useId();

  const done = (result: { ok: true } | { ok: false; message: string }, text: string) => setFeedback(result.ok ? { ok: true, text } : { ok: false, text: result.message });

  return (
    <Panel title="Demo clock" description="Real time, or pinned to a moment. Every open tab follows. Times are gym-local (Asia/Kolkata).">
      {clock === null || diag === null ? (
        <Skeleton className="h-16 w-full" />
      ) : (
        <>
          <p className="flex items-center gap-2">
            <Clock aria-hidden className="size-4 text-fg-muted" />
            <span>
              Demo now: <span className="tabular-nums">{formatGymTime(diag.now)}</span> {clock.fixedNow ? <Badge variant="info">Pinned</Badge> : <Badge variant="secondary">Real time</Badge>}
            </span>
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => done(stepDemoClock(HOUR), "Demo clock moved on 1 hour.")}>
              +1 hour
            </Button>
            <Button size="sm" variant="secondary" onClick={() => done(stepDemoClock(DAY), "Demo clock moved on 1 day.")}>
              +1 day
            </Button>
            <Button size="sm" variant="secondary" onClick={() => done(stepDemoClock(7 * DAY), "Demo clock moved on 7 days.")}>
              +7 days
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                const result = demoClockAfterClosing();
                if (result.ok && result.data === null) setFeedback({ ok: false, text: "The gym is closed today, so there is no closing time. Open visits close at 23:59:59." });
                else done(result, "Demo clock pinned to 5 minutes after today's closing time.");
              }}
            >
              After closing
            </Button>
            <Button size="sm" variant="ghost" disabled={!clock.fixedNow} onClick={() => done(setDemoClock(null), "Demo clock back to real time.")}>
              Back to real time
            </Button>
          </div>
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const instant = gymLocalToInstant(pinValue);
              if (!instant) return setFeedback({ ok: false, text: "Choose a date and time first." });
              done(setDemoClock(instant), "Demo clock pinned.");
            }}
          >
            <div className="space-y-1">
              <Label htmlFor={inputId}>Pin the demo clock to (gym-local)</Label>
              <Input id={inputId} type="datetime-local" value={pinValue || instantToGymLocal(diag.now)} onChange={(e) => setPinValue(e.target.value)} className="w-56" />
            </div>
            <Button size="sm" type="submit">
              Pin
            </Button>
          </form>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                const result = runAutoCheckoutNow();
                done(result, result.ok ? (result.data === 0 ? "Auto-checkout ran: no open visit was due." : `Auto-checkout ran: ${result.data} visit${result.data === 1 ? "" : "s"} closed.`) : "");
              }}
            >
              <RefreshCw aria-hidden />
              Run auto-checkout now
            </Button>
            <span className="text-fg-muted">The job that runs every 5 minutes once there is a server (Phase 1B).</span>
          </div>
          <p className="text-fg-muted">Jumping ahead can sign you out: sessions expire after 12 hours idle for staff and 30 days for members, on the demo clock.</p>
          <Feedback result={feedback} />
        </>
      )}
    </Panel>
  );
}

// Simulated failures and latency -------------------------------------------------------------------

const LATENCY_LABELS: Record<LatencyPreset, string> = { none: "None", normal: "Normal (150–400 ms)", slow: "Slow (2–3 s)" };

export function SimulationPanel() {
  const sim = useSimulation();
  const errorId = useId();
  const offlineId = useId();
  const latencyName = useId();
  return (
    <Panel
      title="Simulated failures and latency"
      description={
        <>
          This tab only. Also from the address bar: <code className="font-mono whitespace-nowrap">?mockError=MH:FORBIDDEN</code>, <code className="font-mono whitespace-nowrap">?mockOffline=1</code>,{" "}
          <code className="font-mono whitespace-nowrap">?mockLatency=slow</code>.
        </>
      }
    >
      {sim === null ? (
        <Skeleton className="h-24 w-full" />
      ) : (
        <>
          <div className="space-y-1">
            <Label htmlFor={errorId}>Every call fails with (simulated)</Label>
            <select
              id={errorId}
              value={sim.faults.error ?? ""}
              onChange={(e) => setSimulatedFaults({ error: e.target.value ? (e.target.value as (typeof mhErrorCodes)[number]) : null })}
              className="h-9 w-full max-w-sm rounded-md border border-border-strong bg-surface px-2 text-adm-body-sm text-fg"
            >
              <option value="">No simulated error</option>
              {mhErrorCodes.map((code) => (
                <option key={code} value={code}>
                  MH:{code}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-3">
            <Switch id={offlineId} checked={sim.faults.offline} onCheckedChange={(offline) => setSimulatedFaults({ offline })} />
            <Label htmlFor={offlineId}>Simulate offline (every call fails with MH:UNAVAILABLE)</Label>
          </div>
          <fieldset className="space-y-2">
            <legend className="mb-1 font-medium">Simulated latency</legend>
            <div className="flex flex-wrap gap-4">
              {(Object.keys(LATENCY_LABELS) as LatencyPreset[]).map((preset) => (
                <label key={preset} className="flex items-center gap-2">
                  <input type="radio" name={latencyName} value={preset} checked={sim.latencyPreset === preset} onChange={() => setSimulatedLatency(preset)} className="accent-accent" />
                  {LATENCY_LABELS[preset]}
                </label>
              ))}
            </div>
          </fieldset>
          {sim.ignored.length > 0 && <p className="text-warning">Ignored address-bar options (not understood): {sim.ignored.join(", ")}</p>}
        </>
      )}
    </Panel>
  );
}

// Data: reset, export, import, check -------------------------------------------------------------

function ProblemList({ problems, total }: { problems: DemoProblem[]; total: number }) {
  const [copied, setCopied] = useState(false);
  const report = problems.map((p) => `${p.path || "(file)"}: ${p.message}${p.rule ? ` (${p.rule})` : ""}`).join("\n") + (total > problems.length ? `\n…and ${total - problems.length} more` : "");
  return (
    <div className="space-y-2">
      <ul className="list-disc space-y-1 pl-5 font-mono text-adm-mono">
        {problems.slice(0, SHOWN_PROBLEMS).map((p, i) => (
          <li key={i}>
            <span className="text-fg-muted">{p.path || "(file)"}:</span> {p.message}
            {p.rule && <span className="text-fg-muted"> ({p.rule})</span>}
          </li>
        ))}
      </ul>
      {total > SHOWN_PROBLEMS && <p className="text-fg-muted">{total - Math.min(SHOWN_PROBLEMS, problems.length)} more not shown.</p>}
      <Button
        size="sm"
        variant="secondary"
        onClick={() =>
          void navigator.clipboard.writeText(report).then(
            () => setCopied(true),
            () => setCopied(false),
          )
        }
      >
        <Copy aria-hidden />
        {copied ? "Copied" : "Copy full report"}
      </Button>
    </div>
  );
}

const REJECTIONS: Record<Extract<ImportResult, { ok: false }>["reason"], string> = {
  "too-large": "The file is too large.",
  "not-json": "The file isn't valid JSON.",
  "not-demo": "This isn't a Mussel Hub demo data file.",
  version: "The file was made by another version of the demo.",
  invalid: "The file has problems, so nothing was imported.",
};

export function DataPanel() {
  const fileRef = useRef<HTMLInputElement>(null);
  const fileId = useId();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [problems, setProblems] = useState<{ problems: DemoProblem[]; total: number } | null>(null);
  const [check, setCheck] = useState<DataCheck | null>(null);

  async function onImport(file: File) {
    setProblems(null);
    setCheck(null);
    // Refused before reading (E3): the file's size is known without loading it.
    if (file.size > MAX_IMPORT_BYTES) {
      setFeedback({ ok: false, text: `The file is ${(file.size / 1024 / 1024).toFixed(1)} MB; the limit is ${MAX_IMPORT_BYTES / 1024 / 1024} MB. Nothing was imported.` });
      return;
    }
    const result = importDemo(await file.text());
    if (result.ok) {
      setFeedback({ ok: true, text: result.persistent ? "Imported. The outbox was cleared and every tab signed out." : "Imported for this tab only: the browser wouldn't save it. The outbox was cleared and every tab signed out." });
    } else {
      setFeedback({ ok: false, text: `${REJECTIONS[result.reason]} Nothing was changed.` });
      setProblems({ problems: result.problems, total: result.total });
    }
  }

  return (
    <Panel title="Demo data" description="Reset, hand a scenario to someone else (export and import), or check the data in this tab.">
      <div className="flex flex-wrap gap-2">
        <ConfirmAction
          label="Reset demo data"
          icon={<RotateCcw aria-hidden />}
          confirmLabel="Confirm reset"
          onConfirm={() => {
            const result = resetDemo();
            setProblems(null);
            setCheck(null);
            setFeedback(result.ok ? { ok: true, text: "Demo data reset. The outbox was cleared and every tab signed out; the clock was kept." } : { ok: false, text: result.message });
          }}
        />
        <Button size="sm" variant="secondary" onClick={() => downloadText(`mussel-hub-demo-${new Date().toISOString().slice(0, 10)}.json`, exportDemo())}>
          <Download aria-hidden />
          Export demo data
        </Button>
        <Button size="sm" variant="secondary" onClick={() => fileRef.current?.click()}>
          <Upload aria-hidden />
          Import demo data
        </Button>
        <label htmlFor={fileId} className="sr-only">
          Demo data file to import
        </label>
        <input
          ref={fileRef}
          id={fileId}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void onImport(file);
          }}
        />
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setProblems(null);
            setFeedback(null);
            setCheck(checkDemoData());
          }}
        >
          <CircleCheck aria-hidden />
          Check data now
        </Button>
      </div>
      <p className="text-fg-muted">
        Reset reseeds the data, clears the outbox and signs every tab out; the demo clock is kept. Import accepts only a file exported by this demo version (up to {MAX_IMPORT_BYTES / 1024 / 1024} MB),
        checks every record first and never repairs anything.
      </p>
      <Feedback result={feedback} />
      {problems && <ProblemList problems={problems.problems} total={problems.total} />}
      {check &&
        (check.ok ? (
          <Feedback result={{ ok: true, text: "Every check passed: records, integrity and business rules." }} />
        ) : (
          <>
            <Feedback result={{ ok: false, text: `The data in this tab has ${check.total} problem${check.total === 1 ? "" : "s"}.` }} />
            <ProblemList problems={check.problems} total={check.total} />
          </>
        ))}
    </Panel>
  );
}

// Diagnostics -------------------------------------------------------------------------------------

const kb = (chars: number) => `${(chars / 1024).toFixed(1)} K characters`;

export function DiagnosticsPanel() {
  const diag = useDiagnostics();
  return (
    <Panel title="Diagnostics" description="What this tab knows about the demo data and its storage.">
      {diag === null ? (
        <Skeleton className="h-40 w-full" />
      ) : (
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5">
          <dt className="text-fg-muted">Demo now</dt>
          <dd className="tabular-nums">{formatGymTime(diag.now)}</dd>
          <dt className="text-fg-muted">Demo today</dt>
          <dd className="tabular-nums">{diag.today}</dd>
          <dt className="text-fg-muted">Schema / seed version</dt>
          <dd className="tabular-nums">
            {diag.schemaVersion} / {diag.seedVersion}
          </dd>
          <dt className="text-fg-muted">Revision</dt>
          <dd className="tabular-nums">{diag.revision}</dd>
          <dt className="text-fg-muted">Data created</dt>
          <dd className="tabular-nums">{formatGymTime(diag.createdAt)}</dd>
          <dt className="text-fg-muted">Saved in this browser</dt>
          <dd>{diag.persistent ? "Yes" : "No: this tab keeps demo data in memory only"}</dd>
          <dt className="text-fg-muted">Last rebuild reason</dt>
          <dd>{diag.notice ?? "None since the last change"}</dd>
          <dt className="text-fg-muted">Storage used</dt>
          <dd className="tabular-nums">
            data {kb(diag.storedChars.data)}, session {kb(diag.storedChars.session)}, clock {kb(diag.storedChars.clock)}, outbox {kb(diag.storedChars.outbox)} of about {kb(diag.quotaChars)}
          </dd>
          <dt className="text-fg-muted">BroadcastChannel</dt>
          <dd>{diag.broadcastChannel ? "Available" : "Not available (tabs sync through storage events only)"}</dd>
        </dl>
      )}
    </Panel>
  );
}

// Inside now (E9) ---------------------------------------------------------------------------------

export function InsideNowPanel() {
  const { state, refresh } = useInsideNow();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function next() {
    setBusy(true);
    const result = await checkInNextMember();
    setBusy(false);
    if (!result.ok) return setFeedback({ ok: false, text: result.message });
    if (result.data === null) return setFeedback({ ok: false, text: "Nobody else can be checked in right now (everyone eligible is inside or scanned in the last minute)." });
    const name = result.data.member?.name ?? "A member";
    setFeedback(result.data.result === "checked_in" ? { ok: true, text: `${name} checked in (demo).` } : { ok: false, text: `${name}: ${result.data.result.replaceAll("_", " ")} (demo).` });
    refresh();
  }

  return (
    <Panel title="Inside now (demo helper)" description="Drives the real attendance service as the signed-in staff member, so changes show in every open tab. Demo only.">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => void next()} disabled={busy}>
          <LogIn aria-hidden />
          Check in next member
        </Button>
      </div>
      {state.status === "loading" && <Skeleton className="h-16 w-full" />}
      {state.status === "error" && (
        <p role="alert" className="text-danger">
          {state.failure.code === "UNAUTHENTICATED" || state.failure.code === "FORBIDDEN" ? "Sign in as the Owner or the Receptionist (Demo data menu) to use this helper." : state.failure.message}
        </p>
      )}
      {state.status === "ready" &&
        (state.rows.length === 0 ? (
          <p className="text-fg-muted">Nobody is inside.</p>
        ) : (
          <ul className="divide-y divide-border rounded-md border border-border" aria-label="Members inside now">
            {state.rows.map((row) => (
              <li key={row.session.id} className="flex items-center justify-between gap-3 px-3 py-2">
                <span>
                  {row.member.name} <span className="text-fg-muted tabular-nums">({row.member.code}) since {formatGymTime(row.session.checkInAt)}</span>
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={async () => {
                    const result = await checkOutSession(row.session.id);
                    setFeedback(result.ok ? { ok: true, text: `${row.member.name} checked out (demo).` } : { ok: false, text: result.message });
                    refresh();
                  }}
                >
                  <LogOut aria-hidden />
                  Check out
                </Button>
              </li>
            ))}
          </ul>
        ))}
      <Feedback result={feedback} />
    </Panel>
  );
}
