"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useGate } from "@/features/auth/components/SessionGate";
import { useClosedDays, useGym, useGymClock, useMe, useMyMembership, useMyStreaks, useMyVisits, type GymClock } from "@/features/member/data";
import { calendarDays, firstName, formatDay, formatMinutes, formatTime, monthDates } from "@/features/member/home-model";
import { issuePass, simulateReception, simulatePhoneChange, useDemoPhone } from "@/features/attendance/data";
import type { AttendanceSession } from "@/types/domain/attendance";
import type { GymId, IsoDate, MemberId } from "@/types/primitives";
import { MemberPhoto, AccountIcon, accountColumn, roundButton } from "./AccountUI";
import { Arrow, Overlay, panel, pill, primary } from "./workout/TrainingUI";
import { BlockSkeleton } from "./home/BlockState";

function SymbolImage({ name, size = 20 }: { name: string; size?: number }) {
  return <Image className="shrink-0 self-center" alt="" width={size} height={size} src={"/images/member/attendance/" + name + ".svg"} />;
}

export function Attendance({ pass = false }: { pass?: boolean }) {
  const gate = useGate();
  const clock = useGymClock();
  return <div className={accountColumn}>
    <MemberPhoto name="attendance" />
    {gate?.session.memberId && clock ? <Visits gym={gate.session.gymId} member={gate.session.memberId} clock={clock} pass={pass} /> : <BlockSkeleton lines={5} />}
  </div>;
}

type Outcome = "entered" | "left" | "inside" | "denied" | null;

function Visits({gym, member, clock, pass}: {gym:GymId; member:MemberId; clock:GymClock; pass:boolean}) {
  const [offset, changeMonth] = useState(0);
  const [chosen, select] = useState<IsoDate | null>(null);
  const [result, setResult] = useState<Outcome>(null);
  const [confirm, ask] = useState(false);
  const [leaving, checkout] = useState(false);
  const current = new Date(clock.today);
  const month = new Date(Date.UTC(current.getUTCFullYear(),current.getUTCMonth()+offset,1)).toISOString().slice(0,10) as IsoDate;
  const dates = monthDates(month);
  const closed = useClosedDays(gym,dates);
  const visits = useMyVisits(gym,member,month,dates.at(-1)!);
  const streaks = useMyStreaks(gym,member);
  const me = useMe(gym);
  const club = useGym(gym);
  const membership = useMyMembership(gym,member,clock.today);
  const failed = [visits,streaks,me,club,membership,closed].find(q => q.status === "error");
  if (failed?.status === "error") return <button className={pill} onClick={failed.retry}>Couldn’t load attendance. Try again</button>;
  if (visits.status !== "ready" || me.status !== "ready" || club.status !== "ready" || membership.status !== "ready" || streaks.status !== "ready") return <BlockSkeleton lines={5} />;
  const sessions = visits.data.filter(s => s.status !== "voided");
  const days = calendarDays(dates,clock.today,sessions,closed.status === "ready" ? closed.data : null);
  const list = chosen ? sessions.filter(s => s.gymDate === chosen) : sessions;
  const today = sessions.filter(s => s.gymDate === clock.today);
  const open = today.find(s => s.status === "open");
  const time = (value:string) => formatTime(value,club.data.timezone);
  const duration = (s:AttendanceSession) => formatMinutes(Math.max(0,Math.floor((s.durationSeconds ?? (Date.parse(clock.now)-Date.parse(s.checkInAt))/1000)/60)));
  const streak = streaks.data.gym.current;
  const validity = membership.data.validity;
  const back = <Link href="/app" aria-label="Back to Home" className={roundButton}><AccountIcon name="back" /></Link>;
  const header = <div className="flex items-center justify-between"><div>
    <p className="text-glass-overline uppercase">{formatDay(month,{month:"long",year:"numeric"})}</p>
    <h1 className="text-glass-title font-semibold">Attendance</h1></div>
    <Link className={roundButton} href="/app/notifications" aria-label="Notifications"><AccountIcon name="bell" /></Link></div>;
  const rows = (items:AttendanceSession[]) => items.map(s => <div className={panel + " flex flex-wrap items-center justify-between gap-1 py-3 text-sm"} key={s.id}>
    <div><p>{s.gymDate === clock.today && "Today · "}{formatDay(s.gymDate)}</p>
      <p className="text-xs text-fg-muted">{time(s.checkInAt)} – {s.checkOutAt ? time(s.checkOutAt) : "now"} · {duration(s)}</p></div>
    <span className="rounded-full bg-surface px-2 py-1 text-xs">{s.status === "open" ? "Inside now" : s.status === "auto_closed" ? "Auto-checked out" : "Completed"}</span>
  </div>);
  if (pass) {
    if (result === "entered" || result === "left") return <>
      <div className="mt-12 self-center rounded-full border border-border-strong bg-surface-glass p-8 backdrop-blur-xl"><SymbolImage name={result === "left" ? "out" : "check"} size={44} /></div>
      <h1 className="text-center text-glass-title">{result === "left" ? "Checked out" : (today.length > 1 ? "Welcome back, " : "You’re in, ") + firstName(me.data.fullName)}</h1>
      {rows(today)}
      <p className={panel}>{streak} day gym streak · Today counts once toward your streak</p>
      {result === "left" ? <Link href="/app/attendance" className={primary}>Done <Arrow /></Link> : <button className={primary} onClick={() => setResult(null)}>Done <Arrow /></button>}
    </>;
    if (open && !leaving) return <>
      {header}
      <div className={panel + " space-y-4 rounded-[32px] p-5"}>
        <p className="flex justify-between"><span>● Inside now</span><span>Visit {today.length} today</span></p>
        <p className="text-4xl font-semibold">{duration(open)}</p><p>Checked in at {time(open.checkInAt)}</p>
      </div>
      <button className={primary} onClick={() => ask(true)}>Check out <Arrow /></button>
      <p className="text-sm text-fg-muted">Check-out ends your visit at reception. Your visit closes automatically at closing time.</p>
      <Link href="/app/attendance" className="py-3 text-center">View attendance</Link>
      {confirm && <Overlay title="Check out now?" close={() => ask(false)}>
        <p>Show your check-out pass at reception. Your visit ends when staff confirm.</p>
        <button className={primary} onClick={() => {ask(false);checkout(true);}}>Show check-out pass <Arrow /></button>
        <button className={pill} onClick={() => ask(false)}>Stay checked in</button>
      </Overlay>}
    </>;
    return <>
      <div className="flex items-center gap-3">{open ? <button className={roundButton} aria-label="Stay checked in" onClick={() => checkout(false)}><AccountIcon name="back" /></button> : back}
        <h1 className="text-lg font-semibold">{open ? "Check-out pass" : "Check-in pass"}</h1></div>
      {result === "denied" ? <div className={panel + " space-y-4 text-center"}>
        <h2>We couldn’t check you {open ? "out" : "in"}</h2><p>Please see reception. They can see why and help you right away.</p>
        <button className={pill} onClick={() => setResult(null)}>Back to pass</button>
      </div> : !open && validity.status !== "active" && validity.status !== "grace" ? <>
        <div className={panel + " space-y-3 text-center"}><h2>Your membership isn’t active</h2><p>{validity.status} · Please see reception to restore access.</p></div>
        <Link className={primary} href="/app/membership">View membership <Arrow /></Link>
      </> : <PhoneGate member={member} key={open?.id ?? "entry"} gym={gym} session={open} name={me.data.fullName} code={me.data.memberCode} plan={validity.planName ?? ""} active={validity.status === "active"} onResult={v => {if (v !== "denied") checkout(false);setResult(v);}} />}
    </>;
  }

  const completed = sessions.filter(s => s.durationSeconds !== null);
  const average = completed.reduce((n,s) => n+(s.durationSeconds ?? 0),0)/Math.max(1,completed.length);
  function move(delta:number) {changeMonth(offset+delta);select(null);}
  return <>
    {header}
    <div className="grid grid-cols-3 gap-2">
      {[[sessions.length,"visits this month"],[formatMinutes(Math.round(average/60)).replace(" min","m"),"average visit"],[streak,"day gym streak"]].map(([value,label]) =>
        <div className="rounded-[20px] border border-border bg-surface p-2.5 backdrop-blur-xl" key={label}><p className="text-xl font-semibold">{value}</p><p className="text-xs text-fg-muted">{label}</p></div>)}
    </div>
    <div className={panel + " rounded-[32px] p-3"}>
      <div className="flex items-center justify-between">
        <button aria-label="Previous month" className="grid size-11 place-items-center" onClick={() => move(-1)}><SymbolImage name="left" /></button>
        <span>{formatDay(month,{month:"long",year:"numeric"})}</span>
        <button aria-label="Next month" className="grid size-11 place-items-center disabled:opacity-40" disabled={!offset} onClick={() => move(1)}><SymbolImage name="right" /></button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-sm">
        {"MTWTFSS".split("").map((s,i) => <span key={i} className="py-2 text-xs text-fg-muted">{s}</span>)}
        {days.map((d,i) => <button key={d.date} style={i ? undefined : {gridColumnStart:currentDay(month)}} aria-label={formatDay(d.date)+(d.visited ? " visited" : d.closed ? " closed" : "")} aria-pressed={chosen === d.date} onClick={() => select(chosen === d.date ? null : d.date)}
          className={"min-h-10 rounded-[12px] aria-pressed:outline-2 " + (d.isToday ? "bg-fg text-bg" : d.visited ? "border border-border-strong bg-surface" : d.closed ? "border border-dashed border-border" : "text-fg-muted")}>{i+1}</button>)}
      </div>
      <p className="mt-5 text-xs text-fg-muted">▣ Visit credited　■ Today　◌ Closed</p>
    </div>
    <h2 className="text-lg font-semibold">Sessions {chosen && "· " + formatDay(chosen)}</h2>
    {list.length ? rows(list) : <p className={panel}>No visits for this period.</p>}
    <Link className={primary} href="/app/qr">{open ? "Check out" : "Check-in pass"}<Arrow /></Link>
    <Link href="/app" className="py-3 text-center">Back to Home</Link>
  </>;
}
const currentDay = (date: IsoDate) => new Date(date).getUTCDay() || 7;

function PhoneGate({member,...props}: React.ComponentProps<typeof Pass> & {member:MemberId}) {
  const phone = useDemoPhone(props.gym,member);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  async function simulate(action:"new"|"verify") {
    if (busy) return;
    setBusy(true);
    const result = await simulatePhoneChange(props.gym,action);
    setError(result.ok ? "" : result.message);
    setBusy(false);
  }
  if (phone.status === "loading") return <BlockSkeleton lines={5} />;
  if (phone.status === "error") return <button className={pill} onClick={phone.retry}>Retry phone check</button>;
  return <>
    {error && <p role="alert">{error}</p>}
    {phone.data.pending ? <>
      <div className={panel+" flex flex-col items-center gap-3 rounded-[32px] p-6 text-center"}>
        <span className="grid size-16 place-items-center rounded-full border border-border bg-surface"><SymbolImage name="verify" size={24} /></span>
        <h2 className="text-lg font-semibold">Verify this phone at reception</h2>
        <p className="text-glass-body text-fg-muted">You signed in on a new phone. Before it can show your pass, reception will confirm it’s you.</p>
      </div>
      <ol className={panel+" space-y-4 text-glass-body-sm"}>
        {["Tell reception you’re verifying a new phone","Staff match you with your registered photo","Your pass unlocks here. Your old phone stops showing it"].map((step,i) =>
          <li className="flex items-center gap-3" key={step}><span className="grid size-7 shrink-0 place-items-center rounded-full border border-border bg-surface">{i+1}</span>{step}</li>)}
      </ol>
      <button disabled={busy} className={primary} onClick={() => simulate("verify")}>I’m at reception<Arrow /></button>
      <p className="text-center text-glass-body-sm">Demo only. This simulates reception approval.</p>
      <Link className="grid min-h-12 place-items-center" href="/app/settings/password">Not you? Secure your account</Link>
    </> : <>
      <Pass key={phone.data.revision} {...props} />
      <button disabled={busy} className={pill} onClick={() => simulate("new")}>Simulate new phone</button>
    </>}
  </>;
}

function Pass({gym,session,name,code,plan,active,onResult}: {gym:GymId;session?:AttendanceSession;name:string;code:string;plan:string;active:boolean;onResult:(value:Outcome)=>void}) {
  const [pass, set] = useState<{id:string; issued:number} | null>(null);
  const [state, status] = useState<"refresh"|"live"|"failed"|"expired"|"busy">("refresh");
  const [seconds, count] = useState(20);
  const [attempt, retry] = useState(0);
  const [duplicate, setDuplicate] = useState(false);
  const sessionId = session?.id ?? null;
  useEffect(() => {
    let live = true;
    let pending = false;
    let start = 0;
    async function refresh() {
      if (pending) return;
      pending = true;
      status("refresh");
      const value = navigator.onLine ? await issuePass(gym,sessionId) : null;
      if (!live) return;
      pending = false;
      if (!value?.ok) { start = 0; status("failed"); return; }
      set(value.data);
      start = value.data.issued;
      count(20);
      status("live");
    }
    function update() {
      if (!live || !start || document.hidden || pending) return;
      const elapsed = Math.floor((Date.now()-start)/1000);
      if (elapsed >= 30) {start = 0;status("expired");}
      else if (elapsed >= 20) void refresh();
      else count(20-elapsed);
    }
    const handle = window.setInterval(update,500);
    document.addEventListener("visibilitychange",update);
    // Issuing a new demo pass revokes the previous one. Let a discarded mount
    // clean up before it can issue a competing pass (React Strict Mode).
    queueMicrotask(() => { if (live) void refresh(); });
    return () => { live = false; window.clearInterval(handle); document.removeEventListener("visibilitychange",update); };
  },[gym,sessionId,attempt]);
  function renew() {retry(n=>n+1);}
  async function scan() {
    if (!pass || state !== "live") return;
    if (!navigator.onLine) return status("failed");
    if (Date.now()-pass.issued >= 30000) return status("expired");
    setDuplicate(false);
    status("busy");
    const value = await simulateReception(gym,pass.id);
    if (!value.ok) return onResult("denied");
    if (value.data === "duplicate_ignored") {
      setDuplicate(true);
      renew();
      return;
    }
    onResult(value.data);
  }
  if (state === "failed") return <div className={panel + " space-y-4 rounded-[32px] text-center"}>
    <h2>Couldn’t get a new code</h2><p>Check your connection and try again. Reception can still check you in by name and photo.</p>
    <button className={primary + " w-full"} onClick={renew}>Try again <Arrow /></button>
    <Link href="/app/help" className="block py-3">How check-in works</Link>
  </div>;
  return <>
    <div className={panel + " space-y-4 rounded-[32px] p-[18px]"}>
      {session ? <p>For check-out only</p> : <div className="flex items-center gap-3">
        <span className={roundButton}>{name.split(" ").map(s => s[0]).slice(0,2)}</span>
        <div><p>{name}</p><p className="text-xs text-fg-muted">{code} · {plan}</p></div><span className="ml-auto rounded-full bg-bg px-2 py-1 text-xs">{active ? "Active" : "Grace"}</span>
      </div>}
      <div className="relative grid place-items-center rounded-[24px] bg-fg p-[18px] text-bg">
        <Image src="/images/member/attendance/plate.svg" alt="Simulated QR pass" width={232} height={232} className={state === "live" ? "" : "opacity-15"} />
        {state !== "live" && <p className="absolute text-center font-semibold" role="status">{state === "expired" ? "This code expired" : state === "busy" ? "Checking…" : "Getting a new code…"}</p>}
      </div>
      {state === "expired" ? <button className={primary + " w-full"} onClick={renew}>Show a new code <Arrow /></button> :
      <div className="space-y-2"><div className="flex justify-between text-xs"><span>● Demo pass</span><span>New code in {seconds} s</span></div>
        <div className="h-1.5 overflow-hidden rounded-full bg-surface"><div className="h-full rounded-full bg-fg" style={{width:seconds*5+"%"}} /></div></div>}
    </div>
    <div className="flex gap-3 text-sm"><SymbolImage name="eye" /><span>{session ? "This code can only end your current visit." : "Reception will match you with your registered photo."}</span></div>
    <div className="flex gap-3 text-sm"><SymbolImage name="lock" /><span>Demo only. This pass expires in 30 seconds. Use the simulated scan below.</span></div>
    {duplicate && <p role="status" className="text-glass-body">Recent scan ignored. Wait a moment before checking in again.</p>}
    <button className={primary} disabled={state !== "live"} onClick={scan}>Simulate {session ? "check-out" : "check-in"} <Arrow /></button>
  </>;
}
