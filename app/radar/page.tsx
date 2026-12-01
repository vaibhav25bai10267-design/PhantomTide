import type { Metadata } from "next";
import OperationsDashboard from "@/components/dashboard/OperationsDashboard";

export const metadata: Metadata = {
  title: "Radar Review | Phantom Tide",
  description: "Sentinel-1 scene footprints, marine weather, and optional vessel detection reports for the Indian EEZ.",
};

export default function RadarPage() {
  return <OperationsDashboard />;
}
