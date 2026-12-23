"use client";

import { useRequests } from "@/features/admin-desk/data";
import type { Gate } from "@/features/auth/components/SessionGate";
import { Segmented } from "../desk";

export const tabs = ["All", "Active", "Expiring", "Frozen", "Upcoming", "Grace", "Expired"];

/** The status control both membership lists share; "Requests" is its own page (Figma 479:54464). */
export function MembershipTabs({ gate, selected, choose, counts }: { gate: Gate; selected: string; choose: (tab: string) => void; counts?: number[] }) {
  const requests = useRequests(gate);
  return <Segmented label="Membership status" items={[...tabs, "Requests"]} selected={selected} choose={choose} counts={counts && [...counts, requests.status === "ready" ? requests.data.length : 0]} />;
}
