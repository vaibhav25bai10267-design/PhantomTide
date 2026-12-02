"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Radar } from "lucide-react";
import { OperatorBadge } from "@/components/layout/OperatorBadge";

const menuGroups = [
  { number: "01", label: "Surveillance", id: "SYS-01", links: [["Live Radar", "/radar", "Indian EEZ SAR–AIS console"], ["Swath Coverage", "/radar", "Sentinel-1 STAC footprints"], ["Case Dossiers", "/radar", "Evidence and X-ray review"]] },
  { number: "02", label: "Verification", id: "VER-02", links: [["Catch Review", "/esg", "Harvest zone spatial audit"], ["Phantom Intercept", "/challenge", "Live-context tactical exercise"], ["SAR Image Challenge", "/challenge/assessment", "Five-scene interpretation training"], ["How It Works", "/#how-it-works", "Four-stage review workflow"]] },
  { number: "03", label: "Architecture", id: "ARC-03", links: [["Live Telemetry API", "/api/detections", "Provider status and observations"], ["Data Sources", "/#architecture", "Sensors and provenance"]] },
];

export function IndustrialHeader({ compact = false }: { compact?: boolean }) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (compact) return;
    const update = () => setScrolled(window.scrollY > 50);
    update(); window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [compact]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKeyDown);
    return () => { document.body.style.overflow = ""; window.removeEventListener("keydown", onKeyDown); };
  }, [open]);
  useEffect(() => { setOpen(false); }, [pathname]);

  return <>
    <header className={`industrial-header ${compact ? "is-compact" : ""} ${scrolled && !open ? "is-scrolled" : ""} ${open ? "menu-active" : ""}`}>
      <div className="industrial-header-grid">
        <Link className="industrial-logo" href="/" aria-label="Phantom Tide home"><Radar size={22} strokeWidth={1.5}/><span>PHANTOM TIDE</span></Link>
        <Link className="industrial-nav-cell nav-radar" href="/radar">RADAR</Link>
        <Link className="industrial-nav-cell nav-catch" href="/esg">CATCH REVIEW</Link>
        <Link className="industrial-nav-cell nav-how" href="/#how-it-works">HOW IT WORKS</Link>
        <div className="industrial-spacer"/><div className="industrial-spacer second"/>
        <button className="industrial-menu-toggle" type="button" aria-expanded={open} aria-controls="industrial-menu" onClick={() => setOpen((value) => !value)}>
          <span>{open ? "CLOSE" : "MENU"}</span><i className={open ? "burger is-open" : "burger"}><b/><b/></i>
        </button>
      </div>
    </header>
    <div id="industrial-menu" className={`industrial-menu ${open ? "is-open" : ""}`} aria-hidden={!open}>
      <div className="industrial-menu-inner">
        <div className="industrial-menu-heading"><span>PHANTOM TIDE / NAVIGATION</span><strong>SELECT<br/>WORKSPACE</strong><small>INDIAN EEZ · LIVE PROVIDER REVIEW</small><OperatorBadge/></div>
        <div className="industrial-menu-groups">
          {menuGroups.map((group, index) => <section key={group.id} className="industrial-menu-group" style={{ transitionDelay: open ? `${index * 90 + 150}ms` : "0ms" }}>
            <span className="industrial-menu-index">{group.number}/ <i>{group.id}</i></span><h2>{group.label}</h2>
            {group.links.map(([label, href, detail]) => <Link key={label} href={href} onClick={() => setOpen(false)}><span>{label}</span><small>{detail}</small><ArrowUpRight size={15}/></Link>)}
            {index === 2 && <Link className="industrial-menu-cta" href="/radar" onClick={() => setOpen(false)}><span>LAUNCH RADAR <i className="live-dot"/></span><ArrowUpRight size={16}/></Link>}
          </section>)}
          <section className="industrial-featured"><div className="industrial-preview"><span>DATA</span><div className="preview-orbit"/><b>INDIAN EEZ</b></div><small>SCENE CATALOGUE</small><h2>Sentinel-1 + Open-Meteo</h2><p>PROVIDER AVAILABILITY SHOWN IN THE WORKSPACE · © 2026 PHANTOM TIDE</p></section>
        </div>
      </div>
    </div>
  </>;
}
