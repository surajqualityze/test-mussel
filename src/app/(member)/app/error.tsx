"use client";

import { MemberStatus } from "./_components/MemberStatus";

export default function MemberError({ retry }: { retry: () => void }) {
  return <MemberStatus kind="failed" retry={retry} />;
}
