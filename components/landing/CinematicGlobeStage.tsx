"use client";

import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import Link from "next/link";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, Crosshair, Orbit, Satellite } from "lucide-react";
import type { SarScene } from "@/lib/maritime/real-data";
import { createEarthRenderer, type SphereRenderer } from "@/components/landing/earthRenderer";

type ContactFeed = { summary: { sarDetections: number }; sarScenes: SarScene[] };

const CENTER_LAT = 16;
const CENTER_LNG = 78.5;
const cameraState = { cx: 0, cy: 0, radius: 0 };
function project(lat: number, lng: number, cx: number, cy: number, radius: number, rotX: number, rotY: number) {
  const phi = (lat * Math.PI) / 180;
  const theta = ((lng - CENTER_LNG) * Math.PI) / 180;
  const x = Math.cos(phi) * Math.sin(theta);
  const y = Math.sin(phi);
  const z = Math.cos(phi) * Math.cos(theta);
  const rx = x * Math.cos(rotY) + z * Math.sin(rotY);
  const rz = -x * Math.sin(rotY) + z * Math.cos(rotY);
  const pitch = rotX - (CENTER_LAT * Math.PI) / 180;
  const ry = y * Math.cos(pitch) - rz * Math.sin(pitch);
  const depth = y * Math.sin(pitch) + rz * Math.cos(pitch);
  return { x: cx + rx * radius, y: cy - ry * radius, z: depth };
}

function drawGlobe(ctx: CanvasRenderingContext2D, width: number, height: number, time: number, chapter: number, rotation: { x: number; y: number }, scenes: SarScene[], renderEarth: SphereRenderer) {
  ctx.clearRect(0, 0, width, height); ctx.fillStyle = "#020307"; ctx.fillRect(0, 0, width, height);
  const target = chapter === 0 ? { cx: width * .55, cy: height * .85, radius: Math.min(width * .49, height * .69) } : chapter === 1 ? { cx: width * .75, cy: height * .55, radius: Math.min(width * .42, height * .6) } : { cx: width * .69, cy: height * .57, radius: Math.min(width * .46, height * .64) };
  const cameraRef = cameraState; if (cameraRef.radius === 0) Object.assign(cameraRef, target); cameraRef.cx += (target.cx - cameraRef.cx) * .035; cameraRef.cy += (target.cy - cameraRef.cy) * .035; cameraRef.radius += (target.radius - cameraRef.radius) * .035;
  const camera = { ...cameraRef, rotX: rotation.x + .025 * Math.sin(time * .00016), rotY: rotation.y + time * .000025 }; const { cx, cy, radius } = camera;
  const atmosphere = ctx.createRadialGradient(cx, cy, radius * .82, cx, cy, radius * 1.22); atmosphere.addColorStop(0, "rgba(43,146,207,0)"); atmosphere.addColorStop(.78, "rgba(67,173,232,.12)"); atmosphere.addColorStop(.92, "rgba(79,190,255,.1)"); atmosphere.addColorStop(1, "rgba(62,167,238,0)"); ctx.beginPath(); ctx.arc(cx, cy, radius * 1.22, 0, Math.PI * 2); ctx.fillStyle = atmosphere; ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.clip(); const sphere = renderEarth.render({ x: camera.rotX - (CENTER_LAT * Math.PI / 180), y: camera.rotY }, time); ctx.imageSmoothingEnabled = true; ctx.drawImage(sphere, cx - radius, cy - radius, radius * 2, radius * 2);
  ctx.beginPath(); ctx.arc(cx, cy, radius - .6, -Math.PI * .94, Math.PI * .08); ctx.strokeStyle = "rgba(133,218,255,.42)"; ctx.lineWidth = Math.max(1, radius * .003); ctx.shadowColor = "#69cfff"; ctx.shadowBlur = 12; ctx.stroke(); ctx.shadowBlur = 0; ctx.restore();
  for (const scene of scenes) { const point = project(scene.centroid.lat, scene.centroid.lng, cx, cy, radius, camera.rotX, camera.rotY); if (point.z < 0) continue; ctx.beginPath(); ctx.arc(point.x, point.y, 3 + Math.sin(time * .003) * .8, 0, Math.PI * 2); ctx.fillStyle = "#72e6ef"; ctx.shadowColor = "#57e2ef"; ctx.shadowBlur = 10; ctx.fill(); ctx.shadowBlur = 0; }
}
const chapters = [
  { number: "01", label: "INDIAN EEZ", eyebrow: "MARITIME DATA FOR INDIA", title: "Indian Ocean\nmaritime review", description: "Review Sentinel-1 scene coverage and marine conditions across India’s 1.66 million km² exclusive economic zone.", alignment: "center" },
  { number: "02", label: "VESSEL REPORTS", eyebrow: "GLOBAL FISHING WATCH REPORTS", title: "Vessel\nreports", description: "Review vessel-detection cells and their AIS match labels when Global Fishing Watch access is configured. Reports are delayed by several days.", alignment: "left" },
  { number: "03", label: "CATCH REVIEW", eyebrow: "CATCH TRACEABILITY EXERCISE", title: "Catch\nreview", description: "Compare declared catch coordinates with authored exercise observations. This workflow is for review practice, not certification.", alignment: "left" },
];

export function CinematicGlobeStage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const earthRendererRef = useRef<SphereRenderer | null>(null);
  const isDraggingRef = useRef(false);
  const activePointerIdRef = useRef<number | null>(null);
  const requestGlobeRenderRef = useRef<() => void>(() => undefined);
  const [earthReady, setEarthReady] = useState(false);
  const [earthError, setEarthError] = useState(false);
  const rotation = useRef({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; rotX: number; rotY: number } | null>(null);
  const [chapter, setChapter] = useState(0);
  const [scenes, setScenes] = useState<SarScene[]>([]);
  const [sarCells, setSarCells] = useState(0);
  const [feedState, setFeedState] = useState<"loading" | "online" | "offline">("loading");
  const [dragging, setDragging] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/detections", { signal: controller.signal, cache: "no-store" }).then(async (response) => {
      if (!response.ok) throw new Error("Feed unavailable");
      const payload = await response.json() as ContactFeed;
      setScenes(payload.sarScenes); setSarCells(payload.summary.sarDetections); setFeedState("online");
    }).catch(() => { if (!controller.signal.aborted) setFeedState("offline"); });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    let disposed = false;
    void createEarthRenderer().then((renderer) => {
      if (disposed) return;
      earthRendererRef.current = renderer;
      setEarthReady(true);
    }).catch(() => { if (!disposed) setEarthError(true); });
    return () => { disposed = true; };
  }, []);
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let frame = 0;
    let width = 0; let height = 0;
    let inView = true;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width; height = rect.height;
      canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const observer = new ResizeObserver(resize); observer.observe(canvas);
    const earthRenderer = earthRendererRef.current;
    if (!earthReady || !earthRenderer) { ctx.clearRect(0, 0, width, height); return () => observer.disconnect(); }
    const draw = (time: number) => {
      drawGlobe(ctx, width, height, time, chapter, rotation.current, scenes, earthRenderer);
    };
    const render = (time: number) => {
      frame = 0;
      draw(time);
      if (inView && (!reducedMotion || isDraggingRef.current)) frame = window.requestAnimationFrame(render);
    };
    const requestRender = () => { if (inView && !frame) frame = window.requestAnimationFrame(render); };
    requestGlobeRenderRef.current = requestRender;
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (!inView && frame) { window.cancelAnimationFrame(frame); frame = 0; }
      else requestRender();
    });
    visibilityObserver.observe(canvas);
    requestRender();
    return () => { requestGlobeRenderRef.current = () => undefined; window.cancelAnimationFrame(frame); observer.disconnect(); visibilityObserver.disconnect(); };
  }, [chapter, earthReady, scenes, reducedMotion]);

  const current = chapters[chapter];
  const go = (step: number) => setChapter((value) => (value + step + chapters.length) % chapters.length);
  function onPointerDown(event: PointerEvent<HTMLCanvasElement>) {
    if (activePointerIdRef.current !== null || (event.pointerType === "mouse" && event.button !== 0)) return;
    activePointerIdRef.current = event.pointerId;
    drag.current = { x: event.clientX, y: event.clientY, rotX: rotation.current.x, rotY: rotation.current.y };
    isDraggingRef.current = true; setDragging(true); event.currentTarget.setPointerCapture(event.pointerId); requestGlobeRenderRef.current();
  }
  function onPointerMove(event: PointerEvent<HTMLCanvasElement>) {
    if (!drag.current || activePointerIdRef.current !== event.pointerId) return;
    rotation.current.y = drag.current.rotY + (event.clientX - drag.current.x) * .005;
    rotation.current.x = Math.max(-.9, Math.min(.9, drag.current.rotX + (event.clientY - drag.current.y) * .004));
    requestGlobeRenderRef.current();
  }
  function onPointerUp(event: PointerEvent<HTMLCanvasElement>) {
    if (activePointerIdRef.current !== event.pointerId) return;
    activePointerIdRef.current = null; drag.current = null; isDraggingRef.current = false; setDragging(false); requestGlobeRenderRef.current();
  }
  function onKeyDown(event: KeyboardEvent<HTMLCanvasElement>) {
    const step = event.shiftKey ? 0.16 : 0.08;
    if (event.key === "ArrowLeft") rotation.current.y -= step;
    else if (event.key === "ArrowRight") rotation.current.y += step;
    else if (event.key === "ArrowUp") rotation.current.x = Math.min(0.9, rotation.current.x + step);
    else if (event.key === "ArrowDown") rotation.current.x = Math.max(-0.9, rotation.current.x - step);
    else return;
    event.preventDefault();
    requestGlobeRenderRef.current();
  }

  return (
    <section className={`globe-stage chapter-${chapter + 1}`} id="mission" aria-label="Interactive mission globe">
      <canvas ref={canvasRef} className={`globe-canvas ${dragging ? "is-dragging" : ""}`} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} onKeyDown={onKeyDown} aria-label="Interactive Earth visualization centered on the Indian EEZ. Use arrow keys to rotate; hold Shift for larger steps." role="application" tabIndex={0} />
      <div className="globe-stage-vignette" />
      <div className="globe-grid-overlay" aria-hidden="true" />
      <div className="globe-coordinate coord-top-left"><span>NASA BLUE MARBLE / JAN 2004</span><strong>INDIAN OCEAN VIEW</strong></div>
      <div className="globe-coordinate coord-top-right"><span>SCENE CATALOG</span><strong>{scenes.length.toString().padStart(2, "0")} ACQUISITIONS</strong></div>
      <div className={`globe-editorial editorial-${current.alignment}`} aria-live="polite">
          <span className="globe-eyebrow"><i /> {current.eyebrow}</span>
          <h1>{current.title.split("\n").map((line) => <span key={line}>{line}<br /></span>)}</h1>
          <p>{current.description}</p>
          {chapter === 0 ? <Link href="/radar" className="launch-button">Open scene map <ArrowUpRight size={16} /></Link> : <div className="globe-chapter-actions"><Link href={chapter === 1 ? "/radar" : "/esg"} className="launch-button">{chapter === 1 ? "View vessel reports" : "Open catch review"}<ArrowUpRight size={16} /></Link>{chapter === 2 && <Link href="/challenge" className="text-link">Start SAR training <ArrowRight size={14}/></Link>}</div>}
          {chapter === 1 && <div className="chapter-readout"><span><b>{sarCells.toString().padStart(2, "0")}</b> GFW SAR CELLS</span><span><b>5+ DAYS</b> PROVIDER DELAY</span><span><b>{feedState === "online" ? "READY" : feedState.toUpperCase()}</b> API STATUS</span></div>}
          {chapter === 2 && <div className="chapter-readout"><span><b>{scenes.length.toString().padStart(2, "0")}</b> SCENE FOOTPRINTS</span><span><b>75 KM</b> EXERCISE REVIEW RADIUS</span></div>}
      </div>
      <div className="globe-asset-label asset-west"><Satellite size={13}/><span>{scenes[0]?.platform?.toUpperCase() ?? "SENTINEL-1"} · C-BAND</span></div>
      <div className="globe-asset-label asset-east"><Orbit size={13}/><span>INDIA EEZ · MARINE REGIONS V12</span></div>
      <div className="globe-aim-reticle" aria-hidden="true"><Crosshair size={29}/><span>INDIAN OCEAN</span></div>
      <div className="chapter-switcher" role="group" aria-label="Mission chapters">
        <button type="button" className="chapter-arrow" onClick={() => go(-1)} aria-label="Previous chapter"><ArrowLeft size={15}/></button>
        {chapters.map((item, index) => <button key={item.number} type="button" className={index === chapter ? "chapter-pill active" : "chapter-pill"} aria-pressed={chapter === index} onClick={() => setChapter(index)}><span>{item.number}</span>{item.label}</button>)}
        <button type="button" className="chapter-arrow" onClick={() => go(1)} aria-label="Next chapter"><ArrowRight size={15}/></button>
      </div>
      <a className="globe-scroll-cue" href="#signal-core"><ArrowDown size={14}/><span>DATA SOURCES</span></a>
      <div className="globe-feed-status"><i className={earthReady && feedState === "online" ? "is-online" : ""}/>{earthError ? "EARTH GEOGRAPHY UNAVAILABLE" : !earthReady ? "LOADING NASA EARTH TEXTURE" : feedState === "online" ? "SENTINEL-1 CATALOG READY" : feedState === "offline" ? "DATA SOURCE UNAVAILABLE" : "CONNECTING TO CATALOG"}</div>
      <div className="globe-frame-corners" aria-hidden="true"><i/><i/><i/><i/></div>
    </section>
  );
}
