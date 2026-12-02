"use client";

import { useEffect, useState } from "react";
import { Clock3, Cloud, ExternalLink, LoaderCircle, Radio, Waves } from "lucide-react";
import type { ReactNode } from "react";
import type { AisVessel, CeruleanSlick, DataSourceState, GfwSarDetection, ProviderStatus, SarScene } from "@/lib/maritime/real-data";
import { AppShell } from "@/components/AppShell";
import { DetectionMap } from "@/components/dashboard/DetectionMap";
import { REFERENCE_SAR_DETECTIONS } from "@/lib/maritime/reference-data";
import { WatchzonePanel } from "@/components/dashboard/WatchzonePanel";

type Payload = {
  summary: { total: number; sarScenes: number; sarDetections: number };
  contacts: [];
  sarScenes: SarScene[];
  gfwSarDetections: GfwSarDetection[];
  dataSources: DataSourceState[];
  ceruleanSlicks: CeruleanSlick[];
  aisVessels: AisVessel[];
  providers: ProviderStatus[];
};

export default function OperationsDashboard() {
  const [payload, setPayload] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshToken, setRefreshToken] = useState(0);
  const [layers, setLayers] = useState({ swaths: true, cerulean: true, gfw: true, ais: true, reference: false });
  const [utcNow, setUtcNow] = useState("");
  const [clockMs, setClockMs] = useState(0);

  useEffect(() => {
    const updateClock = () => { const now = Date.now(); setClockMs(now); setUtcNow(new Date(now).toISOString().slice(11, 19) + " UTC"); };
    updateClock();
    const interval = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    fetch("/api/detections", { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Maritime data providers are unavailable.");
        return response.json() as Promise<Payload>;
      })
      .then((value) => { setPayload(value); setError(""); })
      .catch((cause) => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Could not load maritime data."); })
      .finally(() => { window.clearTimeout(timeout); if (!controller.signal.aborted) setLoading(false); });
    return () => { controller.abort(); window.clearTimeout(timeout); };
  }, [refreshToken]);

  const scenes = payload?.sarScenes ?? [];
  const detections = payload?.gfwSarDetections ?? [];
  const slicks = payload?.ceruleanSlicks ?? [];
  const vessels = payload?.aisVessels ?? [];
  const latestWeather = scenes[0]?.weather;
  const gfwStatus = payload?.dataSources.find((source) => source.name.startsWith("Global Fishing Watch"))?.status;

  return <AppShell active="overview" eyebrow="MARITIME DATA / INDIAN EEZ" title="Radar review">
    <div className="dashboard-toolbar">
      <div className="feed-state"><span>LIVE PROVIDERS</span>{payload?.providers.map((provider) => <span key={provider.id} className={`source-pill source-${provider.status}`} title={provider.detail}><i className={`provider-dot status-${provider.status}`} />{provider.name} · {provider.count}</span>)}</div>
      <div className="toolbar-time"><Clock3 size={14}/><span>UTC CLOCK</span><strong>{utcNow || "--:--:-- UTC"}</strong></div>
    </div>

    <section className="metric-grid" aria-label="Current maritime data">
      <MetricCard label="Sentinel-1 scenes" count={loading && !payload ? "—" : scenes.length} note={scenes[0] ? `Latest: ${new Date(scenes[0].datetime).toISOString().replace("T", " ").slice(0, 16)} UTC` : "Catalog has no scenes in this area"} tone="blue" icon={<Radio size={17}/>} loading={loading}/>
      <MetricCard label="GFW SAR detection cells" count={loading && !payload ? "—" : detections.length} note={gfwStatus === "connected" ? "Provider report has several days of latency" : gfwStatus === "key-required" ? "Add GFW_API_TOKEN to enable this layer" : "GFW provider could not be reached"} tone="amber" icon={<Radio size={17}/>} loading={loading}/>
      <MetricCard label="Cloud cover at latest scene" count={latestWeather?.cloudCoverPct == null ? "—" : `${latestWeather.cloudCoverPct}%`} note={latestWeather?.validAtUtc ? `Open-Meteo valid · ${latestWeather.validAtUtc}` : "Current model value unavailable"} tone="teal" icon={<Cloud size={17}/>} loading={loading}/>
      <MetricCard label="Significant wave height" count={latestWeather?.waveHeightM == null ? "—" : `${latestWeather.waveHeightM} m`} note={latestWeather?.validAtUtc ? `Open-Meteo valid · ${latestWeather.validAtUtc}` : "Current model value unavailable"} tone="rose" icon={<Waves size={17}/>} loading={loading}/>
    </section>

    <section className="operations-grid">
      <div className="map-column">
        <DetectionMap sarScenes={scenes} sarDetections={detections} ceruleanSlicks={slicks} aisVessels={vessels} referenceCases={REFERENCE_SAR_DETECTIONS} layers={layers} onToggle={(key) => setLayers((prev) => ({ ...prev, [key]: !prev[key] }))}/>
        <section className="contact-panel live-contacts-rail acquisition-register">
          <div className="panel-title-row"><div><span className="section-kicker">ACQUISITION REGISTER</span><h2>Sentinel-1 scenes <small>{scenes.length.toString().padStart(2, "0")}</small></h2></div></div>
          {error && <div className="inline-error">{error}<button type="button" onClick={() => { setLoading(true); setRefreshToken((n) => n + 1); }}>Retry</button></div>}
          <div className="contact-list">
            {loading && !payload ? <div className="empty-state"><LoaderCircle className="spin" size={20}/> Connecting to data catalog…</div> : scenes.length === 0 ? <div className="empty-state">No Sentinel-1 scenes returned for this region.</div> : scenes.map((scene) => <article key={scene.id} className="acquisition-row"><span className="acquisition-dot"/><div><strong>{scene.platform?.toUpperCase() ?? "SENTINEL-1"}</strong><small>{new Date(scene.datetime).toISOString().replace("T", " ").slice(0, 16)} UTC</small><small>{scene.polarizations.join(" / ") || scene.collection} · {scene.orbitState ?? "orbit unknown"}</small></div><a href={`https://stac.dataspace.copernicus.eu/v1/collections/${scene.collection}/items/${scene.id}`} target="_blank" rel="noreferrer" aria-label={`Open ${scene.id} in Copernicus catalogue`}><ExternalLink size={13}/></a></article>)}</div>
        </section>
      </div>

      <aside className="control-column">
        <WatchzonePanel />
        <section className="sensor-card provider-card"><div className="sensor-heading"><span className="sensor-icon"><Radio size={15}/></span><div><strong>Provider status</strong><small>Upstream connection check</small></div></div>
          {(payload?.providers ?? []).map((source) => <div className="provider-row" key={source.id}><div><strong>{source.name} <small className="provider-count">{source.count}</small></strong><small>{source.detail}</small></div><span className={`provider-state state-${source.status.replace("_", "-")}`}>{source.status === "key_required" ? "KEY REQUIRED" : source.status.toUpperCase()}</span></div>)}
        </section>
        <div className="method-note"><div className="method-note-icon"><Radio size={15}/></div><p><strong>Reading this map</strong><br/>Cyan polygons show Sentinel-1 image footprints. Amber polygons show SkyTruth Cerulean slick features; GFW points are SAR detection cells; green markers are AIS positions. A satellite footprint is not a vessel detection.</p></div>
        <div className="method-note"><div className="method-note-icon"><Waves size={15}/></div><p><strong>Environmental context</strong><br/>Cloud cover, wind, and wave conditions come from Open-Meteo model output at the scene centroid. Beaufort force is derived from wind speed, not wave height.</p></div>
        <p className="provider-attribution">Marine weather: <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>. Forecast model sources vary by location and variable.</p>
        <div className="delta-note"><span>DATA FRESHNESS</span><strong>{scenes[0] && clockMs ? `${Math.max(0, Math.round((clockMs - Date.parse(scenes[0].datetime)) / 3_600_000))} h since latest scene` : "Awaiting scene catalogue"}</strong><small>Scene catalogue times are acquisition times in UTC.</small></div>
      </aside>
    </section>
  </AppShell>;
}

function MetricCard({ label, count, note, tone, icon, loading }: { label: string; count: number | string; note: string; tone: string; icon: ReactNode; loading: boolean }) {
  return <article className={`metric-card tone-${tone}`}><div className="metric-top"><span>{label}</span><i>{icon}</i></div><div className="metric-value">{loading && count === "—" ? <LoaderCircle className="spin" size={24}/> : count}</div><div className="metric-bottom"><span>{note}</span></div></article>;
}
