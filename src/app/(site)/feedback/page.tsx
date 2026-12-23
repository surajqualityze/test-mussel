import type { Metadata } from "next";
import { feedbackPage } from "@/content/site/support";
import { FeedbackScreen } from "./FeedbackScreen";

export const metadata: Metadata = { title: "Feedback", description: feedbackPage.intro };

export default function FeedbackPage() {
  return <FeedbackScreen />;
}
