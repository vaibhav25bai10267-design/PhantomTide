"use client";

import { useEffect, useRef, useState } from "react";
import type { MatchedContact } from "@/types/maritime";

export function SarXraySlider({ contact }: { contact: MatchedContact }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [split, setSplit] = useState(54);
  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    let seed = [...contact.sarId].reduce((sum, char) => sum + char.charCodeAt(0), 0);
    const random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    context.fillStyle = "#101a1b"; context.fillRect(0, 0, 640, 320);
    for (let i = 0; i < 7000; i++) { const light = Math.floor(50 + random() * 150); context.fillStyle = `rgba(${light},${light + 8},${light + 5},${random() * 0.42})`; context.fillRect(random() * 640, random() * 320, 1 + random() * 2, 1 + random()); }
    if (contact.status === "OIL_SLICK") {
      const radius = Math.max(28, Math.min(100, Math.sqrt(contact.slickAreaSqKm) * 9));
      const patch = context.createRadialGradient(320, 165, radius * 0.15, 320, 165, radius);
      patch.addColorStop(0, "rgba(2,7,10,.98)"); patch.addColorStop(.72, "rgba(3,9,12,.88)"); patch.addColorStop(1, "rgba(3,9,12,0)");
      context.fillStyle = patch; context.beginPath(); context.ellipse(320, 165, radius * 1.5, radius * .75, -.2, 0, Math.PI * 2); context.fill();
    } else {
      context.save(); context.translate(320, 160); context.rotate((contact.headingDeg * Math.PI) / 180);
      context.shadowColor = "#f4fff5"; context.shadowBlur = 18; context.fillStyle = "#eff7e8"; context.beginPath(); context.moveTo(0, -36); context.lineTo(12, -6); context.lineTo(10, 28); context.lineTo(0, 37); context.lineTo(-10, 28); context.lineTo(-12, -6); context.closePath(); context.fill();
      context.shadowBlur = 0; context.strokeStyle = "rgba(230,245,235,.75)"; context.lineWidth = 2; context.beginPath(); context.moveTo(-10, 30); context.lineTo(-72, 110); context.moveTo(10, 30); context.lineTo(72, 110); context.stroke(); context.restore();
    }
  }, [contact]);
  return <section className="xray-card"><div className="xray-heading"><span className="section-kicker">OPTICAL ↔ SAR X-RAY</span><small>DRAG TO REVEAL CLOUD-BLOCKED SENSOR VIEW</small></div>
    <div className="xray-frame"><canvas ref={canvas} width={640} height={320} aria-label="SAR training visualization"/><div className="xray-optical" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}><div className="cloud-bank"/><span>OPTICAL VIEW · {contact.monsoonCloudCoverPct}% CLOUD COVER</span></div><div className="xray-divider" style={{ left: `${split}%` }}><i>↔</i></div><input aria-label="Reveal optical versus SAR comparison" type="range" min="0" max="100" value={split} onChange={(event) => setSplit(Number(event.target.value))}/><span className="xray-sar-tag">TRAINING VIEW · {contact.mission.includes("NISAR") ? "L/S-BAND" : "C-BAND"}</span></div>
  </section>;
}
