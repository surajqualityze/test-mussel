import type { Metadata } from "next";
import { reportPage } from "@/content/site/support";
import { ReportScreen } from "./ReportScreen";

export const metadata: Metadata = { title: "Report a Problem", description: reportPage.intro };

export default function ReportPage() {
  return <ReportScreen />;
}
