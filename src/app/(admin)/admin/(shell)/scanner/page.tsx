import type { Metadata } from "next";
import { ScanLine } from "lucide-react";
import { ComingSoon } from "../../_components/ComingSoon";

export const metadata: Metadata = { title: "Scanner" };

// The receptionist's landing page (ADMIN-DASHBOARD §2). QR check-in is built in F7; until then this
// says so, and the sidebar item stays disabled.
export default function ScannerPage() {
  return (
    <ComingSoon icon={ScanLine} title="Scanner" badge="Coming soon">
      Scanning members in at the desk will start here. Until then, nothing on this page records attendance.
    </ComingSoon>
  );
}
