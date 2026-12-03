import type { Metadata } from "next";
import Link from "next/link";
import { ThemeToggle } from "@/components/shared/ThemeToggle";

export const metadata: Metadata = { title: "Admin" };

// F1 placeholder. The admin shell is built in F4 (ADMIN-DASHBOARD.md).
export default function AdminOverviewPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col justify-center gap-4 px-6 py-16">
      <p className="text-adm-caption uppercase text-fg-muted">Phase 1A · F1 foundation</p>
      <h1 className="text-adm-page-title text-fg">Admin</h1>
      <p className="text-adm-body text-fg-muted">
        Surface and theme tokens only. See the{" "}
        <Link href="/admin/_design" className="text-accent-text underline underline-offset-4">
          design gallery
        </Link>
        .
      </p>
      <ThemeToggle />
    </main>
  );
}
