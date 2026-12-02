"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Clock3, Download, LoaderCircle, RotateCcw, ShieldCheck, Target, Trophy, Waves } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { LeaderboardPanel } from "@/components/challenge/LeaderboardPanel";
import { dailyMissions, MISSIONS as SCENARIOS } from "@/components/challenge/missions";
import type { LeaderboardScore } from "@/types/leaderboard";
import { SarCanvas } from "@/components/challenge/SarCanvas";
import { loadSarChips, type SarChip } from "@/lib/challenge/chips";

type Feedback = "hit" | "miss" | "timeout" | null;
const LOCAL_KEY = "phantom-tide-scores";
const DAILY_MISSIONS = dailyMissions();

export default function ChallengeGame() {
  const [missionIndex, setMissionIndex] = useState(0);
  const [mode, setMode] = useState<"daily" | "endless">("daily");
  const [dispatchesLeft, setDispatchesLeft] = useState(3);
  const [seconds, setSeconds] = useState(20);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [ghosts, setGhosts] = useState(0);
  const [hits, setHits] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [finished, setFinished] = useState(false);
  const [playerName, setPlayerName] = useState("");
  const [saved, setSaved] = useState<LeaderboardScore | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [refreshLeaderboard, setRefreshLeaderboard] = useState(0);
  const [assessment, setAssessment] = useState("");
  const [sfxEnabled, setSfxEnabled] = useState(false);
  const [chips, setChips] = useState<SarChip[]>([]);
  const [guessPoint, setGuessPoint] = useState<{ x: number; y: number } | null>(null);
  const locked = useRef(false);
  const missions = mode === "daily" ? DAILY_MISSIONS : SCENARIOS;
  const mission = missions[missionIndex];
  const attempts = mode === "daily" ? 5 : Math.max(1, results.length);
  const accuracy = Math.round((hits / attempts) * 100);
  const rank = score >= 1300 ? "Fleet Commander" : score >= 850 ? "Maritime Analyst" : score >= 400 ? "Radar Officer" : "Cadet";

  useEffect(() => {
    void loadSarChips().then(setChips);
  }, []);

  useEffect(() => {
    if (finished || feedback) return;
    const timer = window.setInterval(() => {
      setSeconds((value) => {
        if (value <= 1) {
          window.clearInterval(timer);
          if (!locked.current) {
            locked.current = true;
            setFeedback("timeout");
            setResults((previous) => [...previous, false]);
            setStreak(0);
            if (mode === "endless") { if (dispatchesLeft <= 1) setFinished(true); setDispatchesLeft((left) => Math.max(0, left - 1)); }
          }
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [missionIndex, feedback, finished, mode, dispatchesLeft]);

  function handleDetect(hit: boolean, precise = false) {
    if (locked.current || feedback) return;
    locked.current = true;
    setFeedback(hit ? "hit" : "miss");
    setResults((previous) => [...previous, hit]);
    if (hit) {
      setHits((value) => value + 1);
      const multiplier = streak >= 4 ? 3 : streak >= 3 ? 2 : streak >= 2 ? 1.5 : 1;
      const speedBonus = Math.round((seconds / 20) * 50);
      setScore((value) => value + Math.round((150 + (precise ? 50 : 0) + speedBonus) * multiplier));
      setStreak((value) => value + 1);
      if (mission.category === "DARK_VESSEL") setGhosts((value) => value + 1);
    } else {
      setScore((value) => Math.max(0, value - 75));
      setStreak(0);
      if (mode === "endless") { if (dispatchesLeft <= 1) setFinished(true); setDispatchesLeft((left) => Math.max(0, left - 1)); }
    }
  }

  function advance() {
    if (mode === "daily" && missionIndex === missions.length - 1 || mode === "endless" && dispatchesLeft <= 0) {
      setFinished(true);
      setFeedback(null);
      return;
    }
    setMissionIndex((value) => mode === "daily" ? value + 1 : (value + 1) % missions.length);
    setSeconds(mode === "daily" ? 20 : Math.max(11, 22 - results.length));
    setFeedback(null);
    setAssessment(""); setGuessPoint(null);
    locked.current = false;
  }

  function replay(nextMode: "daily" | "endless" = mode) {
    setMode(nextMode);
    setMissionIndex(0); setSeconds(nextMode === "daily" ? 20 : 22); setScore(0); setStreak(0); setGhosts(0); setHits(0); setDispatchesLeft(3);
    setResults([]); setFeedback(null); setFinished(false); setSaved(null); setSaveError(""); setAssessment(""); setGuessPoint(null);
    locked.current = false;
  }

  async function saveScore() {
    if (!playerName.trim()) return;
    setSaving(true); setSaveError("");
    const submission = { player_name: playerName.trim().slice(0, 24), score, accuracy_pct: accuracy, ghosts_spotted: ghosts };
    try {
      const response = await fetch("/api/leaderboard", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(submission),
      });
      if (!response.ok) throw new Error("Score service is unavailable.");
      const data = await response.json() as { score: LeaderboardScore };
      persist(data.score);
    } catch {
      const local: LeaderboardScore = {
        ...submission,
        id: "browser-" + submission.player_name.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + score + "-" + accuracy,
        created_at: "1970-01-01T00:00:00.000Z",
      };
      try { persist(local); }
      catch { setSaveError("Could not save the score in this browser."); }
    } finally { setSaving(false); }
  }

  function persist(scoreRow: LeaderboardScore) {
    const previous = (() => {
      try { return JSON.parse(window.localStorage.getItem(LOCAL_KEY) || "[]") as LeaderboardScore[]; }
      catch { return []; }
    })();
    window.localStorage.setItem(LOCAL_KEY, JSON.stringify([scoreRow, ...previous.filter((item) => item.id !== scoreRow.id)].slice(0, 30)));
    setSaved(scoreRow);
    setRefreshLeaderboard((value) => value + 1);
  }

  function downloadCard() {
    const canvas = document.createElement("canvas");
    canvas.width = 1200; canvas.height = 630;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const gradient = ctx.createLinearGradient(0, 0, 1200, 630);
    gradient.addColorStop(0, "#102d33"); gradient.addColorStop(1, "#071218");
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, 1200, 630);
    ctx.strokeStyle = "rgba(102, 216, 186, .35)"; ctx.lineWidth = 2; ctx.strokeRect(34, 34, 1132, 562);
    ctx.fillStyle = "#66d8ba"; ctx.font = "600 24px monospace"; ctx.fillText("PHANTOM TIDE  /  SAR CHALLENGE", 80, 105);
    ctx.fillStyle = "#eef3e9"; ctx.font = "700 76px sans-serif"; ctx.fillText(rank.toUpperCase(), 80, 225);
    ctx.fillStyle = "#bdcfc8"; ctx.font = "500 32px sans-serif"; ctx.fillText(playerName.trim() || "OPERATOR", 80, 287);
    ctx.fillStyle = "#66d8ba"; ctx.font = "700 112px monospace"; ctx.fillText(score.toLocaleString(), 80, 435);
    ctx.fillStyle = "#a7bbb5"; ctx.font = "500 24px monospace"; ctx.fillText("SCORE", 80, 478);
    ctx.fillStyle = "#eef3e9"; ctx.font = "600 30px monospace"; ctx.fillText(accuracy + "% ACCURACY", 730, 390);
    ctx.fillText(ghosts + " GHOSTS SPOTTED", 730, 445);
    ctx.fillStyle = "#f3b85c"; ctx.font = "500 18px monospace"; ctx.fillText("TRAINING SCENARIO RESULT  •  AUTHORED EXERCISE DATA", 80, 548);
    const anchor = document.createElement("a");
    anchor.download = "phantom-tide-training-card.png";
    anchor.href = canvas.toDataURL("image/png");
    anchor.click();
  }

  return (
    <AppShell active="challenge" eyebrow="OPERATOR TRAINING / IMAGE INTERPRETATION" title="SAR challenge">
      <nav className="challenge-route-switch" aria-label="Training modules"><span>TRAINING MODULES</span><Link href="/challenge">PHANTOM INTERCEPT</Link><strong aria-current="page">SAR IMAGE CHALLENGE</strong></nav>
      <div className="challenge-intro"><div><span className="challenge-overline"><Target size={14} /> {mode === "daily" ? `DAILY OPS · ${new Date().toISOString().slice(0,10)} · FIVE SCANS` : "ENDLESS WATCH · THREE DISPATCHES"}</span><p>Study each authored training scan, use AIS ping and gain controls, and locate the target before the scan window closes.</p><div className="challenge-mode-switch"><button type="button" aria-pressed={mode === "daily"} onClick={() => replay("daily")}>Daily 5-Scan Ops</button><button type="button" aria-pressed={mode === "endless"} onClick={() => replay("endless")}>Endless Watch</button></div></div><div className="challenge-intro-stat"><span>SCENARIO BANK · SFX {sfxEnabled ? "ON" : "OFF"}</span><strong>15 <small>/ {mode === "daily" ? "05 TODAY" : `${dispatchesLeft} DISPATCHES`}</small></strong><button type="button" className="text-button" onClick={() => setSfxEnabled(v => !v)}>SFX: {sfxEnabled ? "ON" : "OFF"}</button></div></div>

      {!finished ? <div className="challenge-layout">
        <div className="challenge-main">
          <div className="mission-strip">
            <div className="mission-count"><span>{mode === "daily" ? "DAILY OPS" : `${dispatchesLeft} DISPATCHES`}</span><strong>{String(missionIndex + 1).padStart(2, "0")}<small> / {mode === "daily" ? "05" : "∞"}</small></strong></div>
            <div className="mission-info"><span className="section-kicker">{mission.sensor}</span><h2>{mission.title}</h2><p>{mission.region}</p></div>
            <div className={"mission-timer " + (seconds <= 6 ? "urgent" : "")}><Clock3 size={16} /><span><strong>00:{String(seconds).padStart(2, "0")}</strong><small>REMAINING</small></span></div>
          </div>

          <div className="mission-brief"><span className="briefing-mark">GROUND TRUTH · {mission.category.replaceAll("_", " ")}</span><p>{mission.briefing}</p><span className="sensor-chip">{mission.sensor} · WIND {mission.windKnots} KN · {mission.seaState.toUpperCase()}</span></div>
          <SarCanvas key={mission.id} mission={mission} feedback={feedback} onSelect={setGuessPoint} sfxEnabled={sfxEnabled} chip={chips.find((chip) => chip.id === mission.id) ?? chips.find((chip) => chip.category === mission.category)} />
          {!feedback && <div className="assessment-lock"><span className="section-kicker">TACTICAL ASSESSMENT</span><div className="assessment-choices">{(["DARK_VESSEL", "OIL_SLICK", "NATURAL_LOOKALIKE", "CLEAR_SECTOR"] as const).map((choice) => <button type="button" key={choice} aria-pressed={assessment === choice} className={assessment === choice ? "selected" : ""} onClick={() => setAssessment(choice)}>{choice.replaceAll("_", " ")}</button>)}</div><button type="button" className="primary-button" disabled={!assessment || (assessment !== "CLEAR_SECTOR" && !guessPoint)} onClick={() => { const hit = assessment === mission.category; const precise = !!guessPoint && Math.hypot(guessPoint.x - mission.x, guessPoint.y - mission.y) <= mission.radius; handleDetect(hit, precise); }}>LOCK ASSESSMENT</button><small>{assessment === "CLEAR_SECTOR" ? "Clear sector does not require a location mark." : guessPoint ? `Location marked ${guessPoint.x.toFixed(0)} / ${guessPoint.y.toFixed(0)}` : "Click a suspected target on the image before locking."}</small></div>}

          {feedback ? <div className={"mission-feedback " + (feedback === "hit" ? "feedback-hit" : "feedback-miss")}>
            <span className="feedback-icon">{feedback === "hit" ? <Check size={17} /> : feedback === "timeout" ? <Clock3 size={17} /> : <Target size={17} />}</span>
            <div className="feedback-copy"><strong>{feedback === "hit" ? "TARGET CONFIRMED" : feedback === "timeout" ? "SCAN WINDOW EXPIRED" : "SIGNAL MISSED"}</strong><p>{mission.scientificNote}</p></div>
            {feedback === "hit" && <span className="points-earned">+{100 + seconds * 10 + (streak - 1) * 25} PTS</span>}
            <button type="button" className="next-mission-button" onClick={advance}>{mode === "daily" && missionIndex === missions.length - 1 ? "Results" : "Next mission"} <ArrowRight size={15} /></button>
          </div> : <div className="challenge-hint"><ShieldCheck size={15} /><span>{mission.category === "DARK_VESSEL" ? "Look for an unmatched bright hull / wake return." : mission.category === "OIL_SLICK" ? "Look for an elongated, low-backscatter slick." : mission.category === "NATURAL_LOOKALIKE" ? "Assess the smooth patch against wind and weather." : "This sector may be clear; avoid flagging ordinary clutter."}</span><span className="time-score">SPEED BONUS + STREAK BONUS</span></div>}

          <div className="mission-progress" aria-label={"Mission " + (missionIndex + 1) + " of 5"}>
            {missions.slice(0, mode === "daily" ? 5 : Math.min(8, missions.length)).map((item, index) => <div key={item.id} className={"progress-step " + (index === missionIndex ? "current" : index < results.length ? results[index] ? "complete" : "missed" : "")}><span>{index < results.length ? results[index] ? <Check size={12} /> : "×" : String(index + 1).padStart(2, "0")}</span><small>{item.title.split(" ").slice(0, 2).join(" ")}</small></div>)}
          </div>
        </div>

        <aside className="challenge-side">
          <div className="score-panel"><span className="section-kicker">SESSION SCORE</span><strong className="score-total">{score.toLocaleString()}</strong><div className="score-subline"><span><Target size={14} /> {hits} targets</span><span><Waves size={14} /> {ghosts} ghosts</span></div><div className="streak-meter"><span>STREAK</span><div>{[0, 1, 2, 3, 4].map((i) => <i className={streak > i ? "on" : ""} key={i} />)}</div><strong>{streak}×</strong></div><p>100 base + 10 × seconds remaining + 25 × streak</p></div>
          <div className="challenge-guide"><span className="section-kicker">QUICK FIELD GUIDE</span><div><i className="guide-bright" /><p><strong>Vessel hull / wake</strong><small>Bright, elongated return</small></p></div><div><i className="guide-dark" /><p><strong>Possible slick</strong><small>Dark patch, damped waves</small></p></div><div><i className="guide-clutter" /><p><strong>Sea clutter</strong><small>Scattered rough-water texture</small></p></div></div>
          <div className="challenge-disclaimer">TRAINING EXERCISE <span>·</span> Authored imagery, not provider scenes</div>
        </aside>
      </div> : <div className="results-layout">
        <section className="results-card"><div className="results-top"><span className="result-emblem"><Trophy size={24} /></span><span className="section-kicker">EXERCISE COMPLETE</span></div><h2>{rank}</h2><p className="results-subtitle">Signal interpretation session complete.</p><div className="results-score">{score.toLocaleString()}<small>PTS</small></div><div className="results-stats"><div><span>ACCURACY</span><strong>{accuracy}%</strong></div><div><span>ROUNDS</span><strong>{hits} <small>/ {mode === "daily" ? "5" : results.length}</small></strong></div><div><span>GHOST VESSELS</span><strong>{ghosts}</strong></div></div>
          {!saved ? <div className="save-score-form"><label htmlFor="operator-name">ADD YOUR CALL SIGN</label><div><input id="operator-name" maxLength={24} value={playerName} onChange={(event) => setPlayerName(event.target.value)} placeholder="e.g. Coastwatch 07" /><button type="button" className="primary-button" onClick={saveScore} disabled={!playerName.trim() || saving}>{saving ? <LoaderCircle className="spin" size={16} /> : "Save score"}</button></div>{saveError && <small className="dialog-error">{saveError}</small>}</div> :
            <div className="saved-confirmation"><Check size={17} /><span>Score saved as <strong>{saved.player_name}</strong></span></div>}
          <div className="result-actions"><button type="button" className="secondary-button" onClick={downloadCard}><Download size={15} /> Download result card</button><button type="button" className="text-button" onClick={() => replay()}><RotateCcw size={15} /> Play again</button></div>
        </section>
        <aside className="results-aside"><div className="results-rank-badge"><Trophy size={30} /><span>FINAL RANK</span><strong>{rank.toUpperCase()}</strong><small>{accuracy >= 80 ? "OUTSTANDING INTERPRETATION" : accuracy >= 60 ? "SOLID SIGNAL ANALYSIS" : "KEEP TRAINING, OPERATOR"}</small></div><LeaderboardPanel refreshKey={refreshLeaderboard} /></aside>
      </div>}

      {!finished && <div className="lower-leaderboard"><LeaderboardPanel refreshKey={refreshLeaderboard} /></div>}
      <div className="challenge-bottom-note"><Clock3 size={14} /> {MISSION_COPY}<span>Scene imagery and answer keys are authored training content.</span></div>
    </AppShell>
  );
}

const MISSION_COPY = "20 SECONDS PER SCAN";
