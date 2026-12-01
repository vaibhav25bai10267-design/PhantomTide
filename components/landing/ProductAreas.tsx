import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";

export function ProductAreas() {
  return <section className="ocean-mesh-section" id="capabilities"><div className="landing-section-heading mission-heading"><div><span>PRODUCT AREAS</span><h2>Satellite scenes and review tools</h2></div><p>Open the scene map, practice SAR image interpretation, or compare catch coordinates with the reference exercise records.</p></div>
    <div className="mission-system-layout"><article className="mission-featured"><div className="mission-featured-copy"><small>01 · SATELLITE SCENE METADATA</small><h3>Sentinel-1 acquisition map</h3><p>See returned scene footprints and the acquisition times they represent. Open weather and vessel-report sources are shown with their availability.</p></div><div className="mission-earth-visual"><Image src="/earth-blue-marble.jpg" alt="NASA Blue Marble global satellite composite" fill sizes="(max-width: 800px) 100vw, 42vw" /></div></article>
      <div className="mission-index"><span className="section-kicker">OTHER MODULES</span><Link href="/challenge" className="mission-index-row"><span>02</span><div><small>AUTHORED EXERCISE</small><strong>SAR challenge</strong><p>Classify five training scenes and compare your calls with the answer key.</p></div><ArrowUpRight size={15}/></Link><Link href="/esg" className="mission-index-row"><span>03</span><div><small>REFERENCE RECORDS</small><strong>Catch review</strong><p>Explore declared catch coordinates against authored exercise observations.</p></div><ArrowUpRight size={15}/></Link><div className="mission-index-note"><i/> TRAINING CONTENT · NOT COMPLIANCE EVIDENCE</div></div>
    </div><Link href="/radar" className="close-action">Open scene map <ArrowUpRight size={15}/></Link></section>;
}
