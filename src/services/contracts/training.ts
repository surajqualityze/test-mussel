import { z } from "zod";
import type { GymId, IsoInstant } from "@/types/primitives";
import { isoDateSchema, isoInstantSchema } from "./common";

const trainer = z.enum(["kavya","rohan"]);
const offer = z.object({id:z.string(),sessions:z.number().int().positive(),months:z.number().int().positive(),pricePaise:z.number().int().positive(),category:z.string(),buddy:z.boolean()});
const booking = z.object({
  id:z.string(), start:isoInstantSchema, requested:isoInstantSchema,
  status:z.enum(["Pending","Confirmed","Completed","Late cancellation","Cancelled","Withdrawn","Expired","No-show","Declined"]),
  focus:z.string(), cancelled:isoInstantSchema.optional(), reason:z.string().optional(), actor:z.string().optional(),
});
const privacy = z.object({workouts:z.boolean(),attendance:z.boolean(),streaks:z.boolean()});
export const trainingRecord = z.object({
  active:z.boolean(), started:isoDateSchema, expires:isoDateSchema, bookings:z.array(booking),
  waiting:z.object({trainer,offer,requested:isoInstantSchema}).nullable(),
  privacy, recommendation:z.enum(["accepted","saved","declined"]).nullable(),
});
export const trainingAction = z.discriminatedUnion("type",[
  z.object({type:z.literal("request"), trainer, offer:z.string()}),
  z.object({type:z.literal("withdraw")}),
  z.object({type:z.literal("book"), start:isoInstantSchema}),
  z.object({type:z.literal("cancel"), id:z.string(),reason:z.string().trim().min(1).max(300),charge:z.boolean()}),
  z.object({type:z.literal("privacy"), value:privacy}),
  z.object({type:z.literal("recommendation"),value:z.enum(["accepted","saved","declined"])}),
]);
export type TrainingRecord = z.output<typeof trainingRecord>;
export type TrainingAction = z.output<typeof trainingAction>;
export type Offer = z.output<typeof offer>;
export type Coach = z.output<typeof trainer>;
export type Booking = z.output<typeof booking>;
export type TrainingView = TrainingRecord & { remaining:number; reserved:number; slots:{start:IsoInstant; available:boolean}[]; offers:Offer[]; now:IsoInstant };
export interface TrainingService {
  read(gym:GymId):Promise<TrainingView>;
  update(gym:GymId,action:TrainingAction):Promise<TrainingRecord>;
}
