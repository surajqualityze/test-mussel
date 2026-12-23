"use client";

import { AdminStatus } from "../_components/AdminStatus";

export default function AdminError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : undefined;
  return <AdminStatus kind="failed" retry={retry} reference={digest} />;
}
