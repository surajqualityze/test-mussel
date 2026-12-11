import { AdminShell } from "../_components/AdminShell";

// Every admin page except the dev tools and the design gallery, which stay outside the gate.
export default function AdminShellLayout({ children }: LayoutProps<"/admin">) {
  return <AdminShell>{children}</AdminShell>;
}
