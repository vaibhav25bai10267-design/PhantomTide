import { NextRequest, NextResponse } from "next/server";
import { fetchCeruleanSlicks } from "@/lib/maritime/providers/cerulean";
import { fetchGfwSarDetections } from "@/lib/maritime/providers/gfw";
import { INDIAN_MPA_REFERENCE } from "@/lib/maritime/providers/indian-mpas";
import { fetchPointWeather } from "@/lib/maritime/real-data";
import { haversineKm } from "@/lib/maritime/matcher";
import { REFERENCE_SEAFOOD_BATCHES, verifySeafoodBatch } from "@/lib/maritime/esg";
import { takeRateLimit } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
const CORRIDORS = [
  { id: "kochi", label: "Kochi Offshore", lat: 9.84, lng: 75.89 },
  { id: "mumbai", label: "Mumbai High / Sassoon Approach", lat: 18.45, lng: 71.18 },
  { id: "konkan", label: "Ratnagiri–Konkan Shelf", lat: 16.9, lng: 72.4 },
  { id: "visakhapatnam", label: "Visakhapatnam Offshore", lat: 17.45, lng: 83.55 },
  { id: "andaman", label: "Andaman Corridor", lat: 11.5, lng: 93.0 },
];
export async function GET(request: NextRequest) {
  const params = new URL(request.url).searchParams; const batchId = params.get("batchId");
  if (batchId) { const batch = REFERENCE_SEAFOOD_BATCHES.find((item) => item.batchId === batchId); if (!batch) return NextResponse.json({ error: "Reference record not found" }, { status: 404 }); return NextResponse.json({ batch, audit: verifySeafoodBatch(batch.lat, batch.lng) }); }
  return NextResponse.json({ corridors: CORRIDORS, mpaReference: INDIAN_MPA_REFERENCE.map(({ id, name, lat, lng }) => ({ id, name, lat, lng, boundaryType: "approximate screening point" })) });
}

export async function POST(request: NextRequest) {
  const rate = takeRateLimit(request, "esg-audit", 20, 60_000);
  if (!rate.allowed) return NextResponse.json({ error: "Audit requests are temporarily rate limited." }, { status: 429, headers: { "Retry-After": String(rate.retryAfter) } });
  if (Number(request.headers.get("content-length") ?? 0) > 12_000) return NextResponse.json({ error: "Request is too large." }, { status: 413 });
  let body: unknown; try { body = await request.json(); } catch { return NextResponse.json({ error: "Request body must be valid JSON" }, { status: 400 }); }
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Coordinates are required" }, { status: 400 });
  const data = body as Record<string, unknown>; const lat = Number(data.lat), lng = Number(data.lng), radiusKm = data.radiusKm === undefined ? 75 : Number(data.radiusKm), daysBack = data.daysBack === undefined ? 14 : Number(data.daysBack);
  if (!Number.isFinite(lat) || lat < 6 || lat > 24 || !Number.isFinite(lng) || lng < 66 || lng > 96) return NextResponse.json({ error: "Coordinates must be within the Indian EEZ screening extent (6–24°N, 66–96°E)." }, { status: 400 });
  if (!Number.isFinite(radiusKm) || radiusKm < 25 || radiusKm > 150) return NextResponse.json({ error: "Radius must be between 25 and 150 km." }, { status: 400 });
  if (![7, 14, 30].includes(daysBack)) return NextResponse.json({ error: "Lookback must be 7, 14, or 30 days." }, { status: 400 });
  const bbox: [number, number, number, number] = [Math.max(66, lng - radiusKm / (111.32 * Math.cos(lat * Math.PI / 180))), Math.max(6, lat - radiusKm / 110.574), Math.min(96, lng + radiusKm / (111.32 * Math.cos(lat * Math.PI / 180))), Math.min(24, lat + radiusKm / 110.574)];
  const [cerulean, gfw, weather] = await Promise.allSettled([fetchCeruleanSlicks({ bbox, limit: 50, daysBack }), fetchGfwSarDetections({ bbox, daysBack }), fetchPointWeather(lat, lng)]);
  const cer = cerulean.status === "fulfilled" ? cerulean.value : { status: "unavailable" as const, slicks: [], note: "Cerulean request failed." };
  const fish = gfw.status === "fulfilled" ? gfw.value : { status: "unavailable" as const, cells: [], note: "GFW request failed." };
  const meteo = weather.status === "fulfilled" ? weather.value : { status: "unavailable" as const, latitude: lat, longitude: lng, timeUtc: null, waveHeightM: null, wavePeriodS: null, windSpeedKmh: null, cloudCoverPct: null, note: "Open-Meteo request failed." };
  const nearby = <T extends { lat: number; lng: number }>(items: T[]) => items.map((item) => ({ ...item, distanceKm: Number(haversineKm(lat, lng, item.lat, item.lng).toFixed(1)) })).filter((item) => item.distanceKm <= radiusKm).sort((a, b) => a.distanceKm - b.distanceKm);
  const ceruleanSlicksInRadius = nearby(cer.slicks); const gfwDetectionsInRadius = nearby(fish.cells);
  const mpasInRadius = INDIAN_MPA_REFERENCE.map((mpa) => ({ ...mpa, distanceKm: Number(haversineKm(lat, lng, mpa.lat, mpa.lng).toFixed(1)), boundaryType: "approximate screening point" })).filter((mpa) => mpa.distanceKm <= radiusKm).sort((a, b) => a.distanceKm - b.distanceKm);
  const providers = [
    { id: "cerulean", name: "SkyTruth Cerulean", status: cer.status, count: ceruleanSlicksInRadius.length, detail: cer.note ?? "Public slick observations." },
    { id: "gfw", name: "Global Fishing Watch v3", status: fish.status, count: gfwDetectionsInRadius.length, detail: fish.note ?? "SAR vessel presence; delayed provider data." },
    { id: "openmeteo", name: "Open-Meteo", status: meteo.status, count: meteo.status === "live" ? 1 : 0, detail: meteo.note ?? "Current model context at declared coordinates." },
  ];
  const hasAlert = ceruleanSlicksInRadius.length > 0 || gfwDetectionsInRadius.length > 0 || mpasInRadius.length > 0;
  const fullCoverage = providers.every((provider) => provider.status === "live");
  const verdict = hasAlert ? "REVIEW_REQUIRED" : fullCoverage ? "CLEAR_OF_LIVE_ALERTS" : "PARTIAL_COVERAGE";
  const label = typeof data.label === "string" ? data.label.replace(/[<>\u0000-\u001f\u007f]/g, "").trim().slice(0, 80) : null;
  return NextResponse.json({ audit: { label, lat, lng, radiusKm, daysBack, verdict, ceruleanSlicksInRadius, gfwDetectionsInRadius, mpasInRadius, weatherContext: meteo, providers, scopeDisclosure: "Screening result only. GFW has a multi-day reporting lag. MPA locations are approximate reference points rather than legal boundary geometries. A clear result is not a compliance certificate." } }, { headers: { "Cache-Control": "no-store, max-age=0" } });
}
