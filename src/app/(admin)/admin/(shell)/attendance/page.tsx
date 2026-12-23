"use client";

import { Suspense } from "react";
import { Attendance } from "./visits";

export default function AttendancePage() {
  return <Suspense fallback={<p role="status">Loading attendance…</p>}><Attendance /></Suspense>;
}
