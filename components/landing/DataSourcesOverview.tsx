"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, Cloud, Radar, Waves } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import type { DataSourceState, SarScene } from "@/lib/maritime/real-data";

type Snapshot = {
  summary: { sarScenes: number; sarDetections: number };
  sarScenes: SarScene[];
  dataSources: DataSourceState[];
};

export function DataSourcesOverview() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "unavailable">("loading");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/detections", { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Provider request failed");
        return response.json() as Promise<Snapshot>;
      })
      .then((data) => { setSnapshot(data); setState("ready"); })
      .catch(() => { if (!controller.signal.aborted) setState("unavailable"); });
    return () => controller.abort();
  }, []);

  const latest = snapshot?.sarScenes[0];
  const gfw = snapshot?.dataSources.find((source) => source.name.startsWith("Global Fishing Watch"));
  const gfwCount = gfw?.status === "connected" ? snapshot?.summary.sarDetections ?? 0 : gfw?.status === "key-required" ? "Key required" : gfw?.status === "unavailable" ? "Unavailable" : "—";

  return <section className="signal-core-section" id="signal-core" aria-labelledby="source-overview-title">
    <div className="landing-section-heading source-heading">
      <span>DATA SOURCES</span>
      <h2 id="source-overview-title">Provider data and weather conditions</h2>
      <p>Scene coverage describes satellite acquisitions. Vessel reports come from a separate provider and may be delayed.</p>
    </div>
    <div className="source-overview app-frame">
      <article className="source-overview-primary">
        <div className="source-card-heading"><span className="source-card-icon"><Radar size={18}/></span><div><small>SCENE CATALOG</small><h3>Copernicus Sentinel-1</h3></div><span className={`source-state state-${state}`}>{state === "loading" ? "CONNECTING" : state === "ready" ? "CHECKED" : "UNAVAILABLE"}</span></div>
        <div className="source-earth-visual"><Image src="/earth-blue-marble.jpg" alt="Earth viewed from space" fill sizes="(max-width: 700px) 90vw, 56vw" /></div>
        <div className="source-metrics"><div><span>SCENES RETURNED</span><strong>{state === "ready" ? snapshot?.summary.sarScenes ?? 0 : "—"}</strong></div><div><span>GFW DETECTION CELLS</span><strong className={typeof gfwCount === "string" && gfwCount.length > 3 ? "source-metric-status" : undefined}>{state === "ready" ? gfwCount : "—"}</strong></div></div>
        <p>Footprints show where images were acquired. A footprint alone does not identify a vessel or an incident.</p>
        <Link className="source-workspace-link" href="/radar">Open the scene map <ArrowUpRight size={15}/></Link>
      </article>
      <div className="source-overview-secondary">
        <article className="source-feed-row"><span className="source-card-icon"><Cloud size={17}/></span><div><small>WEATHER CONTEXT</small><h3>Open-Meteo</h3><p>{latest?.weather?.cloudCoverPct == null ? "No cloud cover value for the latest scene" : `${latest.weather.cloudCoverPct}% cloud cover at the latest scene`}</p></div></article>
        <article className="source-feed-row"><span className="source-card-icon"><Waves size={17}/></span><div><small>SEA CONDITIONS</small><h3>Latest scene wave height</h3><p>{latest?.weather?.waveHeightM == null ? "No wave height value for the latest scene" : `${latest.weather.waveHeightM} m at the latest scene`}</p></div></article>
        <p className="source-method-note">Weather values are model output at a scene location. GFW SAR reports are delayed and require provider access.</p>
      </div>
    </div>
  </section>;
}
