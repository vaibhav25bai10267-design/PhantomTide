import type { ReactNode } from "react";
import { Anchor, ShieldCheck, Trophy } from "lucide-react";
import { IndustrialHeader } from "@/components/layout/IndustrialHeader";

type AppShellProps = {
  active: "overview" | "challenge" | "esg";
  eyebrow: string;
  title: string;
  children: ReactNode;
};

export function AppShell({ active, eyebrow, title, children }: AppShellProps) {
  return <div className="app-shell industrial-ui">
    <IndustrialHeader compact />
    <main className="main-shell">
      <section className="page-content">
        <div className="workspace-topline"><span>PHANTOM TIDE / {active === "overview" ? "SURVEILLANCE" : active === "challenge" ? "TRAINING" : "VERIFICATION"}</span><span><Anchor size={13}/> INDIAN EEZ</span></div>
        <div className="page-heading">
          <div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1></div>
          {active === "overview" ? <span className="source-context"><i/> SOURCES AND AVAILABILITY BELOW</span> : active === "challenge" ? <span className="challenge-tag"><Trophy size={14}/> TRAINING EXERCISE</span> : <span className="challenge-tag"><ShieldCheck size={14}/> TRACEABILITY REVIEW</span>}
        </div>
        {children}
        <footer className="app-footer"><span>PHANTOM TIDE · MARITIME REVIEW WORKSPACE</span><span>PROVIDER STATUS AND EXERCISE CONTENT IDENTIFIED PER VIEW</span></footer>
      </section>
    </main>
  </div>;
}
