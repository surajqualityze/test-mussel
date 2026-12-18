import { siteImages } from "@/content/site/images";
import { MemberAuthBackdrop } from "@/features/auth/components/MemberAuthBackdrop";
import { EditProfile } from "../../../_components/Profile";
export const metadata = { title: "Edit profile" };
export default function EditProfilePage() {
  return <div className="mx-auto flex max-w-[425px] flex-col gap-6 px-4 pt-[62px]"><MemberAuthBackdrop photo={siteImages.signInMember.src} /><EditProfile /></div>;
}
