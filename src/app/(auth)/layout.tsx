import Image from "next/image";
import { Logo } from "@/components/shared/Logo";
import { siteImages } from "@/content/site/images";
import { DemoBadge } from "@/features/demo/components/DemoBadge";

export const metadata = { robots: { index: false, follow: false } };

/**
 * Password reset and invite screens (AUTHENTICATION §4): the website's editorial surface. Desktop:
 * photo panel left, form right. Mobile: form only, with the logo. Each uses the demo auth service,
 * so the "Demo data" badge is shown (AC-FDS-03). Sign-in has its own per-role screens (C-84).
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const photo = siteImages.spaceStrength;
  return (
    <div data-surface="site" className="min-h-dvh bg-bg text-fg lg:grid lg:grid-cols-2">
      <a href="#main" className="sr-only rounded-full bg-fg px-4 py-2 text-label text-bg focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-70">
        Skip to content
      </a>
      <div className="relative hidden p-2 lg:block">
        <div className="relative h-full overflow-hidden rounded-xl">
          <Image src={photo.src} alt={photo.alt} fill sizes="50vw" className="object-cover" />
        </div>
      </div>
      <div className="flex min-h-dvh flex-col px-6 py-6 sm:px-10">
        <Logo />
        <main id="main" tabIndex={-1} className="mx-auto my-auto w-full max-w-sm py-10 outline-none">
          {children}
        </main>
        <DemoBadge />
      </div>
    </div>
  );
}
