import { siteImages } from "@/content/site/images";
import { MemberAuthBackdrop } from "@/features/auth/components/MemberAuthBackdrop";
import { DemoBadge } from "@/features/demo/components/DemoBadge";

export function RecoveryPage({ children }: { children: React.ReactNode }) {
  return <div data-surface="glass" className="relative isolate min-h-dvh bg-bg font-glass text-fg">
    <MemberAuthBackdrop photo={siteImages.signInMember.src} />
    <div className="mx-auto flex min-h-dvh max-w-[425px] flex-col gap-8 px-4 pt-[max(env(safe-area-inset-top),62px)] pb-6">
      <main id="main" className="flex-1 text-glass-body [&_input::-ms-reveal]:hidden [&_input]:h-[54px] [&_input]:rounded-[16px] [&_input]:border-border-strong [&_input]:bg-surface [&_input]:ps-4 [&_input]:text-glass-body [&_input]:backdrop-blur-[16px] [&_input:focus]:border-fg [&_label]:text-glass-body">
        {children}
      </main>
      <DemoBadge />
    </div>
  </div>;
}
