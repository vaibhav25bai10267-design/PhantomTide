"use client";

import { useEffect, useState } from "react";
import { LoaderCircle, Medal, Trophy } from "lucide-react";
import type { LeaderboardScore } from "@/types/leaderboard";

const STORAGE_KEY = "phantom-tide-scores";

function localScores(): LeaderboardScore[] {
  try {
    const value = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(value) ? value as LeaderboardScore[] : [];
  } catch { return []; }
}

function combineScores(remote: LeaderboardScore[], local: LeaderboardScore[]) {
  const scores = new Map<string, LeaderboardScore>();
  [...remote, ...local].forEach((item) => scores.set(item.id, item));
  return [...scores.values()].sort((a, b) => b.score - a.score || Date.parse(a.created_at) - Date.parse(b.created_at)).slice(0, 10);
}

export function LeaderboardPanel({ refreshKey = 0 }: { refreshKey?: number }) {
  const [scores, setScores] = useState<LeaderboardScore[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const local = localScores();
    fetch("/api/leaderboard", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Leaderboard API unavailable.");
        return await response.json() as { scores?: LeaderboardScore[] };
      })
      .then((data) => { if (active) setScores(combineScores(data.scores ?? [], local)); })
      .catch(() => { if (active) setScores(combineScores([], local)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [refreshKey]);

  return (
    <section className="leaderboard-card">
      <div className="leaderboard-heading"><div><span className="section-kicker">FLEET TRAINING</span><h2><Trophy size={18} /> Leaderboard</h2></div><span>TOP OPERATORS</span></div>
      {loading && scores.length === 0 ? <div className="leaderboard-empty"><LoaderCircle className="spin" size={17} /> Loading scores…</div> :
        scores.length === 0 ? <div className="leaderboard-empty">Complete a mission to post the first score.</div> :
        <div className="leaderboard-list">
          {scores.slice(0, 5).map((item, index) => <div className="leaderboard-row" key={item.id}>
            <span className={"rank-number rank-" + (index + 1)}>{index === 0 ? <Medal size={15} /> : String(index + 1).padStart(2, "0")}</span>
            <span className="leaderboard-name"><strong>{item.player_name}</strong><small>{item.ghosts_spotted} ghost signals · {item.accuracy_pct}% accuracy</small></span>
            <strong className="leaderboard-score">{item.score.toLocaleString()}</strong>
          </div>)}
        </div>}
      <p className="leaderboard-note">Seed rankings are example exercise scores. Supabase persistence is optional.</p>
    </section>
  );
}
