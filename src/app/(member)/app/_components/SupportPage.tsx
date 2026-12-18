import { MemberAuthBackdrop } from "@/features/auth/components/MemberAuthBackdrop";
import { siteImages } from "@/content/site/images";
import { Support, type Topic } from "./Support";

export function SupportPage({ topic }: { topic: Topic }) {
  return (
    <div className="mx-auto flex max-w-[425px] flex-col gap-6 px-4 pt-[62px]">
      <MemberAuthBackdrop photo={siteImages.signInMember.src} />
      <Support topic={topic} />
    </div>
  );
}
