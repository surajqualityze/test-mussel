import type { Metadata } from "next";

export const metadata: Metadata = { title: "App" };

// F1 placeholder. The member app shell is built in F4/F9 (MEMBER-APPLICATION.md).
export default function MemberHomePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-5 py-16">
      <p className="text-app-caption uppercase text-fg-muted">Phase 1A · F1 foundation</p>
      <h1 className="text-app-title text-fg">Member app</h1>
      <p className="text-app-body-sm text-fg-muted">Surface tokens only. Screens arrive in F4 and F9.</p>
    </main>
  );
}
