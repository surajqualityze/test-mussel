import type { Metadata } from "next";
import { ResetPassword } from "./ResetPassword";

export const metadata: Metadata = { title: "New password" };

export default function TrainerResetPage() {
  return <ResetPassword />;
}
