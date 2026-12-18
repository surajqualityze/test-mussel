import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import Image from "next/image";
import { GlassField, GlassSubmit } from "@/features/auth/components/glass";
import { advanceOnboarding } from "@/features/auth/data";
import { saveProfile, useGymClock, useMe } from "@/features/member/data";
import { updateSelfSchema } from "@/services/contracts/members";
import { genders } from "@/types/enums";
import type { MemberSelf } from "@/types/domain/members";
import type { GymId } from "@/types/primitives";
import { Glyph, LockedField, Picker } from "./ProfileFields";

const genderLabels = ["Female", "Male", "Non-binary", "Prefer not to say"];
const relationships = ["Parent", "Spouse or partner", "Brother", "Sister", "Child", "Friend", "Other"];

export function ProfileForm({ gymId, edit = false }: { gymId: GymId; edit?: boolean }) {
  const me = useMe(gymId);
  const clock = useGymClock();
  if (me.status === "error") return <button onClick={me.retry}>Couldn’t load your profile. Try again</button>;
  if (me.status !== "ready" || !clock) return <p role="status">Loading your profile…</p>;
  return <Editor edit={edit} member={me.data} today={clock.today} />;
}

async function readPhoto(file: File) {
  if (!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size > 5000000) throw Error();
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const context = canvas.getContext("2d");
  if (!context) throw Error();
  context.drawImage(image, (image.width-side)/2, (image.height-side)/2, side, side, 0, 0, 256, 256);
  image.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}

function Editor({ member, today, edit }: { member: MemberSelf; today: string; edit: boolean }) {
  const router = useRouter();
  const [gender, setGender] = useState(member.gender ? genderLabels[genders.indexOf(member.gender)] ?? "" : "");
  const [date, setDate] = useState<string>(member.dateOfBirth ?? "");
  const [photo, setPhoto] = useState(member.photoPath);
  const [phone, setPhone] = useState<string>(member.phone ?? "");
  const [address, setAddress] = useState(member.address ?? "");
  const [contact, setContact] = useState(member.emergencyContact.name ?? "");
  const [number, setNumber] = useState<string>(member.emergencyContact.phone ?? "");
  const [relationship, setRelationship] = useState(member.emergencyContact.relationship ?? "");
  const [errors, setErrors] = useState<Record<string,string>>({});
  const [busy, setBusy] = useState(false);
  const percent = Math.round([photo, gender, date, phone.trim(), address.trim(), contact.trim() && number && relationship].filter(Boolean).length / 6 * 100);
  async function submit(e: FormEvent) {
    e.preventDefault();
    const parsed = updateSelfSchema.safeParse({
      phone: phone.trim() || null, gender: genders[genderLabels.indexOf(gender)] ?? null, dateOfBirth: date || null, address: address.trim() || null,
      emergencyContact: { name: contact.trim() || null, phone: number.trim() || null, relationship: relationship || null }, photoPath: photo,
    });
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((issue) => [issue.path.join("."), issue.path.at(-1) === "phone" ? "Enter a valid mobile number." : issue.message])));
      return;
    }
    setBusy(true);
    const result = await saveProfile(member.gymId, parsed.data);
    if (result.ok && edit) router.replace("/app/profile?updated=1");
    if (!result.ok) setErrors(result.fieldErrors ?? { form: result.message });
    setBusy(false);
  }
  return <>
    {edit ? <header className="space-y-2">
      <Link aria-label="Back to profile" href="/app/profile" className="mb-6 grid size-11 place-items-center rounded-full border border-border bg-surface"><Image alt="" width={20} height={20} src="/images/member/account/back.svg" /></Link>
      <h1 className="text-glass-title">Edit profile</h1>
      <p className="text-glass-body text-fg-muted">Changes go straight to your gym’s records.</p>
    </header> : <header className="space-y-2">
      <p className="text-glass-caption text-fg-subtle uppercase">Step 2 of 2</p>
      <h1 className="text-glass-title">Complete your profile</h1>
      <p className="text-glass-body text-fg-muted">Help your gym reach you and keep you safe. Everything here is optional.</p>
    </header>}
    <form onSubmit={submit}>
      <fieldset className={edit ? "flex min-w-0 flex-col gap-6" : "flex min-w-0 flex-col gap-3.5"} disabled={busy}>
        <div className="mb-1.5 flex items-center gap-4">
          <label className="relative grid size-[88px] shrink-0 cursor-pointer place-items-center rounded-full border border-border-strong bg-surface backdrop-blur-[12px] focus-within:outline">
            {photo?.startsWith("data:image/jpeg;base64,") ? <Image src={photo} alt="" unoptimized fill className="rounded-full object-cover" /> :
              <span className="text-glass-title font-semibold text-accent-fg">{member.fullName.split(" ").slice(0,2).map((n) => n[0]).join("")}</span>}
            <span className="absolute right-0 bottom-0 grid size-8 place-items-center rounded-full bg-accent"><Glyph name="camera" size={16} /></span>
            <input type="file" aria-label="Profile photo" className="sr-only" accept="image/png,image/jpeg,image/webp" onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              e.target.value = "";
              setBusy(true);
              try { setPhoto(await readPhoto(file)); setErrors({}); }
              catch { setErrors({ form: "Choose a JPEG, PNG or WebP photo up to 5 MB." }); }
              finally { setBusy(false); }
            }} />
          </label>
          <div className="min-w-0 flex-1 space-y-2">
            <p className="font-medium">{edit ? "Change photo" : "Profile "+percent+"% complete"}</p>
            {!edit && <div className="h-1.5 rounded-full bg-surface"><div className="h-full rounded-full bg-accent" style={{ width: percent+"%" }} /></div>}
            {photo ? <button type="button" onClick={() => setPhoto(null)} className="text-glass-body-sm">Remove photo</button> :
              <p className="text-glass-caption text-fg-muted">Add a photo so reception recognises you.</p>}
          </div>
        </div>
        {Object.keys(errors).length > 0 && <p role="alert" className="text-glass-body-sm text-danger-text">{Object.values(errors).join(" ")}</p>}
        {!edit && <h2 className="text-glass-caption text-fg-muted uppercase">Personal</h2>}
        <LockedField label="Full name" value={member.fullName} />
        <LockedField label="Email" value={member.email ?? ""} />
        <p className="text-glass-caption text-fg-subtle">Your name and email address are managed by gym administration. Contact reception if you need to update them.</p>
        <Picker label="Gender" choices={genderLabels} value={gender} change={setGender} />
        <Picker label="Date of birth" today={today} value={date} change={setDate} />
        {!edit && <h2 className="mt-1.5 text-glass-caption text-fg-muted uppercase">Contact</h2>}
        <GlassField label="Phone (optional)" type="tel" autoComplete="tel" placeholder="+91" value={phone} onChange={(e) => setPhone(e.target.value)} error={errors.phone} />
        <GlassField label="Address" autoComplete="street-address" value={address} onChange={(e) => setAddress(e.target.value)} error={errors.address} />
        <h2 className="mt-1.5 text-glass-caption text-fg-muted uppercase">Emergency contact</h2>
        <GlassField label="Contact name" value={contact} onChange={(e) => setContact(e.target.value)} error={errors["emergencyContact.name"]} />
        <GlassField label="Emergency phone" type="tel" value={number} onChange={(e) => setNumber(e.target.value)} error={errors["emergencyContact.phone"]} />
        <Picker label="Relationship" choices={relationships} value={relationship} change={setRelationship} />
        {edit && <Link href="/app/settings/password" className="flex min-h-14 items-center gap-3 rounded-[20px] border border-border bg-surface px-4 text-glass-label"><Glyph name="lock" />Change password</Link>}
        <GlassSubmit busy={busy} size="member">{edit ? "Save changes" : "Save & continue"}</GlassSubmit>
        {!edit && <button type="button" className="min-h-14 text-glass-label" onClick={async () => {
          setBusy(true);
          const result = await advanceOnboarding("skip");
          if (!result.ok) setErrors({ form: result.message });
          setBusy(false);
        }}>I’ll do this later</button>}
      </fieldset>
    </form>
  </>;
}
