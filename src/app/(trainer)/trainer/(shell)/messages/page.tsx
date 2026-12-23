import type { Metadata } from "next";
import { Messages } from "../../_components/Settings";

export const metadata: Metadata = { title: "Messages" };

export default function Page() {
  return <Messages />;
}
