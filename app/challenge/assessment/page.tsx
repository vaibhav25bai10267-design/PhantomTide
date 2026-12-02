import type { Metadata } from "next";
import ChallengeGame from "@/components/challenge/ChallengeGame";

export const metadata: Metadata = {
  title: "SAR Image Assessment | Phantom Tide",
  description: "A five-mission SAR image interpretation training exercise.",
};

export default function SarAssessmentPage() {
  return <ChallengeGame />;
}
