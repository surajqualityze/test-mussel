import { Suspense } from "react";
import { TrainerShell } from "../_components/TrainerShell";

// The gate reads the pathname, which routes with ids know only at request time, so it waits inside
// Suspense there (cacheComponents), like the member shell.
export default function TrainerShellLayout({ children }: LayoutProps<"/trainer">) {
  return <Suspense fallback={<p role="status" className="grid min-h-dvh place-items-center text-glass-note text-fg-muted">Checking sign-in…</p>}><TrainerShell>{children}</TrainerShell></Suspense>;
}
