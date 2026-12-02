import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Radar } from "lucide-react";
import { IndustrialHeader } from "@/components/layout/IndustrialHeader";
import { CinematicGlobeStage } from "@/components/landing/CinematicGlobeStage";
import { IndustrialBento } from "@/components/landing/IndustrialBento";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { CoordinateAudit } from "@/components/landing/CoordinateAudit";

export const metadata: Metadata = {
  title: "Indian Ocean maritime review",
  description: "Review Sentinel-1 scene coverage and marine conditions across India's 1.66 million km² exclusive economic zone.",
};

const signals = ["ALL-WEATHER SAR", "SENTINEL-1 STAC", "INDIAN EEZ", "AIS CORRELATION", "OPEN-METEO MARINE", "OIL SLICK REVIEW", "CATCH TRACEABILITY", "EOS-04 / NISAR CONTEXT"];

export default function HomePage() {
  return <main className="industrial-home">
    <IndustrialHeader />
    <section className="industrial-hero" aria-label="Phantom Tide maritime review workspace">
      <div className="industrial-hero-earth"><CinematicGlobeStage /></div>
      <div className="industrial-hero-scrim" />
      <div className="industrial-hero-grid" aria-hidden="true" />
      <div className="hero-statement"><span className="industrial-kicker">INDIAN EEZ / MARITIME REVIEW</span><h1>PHANTOM<br/><em>TIDE</em></h1><p>Evidence-first SAR and AIS anomaly review across India’s 1.66 million km² Exclusive Economic Zone.</p><span className="hero-coordinate">19° 04′ N&nbsp;&nbsp; 72° 52′ E <i className="live-dot"/> DATA SOURCES IDENTIFIED IN CONTEXT</span></div>
      <div className="hero-brief"><span>MISSION / 001</span><strong>SEE THE SCENE.<br/>CHECK THE SIGNAL.</strong><p>Satellite acquisition footprints, marine conditions and provider-reported vessel observations, kept distinct for analyst review.</p><Link href="#how-it-works">HOW THE WORKSPACE WORKS <ArrowUpRight size={15}/></Link></div>
      <div className="hero-route-grid"><Link href="/radar">01 / LIVE RADAR <ArrowUpRight size={14}/></Link><Link href="/esg">02 / CATCH REVIEW <ArrowUpRight size={14}/></Link><Link href="/challenge">03 / SAR TRAINING <ArrowUpRight size={14}/></Link></div>
      <span className="hero-frame-note">SENTINEL-1 SCENE COVERAGE / INDIA</span>
    </section>
    <div className="signal-marquee" aria-label="Data and review capabilities"><div className="signal-marquee-track">{[...signals, ...signals].map((signal, index) => <span key={`${signal}-${index}`}>{signal}<i/></span>)}</div></div>
    <IndustrialBento />
    <HowItWorks />
    <section className="industrial-launch" aria-label="Open the operations workspace">
      <div><span className="industrial-kicker">NEXT / OPERATIONS WORKSPACE</span><h2>SEE WHAT VESSEL<br/>SIGNALS <em>MISS.</em></h2><p>Review acquisition coverage, source status and spatial context in the live workspace.</p></div>
      <Link href="/radar"><ArrowUpRight size={25}/><span>COMMAND WORKSPACE</span><strong>OPEN RADAR</strong></Link>
    </section>
    <footer className="industrial-footer">
      <div className="footer-brand"><Link href="/"><Radar size={23}/><strong>PHANTOM TIDE</strong></Link><p>MARITIME OBSERVATION AND EVIDENCE REVIEW FOR INDIA’S EEZ.</p></div>
      <div className="footer-link-group"><span>WORKSPACE</span><Link href="/radar">Live radar</Link><Link href="/esg">Catch review</Link><Link href="/challenge">SAR training</Link></div>
      <div className="footer-link-group"><span>DATA &amp; ENGINE</span><Link href="#how-it-works">How it works</Link><Link href="/api/detections">Live telemetry API</Link><small>Sentinel-1 STAC · Open-Meteo</small></div>
      <CoordinateAudit />
      <div className="footer-bottom"><span>© 2026 PHANTOM TIDE</span><span>SENTINEL-1 STAC · OPEN-METEO · PROVIDER STATUS SHOWN PER VIEW</span></div>
    </footer>
  </main>;
}
