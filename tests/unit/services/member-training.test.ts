import { it, expect } from "vitest";
import { demo, gymId } from "./helpers";

it("a confirmed cancellation charges once only below the 12-hour boundary",async ()=>{
  for (const minutes of [719,720]) {
    const d=demo();
    await d.signIn("memberA");
    const service=d.services.training;
    const initial=await service.read(gymId);
    const booking=initial.bookings.find(b=>b.status==="Confirmed")!;
    d.clock.set(new Date(Date.parse(booking.start)-minutes*60000).toISOString());
    const input={type:"cancel" as const,id:booking.id,charge:minutes<720,reason:"Change of plans"};
    await service.update(gymId,input);
    await expect(service.update(gymId,input)).rejects.toMatchObject({code:"VALIDATION"});
    expect((await service.read(gymId)).remaining).toBe(initial.remaining-Number(input.charge));
  }
});

it("a pending slot cannot be requested twice and expires two hours before without a debit",async ()=>{
  const d=demo();
  await d.signIn("memberA");
  const service=d.services.training;
  const initial=await service.read(gymId);
  const start=initial.slots.find(s=>s.available)!.start;
  const action={type:"book" as const,start};
  await service.update(gymId,action);
  await expect(service.update(gymId,action)).rejects.toMatchObject({code:"VALIDATION"});
  d.clock.set(new Date(Date.parse(start)-7200000).toISOString());
  const after=await service.read(gymId);
  expect(after.bookings.at(-1)?.status).toBe("Expired");
  expect(after.remaining).toBe(initial.remaining);
});

it("a request without an active package stays unpaid and cannot book a trainer",async ()=>{
  const d=demo();
  await d.signIn("memberB");
  const service=d.services.training;
  const initial=await service.read(gymId);
  const state=await service.update(gymId,{type:"request",trainer:"kavya",offer:initial.offers[1].id});
  expect(state.waiting?.offer.pricePaise).toBe(1440000);
  expect(state.active).toBe(false);
  await expect(service.update(gymId,{type:"book",start:initial.slots[0].start})).rejects.toMatchObject({code:"FORBIDDEN"});
});
