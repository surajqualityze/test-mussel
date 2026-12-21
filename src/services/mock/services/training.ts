import { trainingAction, type TrainingRecord, type TrainingService, type Offer, type Booking } from "@/services/contracts/training";
import type { GymId, IsoDate, IsoInstant, WorkoutPlanDayId, WorkoutPlanId } from "@/types/primitives";
import { addDays } from "@/lib/iso-date";
import { endDateForMonths, zonedInstant } from "../rules/calendar";
import { fail } from "../rules/fail";
import { copy, type Actor, type Runtime } from "../runtime/context";

const offers: Offer[] = [
  [8,1,10400,"Personal Training"],[12,2,14400,"Strength"],[24,3,26400,"Strength"],[36,4,36000,"Strength"],
  [24,3,25200,"Functional"],[48,6,45600,"Strength"],[12,2,21600,"Functional",true],[24,3,40800,"Functional",true],
].map(([sessions,months,price,category,buddy],i)=>({
  id:"package-"+i,sessions:Number(sessions),months:Number(months),pricePaise:Number(price)*100,category:String(category),buddy:!!buddy,
}));
const hour=3600000;
const openDay = (day:IsoDate) => new Date(day).getUTCDay()!==0;
const cost = (b:Booking) => ["Completed","Late cancellation","No-show"].includes(b.status);

function sample(a:Actor):TrainingRecord {
  const active=a.member?.memberCode==="MH-00001";
  const started=addDays(a.today,-24);
  const bookings:Booking[]=[];
  if(active) {
    for(let i=0;i<10;i++) {
      let day=addDays(started,i*2);
      if(!openDay(day)) day=addDays(day,1);
      bookings.push({id:"history-"+i,start:zonedInstant(day,"07:00:00"),requested:zonedInstant(addDays(day,-2),"09:00:00"),
        status:i===4?"Late cancellation":"Completed",focus:i%2?"Upper body":"Lower body",
        ...(i===4?{actor:a.user.id,cancelled:zonedInstant(day,"03:00:00"),reason:"Change of plans"}:{})});
    }
    let day=addDays(a.today,1);
    if(!openDay(day))day=addDays(day,1);
    bookings.push({id:"next",start:zonedInstant(day,"07:00:00"),requested:zonedInstant(addDays(a.today,-1),"09:00:00"),status:"Confirmed",focus:"Strength · Lower body"});
  }
  return {active,started,expires:endDateForMonths(started,3),bookings,waiting:null,privacy:{workouts:true,attendance:true,streaks:false},recommendation:null};
}

function view(state:TrainingRecord,a:Actor) {
  const remaining=state.active?24-state.bookings.filter(cost).length:0;
  const reserved=state.bookings.filter(b=>b.status==="Confirmed").length;
  const slots=Array.from({length:14},(_,i)=>addDays(a.today,i+1)).flatMap(day=>
    [7,8,9,10,17,18,19].map(h=>{
      const start=zonedInstant(day,String(h).padStart(2,"0")+":00:00");
      const taken=state.bookings.some(b=>b.start===start && (b.status==="Pending" || b.status==="Confirmed"));
      const lead=Date.parse(start)-Date.parse(a.now);
      return {start,available:state.active && remaining>reserved && day<=state.expires && openDay(day) && lead>=12*hour && lead<=14*24*hour && !taken && h!==9 && h!==18};
    }));
  return copy({...state,remaining,reserved,slots,offers,now:a.now});
}

export function createTraining(rt:Runtime):TrainingService {
  async function actor(gym:GymId) {
    await rt.enter();
    const a=rt.actor(gym);
    if(!a.session.memberId || a.member?.status!=="active" || a.user.onboarding==="password") fail("FORBIDDEN");
    return a;
  }
  function expire(state:TrainingRecord,now:IsoInstant) {
    for(const b of state.bookings) {
      const lead=Date.parse(b.start)-Date.parse(now);
      if(b.status==="Pending" && lead<=2*hour) b.status="Expired";
      if(b.status==="Confirmed" && lead<=-3*hour) b.status="No-show";
    }
  }
  return {
    async read(gym) {
      const a = await actor(gym);
      const existing=a.user.training;
      if(existing) {
        const state=copy(existing);
        expire(state,a.now);
        if(state.bookings.every((b,i)=>b.status===existing.bookings[i].status)) return view(state,a);
      }
      return rt.write(d=>{
        const owner=d.users.find(u=>u.id===a.user.id);
        if(!owner)fail("FORBIDDEN");
        const state=owner.training??=sample(a);
        expire(state,a.now);
        return view(state,a);
      });
    },
    async update(gym,action) {
      const a=await actor(gym);
      const input=rt.parse(trainingAction,action);
      return rt.write(d=>{
        rt.sameGym(d,gym);
        const owner=d.users.find(u=>u.id===a.user.id && u.memberId===a.session.memberId);
        if(!owner)fail("FORBIDDEN");
        const state=owner.training??=sample(a);
        expire(state,a.now);
        if(input.type==="request") {
          const offer=offers.find(p=>p.id===input.offer);
          if(!offer || state.waiting || (input.trainer==="rohan" && (offer.buddy || offer.category==="Functional")))fail("VALIDATION");
          state.waiting={offer:{...offer},trainer:input.trainer,requested:a.now};
        } else if(input.type==="withdraw") state.waiting=null;
        else {
          if(!state.active)fail("FORBIDDEN");
          if(input.type==="book") {
            if(!view(state,a).slots.some(s=>s.available && s.start===input.start))fail("VALIDATION");
            state.bookings.push({id:rt.newId(),start:input.start,status:"Pending",requested:a.now,focus:"Strength"});
          } else if(input.type==="cancel") {
            const b=state.bookings.find(b=>b.id===input.id);
            if(!b || (b.status!=="Pending" && b.status!=="Confirmed") || Date.parse(b.start)<=Date.parse(a.now))fail("VALIDATION");
            const charge=b.status==="Confirmed" && Date.parse(b.start)-Date.parse(a.now)<12*hour;
            if(charge!==input.charge)fail("VALIDATION");
            b.status=charge?"Late cancellation":b.status==="Pending"?"Withdrawn":"Cancelled";
            b.cancelled=a.now;
            b.reason=input.reason;
            b.actor=a.user.id;
          } else if(input.type==="privacy") state.privacy=input.value;
          else {
            if(state.recommendation)fail("VALIDATION");
            if (input.value !== "declined") {
              const plan = d.workoutPlans.find(p => p.memberId === owner.memberId && p.gymId === gym && p.isActive);
              const suggested = plan?.days.find(day => day.label === "Full Body B");
              if (!suggested || !plan) fail("NOT_FOUND");
              d.workoutPlans.push({
                id:rt.newId() as WorkoutPlanId, memberId:plan.memberId, gymId:gym, assignedBy:owner.id,
                isActive:false, name:"Full Body B", startsOn:a.today, endsOn:null,
                days:[{...suggested, id:rt.newId() as WorkoutPlanDayId, dayIndex:1, weekday:1}],
              });
              if (input.value === "accepted") {
                if (owner.schedule) owner.schedule[0] = suggested.id;
                else owner.monday = suggested.id;
              }
            }
            state.recommendation=input.value;
          }
        }
        return copy(state);
      });
    },
  };
}
