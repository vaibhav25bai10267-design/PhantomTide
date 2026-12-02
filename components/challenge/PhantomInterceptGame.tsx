"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import Link from "next/link";
import { ArrowRight, Crosshair, Pause, Play, Radio, Shield, Volume2, VolumeX, Zap } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { LeaderboardPanel } from "@/components/challenge/LeaderboardPanel";
import type { AisVessel, CeruleanSlick, GfwSarDetection, SarScene } from "@/lib/maritime/real-data";
import { playSound } from "@/lib/game/sound";
import type { SignedGameSession } from "@/lib/security/game-session";

type Mode = "SIM" | "LIVE";
type Weapon = 1 | 2 | 3;
type TargetKind = "hostile" | "merchant" | "spoof" | "skiff" | "boss";
type Target = { id: number; kind: TargetKind; x: number; y: number; vx: number; vy: number; hp: number; boss?: boolean; beaconX?: number; beaconY?: number };
type Slick = { id: number; x: number; y: number; radius: number; vx: number; vy: number };
type Particle = { x: number; y: number; vx: number; vy: number; life: number; maxLife: number; color: string };
type LiveFeed = { sarScenes: SarScene[]; gfwSarDetections: GfwSarDetection[]; ceruleanSlicks: CeruleanSlick[]; aisVessels: AisVessel[] };
type GameState = { targets: Target[]; slicks: Slick[]; particles: Particle[]; score: number; shields: number; kills: number; captures: number; neutralized: number; fired: number; wave: number; elapsed: number; spawn: number; lastTick: number; rng: number; pingUntil: number; pingReady: number; message: string; shake: number; nextId: number };

const INDIA = { west: 66, east: 96, south: 6, north: 24 };
const createState = (): GameState => ({ targets: [], slicks: [], particles: [], score: 0, shields: 3, kills: 0, captures: 0, neutralized: 0, fired: 0, wave: 1, elapsed: 0, spawn: 1, lastTick: 0, rng: 0x504854, pingUntil: 0, pingReady: 0, message: "READY / SELECT DATA MODE", shake: 0, nextId: 1 });
const random = (state: GameState) => { state.rng = (state.rng * 1664525 + 1013904223) >>> 0; return state.rng / 0x1_0000_0000; };
const project = (lng: number, lat: number) => ({ x: (lng - INDIA.west) / (INDIA.east - INDIA.west), y: 1 - (lat - INDIA.south) / (INDIA.north - INDIA.south) });

export default function PhantomInterceptGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef<GameState>(createState());
  const modeRef = useRef<Mode>("SIM");
  const weaponRef = useRef<Weapon>(1);
  const soundRef = useRef(false);
  const cursorRef = useRef<{ x: number; y: number } | null>(null);
  const sessionRef = useRef<SignedGameSession | null>(null);
  const runStartedRef = useRef(0);
  const liveRef = useRef<LiveFeed | null>(null);
  const frameRef = useRef(0);
  const [mode, setMode] = useState<Mode>("SIM");
  const [live, setLive] = useState<LiveFeed | null>(null);
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveError, setLiveError] = useState("");
  const [active, setActive] = useState(false);
  const [paused, setPaused] = useState(false);
  const [weapon, setWeapon] = useState<Weapon>(1);
  const [dbGain, setDbGain] = useState(-12);
  const [sound, setSound] = useState(false);
  const [score, setScore] = useState(0);
  const [shields, setShields] = useState(3);
  const [wave, setWave] = useState(1);
  const [elapsed, setElapsed] = useState(0);
  const [message, setMessage] = useState("READY / SELECT DATA MODE");
  const [result, setResult] = useState(false);
  const [saveStatus, setSaveStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const [refreshLeaderboard, setRefreshLeaderboard] = useState(0);
  const [playerName, setPlayerName] = useState("");

  useEffect(() => { modeRef.current = mode; liveRef.current = live; }, [mode, live]);
  useEffect(() => { weaponRef.current = weapon; }, [weapon]);
  useEffect(() => { soundRef.current = sound; }, [sound]);

  useEffect(() => {
    if (mode !== "LIVE") { setLiveError(""); return; }
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 6000);
    setLiveLoading(true); setLiveError("");
    fetch("/api/detections", { cache: "no-store", signal: controller.signal })
      .then(async (response) => { if (!response.ok) throw new Error("Live data service did not respond."); return response.json() as Promise<LiveFeed>; })
      .then((data) => { setLive(data); liveRef.current = data; })
      .catch(() => { if (!controller.signal.aborted) setLiveError("Live provider request failed. Check the connection or switch to Simulated Data."); else setLiveError("Live provider request timed out. Retry or switch to Simulated Data."); })
      .finally(() => { window.clearTimeout(timer); setLiveLoading(false); });
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [mode]);

  const startRun = useCallback(async () => {
    stateRef.current = createState();
    runStartedRef.current = Date.now(); sessionRef.current = null;
    setScore(0); setShields(3); setWave(1); setElapsed(0); setMessage(mode === "SIM" ? "SIMULATION / TRAINING CONTACTS ACTIVE" : "LIVE OBSERVATIONS / TRAINING OVERLAY ACTIVE");
    setResult(false); setSaveStatus(""); setPaused(false); setActive(true);
    const controller = new AbortController(); const timer = window.setTimeout(() => controller.abort(), 6000);
    try {
      const response = await fetch("/api/game-session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode }), signal: controller.signal });
      const data = await response.json() as SignedGameSession & { error?: string };
      if (response.ok) sessionRef.current = data;
      else setSaveStatus(data.error ?? "Verified scoring is unavailable. You can still run the exercise locally.");
    } catch { setSaveStatus("Session service unreachable. The exercise can run locally; this run cannot be verified for the leaderboard."); }
    finally { window.clearTimeout(timer); }
  }, [mode]);

  const action = useCallback((kind: "ping" | "fire", x = .5, y = .5) => {
    const s = stateRef.current;
    if (!active || paused) return;
    if (kind === "ping") {
      if (Date.now() < s.pingReady) { setMessage("AIS PING / 6 SECOND COOLDOWN"); return; }
      s.pingUntil = Date.now() + 3500; s.pingReady = Date.now() + 6000; s.message = "AIS PING / VALID TRANSPONDERS LIT";
      setMessage(s.message); if (soundRef.current) playSound("ping"); return;
    }
    const target = s.targets.filter((item) => Math.hypot(item.x - x, item.y - y) < .12).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
    const slick = s.slicks.find((item) => Math.hypot(item.x - x, item.y - y) < item.radius + .055);
    const selected = weaponRef.current;
    if (selected === 3) {
      if (!slick) { setMessage("DRONE / SELECT A SLICK TO CONTAIN"); return; }
      s.slicks = s.slicks.filter((item) => item.id !== slick.id); s.neutralized += 1; s.score += 300; s.message = "DISPERSANT DRONE / SLICK CONTAINED +300";
      burst(s, slick.x, slick.y, "#f59e0b", 22); if (soundRef.current) playSound("emp");
    } else if (!target) { s.message = "NO EXERCISE CONTACT AT THIS POSITION"; }
    else if (selected === 2) {
      if (target.kind === "merchant") { s.message = "CAPTURE NET / MERCHANT IS NOT A TARGET"; }
      else { s.targets = s.targets.filter((item) => item.id !== target.id); s.captures += 1; s.score += target.kind === "boss" ? 450 : 500; s.message = "EMP CAPTURE / VESSEL SECURED INTACT +500"; burst(s, target.x, target.y, "#22d3ee", 20); if (soundRef.current) playSound("emp"); }
    } else {
      s.fired += 1;
      if (target.kind === "merchant") { s.score = Math.max(0, s.score - 250); s.shields = Math.max(0, s.shields - 1); s.message = "FRIENDLY FIRE / -250 PTS · SHIELD -1"; burst(s, target.x, target.y, "#f59e0b", 18); if (soundRef.current) playSound("alarm"); }
      else if (target.kind === "boss") { target.hp -= 1; s.message = `SHADOW TANKER / ARMOR -1 · ${target.hp} HP REMAIN`; burst(s, target.x, target.y, "#ef4444", 16); if (target.hp <= 0) { s.score += 1200; s.kills += 1; s.targets = s.targets.filter((item) => item.id !== target.id); s.message = "BOSS INTERCEPTED / +1200 PTS"; } if (soundRef.current) playSound("blast"); }
      else { s.targets = s.targets.filter((item) => item.id !== target.id); s.score += 250; s.kills += 1; s.message = "KINETIC INTERCEPT / +250 PTS"; burst(s, target.x, target.y, "#f97316", 22); if (soundRef.current) playSound("blast"); }
    }
    setScore(s.score); setShields(s.shields); setMessage(s.message);
    if (s.shields <= 0) { setActive(false); setResult(true); }
  }, [active, paused]);

  useEffect(() => {
    const canvas = canvasRef.current; const host = hostRef.current; const ctx = canvas?.getContext("2d");
    if (!canvas || !host || !ctx) return;
    let width = 0, height = 0, raf = 0, lastUi = 0;
    const resize = () => { const rect = host.getBoundingClientRect(); const dpr = Math.min(window.devicePixelRatio || 1, 2); width = rect.width; height = rect.height; canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr); canvas.style.width = `${width}px`; canvas.style.height = `${height}px`; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    resize(); const observer = new ResizeObserver(resize); observer.observe(host);
    const loop = (now: number) => {
      const s = stateRef.current;
      const dt = Math.min(Math.max(0, (now - (s.lastTick || now)) / 1000), .05); s.lastTick = now;
      if (active && !paused) updateGame(s, dt, modeRef.current);
      drawGame(ctx, width, height, s, { mode: modeRef.current, live: liveRef.current, gain: dbGain, cursor: cursorRef.current, active, paused });
      if (active && !paused && Date.now() - lastUi > 350) { lastUi = Date.now(); setElapsed(Math.floor((Date.now() - runStartedRef.current) / 1000)); setScore(s.score); setShields(s.shields); setWave(s.wave); if (s.shields <= 0) { setActive(false); setResult(true); setMessage("COASTAL SHIELD LOST / EXERCISE COMPLETE"); } }
      raf = window.requestAnimationFrame(loop);
    };
    raf = window.requestAnimationFrame(loop);
    return () => { window.cancelAnimationFrame(raf); observer.disconnect(); };
  }, [active, paused, dbGain]);

  useEffect(() => {
    const onVisibility = () => { if (document.hidden && active) { setPaused(true); setMessage("AUTO PAUSE / TAB OR SCREEN HIDDEN"); } };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [active]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      if (event.key === "1" || event.key === "2" || event.key === "3") { const next = Number(event.key) as Weapon; setWeapon(next); weaponRef.current = next; }
      else if (event.code === "Space") { event.preventDefault(); action("ping"); }
      else if (event.key.toLowerCase() === "p" && active) setPaused((value) => !value);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [action, active]);

  async function saveScore() {
    setSaving(true); setSaveStatus("");
    const session = sessionRef.current;
    const payload = { session, mode, score, accuracy: stateRef.current.fired ? Math.min(100, Math.round(stateRef.current.kills / stateRef.current.fired * 100)) : 0, intercepts: stateRef.current.kills + stateRef.current.captures, durationSec: elapsed, player_name: playerName.trim().slice(0, 20) };
    if (!session) { queueScore(payload); setSaveStatus("This run has no signed server session. Saved locally, but it cannot be verified for the online leaderboard. Sign in and start a new session to earn verified XP."); setSaving(false); return; }
    try {
      const response = await fetch("/api/leaderboard", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), signal: AbortSignal.timeout(6000) });
      const data = await response.json() as { error?: string; signInRequired?: boolean; operator?: { callsign: string; rank: string; xp: number } };
      if (!response.ok) { queueScore(payload); if (response.status === 401) setSaveStatus("Sign in to publish this score. Your signed run is queued in this browser; sign in and retry before it expires."); else setSaveStatus(data.error ?? "Score could not be verified; kept in local queue."); return; }
      setSaveStatus(`${data.operator?.rank ?? "OPERATOR"} / +${Math.floor(score / 10)} XP VERIFIED`); setRefreshLeaderboard((value) => value + 1);
    } catch { queueScore(payload); setSaveStatus("Connection dropped. Signed run queued locally and will sync when you reconnect."); }
    finally { setSaving(false); }
  }

  useEffect(() => {
    const flush = async () => {
      if (!navigator.onLine) return;
      let queue: Record<string, unknown>[];
      try { queue = JSON.parse(localStorage.getItem("phantom_tide_pending_scores") ?? "[]") as Record<string, unknown>[]; } catch { queue = []; }
      if (!queue.length) return;
      for (const item of queue) {
        try {
          const response = await fetch("/api/leaderboard", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(item), signal: AbortSignal.timeout(6000) });
          if (response.ok || response.status === 409 || response.status === 400) queue = queue.filter((entry) => entry !== item);
          else break;
        } catch { break; }
      }
      localStorage.setItem("phantom_tide_pending_scores", JSON.stringify(queue));
      if (!queue.length) setSaveStatus("Queued verified score sync completed.");
    };
    window.addEventListener("online", flush); void flush();
    return () => window.removeEventListener("online", flush);
  }, []);

  const clickCanvas = (event: PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect(); action("fire", (event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
  };

  return <AppShell active="challenge" eyebrow="OPERATOR TRAINING / TACTICAL INTERCEPT" title="Phantom Intercept">
    <section className="intercept-shell">
      <div className="intercept-toolbar"><div className="intercept-mode-toggle" aria-label="Data mode">
        <button type="button" aria-pressed={mode === "LIVE"} onClick={() => setMode("LIVE")}>LIVE DATA</button><button type="button" aria-pressed={mode === "SIM"} onClick={() => setMode("SIM")}>SIMULATED DATA</button>
      </div><div className="intercept-mode-status"><i className={mode === "LIVE" && live && !liveLoading ? "live-dot" : ""}/>{mode === "LIVE" ? liveLoading ? "FETCHING OBSERVATIONS" : liveError ? "LIVE FEED UNAVAILABLE" : `${live?.sarScenes.length ?? 0} SCENES / OBSERVATIONS` : "OFFLINE READY / DETERMINISTIC EXERCISE"}</div><button className="sound-toggle" type="button" onClick={() => setSound((value) => !value)}>{sound ? <Volume2 size={14}/> : <VolumeX size={14}/>} SFX {sound ? "ON" : "OFF"}</button></div>
      {liveError && mode === "LIVE" && <div className="live-fallback-prompt" role="status"><span>{liveError}</span><button type="button" onClick={() => setMode("SIM")}>SWITCH TO SIMULATED DATA</button></div>}
      <div className="intercept-hud"><div><small>SESSION SCORE</small><strong>{score.toLocaleString("en-IN")}</strong></div><div><small>COASTAL SHIELD</small><strong className={shields <= 1 ? "shield-danger" : ""}>{"▰ ".repeat(shields) || "0"}</strong></div><div><small>WAVE</small><strong>{String(wave).padStart(2,"0")} / 05</strong></div><div><small>ELAPSED</small><strong>{String(Math.floor(elapsed / 60)).padStart(2,"0")}:{String(elapsed % 60).padStart(2,"0")}</strong></div><div><small>WEAPON SELECT</small><strong>0{weapon}</strong></div></div>
      <div className="intercept-canvas-wrap" ref={hostRef}>
        <canvas ref={canvasRef} className="intercept-canvas" role="application" aria-label="Tactical radar exercise. Click a training contact to use the selected weapon." onPointerMove={(event) => { const rect = event.currentTarget.getBoundingClientRect(); cursorRef.current = { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height }; }} onPointerLeave={() => { cursorRef.current = null; }} onPointerDown={clickCanvas}/>
        <div className="intercept-canvas-label"><span>INDIA COASTAL SECTOR / TRAINING GRID</span><span>{mode === "LIVE" ? "LIVE OBSERVATIONS + TRAINING CONTACTS" : "SIMULATION / CLIENT-SIDE SCENARIO"}</span></div>
        {!active && !result && <div className="intercept-start"><span>PHANTOM INTERCEPT / {mode === "LIVE" ? "LIVE DATA" : "SIMULATED DATA"}</span><p>{mode === "LIVE" ? "Real Sentinel-1 footprints and available provider observations are overlaid. Training contacts and all weapon outcomes remain simulated." : "Five escalating waves: AIS decoys, GPS-spoof trap, monsoon clutter, oil slicks, and shadow tanker."}</p><button type="button" onClick={() => void startRun()}><Play size={14}/> START INTERCEPT EXERCISE</button></div>}
        {paused && active && <div className="intercept-paused">AUTO PAUSED / PRESS RESUME WHEN READY<button type="button" onClick={() => setPaused(false)}><Play size={13}/> RESUME</button></div>}
      </div>
      <div className="intercept-controls"><div className="weapon-select" role="group" aria-label="Select intercept weapon"><button type="button" aria-pressed={weapon === 1} onClick={() => setWeapon(1)}><b>1</b><strong>KINETIC STRIKE</strong><small>HOSTILE TARGET</small></button><button type="button" aria-pressed={weapon === 2} onClick={() => setWeapon(2)}><b>2</b><strong>EMP CAPTURE NET</strong><small>NON-LETHAL · 2× BONUS</small></button><button type="button" aria-pressed={weapon === 3} onClick={() => setWeapon(3)}><b>3</b><strong>DISPERSANT DRONE</strong><small>SELECT AN OIL SLICK</small></button></div><div className="intercept-actions"><button type="button" className="ping-button" disabled={!active || paused} onClick={() => action("ping")}><Radio size={14}/> AIS PING <kbd>SPACE</kbd></button><button type="button" disabled={!active} onClick={() => setPaused((value) => !value)}>{paused ? <Play size={14}/> : <Pause size={14}/>} {paused ? "RESUME" : "PAUSE"} <kbd>P</kbd></button><label>DB GAIN <b>{dbGain} dB</b><input aria-label="Radar dB gain" type="range" min={-30} max={0} value={dbGain} onChange={(event) => setDbGain(Number(event.target.value))}/></label></div></div>
      <p className="intercept-disclosure">LIVE DATA displays provider observations for context. All contacts, patrol overlays, weapons, scores, and outcomes are training simulation—not operational tasking or verified vessel interdiction.</p>
      {result && <section className="intercept-results"><div><span>EXERCISE COMPLETE</span><h2>SHIELD STATUS / {shields > 0 ? "HELD" : "BREACHED"}</h2><p>{stateRef.current.kills} intercepts · {stateRef.current.captures} captures · {stateRef.current.neutralized} slicks contained · {elapsed}s</p></div><div className="intercept-save"><input value={playerName} maxLength={20} onChange={(event) => setPlayerName(event.target.value)} placeholder="OPERATOR CALLSIGN" aria-label="Operator callsign"/><button type="button" disabled={saving} onClick={() => void saveScore()}>{saving ? "VERIFYING…" : "SUBMIT VERIFIED SCORE"}</button>{saveStatus && <small role="status">{saveStatus}</small>}<Link href="/login?next=%2Fchallenge">OPERATOR SIGN IN / PROFILE <ArrowRight size={13}/></Link></div><button type="button" className="restart-run" onClick={() => { setResult(false); void startRun(); }}><Play size={14}/> NEW RUN</button></section>}
      <div className="intercept-network-note"><span>SESSION PROTOCOL / SCORE INTEGRITY</span><p>Verified leaderboard entries require an authenticated operator, a signed server session, and the Supabase service key. If services are not configured, runs remain playable and are queued locally without claiming verified status.</p></div>
    </section>
    <div className="lower-leaderboard"><LeaderboardPanel refreshKey={refreshLeaderboard}/></div>
    <div className="intercept-legacy-link">Want the five-scene SAR interpretation challenge? <Link href="/challenge/assessment">OPEN SAR IMAGE CHALLENGE <ArrowRight size={13}/></Link></div>
  </AppShell>;
}

function burst(state: GameState, x: number, y: number, color: string, amount: number) {
  for (let i = 0; i < amount; i++) { const a = Math.random() * Math.PI * 2, speed = .08 + Math.random() * .38; state.particles.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: .35 + Math.random() * .6, maxLife: 1, color }); }
}

function updateGame(s: GameState, dt: number, mode: Mode) {
  s.elapsed += dt; s.spawn -= dt; s.wave = Math.min(5, 1 + Math.floor(s.kills / 3));
  const wave = s.wave;
  if (s.spawn <= 0 && s.targets.length < 7) {
    const r = random(s), kind: TargetKind = wave >= 5 && s.kills % 6 >= 3 ? "boss" : wave >= 3 && r < .2 ? "spoof" : wave >= 5 && r < .38 ? "skiff" : r < .34 ? "merchant" : "hostile";
    const y = .19 + random(s) * .69;
    const target: Target = { id: s.nextId++, kind, x: .94, y, vx: -.035 - random(s) * .03, vy: (random(s) - .5) * .018, hp: kind === "boss" ? 3 : 1, boss: kind === "boss" };
    if (kind === "spoof") { target.beaconX = Math.max(.35, target.x - .16); target.beaconY = Math.max(.12, Math.min(.88, y + .18)); }
    s.targets.push(target);
    if (kind === "boss") { s.slicks.push({ id: s.nextId++, x: target.x - .03, y: y + .1, radius: .035, vx: -.018, vy: .003 }); s.targets.push({ id: s.nextId++, kind: "skiff", x: .99, y: y - .18, vx: -.07, vy: .006, hp: 1 }); }
    s.spawn = Math.max(1.4, 3.5 - wave * .35);
  }
  for (const target of [...s.targets]) {
    target.x += target.vx * dt; target.y += target.vy * dt;
    if (target.x < .22) { s.targets = s.targets.filter((item) => item.id !== target.id); if (target.kind !== "merchant") { s.shields = Math.max(0, s.shields - 1); s.message = "CONTACT PASSED COASTLINE / SHIELD -1"; } }
  }
  for (const slick of [...s.slicks]) { slick.x += slick.vx * dt; slick.y += slick.vy * dt; slick.radius += .003 * dt; if (slick.x < .24) { s.slicks = s.slicks.filter((item) => item.id !== slick.id); s.shields = Math.max(0, s.shields - 1); s.message = "OIL SLICK REACHED COAST / SHIELD -1"; } }
  s.particles = s.particles.filter((p) => p.life > 0);
  for (const p of s.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  s.shake = Math.max(0, s.shake - dt);
  if (mode === "SIM" && wave === 4 && s.elapsed % 17 < dt) s.slicks.push({ id: s.nextId++, x: .78, y: .24 + random(s) * .55, radius: .025, vx: -.01, vy: (random(s) - .5) * .006 });
}

function drawGame(ctx: CanvasRenderingContext2D, width: number, height: number, s: GameState, options: { mode: Mode; live: LiveFeed | null; gain: number; cursor: { x: number; y: number } | null; active: boolean; paused: boolean }) {
  if (!width || !height) return;
  const { mode, live, gain, cursor } = options;
  ctx.save(); if (s.shake > 0) ctx.translate((Math.random() - .5) * s.shake * 18, (Math.random() - .5) * s.shake * 18);
  ctx.fillStyle = "#061421"; ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = "rgba(34,211,238,.12)"; ctx.lineWidth = 1;
  for (let i = 1; i < 12; i++) { const x = width * i / 12; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke(); }
  for (let i = 1; i < 8; i++) { const y = height * i / 8; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke(); }
  for (const radius of [.18,.34,.5,.66]) { ctx.beginPath(); ctx.arc(width * .27, height * .55, Math.min(width,height) * radius, -Math.PI * .5, Math.PI * .5); ctx.strokeStyle = "rgba(34,211,238,.16)"; ctx.stroke(); }
  drawIndiaCoast(ctx, width, height);
  const beamAngle = (Date.now() / 1400) % (Math.PI * 2);
  ctx.save(); ctx.translate(width * .27, height * .55); ctx.rotate(beamAngle); ctx.beginPath(); ctx.moveTo(0,0); ctx.arc(0,0,Math.min(width,height)*.72,-.10,.10); ctx.closePath(); ctx.fillStyle = `rgba(34,211,238,${.08 + (gain + 30) / 30 * .1})`; ctx.fill(); ctx.restore();
  if (mode === "LIVE" && live) drawLiveData(ctx, width, height, live);
  if (mode === "SIM" && s.wave >= 4) drawStorm(ctx, width, height, cursor);
  for (const slick of s.slicks) { ctx.beginPath(); ctx.ellipse(slick.x*width,slick.y*height,slick.radius*width,slick.radius*height*.6,-.2,0,Math.PI*2); ctx.fillStyle="rgba(245,158,11,.24)";ctx.fill();ctx.strokeStyle="#f59e0b";ctx.stroke(); }
  for (const target of s.targets) drawTarget(ctx, width, height, target, Date.now() < s.pingUntil);
  for (const p of s.particles) { ctx.globalAlpha=Math.max(0,p.life/p.maxLife);ctx.fillStyle=p.color;ctx.fillRect(p.x*width*1.0,p.y*height*1.0,3,3); } ctx.globalAlpha=1;
  ctx.fillStyle="#8fb3c2";ctx.font="10px ui-monospace,monospace";ctx.fillText("MUMBAI",width*.27,height*.48);ctx.fillText("KOCHI",width*.24,height*.75);ctx.fillText("VISAKHAPATNAM",width*.48,height*.61);ctx.fillText("PORT BLAIR",width*.68,height*.72);
  ctx.fillStyle="#22d3ee";ctx.fillText(`${mode === "LIVE" ? "OBSERVATION OVERLAY" : "DETERMINISTIC SIM"} / WAVE ${s.wave}`,14,20);
  if (cursor) { ctx.save(); ctx.beginPath(); ctx.arc(cursor.x*width,cursor.y*height,Math.min(width,height)*.075,0,Math.PI*2); ctx.strokeStyle="rgba(34,211,238,.68)";ctx.lineWidth=1;ctx.stroke();ctx.beginPath();ctx.arc(cursor.x*width,cursor.y*height,Math.min(width,height)*.034,0,Math.PI*2);ctx.fillStyle="rgba(34,211,238,.12)";ctx.fill();ctx.restore(); }
  if (options.paused) { ctx.fillStyle="rgba(4,9,17,.55)";ctx.fillRect(0,0,width,height); }
  ctx.restore();
}

function drawIndiaCoast(ctx: CanvasRenderingContext2D, width: number, height: number) {
  ctx.beginPath();ctx.moveTo(width*.32,height*.08);ctx.lineTo(width*.38,height*.12);ctx.lineTo(width*.42,height*.2);ctx.lineTo(width*.4,height*.3);ctx.lineTo(width*.36,height*.39);ctx.lineTo(width*.38,height*.48);ctx.lineTo(width*.35,height*.58);ctx.lineTo(width*.3,height*.69);ctx.lineTo(width*.29,height*.8);ctx.lineTo(width*.25,height*.86);ctx.lineTo(width*.22,height*.77);ctx.lineTo(width*.24,height*.65);ctx.lineTo(width*.27,height*.53);ctx.lineTo(width*.24,height*.43);ctx.lineTo(width*.27,height*.33);ctx.lineTo(width*.26,height*.23);ctx.lineTo(width*.29,height*.15);ctx.closePath();ctx.fillStyle="rgba(16,45,58,.9)";ctx.fill();ctx.strokeStyle="rgba(34,211,238,.58)";ctx.lineWidth=2;ctx.stroke();
}

function drawLiveData(ctx: CanvasRenderingContext2D, width: number, height: number, live: LiveFeed) {
  ctx.save(); ctx.strokeStyle="rgba(34,211,238,.4)";ctx.fillStyle="rgba(34,211,238,.075)";
  for (const scene of live.sarScenes.slice(0,8)) {
    const polygons = scene.geometry.type === "Polygon" ? [scene.geometry.coordinates as number[][][]] : scene.geometry.coordinates as number[][][][];
    for (const polygon of polygons) { const ring = polygon[0]; if (!ring?.length) continue;ctx.beginPath();ring.forEach(([lng,lat],i)=>{const p=project(lng,lat);if(i===0)ctx.moveTo(p.x*width,p.y*height);else ctx.lineTo(p.x*width,p.y*height);});ctx.closePath();ctx.fill();ctx.stroke(); }
  }
  for (const cell of live.gfwSarDetections) { const p=project(cell.lng,cell.lat);if(p.x<0||p.x>1||p.y<0||p.y>1)continue;ctx.fillStyle="#f59e0b";ctx.fillRect(p.x*width-3,p.y*height-3,6,6); }
  for (const vessel of live.aisVessels) { const p=project(vessel.lng,vessel.lat);if(p.x<0||p.x>1||p.y<0||p.y>1)continue;ctx.beginPath();ctx.arc(p.x*width,p.y*height,3,0,Math.PI*2);ctx.fillStyle="#10b981";ctx.fill(); }
  for (const slick of live.ceruleanSlicks) { const p=project(slick.lng,slick.lat);if(p.x<0||p.x>1||p.y<0||p.y>1)continue;ctx.beginPath();ctx.ellipse(p.x*width,p.y*height,10,5,-.4,0,Math.PI*2);ctx.strokeStyle="#f59e0b";ctx.stroke(); }
  ctx.restore();
}

function drawTarget(ctx: CanvasRenderingContext2D, width: number, height: number, target: Target, ping: boolean) {
  const x=target.x*width,y=target.y*height;ctx.save();
  ctx.strokeStyle=target.kind==="merchant"&&ping?"#10b981":target.kind==="merchant"?"#4d7c6f":target.kind==="boss"?"#ef4444":"#ef4444";ctx.fillStyle=ctx.strokeStyle;ctx.lineWidth=target.kind==="boss"?3:1.7;
  ctx.beginPath();ctx.moveTo(x-10,y);ctx.lineTo(x+8,y);ctx.lineTo(x+14,y-4);ctx.lineTo(x+17,y);ctx.lineTo(x+8,y+4);ctx.closePath();ctx.stroke();
  ctx.beginPath();ctx.moveTo(x-18,y);ctx.lineTo(x-35,y);ctx.strokeStyle="rgba(255,255,255,.35)";ctx.stroke();
  if(target.kind==="spoof"&&target.beaconX!==undefined){ctx.beginPath();ctx.arc(target.beaconX*width,target.beaconY!*height,5,0,Math.PI*2);ctx.strokeStyle="#10b981";ctx.setLineDash([3,3]);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle="#10b981";ctx.font="8px ui-monospace,monospace";ctx.fillText("FAKE AIS",target.beaconX*width+7,target.beaconY!*height);}
  if(target.kind==="boss"){ctx.strokeStyle="#f59e0b";ctx.strokeRect(x-19,y-13,38,26);ctx.fillStyle="#ef4444";ctx.font="9px ui-monospace,monospace";ctx.fillText(`SHADOW TANKER / ${target.hp} HP`,x-47,y-20);}
  ctx.restore();
}

function drawStorm(ctx: CanvasRenderingContext2D, width: number, height: number, cursor: {x:number;y:number}|null) {
  ctx.save();for(let i=0;i<14;i++){const x=((i*83+31)%997)/997*width,y=((i*137+83)%991)/991*height;const radius=Math.min(width,height)*.1;ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fillStyle="rgba(153,187,204,.07)";ctx.fill();}
  if(cursor){const g=ctx.createRadialGradient(cursor.x*width,cursor.y*height,4,cursor.x*width,cursor.y*height,Math.min(width,height)*.12);g.addColorStop(0,"rgba(34,211,238,.02)");g.addColorStop(1,"rgba(4,8,16,.38)");ctx.fillStyle=g;ctx.fillRect(0,0,width,height);}ctx.restore();
}

function queueScore(payload: unknown) {
  try { const queue=JSON.parse(localStorage.getItem("phantom_tide_pending_scores")??"[]") as unknown[];queue.push(payload);localStorage.setItem("phantom_tide_pending_scores",JSON.stringify(queue.slice(-20))); } catch { /* local storage can be disabled */ }
}
