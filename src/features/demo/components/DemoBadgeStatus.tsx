"use client";

import { useDemoData, useSimulation } from "../data";
import { DemoMarkers } from "./DemoPill";

/** The pill's live markers. Loaded after mount with the demo runtime it reads (C-63). */
export default function DemoBadgeStatus() {
  const data = useDemoData();
  const sim = useSimulation();
  return <DemoMarkers notSaving={data.status === "ready" && !data.persistent} simulation={!!sim?.active} />;
}
