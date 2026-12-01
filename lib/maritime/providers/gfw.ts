import type { BBox } from "./cerulean";
export type GfwCell = { id: string; lat: number; lng: number; detections: number; matchedStatus: boolean | null; timestampUtc: string; source: "Global Fishing Watch v3" };
export type GfwResult = { status: "live" | "key_required" | "unavailable"; cells: GfwCell[]; note?: string };
const cache = new Map<string, { until: number; value: GfwResult }>();
const INDIA: BBox = [66, 6, 96, 24];
export async function fetchGfwSarDetections(options: { bbox?: BBox; daysBack?: number } = {}): Promise<GfwResult> {
  const token = process.env.GFW_API_TOKEN;
  if (!token) return { status: "key_required", cells: [], note: "Set GFW_API_TOKEN to enable GFW Sentinel-1 SAR vessel detections." };
  const bbox = options.bbox ?? INDIA; const daysBack = Math.max(1, Math.min(90, options.daysBack ?? 14)); const key = `${bbox.join(",")}:${daysBack}`;
  const cached = cache.get(key); if (cached && cached.until > Date.now()) return cached.value;
  // Public Global Fishing Watch SAR presence currently has an acquisition lag. Keep the requested window before that lag.
  const end = new Date(Date.now() - 5 * 86400000); const start = new Date(end.getTime() - daysBack * 86400000);
  const query = new URLSearchParams({ "spatial-resolution": "HIGH", "temporal-resolution": "HOURLY", "datasets[0]": "public-global-sar-presence:latest", "date-range": `${start.toISOString().slice(0,10)},${end.toISOString().slice(0,10)}`, format: "JSON", "filters[0]": "matched='false'" });
  const polygon = { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[bbox[0], bbox[1]], [bbox[2], bbox[1]], [bbox[2], bbox[3]], [bbox[0], bbox[3]], [bbox[0], bbox[1]]]] } };
  try {
    const response = await fetch(`https://gateway.api.globalfishingwatch.org/v3/4wings/report?${query}`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ geojson: JSON.stringify(polygon) }), signal: AbortSignal.timeout(5500), cache: "no-store" });
    if (!response.ok) throw new Error(`GFW responded ${response.status}`);
    const raw = await response.json() as Record<string, unknown>; const entries = Array.isArray(raw.entries) ? raw.entries : Array.isArray(raw.data) ? raw.data : [];
    const rows: unknown[] = entries.flatMap((entry) => entry && typeof entry === "object" ? (Array.isArray((entry as Record<string, unknown>)["public-global-sar-presence:latest"]) ? (entry as Record<string, unknown>)["public-global-sar-presence:latest"] as unknown[] : [entry]) : []);
    const cells = rows.flatMap((row, i) => { if (!row || typeof row !== "object") return []; const r = row as Record<string, unknown>; const lat = Number(r.lat ?? r.latitude), lng = Number(r.lon ?? r.lng ?? r.longitude); if (!Number.isFinite(lat) || !Number.isFinite(lng)) return []; const dateValue = r.entryTimestamp ?? r.date ?? r.timestamp; const timestampUtc = typeof dateValue === "string" ? (/Z$|[+-]\d\d:\d\d$/.test(dateValue) ? dateValue : `${dateValue.replace(" ", "T")}Z`) : new Date().toISOString(); const matchedValue = r.matched; return [{ id: String(r.id ?? `gfw-${timestampUtc}-${lat.toFixed(3)}-${lng.toFixed(3)}-${i}`), lat, lng, detections: Number(r.detections ?? r.presence ?? 1) || 1, matchedStatus: matchedValue === true || matchedValue === "true" ? true : matchedValue === false || matchedValue === "false" ? false : null, timestampUtc, source: "Global Fishing Watch v3" as const }]; });
    const value: GfwResult = { status: "live", cells, note: "GFW SAR presence reports have a multi-day acquisition delay." }; cache.set(key, { value, until: Date.now() + 600000 }); return value;
  } catch { const value: GfwResult = { status: "unavailable", cells: [], note: "Global Fishing Watch SAR report could not be reached." }; cache.set(key, { value, until: Date.now() + 60000 }); return value; }
}
