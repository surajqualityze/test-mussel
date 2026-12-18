import { z } from "zod";
import type { GymId } from "@/types/primitives";
import { newPasswordSchema } from "./auth";
import { textSchema } from "./common";

export const preferencesSchema = z.strictObject({
  workouts: z.boolean(), membership: z.boolean(), announcements: z.boolean(), achievements: z.boolean(),
});
export type Preferences = z.output<typeof preferencesSchema>;

export const memberActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("preferences"), preferences: preferencesSchema }),
  z.object({ type: z.literal("password"), current: z.string().min(1), password: newPasswordSchema, confirmPassword: z.string() }),
  z.object({ type: z.literal("delete") }),
  z.object({ type: z.literal("report"), category: textSchema(1, 80, "Category"), message: textSchema(1, 2000, "Description"),
    attachment: z.string().max(700000).regex(/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/]+=*$/).nullable() }),
  z.object({ type: z.literal("feedback"), category: textSchema(1, 80, "Category"), message: textSchema(1, 2000, "Feedback"), rating: z.number().int().min(1).max(5) }),
]);
export type MemberAction = z.output<typeof memberActionSchema>;

export interface MemberAccountService {
  settings(gymId: GymId): Promise<{ preferences: Preferences; requested: boolean }>;
  update(gymId: GymId, action: MemberAction): Promise<void>;
  download(gymId: GymId): Promise<string>;
}
