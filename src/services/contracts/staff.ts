import { z } from "zod";
import type { AppRole } from "@/types/enums";
import type { GymId, IsoInstant, UserId } from "@/types/primitives";
import { emailSchema, textSchema } from "./common";

export const deskInviteSchema = z.object({ fullName: textSchema(2, 80, "Full name"), email: emailSchema });
export interface DeskStaff {
  userId: UserId | null;
  fullName: string;
  role: AppRole;
  email: string;
  status: "Active" | "Inactive" | "Invited" | "Expired" | "Setting up" | "Pending approval" | "Suspended";
  invitedAt?: IsoInstant;
}

export interface StaffService {
  directory(gym: GymId): Promise<DeskStaff[]>;
  invite(gym: GymId, input: z.output<typeof deskInviteSchema>): Promise<void>;
  setReceptionAccess(gym: GymId, user: UserId, active: boolean, reason: string): Promise<void>;
}
