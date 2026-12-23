import { SiteFooter, SlimFooter } from "./_components/SiteFooter";
import { SiteHeader } from "./_components/SiteHeader";
import { OfflineGuard } from "./_components/system/Offline";

// Public website shell (PUBLIC-WEBSITE §3 row 1, ACCESSIBILITY § Keyboard and focus).
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <OfflineGuard footer={<SlimFooter />}>
      <div data-surface="site" className="group/site min-h-dvh bg-bg text-fg has-[[data-sent]]:flex has-[[data-sent]]:flex-col">
        <a
          href="#main"
          className="sr-only z-50 rounded-full bg-bg-inverse px-5 py-3 text-label text-fg-inverse focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
        >
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" tabIndex={-1} className="scroll-mt-20 outline-none group-has-[[data-sent]]/site:flex-1">
          {children}
        </main>
        <SiteFooter />
      </div>
    </OfflineGuard>
  );
}
