"use client";

import { ServerError } from "./(site)/_components/system/ServerError";

/** 500 (Figma 192:7357, 192:7394) for any route without its own error file. */
export default function RootError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ServerError error={error} retry={retry} />;
}
