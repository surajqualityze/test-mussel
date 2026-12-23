"use client";

import { Suspense } from "react";
import { Scanner } from "../attendance/visits";

export default function ScannerPage() {
  return <Suspense fallback={<p role="status">Loading scanner…</p>}><Scanner /></Suspense>;
}
