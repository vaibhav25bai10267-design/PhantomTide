import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { takeRateLimit } from "@/lib/security/rate-limit";

const verdicts = ["CLEAR_OF_LIVE_ALERTS", "REVIEW_REQUIRED", "PARTIAL_COVERAGE"] as const;
const clean = (value: unknown, max: number) => typeof value === "string" ? value.replace(/<[^>]*>/g, "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max) : "";

export async function GET(request: Request) {
  const share = new URL(request.url).searchParams.get("share");
  if (share) {
    if (!/^[0-9a-f-]{36}$/i.test(share)) return NextResponse.json({ error: "Invalid shared audit ID." }, { status: 400 });
    const admin = getSupabaseAdminClient();
    if (!admin) return NextResponse.json({ error: "Shared audit access is not configured." }, { status: 503 });
    const { data, error } = await admin.from("saved_audits").select("label,lat,lng,radius_km,verdict,summary,created_at").eq("share_id", share).maybeSingle();
    if (error || !data) return NextResponse.json({ error: "Shared audit was not found." }, { status: 404 });
    return NextResponse.json({ audit: data }, { headers: { "Cache-Control": "public, max-age=60" } });
  }
  const supabase = await getSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Authentication is not configured." }, { status: 503 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to view your saved audits.", signInRequired: true }, { status: 401 });
  const { data, error } = await supabase.from("saved_audits").select("id,share_id,label,lat,lng,radius_km,verdict,summary,created_at").order("created_at", { ascending: false }).limit(50);
  if (error) return NextResponse.json({ error: "Audit history could not be loaded. Apply the latest Supabase schema." }, { status: 503 });
  return NextResponse.json({ audits: data ?? [] }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const rate = takeRateLimit(request, "saved-audit", 30, 60_000);
  if (!rate.allowed) return NextResponse.json({ error: "Too many audit save requests." }, { status: 429, headers: { "Retry-After": String(rate.retryAfter) } });
  if (Number(request.headers.get("content-length") ?? 0) > 32_768) return NextResponse.json({ error: "Request is too large." }, { status: 413 });
  let body: unknown; try { body = await request.json(); } catch { return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }); }
  const input = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const lat = Number(input.lat), lng = Number(input.lng), radiusKm = Number(input.radiusKm), verdict = input.verdict;
  const label = clean(input.label, 80);
  if (!label || !Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180 || !Number.isInteger(radiusKm) || radiusKm < 1 || radiusKm > 500 || !verdicts.includes(verdict as typeof verdicts[number])) return NextResponse.json({ error: "Audit coordinates, radius, label, or verdict are invalid." }, { status: 400 });
  const source = input.summary && typeof input.summary === "object" ? input.summary as Record<string, unknown> : {};
  const summary = {
    slickCount: Number.isInteger(source.slickCount) ? Math.min(500, Number(source.slickCount)) : 0,
    gfwCellCount: Number.isInteger(source.gfwCellCount) ? Math.min(500, Number(source.gfwCellCount)) : 0,
    mpaCount: Number.isInteger(source.mpaCount) ? Math.min(500, Number(source.mpaCount)) : 0,
    weatherStatus: clean(source.weatherStatus, 20),
  };
  const supabase = await getSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Authentication is not configured." }, { status: 503 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to save this audit.", signInRequired: true }, { status: 401 });
  const admin = getSupabaseAdminClient();
  const writer = admin ?? supabase;
  const { data, error } = await writer.from("saved_audits").insert({ user_id: user.id, label, lat, lng, radius_km: radiusKm, verdict, summary }).select("id,share_id,label,lat,lng,radius_km,verdict,summary,created_at").single();
  if (error || !data) return NextResponse.json({ error: "Audit could not be saved. Apply the latest Supabase schema." }, { status: 503 });
  return NextResponse.json({ audit: data }, { status: 201 });
}
