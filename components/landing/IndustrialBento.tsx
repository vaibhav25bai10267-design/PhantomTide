"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Cloud, Radio, Waves } from "lucide-react";
import type { SarScene, ProviderStatus } from "@/lib/maritime/real-data";

type Feed = { summary: { sarScenes: number; sarDetections: number }; sarScenes: SarScene[]; providers: ProviderStatus[] };
export function IndustrialBento() {
  const [feed, setFeed] = useState<Feed | null>(null);
  useEffect(() => { const controller = new AbortController(); fetch("/api/detections", { cache: "no-store", signal: controller.signal }).then(r => r.ok ? r.json() : Promise.reject()).then(setFeed).catch(() => undefined); return () => controller.abort(); }, []);
  const latest = feed?.sarScenes[0];
  const status = (id: string) => feed?.providers.find(p => p.id === id);
  return <section id="architecture" className="industrial-bento-band">
    <div className="industrial-bento-head"><span>02 / FIELD SYSTEMS</span><h2>Coverage, evidence<br/>and review.</h2><p>Each module keeps its data origin visible, from live catalogues to authored training cases.</p></div>
    <div className="industrial-bento">
      <Link href="/radar" className="bento-card bento-radar"><span className="bento-label">PHANTOM TIDE CONSOLE <ArrowUpRight size={16}/></span><div className="bento-sweep"/><h3>TACTICAL<br/><em>RADAR</em></h3><small>INDIAN EEZ · SCENE FOOTPRINTS</small></Link>
      <article className="bento-card bento-white bento-coverage"><span className="bento-label">COVERAGE</span><strong>1.66M</strong><h3>SQ KM INDIAN EEZ</h3><p>INDIA’S STATED EEZ AREA. REVIEW SCENE COVERAGE THROUGH DAY, NIGHT AND MONSOON CLOUD.</p></article>
      <Link href="/challenge" className="bento-card bento-training"><span className="bento-label">TRAINING <ArrowUpRight size={16}/></span><h3>SAR ANALYST<br/>CHALLENGE</h3><small>DAILY OPS / ENDLESS WATCH</small></Link>
      <article className="bento-card bento-xray"><div><span className="bento-label">X-RAY CORRELATION</span><h3>ALL-WEATHER<br/>SAR REVIEW</h3><p>Active radar imagery can support observation through cloud. Scene footprints show coverage only; separate reports and analyst review are needed to interpret targets.</p><small>C-BAND / L-BAND / S-BAND CONTEXT</small></div><div className="bento-wave-visual" aria-hidden="true"><span/><i/><b/></div></article>
      <article className="bento-card bento-white bento-telemetry"><span className="bento-label">LIVE TELEMETRY</span><strong>{feed ? `${feed.summary.sarScenes} SCENES` : "— SCENES"}</strong><p><Radio size={13}/> COPERNICUS STAC {status("sentinel1")?.status?.toUpperCase() ?? "CONNECTING"}</p><p><Cloud size={13}/> OPEN-METEO {status("openmeteo")?.status?.toUpperCase() ?? "CONNECTING"}</p><small className="telemetry-line">{latest?.datetime ?? "WAITING FOR CATALOGUE"}</small></article>
      <Link href="/esg" className="bento-card bento-audit"><span className="bento-label">COORDINATE REVIEW <ArrowUpRight size={16}/></span><h3>CATCH<br/>AUDIT</h3><div className="audit-bar"><i/></div><small>75 KM RADIUS SPATIAL SCREEN</small></Link>
      <Link href="/radar" className="bento-card bento-corridor"><span className="bento-label">CORRIDOR COVERAGE <span><i className="live-dot"/> FEED STATUS SHOWN LIVE</span></span><h3>INDIAN OCEAN<br/><em>SURVEILLANCE CORRIDOR</em></h3><p>ARABIAN SEA · KONKAN SHELF · BAY OF BENGAL · ANDAMAN APPROACHES</p><small>{latest?.weather?.waveHeightM == null ? "MARINE CONDITIONS / —" : `LATEST WAVE HEIGHT / ${latest.weather.waveHeightM} M`} <Waves size={14}/></small></Link>
    </div>
  </section>;
}
