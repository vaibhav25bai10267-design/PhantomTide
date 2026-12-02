"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Check, Clipboard, Download, LoaderCircle, Radio, ShieldAlert, Waves, X } from "lucide-react";
import type { MatchedContact } from "@/types/maritime";
import { SarXraySlider } from "@/components/xray/SarXraySlider";
import { CommunityFieldNotes } from "@/components/dashboard/CommunityFieldNotes";

type Props = { contact: MatchedContact; onClose: () => void; onTriggerBlackout: (mmsi: string) => void; onTriggerSpoof: (mmsi: string) => void };
type Dossier = { dossier: string; navicBurst: string; source: "gemini" | "fallback" };

export function DossierDialog({ contact, onClose, onTriggerBlackout, onTriggerSpoof }: Props) {
  const [briefing, setBriefing] = useState<Dossier | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const alert = contact.status === "OIL_SLICK" ? "POSSIBLE SLICK" : contact.status === "GHOST_VESSEL" ? "AIS GAP" : "AIS CORRELATED";
  const Icon = contact.status === "OIL_SLICK" ? Waves : contact.status === "GHOST_VESSEL" ? AlertTriangle : Radio;

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [onClose]);

  async function generate() {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/dossier", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contact }), signal: AbortSignal.timeout(7000) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not generate dossier.");
      setBriefing(data as Dossier);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not generate dossier.");
    } finally { setLoading(false); }
  }

  async function copyBurst() {
    if (!briefing) return;
    try {
      await navigator.clipboard.writeText(briefing.navicBurst);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch { setError("Clipboard access is unavailable in this browser."); }
  }

  function exportBriefing() {
    if (!briefing) return;
    const report = ["PHANTOM TIDE / CONTACT INTELLIGENCE", contact.contactId, contact.region, `Classification: ${alert} · Confidence: ${contact.confidence}%`, "", briefing.dossier, "", `NAVIC ALERT BURST: ${briefing.navicBurst}`, "", "AUTHORED TRAINING CONTENT · VERIFY AGAINST SOURCE EVIDENCE"].join("\n");
    const url = URL.createObjectURL(new Blob([report], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = `phantom-tide-${contact.contactId.toLowerCase()}.txt`; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="dossier-dialog" role="dialog" aria-modal="true" aria-labelledby="dossier-title">
        <header className="dialog-header"><div className="dialog-brand"><span><ShieldAlert size={17} /></span><div><small>CONTACT INTELLIGENCE</small><strong>{contact.contactId}</strong></div></div><button type="button" className="icon-button" aria-label="Close dossier" onClick={onClose}><X size={19} /></button></header>
        <div className="dialog-body">
          <div className={"dossier-alert alert-" + contact.status.toLowerCase()}><Icon size={20} /><div><small>CLASSIFICATION</small><strong>{alert}</strong><div className="confidence-track"><i style={{ width: `${contact.confidence}%` }} /></div></div><span>{contact.confidence}% <small>{contact.confidenceLevel}</small></span></div>
          <div className="dossier-location"><span className="section-kicker">AREA OF INTEREST</span><h2 id="dossier-title">{contact.region}</h2><p>{contact.mission} <b>·</b> {new Date(contact.timestampUtc).toISOString().replace("T", " ").slice(0, 16)} UTC</p></div>
          <div className="dossier-facts">
            <Fact label="LATITUDE" value={contact.lat.toFixed(3) + "°N"} /><Fact label="LONGITUDE" value={contact.lng.toFixed(3) + "°E"} />
            <Fact label="HEADING / SPEED" value={contact.headingDeg + "° / " + contact.speedKnots.toFixed(1) + " kn"} />
            <Fact label="SAR LENGTH" value={contact.estimatedLengthM + " m"} />
            {contact.distanceKm !== null && <Fact label="AIS DISTANCE" value={contact.distanceKm + " km"} />}
            <Fact label="CLOUD COVER" value={contact.monsoonCloudCoverPct + "%"} />
            {contact.slickAreaSqKm > 0 && <Fact label="SLICK ESTIMATE" value={contact.slickAreaSqKm + " km²"} />}
          </div>
          <SarXraySlider contact={contact} />
          {contact.matchedAis && <div className="red-team-box"><div><span className="section-kicker">SCENARIO TESTS</span><strong>Test the AIS correlation response</strong><small>Changes affect illustrative records in this workspace.</small></div><div className="red-team-actions"><button type="button" onClick={() => onTriggerBlackout(contact.matchedAis!.mmsi)}>Test AIS Blackout</button><button type="button" onClick={() => onTriggerSpoof(contact.matchedAis!.mmsi)}>Test GPS Spoof · 65 km</button></div></div>}
          {contact.simulationTag && <p className="simulation-result">{contact.simulationTag === "LIVE_BLACKOUT" ? "AIS BLACKOUT SCENARIO · contact shown as unmatched." : `GPS SPOOF SCENARIO · claimed location displaced ${contact.spoofedAis?.offsetKm ?? 65} km from SAR hull.`}</p>}
          <div className="evidence-block"><span className="section-kicker">EVIDENCE SUMMARY</span><p>{contact.explanation}</p><ul>{contact.factors.slice(0, 4).map((factor) => <li key={factor}>{factor}</li>)}</ul></div>
          <div className="briefing-block">
            <div className="briefing-heading"><span className="section-kicker">ANALYST BRIEFING</span>{briefing && <div className="briefing-actions"><span className="source-label">{briefing.source === "gemini" ? "GEMINI GENERATED" : "LOCAL FALLBACK"}</span><button type="button" className="export-briefing" onClick={exportBriefing}><Download size={12}/> EXPORT REPORT</button></div>}</div>
            {!briefing && <div className="briefing-empty"><p>Generate a concise incident note and a NAVIC-style alert burst from this contact’s evidence.</p><button className="primary-button" type="button" disabled={loading} onClick={generate}>{loading ? <><LoaderCircle className="spin" size={16} /> Writing briefing…</> : "Generate briefing"}</button></div>}
            {briefing && <><p className="dossier-text">{briefing.dossier}</p><div className="navic-burst"><div><span>NAVIC ALERT BURST</span><strong>{briefing.navicBurst}</strong></div><button type="button" onClick={copyBurst} aria-label="Copy alert burst">{copied ? <Check size={16} /> : <Clipboard size={16} />}</button></div></>}
            {error && <p className="dialog-error">{error}</p>}
          </div>
          <CommunityFieldNotes contactId={contact.contactId} />
          <p className="disclaimer-line">AUTHORED TRAINING CASE · VERIFY ALL SIGNALS BEFORE OPERATIONAL USE</p>
        </div>
      </section>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return <div className="dossier-fact"><small>{label}</small><strong>{value}</strong></div>;
}
