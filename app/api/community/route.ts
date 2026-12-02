import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { takeRateLimit } from "@/lib/security/rate-limit";

const verdicts = ["CONFIRMED ANOMALY", "FALSE POSITIVE", "NEEDS FOLLOW-UP"] as const;
const clean = (value: unknown, max: number) => typeof value === "string" ? value.replace(/<[^>]*>/g, "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max) : "";

export async function GET(request: Request) {
  const contactId = clean(new URL(request.url).searchParams.get("contactId"), 80);
  if (!contactId) return NextResponse.json({ error: "A contact ID is required." }, { status: 400 });
  const supabase = await getSupabaseServerClient();
  if (!supabase) return NextResponse.json({ notes: [] });
  const { data, error } = await supabase.from("case_notes").select("id,callsign,contact_id,verdict,note,created_at").eq("contact_id", contactId).order("created_at", { ascending: false }).limit(30);
  if (error) return NextResponse.json({ error: "Community notes are unavailable." }, { status: 503 });
  return NextResponse.json({ notes: data ?? [] }, { headers: { "Cache-Control": "public, max-age=20" } });
}

export async function POST(request: Request) {
  const rate = takeRateLimit(request, "community-notes", 15, 5 * 60_000);
  if (!rate.allowed) return NextResponse.json({ error: "Field-note submissions are rate limited." }, { status: 429, headers: { "Retry-After": String(rate.retryAfter) } });
  if (Number(request.headers.get("content-length") ?? 0) > 16_384) return NextResponse.json({ error: "Request is too large." }, { status: 413 });
  let body: unknown; try { body = await request.json(); } catch { return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }); }
  const input = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const contactId = clean(input.contactId, 80), note = clean(input.note, 500), verdict = input.verdict;
  if (!contactId || !note || !verdicts.includes(verdict as typeof verdicts[number])) return NextResponse.json({ error: "Provide a contact, a field note, and a valid verdict." }, { status: 400 });
  const supabase = await getSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Authentication is not configured." }, { status: 503 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to post a field note.", signInRequired: true }, { status: 401 });
  const admin = getSupabaseAdminClient();
  const writer = admin ?? supabase;
  const { data: profile } = await writer.from("profiles").select("callsign").eq("id", user.id).maybeSingle();
  const callsign = clean(profile?.callsign ?? user.email?.split("@")[0], 20) || "OPERATOR";
  const { data, error } = await writer.from("case_notes").insert({ user_id: user.id, callsign, contact_id: contactId, verdict, note }).select("id,callsign,contact_id,verdict,note,created_at").single();
  if (error || !data) return NextResponse.json({ error: "Field note could not be saved. Apply the latest Supabase schema." }, { status: 503 });
  return NextResponse.json({ note: data }, { status: 201 });
}
