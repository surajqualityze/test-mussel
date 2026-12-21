"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { useGate } from "@/features/auth/components/SessionGate";
import { useGymClock, useMe, useMyMembership, useRequests, requestMembership } from "@/features/member/data";
import { formatDay, membershipSummary } from "@/features/member/home-model";
import { addDays, daysBetween } from "@/lib/iso-date";
import type { GymId, IsoDate, MemberId } from "@/types/primitives";
import type { MembershipRequest } from "@/services/contracts/member-account";
import type { MembershipView } from "@/types/domain/memberships";
import { accountColumn, MemberPhoto, AccountIcon, roundButton } from "./AccountUI";
import { BlockSkeleton } from "./home/BlockState";
import { Arrow, primary, panel, pill } from "./workout/TrainingUI";

type Section = "overview" | "benefits" | "pause" | "transfer";
const titles = {overview:"Membership",benefits:"Benefits",pause:"Pause membership",transfer:"Transfer membership"};
const date = (day:IsoDate) => formatDay(day,{day:"numeric",month:"short",year:"numeric"});
const contact = <Link className={pill + " grid place-items-center"} href="/app/help/contact">Talk to reception</Link>;

export function Membership({section}: {section:Section}) {
  const gate = useGate();
  const clock = useGymClock();
  return <div className={accountColumn}>
    <MemberPhoto name="membership" />
    {gate?.session.memberId && clock && <Overview section={section} gym={gate.session.gymId} member={gate.session.memberId} today={clock.today} />}
  </div>;
}

function StatusBanner({ icon, title, detail }: {
  icon: "info" | "snowflake" | "clock" | "alert";
  title: string;
  detail: string;
}) {
  return <div className="flex items-center gap-3 rounded-[20px] bg-surface-raised p-3.5">
    <Image className="shrink-0" src={"/images/member/membership/" + icon + ".svg"} alt="" width={22} height={22} />
    <div>
      <h2 className="text-glass-body font-medium">{title}</h2>
      <p className="mt-0.5 text-glass-caption text-fg-muted">{detail}</p>
    </div>
  </div>;
}

function Card({name,code,plan,status}: {name:string; code:string; plan:MembershipView; status:string}) {
  const [back, flip] = useState(false);
  return <button className="membership-metal data-[expired=true]:opacity-60 relative isolate min-h-[228px] overflow-hidden rounded-[18px] p-[21px] text-left" data-expired={plan.status === "expired"} aria-label="Flip membership card" aria-pressed={back} onClick={() => flip(!back)}>
    <span aria-hidden className="absolute inset-[7px] rounded-[12px] border border-current opacity-10" />
    <Image alt="" src="/images/member/membership/sheen.svg" width={460} height={240} className="absolute -top-[151px] -left-[121px] -z-10 max-w-none" />
    {["ring","ring1","ring2"].map((file,i) => <Image alt="" key={file} src={"/images/member/membership/"+file+".svg"} width={300+i*120} height={300+i*120} className="absolute -z-10 max-w-none" style={{top:49-i*60,left:149-i*60}} />)}
    {back ? <span className="flex flex-col gap-3 text-sm">
      <span className="-mx-[21px] mb-1 h-10 bg-bg" />
      <span>Plan　{plan.planSnapshot.name}</span>
      <span>Started　{date(plan.startDate)}</span>
      <span>Renewal　At reception, before expiry</span>
      <span className="text-xs">Not an access key · Entry uses your in-app QR</span>
    </span> : <span className="flex min-h-[186px] flex-col justify-between gap-2">
      <span className="flex items-center justify-between text-xs"><span className="font-semibold tracking-[2px]">MUSCLEHUB</span><span className="rounded-full bg-bg/80 px-3 py-1 text-fg [text-shadow:none]">{status}</span></span>
      <span className="mt-3 flex items-center justify-between">
        <span className="membership-chip grid h-[34px] w-[46px] grid-cols-3 grid-rows-3 overflow-hidden rounded-md">{Array.from({length:9},(_,i)=><span key={i} className="border-[0.5px] border-current opacity-25" />)}</span>
        <span className="text-right text-[10px] tracking-[2px]"><strong className="block text-3xl font-semibold tracking-[3px]">PRO</strong>MEMBERSHIP</span>
      </span>
      <span className="text-lg tracking-[1px] uppercase wrap-anywhere">{name}</span>
      <span className="mt-2 grid grid-cols-3 gap-1 text-xs wrap-anywhere">
        <span><small className="block">VALID THRU</small>{plan.effectiveEndDate.slice(2).split("-").reverse().join(" / ")}</span>
        <span><small className="block">MEMBER</small>{code}</span>
        <span><small className="block">PLAN</small>{plan.planSnapshot.name}</span>
      </span>
    </span>}
  </button>;
}

function Overview({section,gym,member,today}: {section:Section;gym:GymId;member:MemberId;today:IsoDate}) {
  const me = useMe(gym);
  const membership = useMyMembership(gym,member,today);
  const requests = useRequests(gym,member);
  const failed = [me,membership,requests].find(q => q.status === "error");
  if (failed?.status === "error") return <button className={pill} onClick={failed.retry}>Couldn’t load your membership. Try again</button>;
  if (membership.status !== "ready" || me.status !== "ready" || requests.status !== "ready") return <BlockSkeleton lines={4} />;
  const {validity,memberships} = membership.data;
  const plan = memberships.find(m => m.id === validity.membershipId);
  const summary = membershipSummary(validity,memberships);
  const status = validity.status === "frozen" ? "Paused" : validity.status === "cancelled" ? "Inactive" : summary.label;
  const header = section === "overview" ? <div className="flex items-center justify-between gap-2">
    <div className="min-w-0"><p className="truncate text-glass-overline uppercase">{me.data.fullName} · {me.data.memberCode}</p><h1 className="text-glass-title font-semibold">Membership</h1></div>
    <Link className={roundButton} href="/app/notifications" aria-label="Notifications"><AccountIcon name="bell" /></Link>
  </div> : <div className="flex items-center gap-3"><Link href="/app/membership" className={roundButton} aria-label="Back to membership"><AccountIcon name="back" /></Link><h1 className="text-lg font-semibold">{titles[section]}</h1></div>;
  if (!plan) return <>
    {header}
    <div className="flex min-h-[228px] flex-col items-center justify-center gap-2.5 rounded-[20px] border-[1.5px] border-dashed border-border-selected bg-fg/5 px-4 text-center">
      <Image src="/images/member/membership/membership.svg" alt="" width={28} height={28} />
      <h2 className="text-glass-heading font-medium">No membership yet</h2>
      <p className="text-glass-body-sm text-fg/70">Your gym assigns your plan at reception.</p>
    </div>
    <StatusBanner icon="info" title="Membership not active yet" detail="Your membership has not been activated yet. Please contact gym administration." />
    {contact}
  </>;
  const left = Math.max(0,plan.planSnapshot.maxFreezeDays-plan.freezeDaysUsed);
  const pending = requests.data.filter(r => r.id === plan.id);
  if (section === "pause" || section === "transfer") return <>{header}
    <RequestForm key={plan.id+section} gym={gym} kind={section} plan={plan} today={today} left={left} pending={pending.find(r=>r.kind===section)} />
  </>;
  if (section === "benefits") return <>{header}
    <div className={panel}><h2 className="text-lg">Pause days</h2><strong className="text-3xl">{left}</strong> of {plan.planSnapshot.maxFreezeDays} left</div>
    <div className={panel+" space-y-4"}><h2 className="text-glass-overline uppercase">Usage history</h2>
      {plan.adjustments.filter(a => a.kind.startsWith("freeze")).map(a => <p key={a.id}>{a.kind === "freeze" ? "Pause" : "Pause ended early"} · {a.daysDelta} days</p>)}
      <p>Membership started · {date(plan.startDate)}</p></div>
    <p className="text-sm">Your allowance comes from your plan when you joined. Reception records any changes.</p>
  </>;
  const upcoming = validity.status === "upcoming";
  const expired = validity.status === "expired";
  const days = upcoming ? daysBetween(today, plan.startDate) : expired ?
    daysBetween(plan.effectiveEndDate, today) : validity.daysLeft;
  const interval = days == null ? status : days + (days === 1 ? " day" : " days");
  const timeline = upcoming ? "Starts in " + interval : expired ? "Ended " + interval + " ago" : interval + " left";
  const banner = validity.status === "expired" ?
    <StatusBanner icon="alert" title={"Your membership expired on " + date(plan.effectiveEndDate)} detail={(summary.action ?? "Renew at reception") + ". Your workouts and progress stay saved."} /> :
    validity.status === "upcoming" ?
    <StatusBanner icon="info" title={"Starts on " + date(plan.startDate)} detail={"Your gym has set up your " + plan.planSnapshot.name + " plan. You can check in from that day."} /> :
    validity.status === "frozen" ?
    <StatusBanner icon="snowflake" title={validity.frozenUntil ? "Paused until " + date(validity.frozenUntil) : "Paused"} detail={"You can’t check in while paused. New end date " + date(plan.effectiveEndDate) + "."} /> :
    validity.status === "active" && summary.tone === "warning" ?
    <StatusBanner icon="clock" title={"Ends on " + date(plan.effectiveEndDate)} detail="Renew at reception to keep checking in. Pause and transfer requests still work." /> : null;
  return <>{header}
    <Card name={me.data.fullName} code={me.data.memberCode} plan={plan} status={status} />
    {(validity.status === "active" || upcoming || expired) && <div className="space-y-2">
    <div className="flex flex-wrap justify-between gap-2 text-xs"><span>{date(plan.startDate)}</span><strong>{timeline}</strong><span>{date(plan.effectiveEndDate)}</span></div>
    <div className="h-1.5 overflow-hidden rounded-full bg-surface-glass"><div className="h-full rounded-full bg-fg" style={{width:(expired ? 100 : Math.max(0,Math.min(100,daysBetween(plan.startDate,today)*100/(daysBetween(plan.startDate,plan.effectiveEndDate)+1))))+"%"}} /></div>
    </div>}
    {banner ?? (summary.action && <p>{summary.action}</p>)}
    {plan.status === "active" ? <div className="grid grid-cols-2 gap-3">{(["pause","transfer"] as const).map(kind =>
      <Link key={kind} className={panel + " flex flex-col gap-2 p-3.5"} href={"/app/membership/"+kind}>
        <span className={roundButton}><Image src={"/images/member/membership/"+kind+".svg"} width={20} height={20} alt="" /></span>
        <span className="capitalize">{kind}</span>
        <span className="text-sm text-fg-muted">{pending.some(r=>r.kind===kind) ? "Requested" : kind === "pause" ? "Up to "+left+" days" : "Request"}</span>
      </Link>)}</div> : <>{!banner && <p className={panel}>{summary.detail}</p>}{contact}</>}
    {plan.planSnapshot.maxFreezeDays ? <Link className={panel+" space-y-3 rounded-[32px]"} href="/app/membership/benefits">
      <h2 className="text-lg font-semibold">Your benefits</h2>
      <p className="flex justify-between text-sm"><span>Pause days</span><span>{left} of {plan.planSnapshot.maxFreezeDays} left</span></p>
      <div className="h-1.5 bg-surface"><div className="h-full bg-fg" style={{width:left*100/plan.planSnapshot.maxFreezeDays+"%"}} /></div>
    </Link> : <div className={panel}>No extra benefits on this plan yet.</div>}
  </>;
}

function RequestForm({gym,kind,plan,today,left,pending}: {gym:GymId;kind:"pause"|"transfer";plan:MembershipView;today:IsoDate;left:number;pending?:MembershipRequest}) {
  const [start, choose] = useState(today);
  const [days, change] = useState(Math.min(7,left,daysBetween(today,plan.effectiveEndDate)+1));
  const [recipient, sendTo] = useState("");
  const [reason, explain] = useState("");
  const [review, setReview] = useState(false);
  const [busy, lock] = useState(false);
  const [error, fail] = useState("");
  async function submit(value:MembershipRequest,cancel=false) {
    lock(true);
    const result = await requestMembership(gym,value,cancel);
    lock(false);
    if (!result.ok) fail(result.message);
    else {fail("");setReview(false);}
  }
  if (pending) return <>
    <div className={panel+" space-y-4 rounded-[32px] py-8 text-center"}>
      <h2 className="text-lg font-semibold">{pending.kind === "pause" ? "Pause requested" : "Transfer requested"}</h2>
      <p>{pending.kind === "pause" ? date(pending.start)+" – "+date(addDays(pending.start,pending.days-1))+" · "+pending.days+" days" : "To "+pending.recipient}</p>
      <p>Your membership stays unchanged until reception approves the request.</p>
    </div>
    <ol className={panel+" space-y-4"}><li>● Requested</li><li>○ Reception review</li><li>○ {pending.kind === "pause" ? "Paused" : "Both members confirm at reception"}</li></ol>
    <button className={pill} disabled={busy} onClick={() => submit(pending,true)}>Cancel request</button>
    {error && <p role="alert">{error}</p>}
  </>;
  const pause = kind === "pause";
  if (plan.status !== "active" || (pause && (!left || plan.freezeCountUsed >= plan.planSnapshot.maxFreezeCount))) return <>
    <div className={panel}><h2>{pause ? "Pause" : "Transfer"} isn’t available right now</h2><p>Check your membership status and remaining allowance with reception.</p></div>{contact}
  </>;
  const max = Math.min(left,daysBetween(start,plan.effectiveEndDate)+1);
  return <form className="flex flex-col gap-4" onSubmit={e => {
    e.preventDefault();
    if (!review) { setReview(true); return; }
    void submit(pause ? {kind:"pause",id:plan.id,start,days} : {kind:"transfer",id:plan.id,recipient,reason});
  }}>
    <p>{pause ? left+" of "+plan.planSnapshot.maxFreezeDays+" pause days left" : "Give the rest of your membership to someone else. Reception checks eligibility, any fee and the days that move."}</p>
    <div className={panel+" space-y-4 rounded-[32px]"}>
      {pause ? <>
        <label className="flex flex-wrap items-center justify-between gap-1">Start<input className={pill} type="date" min={today} max={plan.effectiveEndDate} value={start} required disabled={review} onChange={e => {const value=e.target.value as IsoDate; if (value) {choose(value);change(Math.max(1,Math.min(days,daysBetween(value,plan.effectiveEndDate)+1)));}}} /></label>
        <div className="flex flex-wrap items-center gap-2"><span className="mr-auto">Days</span>{days} days
          {!review && <><button type="button" className={roundButton} aria-label="Fewer days" disabled={days<=1} onClick={()=>change(days-1)}>−</button>
          <button type="button" className={roundButton} aria-label="More days" disabled={days>=max} onClick={()=>change(days+1)}>+</button></>}
        </div>
        <p>Back on {date(addDays(start,days))}. If approved, your membership ends on {date(addDays(plan.effectiveEndDate,days))} instead of {date(plan.effectiveEndDate)}.</p>
      </> : <>
        <label className="block">Transfer to<input className={panel+" mt-2 w-full"} placeholder="Phone number or MH- code" disabled={review} required maxLength={15} value={recipient} onChange={e=>sendTo(e.target.value)} /></label>
        <label className="block">Reason (optional)<input className={panel+" mt-2 w-full"} disabled={review} maxLength={300} value={reason} onChange={e=>explain(e.target.value)} /></label>
      </>}
    </div>
    <p className="text-sm">{pause ? "Reception approves pause requests. You can’t check in while paused." : "Nothing changes until reception completes the transfer. Both members confirm in person."}</p>
    {error && <p role="alert">{error}</p>}
    <button className={primary} disabled={busy || (pause && days>max)}>{review ? pause ? "Request pause" : "Send request" : "Review request"}<Arrow /></button>
    {review && <button className={pill} type="button" onClick={()=>{setReview(false);fail("");}}>Edit request</button>}
  </form>;
}
