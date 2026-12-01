"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight, Crosshair, Database, FileSearch, Radar, Ship } from "lucide-react";

const steps = [
  { title: "Sentinel-1 scene catalogue", label: "SCENE CATALOGUE", icon: Radar, detail: "Read acquisition times, footprints, polarization, and orbit metadata from Sentinel-1 scenes over the Indian EEZ. EOS-04 and NISAR remain mission context; their feeds are not connected here.", tags: ["COPERNICUS SENTINEL-1", "ACQUISITION UTC"] },
  { title: "Marine conditions and vessel reports", label: "ENVIRONMENTAL CONTEXT", icon: Crosshair, detail: "Open-Meteo supplies modeled cloud, wind, and wave conditions at each scene center. Global Fishing Watch Sentinel-1 vessel reports can be enabled with a token; those reports carry several days of latency.", tags: ["OPEN-METEO", "OPTIONAL GFW VESSEL REPORTS"] },
  { title: "Evidence and X-ray inspection", label: "ANALYST REVIEW", icon: FileSearch, detail: "Scene footprints describe image coverage, not ships. With GFW enabled, review its vessel-detection cells and AIS-match labels. The X-ray and dossier tools remain available in the separate training workspace.", tags: ["SOURCE METADATA", "ANALYST VERIFICATION"] },
  { title: "Analyst review and traceability", label: "REVIEW WORKFLOWS", icon: Ship, detail: "Open the acquisition map, compare catch coordinates with authored exercise observations, or practice image interpretation. These exercises do not certify catch or identify a violation.", tags: ["SCENE MAP", "TRAINING EXERCISE"] },
];

type FeedSummary = { sarScenes: number; sarDetections: number };
type Source = { name: string; status: string; detail: string };

export function HowItWorks() {
  const [active, setActive] = useState(0);
  const [summary, setSummary] = useState<FeedSummary | null>(null);
  const [sources, setSources] = useState<Source[]>([]);
  const [weather, setWeather] = useState<{cloudCoverPct: number | null; waveHeightM: number | null} | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/detections", { cache: "no-store", signal: controller.signal })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error("Feed unavailable")))
      .then((payload: { summary: FeedSummary; dataSources: Source[]; sarScenes: {weather: {cloudCoverPct: number | null; waveHeightM: number | null} | null}[] }) => { setSummary(payload.summary); setSources(payload.dataSources); setWeather(payload.sarScenes[0]?.weather ?? null); })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);
  const step = steps[active];
  const Icon = step.icon;
  const previous = () => setActive((value) => (value + steps.length - 1) % steps.length);
  const next = () => setActive((value) => (value + 1) % steps.length);

  return <section id="how-it-works" className="how-it-works scroll-mt-24">
    <div className="how-heading"><span>HOW THE WORKSPACE WORKS</span><h2>Four steps from scene data<br/><em>to analyst review.</em></h2><p>The workspace shows source metadata and provider status beside each review tool.</p></div>
    <div className="how-layout">
      <div className="how-step-list" role="tablist" aria-label="How Phantom Tide works">
        {steps.map((item, index) => <button key={item.title} id={`how-step-${index}`} type="button" role="tab" aria-controls="how-step-panel" aria-selected={active === index} tabIndex={active === index ? 0 : -1} className={active === index ? "how-step active" : "how-step"} onClick={() => setActive(index)} onKeyDown={(event) => { if (event.key === "ArrowRight" || event.key === "ArrowDown") { event.preventDefault(); setActive((index + 1) % steps.length); document.getElementById(`how-step-${(index + 1) % steps.length}`)?.focus(); } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") { event.preventDefault(); setActive((index + steps.length - 1) % steps.length); document.getElementById(`how-step-${(index + steps.length - 1) % steps.length}`)?.focus(); } else if (event.key === "Home" || event.key === "End") { event.preventDefault(); const nextIndex = event.key === "Home" ? 0 : steps.length - 1; setActive(nextIndex); document.getElementById(`how-step-${nextIndex}`)?.focus(); } }}><span>{String(index + 1).padStart(2, "0")}</span><strong>{item.title}</strong><ArrowRight size={15}/></button>)}
      </div>
      <article id="how-step-panel" className="how-detail" role="tabpanel" aria-labelledby={`how-step-${active}`} tabIndex={0}>
        <div className="how-detail-top"><span>{step.label}</span><span>{String(active + 1).padStart(2, "0")} / 04</span></div>
        <div className="how-detail-icon"><Icon size={23}/></div><h3>{step.title}</h3><p>{step.detail}</p>
        {active === 0 && <div className="how-live-stats"><span>SENTINEL-1 SCENES <b>{summary?.sarScenes ?? "—"}</b></span><span>GFW SAR CELLS <b>{summary?.sarDetections ?? "—"}</b></span><span>CLOUD COVER <b>{weather?.cloudCoverPct == null ? "—" : `${weather.cloudCoverPct}%`}</b></span><span>WAVE HEIGHT <b>{weather?.waveHeightM == null ? "—" : `${weather.waveHeightM} m`}</b></span></div>}
        {active === 1 && <div className="source-status-grid">{sources.map((source) => <span key={source.name} className={`source-pill source-${source.status}`} title={source.detail}>{source.name}<b>{source.status.toUpperCase()}</b></span>)}</div>}
        {active === 3 && <div className="how-route-links"><Link href="/radar">Radar <ArrowUpRight size={13}/></Link><Link href="/esg">Traceability <ArrowUpRight size={13}/></Link><Link href="/challenge">Challenge <ArrowUpRight size={13}/></Link></div>}
        {active !== 0 && active !== 1 && <div className="how-tags">{step.tags.map((tag) => <span key={tag}><i/>{tag}</span>)}</div>}
        <div className="how-controls"><button type="button" onClick={previous}><ArrowLeft size={13}/> Previous</button><button type="button" onClick={next}>Next Step <ArrowRight size={13}/></button></div>
      </article>
    </div>
    <Link href="/radar" className="how-cta"><Database size={14}/> Open scene map <ArrowUpRight size={14}/></Link>
    <p className="how-disclosure">Sentinel-1 footprints and Open-Meteo conditions are live upstream metadata/model data. GFW vessel detections are delayed; EOS-04, NISAR, and AISStream feeds are not connected.</p>
  </section>;
}
