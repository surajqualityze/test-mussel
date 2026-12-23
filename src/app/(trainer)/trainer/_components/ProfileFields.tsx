"use client";

import { useState } from "react";
import { squarePhoto } from "@/features/trainer/photo";
import type { TrainerAction, TrainerView } from "@/services/contracts/trainer";
import { experienceLevels, languages, specialisations } from "@/types/trainer";
import { photoOf } from "./portal";
import { Avatar } from "./ui/base";
import { Area, Choice, MultiChips } from "./ui/forms";

export type ProfileValue = Extract<TrainerAction, { type: "profile" }>["value"];

export const profileValue = ({ profile: p }: TrainerView): ProfileValue => ({ photo: p.photo, bio: p.bio, specialisations: p.specialisations, languages: p.languages, experience: p.experience });

/** Photo, bio, specialisations, languages and experience: the first visit and "Edit profile" share them (Figma 306:39085). */
export function ProfileFields({ view, value, onChange, errors }: { view: TrainerView; value: ProfileValue; onChange: (v: ProfileValue) => void; errors: Partial<Record<string, string>> }) {
  const [photoError, setPhotoError] = useState("");
  const set = (part: Partial<ProfileValue>) => onChange({ ...value, ...part });
  return (
    <>
      <div className="flex items-center gap-3.5">
        <Avatar name={view.name} photo={value.photo ?? photoOf(view)} size={72} />
        <div className="min-w-0 flex-1">
          <p className="text-glass-body font-medium">Profile photo</p>
          <p className="text-glass-caption text-fg-muted">Reviewed by the owner before members see it.</p>
        </div>
        <label className="inline-flex h-14 min-w-28 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border bg-surface-raised px-6 text-glass-body font-medium hover:bg-surface-glass has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
          {value.photo ? "Change" : "Add"}<span className="sr-only"> photo</span>
          <input
            type="file" accept="image/jpeg,image/png,image/webp" className="sr-only"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              try { set({ photo: await squarePhoto(file) }); setPhotoError(""); } catch { setPhotoError("Choose a JPEG, PNG or WebP photo up to 5 MB."); }
            }}
          />
        </label>
      </div>
      {photoError && <p role="alert" className="text-glass-note text-danger-text">{photoError}</p>}
      <Area label="About you" value={value.bio} onChange={(bio) => set({ bio })} max={300} error={errors.bio} placeholder="How you coach and what clients can expect" />
      <h2 className="text-glass-note">Specialises in</h2>
      <MultiChips label="Specialises in" options={specialisations.filter((s) => s !== "Custom Package")} value={value.specialisations} onChange={(v) => set({ specialisations: v })} error={errors.specialisations} />
      <h2 className="text-glass-note">Speaks</h2>
      <MultiChips label="Speaks" options={languages} value={value.languages} onChange={(v) => set({ languages: v })} error={errors.languages} />
      <Choice look="above" label="Coaching experience (you enter this)" value={value.experience} onChange={(experience) => set({ experience })} options={[["", "Choose"], ...experienceLevels.map((e) => [e, e] as const)]} error={errors.experience} />
    </>
  );
}
