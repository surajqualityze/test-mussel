"use client";

import { useRouter } from "next/navigation";
import { useSearchParam } from "@/features/auth/use-search-param";
import type { MemberAchievement } from "@/types/domain/progress";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useGate } from "@/features/auth/components/SessionGate";
import { useMyStreaks } from "@/features/member/data";
import { acknowledgeAward, useAwards } from "@/features/progress/data";
import { firstName, formatDay } from "@/features/member/home-model";
import { belts } from "@/types/domain/belts";
import type { GymId, IsoDate, MemberId } from "@/types/primitives";
import { AccountIcon, MemberPhoto, accountColumn, roundButton } from "./AccountUI";
import { Arrow, primary, pill, panel, Overlay } from "./workout/TrainingUI";
import { BlockSkeleton } from "./home/BlockState";

function Badge({index}: {index:number}) {
  return <span className="relative size-12 shrink-0">
    <Image src={"/images/member/progress/ring"+index+".svg"} alt="" fill />
    <Image src={"/images/member/progress/disc"+index+".svg"} alt="" width={38} height={38} className="absolute top-[5px] left-[5px]" />
    <Image src={"/images/member/progress/flame"+index+".svg"} alt="" width={15} height={15} className="absolute top-[10px] left-[16px]" />
    <span className="absolute top-[25px] left-[5px] h-[7.5px] w-[38px]" style={{background:"var(--belt-"+index+")"}} />
  </span>;
}

export function Streaks() {
  const session = useGate()?.session;
  if (!session?.memberId) return null;
  return <div className={accountColumn}>
    <MemberPhoto name="progress" />
    <Milestones gym={session.gymId} member={session.memberId} name={firstName(session.fullName ?? "")} />
  </div>;
}

function Milestones({gym,member,name}:{gym:GymId;member:MemberId;name:string}) {
  const streak = useMyStreaks(gym,member);
  const awards = useAwards(gym,member);
  const [info, explain] = useState(false);
  const shared = useSearchParam("share");
  const [choice,select] = useState<number | null | undefined>(undefined);
  const [previewChoice, show] = useState<boolean | undefined>(undefined);
  if (streak.status === "error" || awards.status === "error") return <button className={pill} onClick={()=>{if(streak.status==="error")streak.retry(); if(awards.status==="error")awards.retry();}}>Retry loading milestones</button>;
  if (streak.status !== "ready" || awards.status !== "ready") return <BlockSkeleton lines={4} />;
  const requested = awards.data.findIndex(award => award.id === shared);
  const index = choice === undefined ? requested >= 0 ? requested : null : choice;
  const preview = previewChoice ?? (requested >= 0 && choice === undefined);
  const {current,longest} = streak.data.gym;
  const next = belts[awards.data.length];
  const rule = "Counts consecutive open gym days you checked in. Closed days don’t break it.";
  return <>
    <div className="flex items-center gap-3">
      {index===null ? <Link aria-label="Back to progress" className={roundButton} href="/app/progress"><AccountIcon name="back" /></Link> :
        <button className={roundButton} aria-label="Back" onClick={()=>preview?show(false):select(null)}><AccountIcon name="back" /></button>}
      <h1 className="flex-1 text-lg font-semibold">{index===null ? "Your streak" : preview ? "Share preview" : "Achievement"}</h1>
      {index===null && <button aria-label="How streaks work" className={roundButton} onClick={()=>explain(true)}>ⓘ</button>}
    </div>
    {index!==null && awards.data[index] ? <ShareCard name={name} index={index} day={awards.data[index].context?.date as IsoDate} preview={preview} show={show} /> : <>
      <div className={panel+" flex items-center gap-4"}>
        <Image src="/images/member/progress/flame.svg" width={40} height={40} alt="" />
        <div><strong className="text-4xl">{current}</strong> days<p className="mt-1 text-sm">Current gym streak · longest {longest}</p></div>
      </div>
      {!current && !longest ? <div className={panel+" space-y-5 text-center"}>
        <h2>No milestones yet</h2><p>Check in on open days in a row to build a streak. Your first milestone, White Belt, comes at 24 days.</p>
        <Link href="/app/qr" className={primary}>Show my QR to check in <Arrow /></Link>
      </div> : <>
        {next && <div><p className="mb-2 flex justify-between text-sm"><span>Next · {next.name}</span><span>{next.days-current} days to go</span></p>
          <div className="h-2 rounded-full bg-surface-glass"><div className="h-full rounded-full bg-fg" style={{width:100*current/next.days+"%"}} /></div></div>}
        <div className={panel+" rounded-[32px] p-3"}>{belts.map((b,i)=>{
          const award = awards.data[i];
          return <button key={b.name} disabled={!award} className={"flex min-h-16 w-full items-center gap-3 rounded-[18px] px-2 text-left disabled:opacity-60 "+(i===awards.data.length-1?"border bg-surface":"")} onClick={()=>select(i)}>
            <Badge index={i} /><span className="flex-1">{b.name}<small className="block">{award ? "Earned "+formatDay(award.context?.date as IsoDate) : "Locked · "+(b.days-current)+" days"}</small></span>
            <strong className="text-xl">{b.days}</strong>{!award && <Image alt="" src="/images/member/progress/lock.svg" width={16} height={16} />}
          </button>;
        })}</div>
      </>}
      <p className="text-sm">{rule} Demo levels.</p>
      <Link href="/app/attendance" className={pill+" grid place-items-center"}>Attendance calendar</Link>
      <Link href="/app/insights" className={panel}>Workout streak · {streak.data.workout.current} weeks<br />Longest · {streak.data.workout.longest} weeks</Link>
      {info && <Overlay title="How streaks work" close={()=>explain(false)}><p>{rule} Each gym day counts once, even with multiple visits.</p><p>Meeting the weekly workout goal builds a separate workout streak. Goal changes apply from the following Monday.</p></Overlay>}
    </>}
  </>;
}

function ShareCard({index,name,day,preview,show}:{index:number;name:string;day:IsoDate;preview:boolean;show:(v:boolean)=>void}) {
  const [style,change] = useState(0);
  const [message,notice] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const belt = belts[index];
  const date = formatDay(day,{day:"numeric",month:"short",year:"numeric"});
  async function share(save=false) {
    const card = ref.current;
    if (!card) return;
    try {
      const canvas = document.createElement("canvas");
      canvas.width=1080; canvas.height=1350;
      const c=canvas.getContext("2d")!;
      const css=getComputedStyle(card);
      const gradient=c.createLinearGradient(1080,0,0,1350);
      for(const match of css.backgroundImage.matchAll(/(rgb\([^)]+\)) ([\d.]+)%/g)) gradient.addColorStop(Number(match[2])/100,match[1]);
      c.fillStyle=gradient;c.fillRect(0,0,1080,1350);
      c.strokeStyle=css.color;c.lineWidth=3;c.globalAlpha=.2;
      for(const radius of [330,540,790]){c.beginPath();c.arc(540,350,radius,0,Math.PI*2);c.stroke();}
      c.globalAlpha=1;
      c.drawImage(card.querySelector("img")!,480,288,120,120);
      c.fillStyle=css.color;c.textAlign="center";
      for(const [text,y,size] of [["MUSCLEHUB",120,42],[String(belt.days),735,205],["day streak",815,52],[belt.name,960,76],[name,1140,56],[date,1230,42]] as const) {
        c.font="500 "+size+"px "+css.fontFamily;
        c.fillText(text,540,y,920);
      }
      const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve));
      if(!blob) throw Error();
      const file=new File([blob],belt.name+".png",{type:"image/png"});
      if(save) {
        const a=document.createElement("a");a.href=URL.createObjectURL(file);a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
        notice("Image downloaded");
      } else if (navigator.canShare?.({files:[file]})) {
        await navigator.share({files:[file]});notice("Shared");
      } else notice("Sharing isn’t available here. Save the image to share it from your device.");
    } catch (error) {if (!(error instanceof DOMException && error.name==="AbortError")) notice("Sharing is unavailable. Try saving your card.");}
  }
  return <>
    <div ref={ref} className="mx-auto mt-2 flex min-h-[325px] w-full max-w-[260px] flex-col items-center justify-between overflow-hidden rounded-[24px] p-5 text-center" style={{background:"var(--share-"+style+")",color:style===2?"var(--membership-ink)":"var(--fg)"}}>
      <div className="flex w-full justify-between text-[10px] tracking-widest"><span>MUSCLEHUB</span> STREAK</div>
      <div className="rounded-full border-2 p-4"><Image alt="" src="/images/member/progress/share.svg" width={32} height={32} /></div>
      <p><strong className="block text-5xl">{belt.days}</strong>day streak</p>
      <h2 className="text-lg font-semibold">{belt.name}</h2><span className="text-xs">{belt.days} open days in a row</span>
      <div className="flex w-full justify-between gap-2 border-t border-current pt-3 text-xs"><span className="truncate">{name}</span>{date}</div>
    </div>
    {preview ? <>
      <div className="flex flex-wrap justify-center gap-2">{["Midnight","Glass","Gold"].map((label,i)=><button key={label} className={pill+" aria-pressed:bg-fg aria-pressed:text-bg"} aria-pressed={style===i} onClick={()=>change(i)}>{label}</button>)}</div>
      <p className={panel}>Shows your first name and achievement. Your member ID, contact details, photo, check-in times and gym location stay private.</p>
      {message && <p role="status">{message}</p>}
      <button className={primary} onClick={()=>share()}>Share… <Arrow /></button>
      <button className={pill} onClick={()=>share(true)}>Save image</button>
    </> : <>
      <p>{belt.name} · {belt.days}-day streak</p><p>Reached {date} after {belt.days} open gym days in a row.</p>
      <button className={primary} onClick={()=>show(true)}>Share milestone <Arrow /></button>
    </>}
  </>;
}

export function AwardNotice({ gym, member, award }: { gym: GymId; member: MemberId; award: MemberAchievement }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const index = belts.findIndex(b => b.name === award.achievementKey);
  const belt = belts[index];
  const next = belts[index+1];
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  async function dismiss(href?: string) {
    if (busy) return;
    setBusy(true);
    const result = await acknowledgeAward(gym,member,award.id);
    if (!result.ok) { setBusy(false); setError(result.message); return; }
    dialog.current?.close();
    if (href) router.push(href);
  }
  if (!belt) return null;
  return <dialog ref={dialog} aria-label="Milestone unlocked" onCancel={e => {e.preventDefault();void dismiss();}}
    className="m-auto h-dvh max-h-none w-screen max-w-none overflow-y-auto bg-bg px-4 py-8 text-fg">
    <div className="relative isolate grid min-h-full place-items-center">
      <MemberPhoto name="progress" />
      <div aria-hidden className="fixed inset-0 -z-10 bg-bg/55" />
      <div className={panel+" flex w-full max-w-[361px] flex-col gap-3.5 rounded-[32px] bg-glass-prominent px-7 py-7 text-center motion-safe:animate-in motion-safe:fade-in"}>
        <div aria-hidden className="relative mx-auto grid size-[150px] place-items-center">
          <Image alt="" src="/images/member/progress/halo.svg" fill />
          <div className="flex scale-[2.5]"><Badge index={index} /></div>
        </div>
        <p className="text-glass-overline uppercase">Milestone unlocked</p>
        <h2 className="text-glass-title">{belt.name.split(" ")[0]} <strong className="font-semibold">Belt</strong></h2>
        <p className="text-glass-body text-fg-muted">{belt.days}-day gym streak · reached {formatDay(award.context?.date as IsoDate,{day:"numeric",month:"short",year:"numeric"})}.
          {next && <span className="block">Next up · {next.name} at {next.days} days.</span>}</p>
        {error && <p role="alert">{error}</p>}
        <button className={primary} disabled={busy} onClick={() => dismiss()}>Continue<Arrow /></button>
        <button className={pill+" min-h-14"} disabled={busy} onClick={() => dismiss("/app/streaks?share="+award.id)}>Share milestone</button>
        <button className="min-h-14 text-glass-label" disabled={busy} onClick={() => dismiss("/app/streaks")}>See all milestones</button>
      </div>
    </div>
  </dialog>;
}
