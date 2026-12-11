import type { Metadata } from "next";
import { LayoutDashboard } from "lucide-react";
import { ComingSoon } from "../_components/ComingSoon";

export const metadata: Metadata = { title: "Overview" };

// The owner's landing page. Metrics, charts and action lists arrive with F8; until then it says so
// instead of showing placeholder numbers.
export default function AdminOverviewPage() {
  return (
    <ComingSoon icon={LayoutDashboard} title="Overview">
      Members, attendance, money and retention at a glance arrive with the reports milestone.
    </ComingSoon>
  );
}
