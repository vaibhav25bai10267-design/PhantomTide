export type AisVessel = { mmsi: string; vesselName: string; lat: number; lng: number; speedKnots: number | null; headingDeg: number | null; timestampUtc: string; source: "AISStream.io" };
export type AisResult = { status: "live" | "key_required" | "unavailable"; vessels: AisVessel[]; note?: string };
let cache: { until: number; value: AisResult } | undefined;
export async function fetchAisStreamVessels(): Promise<AisResult> {
  const apiKey = process.env.AISSTREAM_API_KEY;
  if (!apiKey) return { status: "key_required", vessels: [], note: "Set AISSTREAM_API_KEY to enable live AISStream vessel positions." };
  if (cache && cache.until > Date.now()) return cache.value;
  const value = await new Promise<AisResult>((resolve) => {
    const vessels = new Map<string, AisVessel>(); let socket: WebSocket | undefined, done = false;
    const finish = (status: AisResult["status"], note?: string) => { if (done) return; done = true; clearTimeout(timer); try { socket?.close(); } catch {} const result = { status, vessels: [...vessels.values()], ...(note ? { note } : {}) }; if (status === "live") cache = { value: result, until: Date.now() + 180_000 }; resolve(result); };
    const timer = setTimeout(() => finish(vessels.size ? "live" : "unavailable", vessels.size ? undefined : "AISStream returned no position reports during the short collection window."), 2500);
    try {
      if (typeof globalThis.WebSocket === "undefined") { finish("unavailable", "This runtime does not provide native WebSocket support (Node 22+ required). "); return; }
      socket = new WebSocket("wss://stream.aisstream.io/v0/stream");
      socket.onopen = () => socket?.send(JSON.stringify({ APIKey: apiKey, BoundingBoxes: [[[6, 66], [24, 96]]], FilterMessageTypes: ["PositionReport"] }));
      socket.onmessage = (event) => { try { const raw = JSON.parse(String(event.data)) as Record<string, unknown>; const pos = raw.Message as Record<string, unknown> | undefined; const report = pos?.PositionReport as Record<string, unknown> | undefined; const meta = raw.MetaData as Record<string, unknown> | undefined; if (!report || !meta) return; const mmsi = String(meta.MMSI ?? ""); const lat = Number(meta.latitude ?? report.Latitude), lng = Number(meta.longitude ?? report.Longitude); if (!mmsi || !Number.isFinite(lat) || !Number.isFinite(lng)) return; vessels.set(mmsi, { mmsi, vesselName: String(meta.ShipName ?? "Unknown vessel").trim(), lat, lng, speedKnots: Number.isFinite(Number(report.Sog)) ? Number(report.Sog) : null, headingDeg: Number.isFinite(Number(report.TrueHeading)) ? Number(report.TrueHeading) : null, timestampUtc: new Date().toISOString(), source: "AISStream.io" }); } catch { /* ignore malformed frame */ } };
      socket.onerror = () => finish("unavailable", "AISStream connection failed."); socket.onclose = () => { if (!done) finish(vessels.size ? "live" : "unavailable", vessels.size ? undefined : "AISStream closed before receiving positions."); };
    } catch { finish("unavailable", "AISStream WebSocket could not be opened."); }
  });
  return value;
}
