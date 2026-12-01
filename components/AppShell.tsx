import type { ReactNode } from "react";
import Link from "next/link";
import { Anchor, BarChart3, BookOpen, ChevronRight, Compass, Radar, Trophy, ShieldCheck } from "lucide-react";

type AppShellProps = {
  active: "overview" | "challenge" | "esg";
  eyebrow: string;
  title: string;
  children: ReactNode;
};

export function AppShell({ active, eyebrow, title, children }: AppShellProps) {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link href="/" className="brand-lockup" aria-label="Phantom Tide overview">
          <span className="brand-mark"><Radar size={22} strokeWidth={1.8} /></span>
          <span><strong>PHANTOM TIDE</strong><small>MARITIME INTELLIGENCE</small></span>
        </Link>
        <div className="sidebar-section-label">OPERATIONS</div>
        <nav className="side-nav" aria-label="Main navigation">
          <Link className={active === "overview" ? "side-nav-link active" : "side-nav-link"} href="/radar">
            <Compass size={17} /><span>Scene map</span>{active === "overview" && <i />}
          </Link>
          <Link className={active === "challenge" ? "side-nav-link active" : "side-nav-link"} href="/challenge">
            <Radar size={17} /><span>SAR challenge</span>{active === "challenge" && <i />}
          </Link>
          <Link className={active === "esg" ? "side-nav-link active" : "side-nav-link"} href="/esg">
            <ShieldCheck size={17} /><span>Catch record review</span>{active === "esg" && <i />}
          </Link>
          <Link className="side-nav-link" href="/#how-it-works"><BookOpen size={17} /><span>How it works</span></Link>
        </nav>
        <div className="sidebar-spacer" />
        <div className="sidebar-mission"><span className="tiny-pulse" /><div><strong>INDIAN EEZ</strong><small>MARITIME DATA WORKSPACE</small></div><ChevronRight size={15} /></div>
        <div className="sidebar-user"><span className="user-avatar">PT</span><div><strong>Operations desk</strong><small>PROVIDER REVIEW</small></div><BarChart3 size={16} /></div>
      </aside>
      <main className="main-shell">
        <header className="topbar">
          <div className="mobile-brand"><span className="brand-mark"><Radar size={18} /></span><strong>PHANTOM TIDE</strong></div>
          <div className="breadcrumb"><span>PHANTOM TIDE</span><ChevronRight size={13} /><strong>{title.toUpperCase()}</strong></div>
          <div className="topbar-right"><span className="workspace-scope">DATA SOURCES SHOWN IN CONTEXT</span><span className="topbar-divider" /><span className="topbar-zone"><Anchor size={14} /> INDIAN EEZ</span></div>
        </header>
        <section className="page-content">
          <nav className="mobile-app-nav" aria-label="Workspace">
            <Link href="/radar" aria-current={active === "overview" ? "page" : undefined}><Compass size={16}/><span>Map</span></Link>
            <Link href="/challenge" aria-current={active === "challenge" ? "page" : undefined}><Radar size={16}/><span>Training</span></Link>
            <Link href="/esg" aria-current={active === "esg" ? "page" : undefined}><ShieldCheck size={16}/><span>Catch review</span></Link>
          </nav>
          <div className="page-heading">
            <div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1></div>
            <div className="page-heading-extra">{active === "overview" ? <span className="source-context"><i /> SOURCES AND AVAILABILITY BELOW</span> : active === "challenge" ? <span className="challenge-tag"><Trophy size={14} /> TRAINING EXERCISE</span> : <span className="challenge-tag"><ShieldCheck size={14} /> TRACEABILITY REVIEW</span>}</div>
          </div>
          {children}
          <footer className="app-footer"><span>PHANTOM TIDE <b>•</b> MARITIME REVIEW WORKSPACE</span><span>PROVIDER STATUS AND EXERCISE CONTENT ARE IDENTIFIED PER VIEW</span></footer>
        </section>
      </main>
    </div>
  );
}
