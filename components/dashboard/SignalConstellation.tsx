"use client";

import type { KeyboardEvent } from "react";
import { Activity, Orbit } from "lucide-react";
import type { MatchedContact } from "@/types/maritime";

type Props = {
  contacts: MatchedContact[];
  selectedId: string | null;
  onSelect: (contact: MatchedContact) => void;
};

const particles = Array.from({ length: 84 }, (_, index) => {
  const angle = index * 2.399963;
  const radius = 18 + ((index * 37) % 82);
  return {
    x: Number((200 + Math.cos(angle) * radius * 1.6).toFixed(2)),
    y: Number((83 + Math.sin(angle) * radius * 0.72).toFixed(2)),
    r: index % 9 === 0 ? 1.7 : index % 3 === 0 ? 1.15 : 0.7,
    opacity: 0.12 + (index % 5) * 0.055,
  };
});

function nodePosition(index: number, total: number) {
  const angle = (Math.PI * 2 * index) / Math.max(total, 1) - Math.PI / 2;
  const radius = 43 + (index % 3) * 15;
  return {
    x: Number((200 + Math.cos(angle) * radius * 1.5).toFixed(2)),
    y: Number((83 + Math.sin(angle) * radius * 0.72).toFixed(2)),
  };
}

function nodeColor(status: MatchedContact["status"]) {
  if (status === "OIL_SLICK") return "#ff7b83";
  if (status === "GHOST_VESSEL") return "#f6c45b";
  return "#72efb9";
}

export function SignalConstellation({ contacts, selectedId, onSelect }: Props) {
  function handleKey(event: KeyboardEvent<SVGGElement>, contact: MatchedContact) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelect(contact);
    }
  }

  return (
    <section className="signal-field-card" aria-label="Interactive contact signal constellation">
      <div className="signal-field-head">
        <div><span className="section-kicker">SIGNAL CONSTELLATION</span><strong>Contact field</strong></div>
        <span className="signal-field-status"><Activity size={12} /> {contacts.length.toString().padStart(2, "0")} NODES</span>
      </div>
      <svg className="signal-field-svg" viewBox="0 0 400 166" role="img" aria-label="Contact visualization for the authored training scenario. Select a contact node to open its dossier.">
        <defs>
          <radialGradient id="signal-field-glow"><stop offset="0" stopColor="#6ceab8" stopOpacity=".18"/><stop offset="1" stopColor="#6ceab8" stopOpacity="0"/></radialGradient>
          <filter id="signal-field-blur"><feGaussianBlur stdDeviation="3"/></filter>
        </defs>
        <rect width="400" height="166" fill="url(#signal-field-glow)"/>
        <ellipse cx="200" cy="83" rx="116" ry="61" fill="none" stroke="#85a5ae" strokeOpacity=".13" strokeDasharray="2 5"/>
        <ellipse cx="200" cy="83" rx="76" ry="39" fill="none" stroke="#85a5ae" strokeOpacity=".19"/>
        <ellipse cx="200" cy="83" rx="40" ry="21" fill="none" stroke="#72efb9" strokeOpacity=".23" strokeDasharray="3 5"/>
        {particles.map((particle, index) => <circle key={index} cx={particle.x} cy={particle.y} r={particle.r} fill={index % 8 === 0 ? "#c4ffe1" : "#a6b8c1"} opacity={particle.opacity}/>)}
        {contacts.map((contact, index) => {
          const point = nodePosition(index, contacts.length);
          const color = nodeColor(contact.status);
          const selected = contact.contactId === selectedId;
          return <g key={contact.contactId} className="signal-field-node" role="button" tabIndex={0} aria-label={`Open ${contact.status.replace("_", " ")} contact in ${contact.region}`} onClick={() => onSelect(contact)} onKeyDown={(event) => handleKey(event, contact)}>
            <line x1="200" y1="83" x2={point.x} y2={point.y} stroke={color} strokeOpacity={selected ? ".8" : ".34"} strokeWidth={selected ? "1.35" : ".7"} strokeDasharray={contact.status === "OIL_SLICK" ? "2 3" : undefined}/>
            <circle className="signal-field-node-glow" cx={point.x} cy={point.y} r={selected ? "8" : "5.5"} fill={color} opacity={selected ? ".24" : ".12"}/>
            <circle cx={point.x} cy={point.y} r={selected ? "3.2" : "2.4"} fill={color} stroke="#eef6f0" strokeOpacity=".8" strokeWidth=".6"/>
          </g>;
        })}
        <circle className="signal-field-core-halo" cx="200" cy="83" r="18" fill="#72efb9" opacity=".13" filter="url(#signal-field-blur)"/>
        <circle cx="200" cy="83" r="9" fill="#0b171d" stroke="#72efb9" strokeOpacity=".78"/>
        <circle className="signal-field-core" cx="200" cy="83" r="3.3" fill="#f6c45b"/>
        <path d="M200 83L310 38" stroke="#f6c45b" strokeOpacity=".32" strokeWidth=".7" strokeDasharray="2 5"/>
        <text x="316" y="36" className="signal-field-caption">SAR / AIS FUSION</text>
        <text x="11" y="153" className="signal-field-caption">SELECT A NODE TO INSPECT</text>
        <Orbit x="186" y="70" width="28" height="28" className="signal-field-orbit" aria-hidden="true"/>
      </svg>
      <div className="signal-field-legend"><span><i className="legend-dot ghost"/> AIS gap</span><span><i className="legend-dot slick"/> Slick candidate</span><span><i className="legend-dot matched"/> Correlated</span></div>
    </section>
  );
}
