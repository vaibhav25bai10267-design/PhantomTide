import type { Metadata } from "next";
import PhantomInterceptGame from "@/components/challenge/PhantomInterceptGame";

export const metadata: Metadata = {
  title: "Phantom Intercept | Phantom Tide",
  description: "A maritime situational awareness training exercise with clearly separated live observations and simulated gameplay.",
};

export default function ChallengePage() {
  return <PhantomInterceptGame />;
}
