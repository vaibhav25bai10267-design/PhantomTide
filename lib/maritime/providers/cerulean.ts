export type BBox = [number, number, number, number];
export type CeruleanSlick = { id: string; lat: number; lng: number; areaKm2: number | null; confidence: number | null; timestampUtc: string | null; sceneId: string | null; sourceType: string | null; geometry: { type: string; coordinates: unknown }; source: "SkyTruth Cerulean" };
export type CeruleanResult = { status: "live" | "unavailable"; slicks: CeruleanSlick[]; fetchedAtUtc: string; note?: string };
const cache = new Map<string, { until: number; value: CeruleanResult }>();
const INDIA: BBox = [66, 6, 96, 24];
const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object";
function features(raw: unknown): Record<string, unknown>[] { return isRecord(raw) && Array.isArray(raw.features) ? raw.features.filter(isRecord) : []; }
function center(geometry: Record<string, unknown>): [number, number] | null {
  const coords = geometry.coordinates; const points: number[][] = [];
  const walk = (v: unknown): void => { if (Array.isArray(v) && v.length >= 2 && typeof v[0] === "number" && typeof v[1] === "number") points.push(v as number[]); else if (Array.isArray(v)) v.forEach(walk); };
  walk(coords); if (!points.length) return null;
  const [lng, lat] = points.reduce((a, p) => [a[0] + p[0], a[1] + p[1]], [0, 0]); return [lat / points.length, lng / points.length];
}
export async function fetchCeruleanSlicks(options: { bbox?: BBox; limit?: number; daysBack?: number } = {}): Promise<CeruleanResult> {
  const bbox = options.bbox ?? INDIA, limit = Math.max(1, Math.min(100, options.limit ?? 25)), key = `${bbox.join(",")}:${limit}:${options.daysBack ?? 30}`;
  const hit = cache.get(key); if (hit && hit.until > Date.now()) return hit.value;
  const fetchedAtUtc = new Date().toISOString();
  const base = "https://api.cerulean.skytruth.org/collections/public.slick_plus/items";
  for (const url of [base, base.replace("public.slick_plus", "public.slick")]) {
    try {
      const response = await fetch(`${url}?bbox=${bbox.join(",")}&limit=${limit}`, { signal: AbortSignal.timeout(5500), headers: { Accept: "application/geo+json, application/json" }, cache: "no-store" });
      if (!response.ok) continue;
      const raw: unknown = await response.json(); const slicks = features(raw).flatMap((f, i) => {
        const geometry = isRecord(f.geometry) && ["Polygon", "MultiPolygon"].includes(String(f.geometry.type)) ? f.geometry : null; if (!geometry) return [];
        const c = center(geometry); if (!c) return [];
        const p = isRecord(f.properties) ? f.properties : {};
        const str = (...keys: string[]) => { const v = keys.map(k => p[k]).find(x => typeof x === "string"); return typeof v === "string" ? v : null; };
        const num = (...keys: string[]) => { const v = keys.map(k => p[k]).find(x => typeof x === "number"); return typeof v === "number" ? v : null; };
        const timestampUtc = str("slick_timestamp", "datetime", "timestamp");
        if (timestampUtc && Date.parse(timestampUtc) < Date.now() - (options.daysBack ?? 30) * 86400000) return [];
        return [{ id: String(f.id ?? p.id ?? `cerulean-${i}`), lat: c[0], lng: c[1], areaKm2: num("area_km2", "area"), confidence: num("machine_confidence", "confidence"), timestampUtc, sceneId: str("s1_scene_id", "scene_id"), sourceType: str("cls", "source_type"), geometry: geometry as CeruleanSlick["geometry"], source: "SkyTruth Cerulean" as const }];
      });
      const value: CeruleanResult = { status: "live", slicks, fetchedAtUtc }; cache.set(key, { value, until: Date.now() + 600_000 }); return value;
    } catch { /* try fallback collection */ }
  }
  const value: CeruleanResult = { status: "unavailable", slicks: [], fetchedAtUtc, note: "SkyTruth Cerulean could not be reached." }; cache.set(key, { value, until: Date.now() + 60_000 }); return value;
}
