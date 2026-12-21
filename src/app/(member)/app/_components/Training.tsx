"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useGate } from "@/features/auth/components/SessionGate";
import { useGymClock } from "@/features/member/data";
import { changeTraining, useCoaching } from "@/features/training/data";
import { formatDay, formatTime } from "@/features/member/home-model";
import type { Booking, Coach, Offer, TrainingAction, TrainingView } from "@/services/contracts/training";
import type { GymId, IsoDate, IsoInstant, MemberId } from "@/types/primitives";
import { AccountIcon, MemberPhoto, accountColumn, roundButton } from "./AccountUI";
import { BlockSkeleton } from "./home/BlockState";
import { Overlay, pill } from "./workout/TrainingUI";

const trainers = {
  kavya:{name:"Kavya Rao",handle:"@kavya.trains",focus:["Strength","Muscle building","Functional","Mobility"]},
  rohan:{name:"Rohan Iyer",handle:"@rohan.trains",focus:["Strength","Sports"]},
};
const coaches:Coach[]=["kavya","rohan"];
const path=(view:string,params:Record<string,string>={})=>"/app/training?"+new URLSearchParams({view,...params});
const card="rounded-[24px] border border-border-strong bg-surface-glass p-4 backdrop-blur-[22px]";
const solid="flex min-h-14 items-center justify-center rounded-full bg-fg px-4 text-center text-glass-label text-bg disabled:opacity-60";
const soft=pill+" flex min-h-14 items-center justify-center text-center";
const money=(paise:number)=>"₹"+(paise/100).toLocaleString("en-IN");
const title=(o:Offer)=>o.category+" · "+(o.buddy?"Buddy ":"Single ")+o.sessions;
const time=(s:string)=>formatTime(s,"Asia/Kolkata");
const dayOf=(s:string)=>new Date(Date.parse(s)+19800000).toISOString().slice(0,10) as IsoDate;
const when=(s:string)=>formatDay(dayOf(s))+", "+time(s);
const open=(b:Booking)=>b.status==="Confirmed" || b.status==="Pending";
const rules=<div className="divide-y divide-border rounded-[20px] border border-border-strong bg-surface px-4 py-2 text-glass-body-sm backdrop-blur-[12px]">
  {["Book up to 14 days ahead, at least 12 hours before.","Your trainer confirms each request.","Cancel 12 hours or more before · No session used","Cancel later or miss a confirmed session · 1 session used","Trainer cancels · No session used"].map(text=><p className="py-2.5" key={text}>{text}</p>)}
</div>;

function Photo({coach,size=52}:{coach:Coach;size?:number}) {
  return process.env.NODE_ENV==="development"?<Image alt="" src={"/local-member-photo/"+coach} width={size} height={size} unoptimized className="shrink-0 rounded-[18px] object-cover" style={{width:size,height:size}} />:null;
}
function Details({rows}:{rows:[string,ReactNode][]}) {
  return <dl className={card+" divide-y divide-border"}>{rows.map(([label,value])=><div key={label} className="flex justify-between gap-4 py-2 text-glass-body-sm">
    <dt className="text-fg-muted">{label}</dt><dd className="text-right wrap-anywhere">{value}</dd>
  </div>)}</dl>;
}
function Trainers({all=false}:{all?:boolean}) {
  const [query,search]=useState("");
  const [filter,choose]=useState("All");
  const visible=coaches.filter(k=>(trainers[k].name+" "+trainers[k].handle).toLowerCase().includes(query.trim().toLowerCase()) && (filter==="All" || (filter==="Buddy packs"?k==="kavya":trainers[k].focus.includes(filter))));
  return <>
    {all && <>
      <label>Search<input className={card+" mt-2 block w-full rounded-2xl"} value={query} onChange={e=>search(e.target.value)} placeholder="Name or @username" /></label>
      <div className="flex flex-wrap gap-2">{["All","Strength","Mobility","Weight loss","Buddy packs"].map(f=><button key={f} className={pill+" aria-pressed:bg-fg aria-pressed:text-bg"} aria-pressed={filter===f} onClick={()=>choose(f)}>{f}</button>)}</div>
      <p>{visible.length} trainers offer personal training</p>
    </>}
    {visible.map(k=><Link key={k} href={path("profile",{coach:k})} className={card+" flex items-center gap-3"}>
      <Photo coach={k} size={76} /><div className="flex-1"><h2 className="font-medium">{trainers[k].name}</h2>
        <p className="text-xs text-fg-muted">{trainers[k].focus.join(" · ")}</p>
        <p className="mt-2 text-sm">{k==="kavya"?"Single and Buddy · from ₹850 each":"Single only · from ₹950"} a session</p>
      </div><AccountIcon name="chevron" />
    </Link>)}
    {!visible.length && <button className={soft} onClick={()=>{search("");choose("All");}}>No matches · Clear filters</button>}
  </>;
}

function PackageCard({data, detail=false}:{data:TrainingView; detail?:boolean}) {
  const content = <>
    <div className="flex justify-between"><span>Strength · Single 24</span><span className="text-sm">{data.expires<dayOf(data.now)?"Expired":data.remaining?"Active":"No sessions left"}</span></div>
    <p className="text-xs">PT-0142 · Kavya Rao</p>
    <p><strong className="text-3xl font-normal">{data.remaining}</strong> of 24 sessions left</p>
    <div className="h-2 overflow-hidden rounded-full bg-surface-glass"><div className="h-full rounded-full bg-fg" style={{width:100*(24-data.remaining)/24+"%"}} /></div>
    <p className="text-sm">Valid until {formatDay(data.expires,{year:"numeric",month:"short",day:"numeric"})}</p>
  </>;
  return detail ? <div className={card+" space-y-3"}>{content}</div> :
    <Link href={path("package")} className={card+" space-y-3"}>{content}</Link>;
}

function Sessions({items}:{items:Booking[]}) {
  return items.length?<div className={card+" divide-y divide-border"}>{items.map(b=><Link key={b.id} href={path("booking",{id:b.id})} className="flex flex-wrap items-center justify-between gap-2 py-4 text-sm">
    <span>{when(b.start)}<small className="block text-fg-muted">{b.focus}</small></span>
    <span className="rounded-full bg-surface px-3 py-1 text-xs">{b.status}</span>
  </Link>)}</div>:<p className={card}>No sessions here yet.</p>;
}

export function TrainingScreen() {
  const session=useGate()?.session;
  const clock=useGymClock();
  const query=useSearchParams();
  if(!session?.memberId || !clock)return null;
  return <TrainingPages key={query.toString()} gym={session.gymId} member={session.memberId} minute={clock.now.slice(0,16)} />;
}

function TrainingPages({gym,member,minute}:{gym:GymId;member:MemberId;minute:string}) {
  const data=useCoaching(gym,member,minute);
  const router=useRouter();
  const query=useSearchParams();
  const page=query.get("view")??"home";
  const coach:Coach=query.get("coach")==="rohan"?"rohan":"kavya";
  const person=trainers[coach];
  const first=person.name.split(" ")[0];
  const [buddy,compare]=useState(query.get("type")==="buddy" && coach==="kavya");
  const [sheet,show]=useState(false);
  const [filter,select]=useState("All");
  const [day,pick]=useState<IsoDate | null>(null);
  const [slot,choose]=useState<IsoInstant | null>(null);
  const [reason,explain]=useState("");
  const [error,fail]=useState("");
  const [busy,lock]=useState(false);
  if(data.status==="loading")return <BlockSkeleton lines={5} />;
  if(data.status==="error")return <button onClick={data.retry} className={soft}>Retry personal training</button>;
  const d=data.data;
  const upcoming=d.bookings.filter(open).sort((a,b)=>a.start.localeCompare(b.start));
  const past=d.bookings.filter(b=>!open(b)).sort((a,b)=>b.start.localeCompare(a.start));
  const valid=d.active && d.expires>=dayOf(d.now) && d.remaining>d.reserved;
  const wait=d.waiting;
  const book=<Link className={solid} href={path("slots")}>Book a session</Link>;
  const packages=<Link className={soft} href={path("packages",{coach})}>Compare packages</Link>;
  const my=<Link href={path("trainer")} className={soft}>My trainer</Link>;
  const history=<Link href={path("history")} className={soft}>Session history</Link>;
  const waiting=wait && <Link href={path("waiting")} className={card}>{title(wait.offer)} · Waiting for payment</Link>;
  const offer=d.offers.find(o=>o.id===query.get("offer") && (coach==="kavya" || (!o.buddy && o.category!=="Functional")));
  const booking=d.bookings.find(b=>b.id===query.get("id"));
  const selected=d.slots.find(s=>s.start===query.get("start"));
  const dates=[...new Set(d.slots.map(s=>dayOf(s.start)))];
  const firstAvailable = d.slots.find(s => s.available);
  const date = day ?? dayOf(firstAvailable?.start ?? d.now);
  async function act(action:TrainingAction,to?:string) {
    if(busy)return;
    lock(true);fail("");
    const result=await changeTraining(gym,action);
    lock(false);
    if(!result.ok){fail(result.message);return;}
    show(false);
    if(action.type==="book")router.replace(path("sent",{id:result.data.bookings.at(-1)!.id}));
    else if(to)router.replace(to);
  }
  function screen(heading:string,body:ReactNode,back=path("home")) {
    return <div className={accountColumn+" pb-8"}>
      <MemberPhoto name={page==="profile"?coach:"settings"} />
      <div className="flex items-center gap-3"><Link href={back} aria-label="Back" className={roundButton}><AccountIcon name="back" /></Link><h1 className="text-lg font-semibold">{heading}</h1></div>
      {error && !sheet && <p role="alert">{error}</p>}{body}
    </div>;
  }
  const warning=error && <p role="alert">{error}</p>;
  if(page==="home")return screen("Personal training",<>
    {d.active?<div className={card+" space-y-4"}>
      <Link href={path("trainer")} className="flex items-center gap-3"><Photo coach="kavya" /><div><p className="text-glass-overline uppercase">Your trainer</p>Kavya Rao<p className="text-xs">{upcoming.find(b=>b.status==="Confirmed") ? "Next session · "+when(upcoming.find(b=>b.status==="Confirmed")!.start) : "No confirmed sessions"}</p></div></Link>
      <Link href={path("package")} className="block"><span className="text-3xl">{d.remaining}</span> of 24 left · Strength · Single 24</Link>
      <div className="h-2 overflow-hidden rounded-full bg-surface-glass"><div className="h-full rounded-full bg-fg" style={{width:100*(24-d.remaining)/24+"%"}} /></div>
      <div className="grid grid-cols-2 gap-2">{valid && book}{my}</div>
    </div>:my}
    {waiting}
    <div className="mt-2 flex justify-between"><h2 className="text-lg">Trainers</h2><Link href={path("trainers")}>See all ›</Link></div>
    <Trainers />
    <div className="flex justify-between"><h2 className="text-lg">Packages</h2><Link href={path("packages")}>Compare ›</Link></div>
    <div className="grid grid-cols-2 gap-3">{["Single","Buddy"].map(type=><Link href={path("packages",{type:type.toLowerCase()})} key={type} className={card}><Image src={"/images/member/training/"+type.toLowerCase()+".svg"} alt="" width={20} height={20} />{type}</Link>)}</div>
    <Link className={soft} href={path("package")}>My PT package</Link>{history}
  </>,"/app");
  if(page==="trainers")return screen("Trainers",<><Trainers all /><p className="text-sm">Only approved trainers appear here. Their other clients stay private.</p></>);
  if(page==="profile")return screen("Trainer",<>
    <div className="mt-[min(28dvh,230px)]"><span className="rounded-full bg-fg px-3 py-1 text-xs text-bg">Verified by the gym</span>
      <h2 className="mt-3 text-glass-title">{person.name}</h2><p>Personal trainer at MuscleHub</p></div>
    <div className={card+" space-y-4"}><p className="text-glass-overline uppercase">Specialises in</p><div className="flex flex-wrap gap-2">{person.focus.map(f=><span key={f} className={pill+" grid place-items-center"}>{f}</span>)}</div>
      <p>English · Hindi{coach==="kavya" && " · Kannada"}</p><p>{coach==="kavya"?"One-to-one and Buddy sessions":"One-to-one sessions"}</p></div>
    {packages}{coach==="kavya" && valid && book}
  </>,path("trainers"));
  if(page==="packages")return screen("Packages with "+first,<>
    {coach==="kavya" && <div className="grid grid-cols-2 rounded-full border border-border bg-surface p-1">{["Single","Buddy"].map((type,i)=><button key={type} className="min-h-11 rounded-full aria-pressed:bg-fg aria-pressed:text-bg" aria-pressed={buddy===!!i} onClick={()=>compare(!!i)}>{type}</button>)}</div>}
    {valid && coach==="kavya" && !buddy && <div className={card+" space-y-3"}><p>You already have Strength · Single 24 with Kavya · {d.remaining} left</p>{book}</div>}{waiting}
    {d.offers.filter(o=>o.buddy===buddy && (coach==="kavya" || o.category!=="Functional")).map(o=><Link key={o.id} href={path("offer",{coach,offer:o.id})} className={card+" space-y-3"}>
      <div className="flex items-center gap-4"><span className="text-center text-xs uppercase"><strong className="block text-4xl text-package-count">{o.sessions}</strong>sessions</span>
        <div className="flex-1"><p className="text-2xl">{money(o.pricePaise)}</p><p className="text-xs">{money(o.pricePaise/o.sessions)} / session</p>{buddy && <p className="text-xs">2 members · {money(o.pricePaise/o.sessions/2)} each</p>}</div>
        <span className={roundButton}><AccountIcon name="chevron" /></span></div>
      <div className="flex flex-wrap justify-between border-t border-border pt-3 text-xs"><span>Valid for {o.months} mo</span>{o.category}</div>
    </Link>)}
    {buddy && <p className={card}>Shared pool, joint sessions. You and your buddy train together. Each joint session uses one from the shared total. Confirm the terms at reception.</p>}
  </>);
  if(page==="offer" && offer)return screen("Package",<>
    <p className="text-glass-overline uppercase">{offer.category} · {offer.buddy?"Buddy":"Single"}</p>
    <h2 className="text-glass-title">{offer.sessions} sessions</h2>
    <p>{money(offer.pricePaise)} · {money(offer.pricePaise/offer.sessions)} a session</p>
    <Details rows={[["Session length","60 min"],["Valid for",offer.months+" mo"],["Starts","When reception records payment"],["Trainer",person.name],["Type",offer.buddy?"Buddy · 2 people":"Single · just you"]]} />
    <h2 className="text-lg">Package rules</h2>{rules}
    {wait?waiting:<button className={solid} onClick={()=>show(true)}>Request package</button>}
    {sheet && <Overlay title={"Request "+title(offer)} close={()=>show(false)}>
      <Details rows={[["Trainer",person.name],["Price",money(offer.pricePaise)],["Sessions",offer.sessions+" · 60 min"],["Valid for",offer.months+" mo from payment"]]} />
      <p className="text-sm">Pay at reception by cash, UPI or bank transfer. Your package starts when they record it.</p>{warning}
      <button className={solid} disabled={busy} onClick={()=>act({type:"request",trainer:coach,offer:offer.id},path("waiting"))}>Send request</button>
    </Overlay>}
  </>,path("packages",{coach,type:offer.buddy?"buddy":"single"}));
  if(page==="waiting" && wait)return screen("My PT package",<>
    <div className={card+" space-y-3"}><h2>{title(wait.offer)}</h2><p>Waiting for payment</p><p className="text-sm">{trainers[wait.trainer].name} · {when(wait.requested)}</p><p><strong className="text-3xl">{money(wait.offer.pricePaise)}</strong> to pay at reception</p></div>
    <div className={card+" space-y-3"}><p>Requested</p><p>Pay at reception by cash, UPI or bank transfer.</p><p>Your package starts when reception records payment. You can then request sessions.</p></div>
    <button className={soft} disabled={busy} onClick={()=>act({type:"withdraw"},path("home"))}>Cancel request</button>
  </>);
  if(!d.active)return screen(page==="trainer"?"My trainer":"My PT package",<>
    <h2 className="mt-12 text-glass-title">{page==="trainer"?"No trainer yet":"No active PT package"}</h2><p>Personal training is separate from your gym membership. Compare packages and pick a trainer.</p>
    {waiting}<Link className={solid} href={path("trainers")}>Find a trainer</Link>{packages}
  </>);
  if(page==="trainer")return screen("My trainer",<>
    <div className={card+" space-y-4"}><div className="flex items-center gap-3"><Photo coach="kavya" size={64} /><div>Kavya Rao<p className="text-sm">@kavya.trains</p><small>Verified by the gym</small></div></div>
      <div className="grid grid-cols-2 gap-2">{valid && book}<Link className={soft} href={path("profile")}>Profile</Link></div>
      <p className="text-sm">For now, talk to Kavya at the gym.</p>
    </div>
    <PackageCard data={d} /><h2 className="text-lg">Upcoming</h2><Sessions items={upcoming} />
    {history}
    <Link href={path("recommendation")} className={card}>Kavya’s workout recommendation ›</Link>
    <button className={soft} onClick={()=>show(true)}>What Kavya can see</button>
    {sheet && <Overlay title="What Kavya can see" close={()=>show(false)}>
      <form className="grid gap-4" onSubmit={e=>{e.preventDefault();const values=new FormData(e.currentTarget);void act({type:"privacy",value:{workouts:values.has("workouts"),attendance:values.has("attendance"),streaks:values.has("streaks")}});}}>
        {(["workouts","attendance","streaks"] as const).map((k,i)=><label key={k} className="flex min-h-12 items-center justify-between">{["Workout logs","Gym attendance","Streak & milestones"][i]}<input name={k} type="checkbox" role="switch" className="size-6" defaultChecked={d.privacy[k]} /></label>)}
        <p className={card}>Your payments, contact details and body measurements stay private.</p>{warning}
        <button disabled={busy} className={solid}>Done</button>
      </form>
    </Overlay>}
  </>);
  if(page==="package")return screen("My PT package",<>
    <PackageCard data={d} detail />
    <Details rows={[["Trainer","Kavya Rao"],["Purchased","24 sessions"],["Completed",past.filter(b=>b.status==="Completed").length],["Late cancellations",past.filter(b=>b.status==="Late cancellation").length],["Remaining",d.remaining],["Booked ahead",d.reserved+" confirmed · "+upcoming.filter(b=>b.status==="Pending").length+" waiting"],["Started",formatDay(d.started)],["Valid until",formatDay(d.expires)],["You paid","₹26,400 at reception"]]} />
    {valid && book}{waiting}{history}{packages}
  </>);
  if(page==="history")return screen("Session history",<>
    <div className="grid grid-cols-3 gap-2">{["Completed","Late cancellation","No-show"].map(s=><div className={card+" p-2 text-xs"} key={s}><strong className="block text-2xl">{past.filter(b=>b.status===s).length}</strong>{s}</div>)}</div>
    <div className="flex flex-wrap gap-2">{["All","Completed","Cancelled"].map(f=><button key={f} className={pill+" aria-pressed:bg-fg aria-pressed:text-bg"} aria-pressed={filter===f} onClick={()=>select(f)}>{f}</button>)}</div>
    <Sessions items={past.filter(b=>filter==="All" || (filter==="Completed"?b.status==="Completed":["Late cancellation","Cancelled","Withdrawn"].includes(b.status)))} />
  </>,path("trainer"));
  if(page==="slots" && valid && !firstAvailable) return screen("Choose a slot", <p className={card} role="status">No sessions are available in the next 14 days.</p>, path("trainer"));
  if(page==="slots" && valid)return screen("Choose a slot",<>
    <div className={card+" flex items-center gap-3"}><Photo coach="kavya" size={44} /><div>Kavya Rao<p className="text-xs">Using Strength · Single 24 · PT-0142 · {d.remaining} left</p></div></div>
    <div className="flex gap-2 overflow-x-auto">{dates.map(v=><button key={v} className="min-h-14 min-w-14 rounded-2xl border border-border bg-surface px-2 text-xs aria-pressed:bg-fg aria-pressed:text-bg disabled:opacity-50" disabled={!d.slots.some(s=>dayOf(s.start)===v && s.available)} aria-pressed={v===date} onClick={()=>{pick(v);choose(null);}}>{formatDay(v,{weekday:"short",day:"numeric"})}</button>)}</div>
    <p>{formatDay(date)} · Kavya Rao</p>
    {["Morning","Evening"].map((label,i)=><div key={label}><h2 className="mb-3 text-glass-overline uppercase">{label}</h2>
      <div className="grid grid-cols-3 gap-2">{d.slots.filter(s=>dayOf(s.start)===date && (time(s.start).includes("am")?0:1)===i).map(s=><button key={s.start} className={card+" rounded-2xl px-1 py-2 text-sm aria-pressed:bg-fg aria-pressed:text-bg disabled:opacity-60"} disabled={!s.available} aria-pressed={slot===s.start} onClick={()=>choose(s.start)}>
        {time(s.start)}<small className="block">{!s.available?"Unavailable":slot===s.start?"Selected":"Open"}</small>
      </button>)}</div></div>)}
    <p className={card}>Book up to 14 days ahead and at least 12 hours before. Sunday is Kavya’s day off.</p>
    {slot && <Link className={solid} href={path("review",{start:slot})}>Review · {when(slot)}</Link>}
  </>,path("trainer"));
  if(page==="review" && selected)return screen("Review booking",<>
    <Details rows={[["Trainer","Kavya Rao"],["When",when(selected.start)],["Package","Strength · Single 24"],["Balance",d.remaining+" left · "+d.reserved+" booked"],["Uses","1 session when it happens"]]} />
    {rules}<p className="text-sm">Unanswered requests expire two hours before the start. No session is used.</p>
    <button disabled={busy || !selected.available} className={solid} onClick={()=>act({type:"book",start:selected.start})}>{selected.available?"Request session":"Slot unavailable"}</button>
  </>,path("slots"));
  if(page==="sent" && booking)return screen("Request sent",<>
    <p>Kavya will confirm or suggest another time.</p><Details rows={[["Status",booking.status],["When",when(booking.start)],["Trainer","Kavya Rao"],["Package","PT-0142 · "+d.remaining+" left"]]} />
    <Link href={path("booking",{id:booking.id})} className={solid}>View booking</Link>{my}
  </>,path("trainer"));
  if(page==="booking" && booking) {
    const lead=Date.parse(booking.start)-Date.parse(d.now);
    const charge=booking.status==="Confirmed" && lead<43200000;
    const pending=booking.status==="Pending";
    return screen("Booking",<>
      <h2 className="text-glass-title">{when(booking.start)}</h2>
      <span className={pill+" grid place-items-center self-start"}>{booking.status}{pending?" · waiting for Kavya":booking.status==="Late cancellation"?" · 1 used":""}</span>
      <Details rows={[["Trainer","Kavya Rao"],["Package","PT-0142 · "+d.remaining+" left"],["Focus",booking.focus],["Requested",when(booking.requested)],pending?["Expires",when(new Date(Date.parse(booking.start)-7200000).toISOString())]:booking.cancelled?["Cancelled by you",when(booking.cancelled)]:["Session length","60 min"]]} />
      {booking.reason && <p>{booking.reason}</p>}
      {open(booking) && lead>0 && <><p>{pending?"Withdraw before confirmation without using a session.":"Cancel 12 hours or more before and no session is used. Later than that, or no check-in, uses one."}</p>
        <button className={soft} onClick={()=>show(true)}>{pending?"Cancel request":"Cancel booking"}</button></>}
      {sheet && <Overlay title={"Cancel "+when(booking.start)+"?"} close={()=>show(false)}>
        <p>{charge?"Cancelling less than 12 hours before uses one session.":"No session will be used."}</p>
        <Details rows={[["Sessions left now",d.remaining],["After cancelling",d.remaining-Number(charge)]]} />
        <label>Reason<input className={card+" block w-full"} maxLength={300} value={reason} onChange={e=>explain(e.target.value)} /></label>
        {warning}<button className={solid} onClick={()=>show(false)}>Keep my booking</button>
        <button className="min-h-12 text-danger-text disabled:opacity-50" disabled={busy || !reason.trim()} onClick={()=>act({type:"cancel",id:booking.id,charge,reason})}>{charge?"Cancel and use 1 session":"Confirm cancellation"}</button>
      </Overlay>}{my}
    </>,path(open(booking)?"trainer":"history"));
  }
  if(page==="recommendation" && d.active) return screen("Recommendation",d.recommendation ? <>
    <div className="mt-16 grid size-[72px] place-items-center rounded-full border border-border bg-surface-glass">
      <Image alt="" width={28} height={28} src="/images/member/training/accepted.svg" />
    </div>
    <h2 role="status" className="text-glass-title">{d.recommendation==="declined"?"Declined":d.recommendation==="accepted"?"Added to Mondays":"Added to my library"}</h2>
    <p>Your gym plan stays in place. {d.recommendation==="accepted"?"Full Body B is your Monday suggestion. You can change it in your schedule.":d.recommendation==="saved"?"You can select Full Body B from Change Plan in Workouts.":"Your schedule hasn’t changed."}</p>
    <Details rows={[["Suggested by","Kavya Rao"],["PT sessions used","None"]]} />
    <Link className={solid} href={path("trainer")}>Back to My trainer</Link>
    <Link className={soft} href="/app/workout">View workouts</Link>
  </> : <>
    <div className={card}><div className="mb-3 flex items-center gap-3"><Photo coach="kavya" /><p>Kavya Rao</p></div><p className="text-glass-body">Try Full Body B for your Monday workout.</p></div>
    <div className={card}><p className="text-glass-overline uppercase">Kavya suggests</p><h2>Full Body B</h2></div>
    <p className={card}>Your assigned plan stays in place. This recommendation uses no personal training credits.</p>
    <button disabled={busy} className={solid} onClick={()=>act({type:"recommendation",value:"accepted"})}>Use it on Mondays</button>
    <button disabled={busy} className={soft} onClick={()=>act({type:"recommendation",value:"saved"})}>Add to my library only</button>
    <button disabled={busy} className={soft} onClick={()=>act({type:"recommendation",value:"declined"})}>Decline</button>
  </>,path("trainer"));
  return screen("Personal training",<><p>This selection is no longer available.</p>{my}</>);
}
