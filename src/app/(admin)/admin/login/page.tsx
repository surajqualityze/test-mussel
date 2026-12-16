import type { Metadata } from "next";
import { AdminSignIn } from "./AdminSignIn";

export const metadata: Metadata = { title: "Admin sign in", robots: { index: false, follow: false } };

/** Owner and reception sign-in (Figma "Admin · Sign in" 200:7724; C-84). Outside the admin gate. */
export default function AdminLoginPage() {
  return <AdminSignIn />;
}
