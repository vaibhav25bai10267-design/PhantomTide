import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { takeRateLimit } from "@/lib/security/rate-limit";

const clean = (value: unknown, max: number) => typeof value === "string" ? value.replace(/<[^>]*>/g, "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max) : "";

export async function GET() {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Authentication is not configured." }, { status: 503 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to view saved watchzones." }, { status: 401 });
  const { data, error } = await supabase.from("watchzones").select("id,name,lat,lng,radius_km,created_at").order("created_at", { ascending: false }).limit(50);
  if (error) return NextResponse.json({ error: "Watchzones could not be loaded. Apply the latest Supabase schema." }, { status: 503 });
  return NextResponse.json({ watchzones: data ?? [] }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const rate = takeRateLimit(request, "watchzones-write", 20, 60_000);
  if (!rate.allowed) return NextResponse.json({ error: "Too many watchzone changes." }, { status: 429, headers: { "Retry-After": String(rate.retryAfter) } });
  if (Number(request.headers.get("content-length") ?? 0) > 16_384) return NextResponse.json({ error: "Request is too large." }, { status: 413 });
  let body: unknown; try { body = await request.json(); } catch { return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }); }
  const input = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const name = clean(input.name, 60), lat = Number(input.lat), lng = Number(input.lng), radiusKm = Number(input.radiusKm);
  if (!name || !Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180 || !Number.isInteger(radiusKm) || radiusKm < 1 || radiusKm > 500) return NextResponse.json({ error: "Provide a name, valid coordinates, and a radius from 1 to 500 km." }, { status: 400 });
  const supabase = await getSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Authentication is not configured." }, { status: 503 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to save a watchzone.", signInRequired: true }, { status: 401 });
  const admin = getSupabaseAdminClient();
  const writer = admin ?? supabase;
  const { data, error } = await writer.from("watchzones").insert({ user_id: user.id, name, lat, lng, radius_km: radiusKm }).select("id,name,lat,lng,radius_km,created_at").single();
  if (error || !data) return NextResponse.json({ error: "Watchzone could not be saved. Check the schema and service configuration." }, { status: 503 });
  return NextResponse.json({ watchzone: data }, { status: 201 });
}

export async function DELETE(request: Request) {
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "A valid watchzone ID is required." }, { status: 400 });
  const supabase = await getSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Authentication is not configured." }, { status: 503 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to remove a watchzone." }, { status: 401 });
  const { error } = await supabase.from("watchzones").delete().eq("id", id).eq("user_id", user.id);
  return error ? NextResponse.json({ error: "Watchzone could not be removed." }, { status: 503 }) : NextResponse.json({ deleted: true });
}
