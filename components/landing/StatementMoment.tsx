"use client";

import { useEffect } from "react";

export function StatementMoment() {
  useEffect(() => {
    const script = document.createElement("script");
    script.type = "module";
    script.src = "/assets/moments/moments.js";
    document.head.append(script);
    return () => script.remove();
  }, []);

  return <section className="statement-moment" data-moment="letters-assemble" data-moment-opts='{"spread":0.6}' aria-labelledby="statement-moment-title">
    <div className="statement-moment-wrap">
      <span>REVIEW THE SOURCE</span>
      <h2 id="statement-moment-title" className="mo-la__type">Scene data needs review</h2>
      <p className="mo-la__sub">A satellite footprint records image coverage. Analysts need source evidence before they classify a vessel or incident.</p>
    </div>
  </section>;
}
