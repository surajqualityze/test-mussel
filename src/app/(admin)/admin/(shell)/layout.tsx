import { Suspense } from "react";
import { GateMessage } from "@/features/auth/components/SessionGate";
import { AdminShell } from "../_components/AdminShell";

// Every admin page except the dev tools and the design gallery, which stay outside the gate.
export default function AdminShellLayout({ children }: LayoutProps<"/admin">) {
  return (
    // The unknown-path route only knows its pathname at request time (cacheComponents).
    <Suspense fallback={<GateMessage />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
