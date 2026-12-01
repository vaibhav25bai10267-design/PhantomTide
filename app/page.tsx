import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Radar } from "lucide-react";
import { CinematicGlobeStage } from "@/components/landing/CinematicGlobeStage";
import { DataSourcesOverview } from "@/components/landing/DataSourcesOverview";
import { ProductAreas } from "@/components/landing/ProductAreas";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { StatementMoment } from "@/components/landing/StatementMoment";

export const metadata: Metadata = {
  title: "Indian Ocean maritime review",
  description: "Review Sentinel-1 acquisition footprints and marine conditions across India's 1.66 million km² exclusive economic zone.",
};

export default function HomePage() {
  return <main className="landing-page wrap">
    <header className="landing-nav"><Link href="/" className="landing-brand"><span><Radar size={18}/></span><strong>PHANTOM TIDE<small>MARITIME INTELLIGENCE</small></strong></Link><nav aria-label="Landing page"><Link href="#mission">MISSION</Link><Link href="#signal-core">DATA SOURCES</Link><Link href="#how-it-works">HOW IT WORKS</Link><Link href="#capabilities">PRODUCT AREAS</Link></nav><Link href="/radar" className="nav-launch">Open scene map <ArrowUpRight size={14}/></Link></header>
    <CinematicGlobeStage/><StatementMoment/><DataSourcesOverview/><HowItWorks/><ProductAreas/>
    <footer className="landing-footer"><Link href="/" className="landing-brand"><span><Radar size={16}/></span><strong>PHANTOM TIDE<small>MARITIME INTELLIGENCE</small></strong></Link><p>EARTH TEXTURE: NASA BLUE MARBLE (JAN 2004) · INDIA EEZ: VLIZ MARINE REGIONS V12</p><span>TRAINING MODULES ARE SEPARATE FROM PROVIDER DATA</span></footer>
  </main>;
}
