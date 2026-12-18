import { siteImages } from "@/content/site/images";
import { Suspense } from "react";
import { GateMessage } from "@/features/auth/components/SessionGate";
import { MemberShell } from "../_components/MemberShell";

// Every member app page sits inside the gate and the shell. The gate reads the pathname, which on
// routes with dynamic segments (/app/workout/day/[planDayId]) is known only at request time, so
// it waits inside Suspense there (cacheComponents); static routes prerender as before.
export default function MemberShellLayout({ children }: LayoutProps<"/app">) {
  return (
    <Suspense fallback={<GateMessage />}>
      <MemberShell homePhoto={siteImages.memberHome.src} photo={siteImages.signInMember.src}>{children}</MemberShell>
    </Suspense>
  );
}
