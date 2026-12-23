// MOCK RUNTIME: UI emulation only. Demo passes are local to this scanner tab.
import type { DeskScanner,PassKind,ScanIdentity,ScanResponse } from "@/services/contracts/desk-scanner";
import type { Actor,Runtime } from "../runtime/context";
import type { GymId,IsoInstant } from "@/types/primitives";
import type { DemoData } from "../store/records";
import type { ScanOutcome } from "@/types/domain/attendance";
import { snapshot } from "./coaching";
import { dayHours } from "../rules/attendance";
import { gymDate,zonedInstant } from "../rules/calendar";
import { fail } from "../rules/fail";

export function closeShifts(d:DemoData,now:IsoInstant) {
  for(const shift of d.coaching?.shifts??[]){
    if(shift.end)continue;
    const day=gymDate(shift.start);
    const hours=dayHours(day,d.hours,d.overrides);
    const close=zonedInstant(day,hours.isClosed?"23:59":hours.closesAt);
    if(now>=close) {
      shift.end=close<shift.start?shift.start:close;
      shift.auto=true;
    }
  }
}

type Ticket={kind:PassKind;gym:GymId;id:string;issued:number;inside:string|null;version:string;used:boolean;actor:string};
type Admit=(gym:GymId,a:Actor,token:string,key:string)=>ScanOutcome;
export function createDeskScanner(rt:Runtime,admit:Admit,catchUp:(now:IsoInstant)=>void,leave:(gym:GymId,session:string)=>Promise<void>):DeskScanner{
  const passes=new Map<string,Ticket>();
  let secret:Promise<CryptoKey>|undefined;
  const hmac=()=>secret??=crypto.subtle.generateKey({name:"HMAC",hash:"SHA-256"},false,["sign","verify"]);
  const bytes=new TextEncoder();
  async function staff(gym:GymId){
    await rt.enter();
    const a=rt.actor(gym);
    rt.need(a,"attendance.scan");
    catchUp(a.now);
    const current=rt.data();
    if(current.coaching?.shifts?.some(s=>!s.end)){
      const probe=structuredClone(current);
      closeShifts(probe,a.now);
      if(probe.coaching?.shifts?.some((s,i)=>s.end!==current.coaching?.shifts?.[i].end))
        rt.write(d=>closeShifts(d,a.now));
    }
    return a;
  }
  function identify(kind:PassKind,id:string):{person:ScanIdentity;session:string|null;version:string;token?:string}|null{
    const d=rt.data();
    if(kind==="member"){
      const m=d.members.find(m=>m.id===id&&!m.anonymizedAt&&!m.isTest);
      const credential=d.qrCredentials.find(c=>c.memberId===id&&c.isActive);
      const phone=d.users.find(u=>u.memberId===id)?.demoPhone;
      if(!m||!credential||phone?.pending)return null;
      const session=d.sessions.find(s=>s.memberId===id&&s.status==="open")?.id??null;
      return {person:{id,name:m.fullName,code:m.memberCode,inside:!!session},session,version:credential.id+"-"+(phone?.revision??0),token:credential.token};
    }
    const b=snapshot(d);
    const c=b.coaches.find(c=>c.id===id&&c.status==="active");
    if(!c)return null;
    const session=b.shifts?.find(s=>s.coach===id&&!s.end)?.id??null;
    return {person:{id,name:c.fullName,code:"@"+c.username,inside:!!session},session,version:c.id};
  }
  return {
    async trainers(gym){
      await staff(gym);
      return snapshot(rt.data()).coaches.flatMap(c=>{const identity=identify("trainer",c.id);return identity?[identity.person]:[];});
    },
    async issue(gym,kind,id){
      const a=await staff(gym);
      const identity=identify(kind,id);
      if(!identity)fail("NOT_FOUND");
      const issued=Date.parse(a.now);
      for(const [key,ticket] of passes)if(issued-ticket.issued>=60000)passes.delete(key);
      const nonce=rt.newId();
      const prefix="MH2."+(kind==="member"?"m":"t")+"."+nonce;
      const signature=new Uint8Array(await crypto.subtle.sign("HMAC",await hmac(),bytes.encode(prefix)));
      passes.set(nonce,{gym,id,kind,issued,inside:identity.session,version:identity.version,actor:a.user.id,used:false});
      return {code:prefix+"."+btoa(String.fromCharCode(...signature)),person:identity.person};
    },
    async confirm(gym,kind,code,inside):Promise<ScanResponse>{
      if(!/^MH2\.[mt]\.[0-9a-f-]{36}\.[A-Za-z0-9+/]{43}=$/.test(code))return {status:"invalid"};
      const [,type,key,signature]=code.split(".");
      const tag=Uint8Array.from(atob(signature),s=>s.charCodeAt(0));
      if(!await crypto.subtle.verify("HMAC",await hmac(),tag,bytes.encode(code.slice(0,code.lastIndexOf(".")))))return {status:"invalid"};
      const a=await staff(gym);
      if((kind==="member"?"m":"t")!==type)return {status:"wrong_kind"};
      const pass=passes.get(key);
      if(!pass||pass.gym!==gym||pass.actor!==a.user.id)return {status:"invalid"};
      const age=Date.parse(a.now)-pass.issued;
      if(age<0||age>=30000)return {status:"expired"};
      if(pass.used)return {status:"replayed"};
      pass.used=true;
      const match=identify(kind,pass.id);
      if(!match||match.version!==pass.version||pass.inside!==match.session||inside!==match.person.inside)return {status:"changed"};
      if(kind==="member"){
        if(match.session){await leave(gym,match.session);return {status:"checked_out"};}
        return {status:"visit",outcome:admit(gym,a,match.token!,key)};
      }
      return rt.write(d=>{
        rt.sameGym(d,gym);
        const b=d.coaching??=snapshot(d);
        const shifts=b.shifts??=[];
        const current=shifts.find(s=>s.coach===pass.id&&!s.end);
        if((current?.id??null)!==pass.inside)return {status:"changed"} as const;
        if(current){
          current.end=a.now;current.closedBy=a.user.id;
          return {status:"shift_ended"} as const;
        }
        const hours=dayHours(a.today,d.hours,d.overrides);
        if(hours.isClosed||a.now>=zonedInstant(a.today,hours.closesAt)||a.now<zonedInstant(a.today,hours.opensAt))return {status:"closed"} as const;
        const trainer=b.coaches.find(c=>c.id===pass.id&&c.status==="active");
        if(!trainer)fail("NOT_FOUND");
        shifts.push({id:key,coach:trainer.id,start:a.now,end:null,auto:false,openedBy:a.user.id,closedBy:null});
        return {status:"shift_started"} as const;
      });
    },
  };
}
