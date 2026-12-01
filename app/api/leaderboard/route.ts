import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export interface LeaderboardScore {
  id: string;
  player_name: string;
  score: number;
  accuracy_pct: number;
  ghosts_spotted: number;
  created_at: string;
}
type NewScore = Omit<LeaderboardScore, "id" | "created_at">;

const seedScores: LeaderboardScore[] = [
  { id: "seed-1", player_name: "Aarav", score: 1840, accuracy_pct: 80, ghosts_spotted: 2, created_at: new Date(Date.now() - 2 * 3_600_000).toISOString() },
  { id: "seed-2", player_name: "Mira", score: 1515, accuracy_pct: 60, ghosts_spotted: 2, created_at: new Date(Date.now() - 3 * 3_600_000).toISOString() },
  { id: "seed-3", player_name: "Kiran", score: 980, accuracy_pct: 40, ghosts_spotted: 1, created_at: new Date(Date.now() - 24 * 3_600_000).toISOString() },
];
const memoryScores: LeaderboardScore[] = [];

function rankScores(scores: LeaderboardScore[]) {
  return [...scores].sort((a, b) => b.score - a.score || Date.parse(a.created_at) - Date.parse(b.created_at)).slice(0, 20);
}

export async function GET() {
  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data, error } = await supabase.from("leaderboard")
      .select("id,player_name,score,accuracy_pct,ghosts_spotted,created_at")
      .order("score", { ascending: false }).order("created_at", { ascending: true }).limit(20);
    if (!error && data) {
      const scores = rankScores([...seedScores, ...(data as LeaderboardScore[]).filter((row) => !String(row.id).startsWith("seed-"))]);
      return NextResponse.json({ scores });
    }
  }
  return NextResponse.json({ scores: rankScores([...seedScores, ...memoryScores]) });
}

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }); }

  const input = body as Partial<NewScore> | null;
  const player_name = typeof input?.player_name === "string"
    ? input.player_name.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 24) : "";
  const { score, accuracy_pct, ghosts_spotted } = input ?? {};
  if (!player_name || !Number.isInteger(score) || score! < 0 || score! > 100000 ||
      typeof accuracy_pct !== "number" || !Number.isFinite(accuracy_pct) || accuracy_pct < 0 || accuracy_pct > 100 ||
      !Number.isInteger(ghosts_spotted) || ghosts_spotted! < 0 || ghosts_spotted! > 5) {
    return NextResponse.json({ error: "Provide a name, a score from 0 to 100000, accuracy from 0 to 100, and 0 to 5 ghosts spotted." }, { status: 400 });
  }

  const newScore: NewScore = { player_name, score: score!, accuracy_pct, ghosts_spotted: ghosts_spotted! };
  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data, error } = await supabase.from("leaderboard").insert(newScore)
      .select("id,player_name,score,accuracy_pct,ghosts_spotted,created_at").single();
    if (!error && data) return NextResponse.json({ score: data as LeaderboardScore }, { status: 201 });
  }

  const saved: LeaderboardScore = {
    id: "local-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
    ...newScore, created_at: new Date().toISOString(),
  };
  memoryScores.push(saved);
  return NextResponse.json({ score: saved, storage: "process-memory" }, { status: 201 });
}
