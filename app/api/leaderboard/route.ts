import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { takeRateLimit } from "@/lib/security/rate-limit";
import { consumeLocalSession, validGameResult, verifyGameSignature, type GameMode, type SignedGameSession } from "@/lib/security/game-session";

export interface LeaderboardScore {
  id: string;
  player_name: string;
  score: number;
  accuracy_pct: number;
  ghosts_spotted: number;
  created_at: string;
  mode?: GameMode;
  accuracy?: number;
  intercepts?: number;
  xp_earned?: number;
}
type NewScore = Omit<LeaderboardScore, "id" | "created_at">;

const seedScores: LeaderboardScore[] = [
  { id: "seed-1", player_name: "Aarav", score: 1840, accuracy_pct: 80, ghosts_spotted: 2, mode: "SIM", created_at: new Date(Date.now() - 2 * 3_600_000).toISOString() },
  { id: "seed-2", player_name: "Mira", score: 1515, accuracy_pct: 60, ghosts_spotted: 2, mode: "SIM", created_at: new Date(Date.now() - 3 * 3_600_000).toISOString() },
  { id: "seed-3", player_name: "Kiran", score: 980, accuracy_pct: 40, ghosts_spotted: 1, mode: "SIM", created_at: new Date(Date.now() - 24 * 3_600_000).toISOString() },
];

function rankScores(scores: LeaderboardScore[]) {
  return [...scores].sort((a, b) => b.score - a.score || Date.parse(a.created_at) - Date.parse(b.created_at)).slice(0, 20);
}

export async function GET() {
  const supabase = await getSupabaseServerClient();
  if (supabase) {
    const { data, error } = await supabase.from("leaderboard")
      .select("id,player_name,score,accuracy_pct,ghosts_spotted,created_at,mode,accuracy,intercepts,xp_earned")
      .order("score", { ascending: false }).order("created_at", { ascending: true }).limit(20);
    if (!error && data) return NextResponse.json({ scores: rankScores([...seedScores, ...(data as LeaderboardScore[]).filter((row) => !String(row.id).startsWith("seed-"))]) });
  }
  return NextResponse.json({ scores: rankScores(seedScores) });
}

export async function POST(request: Request) {
  const rate = takeRateLimit(request, "leaderboard", 10, 5 * 60_000);
  if (!rate.allowed) return NextResponse.json({ error: "Score submissions are temporarily rate limited." }, { status: 429, headers: { "Retry-After": String(rate.retryAfter) } });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }); }
  const input = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const session = input.session as SignedGameSession | undefined;
  const mode = input.mode;
  const score = input.score;
  const accuracy = input.accuracy;
  const intercepts = input.intercepts;
  const durationSec = input.durationSec;
  if (!session || (mode !== "LIVE" && mode !== "SIM") || session.mode !== mode ||
      typeof session.sessionId !== "string" || typeof session.startedAt !== "string" || typeof session.signature !== "string" ||
      !Number.isInteger(score) || typeof accuracy !== "number" || !Number.isFinite(accuracy) || accuracy < 0 || accuracy > 100 ||
      !Number.isInteger(intercepts) || (intercepts as number) < 0 || (intercepts as number) > 100 || typeof durationSec !== "number") {
    return NextResponse.json({ error: "Provide a complete verified game result." }, { status: 400 });
  }

  const supabase = await getSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Supabase authentication is not configured." }, { status: 503 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to publish operator scores.", signInRequired: true }, { status: 401 });
  if (!verifyGameSignature(session, user.id) || !validGameResult({ startedAt: session.startedAt, mode: mode as GameMode, durationSec, score: score as number })) {
    return NextResponse.json({ error: "Game result could not be verified. Start a new session and submit a fresh result." }, { status: 400 });
  }

  const admin = getSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Verified score storage is not configured. Add SUPABASE_SERVICE_ROLE_KEY on the server." }, { status: 503 });
  const { data: storedSession, error: consumeError } = await admin.from("game_sessions")
    .update({ consumed_at: new Date().toISOString() })
    .eq("session_id", session.sessionId).eq("user_id", user.id).eq("mode", mode)
    .eq("signature", session.signature).is("consumed_at", null).gt("expires_at", new Date().toISOString())
    .select("session_id").maybeSingle();
  const localConsumed = consumeLocalSession(session.sessionId, user.id);
  if (consumeError || (!storedSession && !localConsumed)) return NextResponse.json({ error: "Session was expired, missing, or already submitted." }, { status: 409 });

  const { data: profile } = await admin.from("profiles").select("callsign,xp").eq("id", user.id).maybeSingle();
  const playerName = (profile?.callsign ?? user.email?.split("@")[0] ?? "OPERATOR").replace(/[^A-Za-z0-9 _-]/g, "").trim().slice(0, 20) || "OPERATOR";
  const xpEarned = Math.min(1000, Math.floor((score as number) / 10));
  const totalXp = Math.max(0, Number(profile?.xp ?? 0)) + xpEarned;
  const rank = totalXp >= 20_000 ? "FLEET COMMANDER" : totalXp >= 8_000 ? "MARITIME ANALYST" : totalXp >= 2_000 ? "RADAR OFFICER" : "CADET";
  const newScore: NewScore & { user_id: string } = {
    player_name: playerName, user_id: user.id, score: score as number, accuracy_pct: accuracy as number,
    ghosts_spotted: Math.min(5, intercepts as number), mode: mode as GameMode, accuracy: Math.round(accuracy as number),
    intercepts: intercepts as number, xp_earned: xpEarned,
  };
  const { data: saved, error } = await admin.from("leaderboard").insert(newScore)
    .select("id,player_name,score,accuracy_pct,ghosts_spotted,created_at,mode,accuracy,intercepts,xp_earned").single();
  if (error || !saved) return NextResponse.json({ error: "Score could not be saved. Please contact the operations desk." }, { status: 503 });
  await admin.from("profiles").upsert({ id: user.id, callsign: playerName, xp: totalXp, rank }, { onConflict: "id" });
  return NextResponse.json({ score: saved as LeaderboardScore, operator: { callsign: playerName, xp: totalXp, rank } }, { status: 201 });
}
