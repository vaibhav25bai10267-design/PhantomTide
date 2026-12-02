import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSignedGameSession, type GameMode } from "@/lib/security/game-session";
import { takeRateLimit } from "@/lib/security/rate-limit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const rate = takeRateLimit(request, "game-session", 20, 60_000);
  if (!rate.allowed) return NextResponse.json({ error: "Too many session requests. Try again shortly." }, { status: 429, headers: { "Retry-After": String(rate.retryAfter) } });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }); }
  const mode = (body as { mode?: unknown } | null)?.mode;
  if (mode !== "LIVE" && mode !== "SIM") return NextResponse.json({ error: "Select LIVE or SIM mode." }, { status: 400 });
  const supabase = await getSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Supabase authentication is not configured." }, { status: 503 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to start a verified operator session.", signInRequired: true }, { status: 401 });
  const signedSession = createSignedGameSession(mode as GameMode, user.id);
  if (!signedSession) return NextResponse.json({ error: "Verified scoring is unavailable until GAME_SESSION_SECRET is configured." }, { status: 503 });

  const admin = getSupabaseAdminClient();
  if (admin) {
    const { error } = await admin.from("game_sessions").insert({
      session_id: signedSession.sessionId, user_id: user.id, mode: signedSession.mode,
      started_at: signedSession.startedAt, signature: signedSession.signature,
      expires_at: new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString(),
    });
    if (error) return NextResponse.json({ error: "Game-session storage is unavailable. Apply the latest Supabase schema." }, { status: 503 });
  }
  return NextResponse.json(signedSession, { headers: { "Cache-Control": "no-store" } });
}
