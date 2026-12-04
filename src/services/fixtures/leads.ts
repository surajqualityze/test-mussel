// Fictional leads for the demo pipeline (LEADS-AND-ENQUIRIES). Ages are days before demo today.

import type { LeadSource, LeadStatus, LeadType, PreferredTime } from "@/types/enums";

export interface LeadSeed {
  fullName: string;
  phoneN: number;
  source: LeadSource;
  type: LeadType;
  status: LeadStatus;
  preferredTime: PreferredTime | null;
  message: string | null;
  daysAgo: number;
  followUpInDays: number | null;
  lostReason?: string;
}

export const leadSeeds: readonly LeadSeed[] = [
  { fullName: "Nandini Sharma", phoneN: 90001, source: "website", type: "enquiry", status: "new", preferredTime: "Evening", message: "Do you have a women's batch in the evening?", daysAgo: 0, followUpInDays: 1 },
  { fullName: "Imran Qureshi", phoneN: 90002, source: "website", type: "free_trial", status: "new", preferredTime: "Morning", message: null, daysAgo: 1, followUpInDays: 0 },
  { fullName: "Rekha Bhat", phoneN: 90003, source: "walk_in", type: "enquiry", status: "contacted", preferredTime: "Afternoon", message: "Asked about the quarterly plan.", daysAgo: 3, followUpInDays: 2 },
  { fullName: "Sameer Khan", phoneN: 90004, source: "phone", type: "free_trial", status: "trial_scheduled", preferredTime: "Evening", message: null, daysAgo: 5, followUpInDays: 1 },
  { fullName: "Lata Ghosh", phoneN: 90005, source: "whatsapp", type: "free_trial", status: "trial_done", preferredTime: "Morning", message: null, daysAgo: 9, followUpInDays: 0 },
  { fullName: "Tejas Patil", phoneN: 90006, source: "referral", type: "enquiry", status: "lost", preferredTime: null, message: null, daysAgo: 20, followUpInDays: null, lostReason: "Chose a gym nearer home." },
];
