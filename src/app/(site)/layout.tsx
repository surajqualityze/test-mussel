import { SiteFooter } from "./_components/SiteFooter";
import { SiteHeader } from "./_components/SiteHeader";

// Public website shell (PUBLIC-WEBSITE §3 row 1, ACCESSIBILITY § Keyboard and focus).
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <div data-surface="site" className="min-h-dvh bg-bg text-fg">
      <a
        href="#main"
        className="sr-only z-50 rounded-full bg-bg-inverse px-5 py-3 text-label text-fg-inverse focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
      >
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" tabIndex={-1} className="scroll-mt-20 outline-none">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
