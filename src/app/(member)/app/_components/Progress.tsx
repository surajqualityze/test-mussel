"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { useGate } from "@/features/auth/components/SessionGate";
import { useGymClock, useMyStreaks, useMyVisits, useClosedDays } from "@/features/member/data";
import { calendarDays, formatDay, monthDates, openDaysSoFar } from "@/features/member/home-model";
import { useMeasurements, record } from "@/features/progress/data";
import { addDays, daysBetween, isoWeekStart } from "@/lib/iso-date";
import { useTraining } from "@/features/workout/data";
import { totals } from "@/features/workout/history";
import type { GymId, MemberId, IsoDate } from "@/types/primitives";
import type { BodyMetric, BodyMetricType } from "@/types/domain/progress";
import { AccountIcon, MemberPhoto, accountColumn, roundButton } from "./AccountUI";
import { panel, primary, Arrow, pill, Overlay } from "./workout/TrainingUI";
import { BlockSkeleton } from "./home/BlockState";

type Scope = {gym:GymId;member:MemberId;today:IsoDate};
const tabs = ["Body","Strength","Consistency"];

export function Progress({initial=0}:{initial?:number}) {
  const session = useGate()?.session;
  const clock = useGymClock();
  const [tab,select] = useState(initial);
  if (!session?.memberId || !clock) return null;
  const scope = {gym:session.gymId,member:session.memberId,today:clock.today};
  return <div className={accountColumn}>
    <MemberPhoto name={tab === 1 ? "settings" : "progress"} />
    <div className="flex items-center justify-between">
      <h1 className="text-glass-title font-semibold">{tab === 2 ? "Insights" : tab === 1 ? "Strength" : "Progress"}</h1>
      <Link href="/app/notifications" aria-label="Notifications" className={roundButton}><AccountIcon name="bell" /></Link>
    </div>
    <Segments options={tabs} value={tab} select={select} />
    {tab === 0 ? <Body {...scope} /> : <Trends {...scope} strength={tab===1} />}
    <Link className={pill+" grid place-items-center"} href="/app/streaks">Streaks &amp; milestones</Link>
  </div>;
}

function Segments({options,value,select}:{options:string[];value:number;select:(index:number)=>void}) {
  return <div className="flex rounded-full border border-border bg-surface p-1 backdrop-blur-xl">{options.map((label,i)=>
    <button key={label} className="min-h-11 flex-1 rounded-full text-sm aria-pressed:bg-fg aria-pressed:text-bg" aria-pressed={i===value} onClick={()=>select(i)}>{label}</button>)}</div>;
}

function Plot({points,unit}: {points:{day:IsoDate;value:number}[];unit:string}) {
  if (!points.length) return <p className="py-5">No entries in this range.</p>;
  const low = Math.min(...points.map(p=>p.value));
  const high = Math.max(...points.map(p=>p.value));
  const start = points[0].day;
  const end = points.at(-1)!.day;
  const xy = points.map(p=>({x:daysBetween(start,p.day)*308/Math.max(1,daysBetween(start,end))+6,y:105-(p.value-low)*94/(high-low||1)}));
  return <>
    <svg viewBox="0 0 320 120" role="img" aria-label={points.map(p=>formatDay(p.day)+" "+p.value+unit).join(", ")} className="mt-4 w-full">
      {[10,42,74,106].map(y=><line key={y} x1={0} x2={320} y1={y} y2={y} stroke="currentColor" opacity=".25" />)}
      {xy.map(({x,y},i)=><g key={points[i].day}>
        {!!i && daysBetween(points[i-1].day,points[i].day)<=60 && <line x1={xy[i-1].x} y1={xy[i-1].y} x2={x} y2={y} stroke="currentColor" strokeWidth={2} />}
        <circle cx={x} cy={y} r={i===xy.length-1?5:3} fill="currentColor"><title>{points[i].day} · {points[i].value} {unit}</title></circle>
      </g>)}
    </svg>
    <div className="flex justify-between text-xs text-fg-muted"><span>{formatDay(start)}</span>{end!==start && <span>{formatDay(end)}</span>}</div>
  </>;
}

function Body({gym,member,today}:Scope) {
  const result = useMeasurements(gym,member);
  const [index,select] = useState(0);
  const [range,setRange] = useState(1);
  const [editing,edit] = useState(false);
  const [message,notify] = useState("");
  if (result.status === "loading") return <BlockSkeleton lines={4} />;
  if (result.status === "error") return <button className={pill} onClick={result.retry}>Retry loading measurements</button>;
  const {types,entries} = result.data;
  const type = types[index];
  const all = entries.filter(e=>e.metricTypeId===type.id);
  const latest = all.at(-1);
  const limit = addDays(today,-[30,90,180,365,100000][range]);
  const points = all.filter(e=>e.measuredOn>=limit).map(e=>({day:e.measuredOn,value:e.value}));
  const prior = all.findLast(e=>e.measuredOn<=addDays(today,-30));
  return <>
    <div className={panel+" rounded-[32px]"}>
      <p className="text-sm">{type.label}</p>
      <p className="mb-2"><strong className="text-4xl">{latest?.value ?? "—"}</strong> {type.unit}</p>
      {prior && latest && prior.id!==latest.id && <p className="mb-3 text-sm">{(latest.value-prior.value).toFixed(1)} {type.unit} since {formatDay(prior.measuredOn)}</p>}
      <Segments options={["1M","3M","6M","1Y","All"]} value={range} select={setRange} />
      <Plot points={points} unit={type.unit} />
    </div>
    <button className={pill} onClick={()=>edit(true)}>Log measurement</button>
    {message && <p role="status">{message}</p>}
    <h2 className="text-lg font-semibold">Body metrics</h2>
    <div className="grid gap-2">{types.map((t,i)=>{
      const entry = entries.findLast(e=>e.metricTypeId===t.id);
      return <button key={t.id} className={panel+" flex min-h-12 items-center gap-3 py-2 text-left aria-pressed:border-fg"} aria-pressed={i===index} onClick={()=>{select(i);window.scrollTo(0,0);}}>
        <Image src={"/images/member/progress/"+(t.unit==="cm"?"target":"metrics")+".svg"} width={20} height={20} alt="" />
        <span className="flex-1">{t.label}{entry && <small className="block">Logged {formatDay(entry.measuredOn)}</small>}</span>
        <strong>{entry?.value ?? "—"} {t.unit}</strong>
      </button>;
    })}</div>
    {points.length > 0 && <details className={panel}><summary>{type.label} history</summary>{points.slice().reverse().map(p=><p key={p.day} className="mt-3 flex justify-between"><span>{p.day}</span><span>{p.value} {type.unit}</span></p>)}</details>}
    {editing && <Entry gym={gym} member={member} today={today} types={types} initial={index} entries={entries} close={()=>edit(false)} saved={i=>{select(i);edit(false);notify("Measurement saved");}} />}
  </>;
}

function Entry({gym,member,today,types,entries,initial,close,saved}:Scope & {types:BodyMetricType[];entries:BodyMetric[];initial:number;close:()=>void;saved:(i:number)=>void}) {
  const [index,select] = useState(initial);
  const [day,set] = useState(today);
  const [message,fail] = useState("");
  const [busy,lock] = useState(false);
  const type = types[index];
  const existing = entries.find(e=>e.metricTypeId===type.id && e.measuredOn===day);
  return <Overlay title="Log measurement" close={close}>
    <form className="grid gap-4" onSubmit={async e=>{
      e.preventDefault();
      const form = new FormData(e.currentTarget);
      const value = Number(form.get("value"));
      const previous = entries.findLast(row=>row.metricTypeId===type.id && row.measuredOn<=day && row.measuredOn>=addDays(day,-7));
      if (type.unit==="kg" && previous && Math.abs(value/previous.value-1)>0.1 && !window.confirm("This weight differs by more than 10% from a recent entry. Save it?")) return;
      lock(true);
      const result = await record(gym,{memberId:member,metricTypeId:type.id,measuredOn:day,value,note:String(form.get("note"))||null});
      lock(false);
      if(result.ok) saved(index);
      else fail(result.fieldErrors ? Object.values(result.fieldErrors).join(" ") : result.message);
    }}>
      <label>Measurement<select className={panel+" block w-full bg-bg"} value={index} onChange={e=>select(Number(e.target.value))}>{types.map((t,i)=><option key={t.id} value={i}>{t.label}</option>)}</select></label>
      <label>Date<input className={panel+" block w-full"} type="date" value={day} max={today} required onChange={e=>set(e.target.value as IsoDate)} /></label>
      <label>Value ({type.unit})<input key={type.id+day} name="value" type="number" inputMode="decimal" step="0.1" min="0.1" defaultValue={existing?.value} required className={panel+" block w-full"} /></label>
      <label>Note (optional)<input key={type.id+day} name="note" defaultValue={existing?.note ?? ""} maxLength={300} className={panel+" block w-full"} /></label>
      {message && <p role="alert">{message}</p>}
      <button disabled={busy} className={primary}>{existing?"Update measurement":"Save measurement"}<Arrow /></button>
    </form>
  </Overlay>;
}

function Trends({gym,member,today,strength}:Scope & {strength:boolean}) {
  const [range,select] = useState(0);
  const training = useTraining(gym,member);
  const streak = useMyStreaks(gym,member);
  const dates = monthDates(today);
  const visits = useMyVisits(gym,member,dates[0],today);
  const closed = useClosedDays(gym,dates);
  const failed = [training,streak,visits,closed].find(q=>q.status==="error");
  if (failed?.status==="error") return <button onClick={failed.retry} className={pill}>Retry loading trends</button>;
  if (training.status!=="ready" || streak.status!=="ready" || visits.status!=="ready" || closed.status!=="ready") return <BlockSkeleton lines={5} />;
  const completed = training.data.history.filter(w=>w.status==="completed");
  const count = [8,26,52][range];
  const weeks = Array.from({length:count},(_,i)=>{
    const day = addDays(isoWeekStart(today),7*(i-count+(strength?0:1)));
    const sessions = completed.filter(w=>isoWeekStart(w.gymDate)===day);
    return {day,value:strength?totals(sessions).volume:sessions.length};
  });
  const goal = streak.data.weeklyGoal.target;
  const peak = Math.max(goal,...weeks.map(w=>w.value));
  const days = calendarDays(dates,today,visits.data,closed.data);
  const visitsByDay = days.filter(d=>d.visited&&!d.closed&&!d.isFuture).length;
  const records = training.data.catalogue.flatMap(e=>{
    const sets = completed.flatMap(w=>w.exercises.filter(x=>x.exerciseId===e.id).flatMap(x=>x.sets)).filter(s=>s.completedAt && !s.isWarmup && s.weightKg && s.reps);
    const best = sets.sort((a,b)=>b.weightKg!-a.weightKg! || b.reps!-a.reps! || a.completedAt!.localeCompare(b.completedAt!))[0];
    return best && best.completedAt!.slice(0,10)>=addDays(today,-30) ? [{name:e.name,set:best}] : [];
  });
  return <>
    <Segments options={["8 weeks","6 months","1 year"]} value={range} select={select} />
    {strength ? <>
      <div className={panel+" rounded-[32px]"}>
        <h2>Weekly training volume</h2><p className="mt-5"><strong className="text-2xl">{weeks.at(-1)?.value.toLocaleString()}</strong> kg last week</p>
        <Plot unit=" kg" points={weeks} />
      </div>
      <div className={panel+" space-y-4 rounded-[32px]"}><h2>Recent personal records · 30 days</h2>
        {!records.length && <p>No new weight records yet.</p>}
        {records.map(r=><p key={r.name} className="flex items-center gap-3"><AccountIcon name="trophy" />{r.name} · {r.set.weightKg} kg × {r.set.reps}</p>)}
      </div>
      <p className="text-sm">Volume uses completed working sets. The current week is added when it ends.</p>
    </> : <>
      <div className={panel+" space-y-4 rounded-[32px]"}>
        <h2>Workouts per week</h2>
        <div className="flex h-32 items-end justify-between gap-0.5 border-b border-border">
          {weeks.map(w=><span key={w.day} role="img" aria-label={w.day+" · "+w.value+" workouts"} className={"max-w-7 flex-1 rounded-t-md "+(w.value>=goal?"bg-fg":"bg-fg/50")} style={{height:w.value/peak*100+"%"}} />)}
        </div>
        <div className="flex justify-between text-xs"><span>{formatDay(weeks[0].day)}</span><span>This week</span></div>
        <p className="text-sm">White bars meet your current goal of {goal}. Workout streak · {streak.data.workout.current} weeks.</p>
      </div>
      <div className={panel+" space-y-3 rounded-[32px]"}>
        <h2>{formatDay(today,{month:"long"})} attendance · {visitsByDay} of {openDaysSoFar(days)} open days</h2>
        <div className="grid grid-cols-7 gap-1 text-center text-xs">
          {"MTWTFSS".split("").map((c,i)=><span key={i}>{c}</span>)}
          {days.map((d,i)=>{
            const minutes = visits.data.filter(v=>v.gymDate===d.date && v.status!=="voided").reduce((n,v)=>n+(v.durationSeconds??0),0)/60;
            return <span key={d.date} title={d.date+" · "+Math.floor(minutes)+" min"} className={"h-6 rounded-md "+(d.visited?"bg-fg":d.closed?"border border-border":"bg-surface")} style={{gridColumnStart:i===0?new Date(d.date).getUTCDay()||7:undefined,opacity:d.visited?Math.min(1,0.45+minutes/120):1}} />;
          })}
        </div>
        <p className="text-xs">Brighter days show longer visits. Outlined days were closed.</p>
      </div>
    </>}
    <Link href="/app/history" className={pill+" grid place-items-center"}>Workout history</Link>
  </>;
}
