import { fetchAisStreamVessels, type AisVessel } from "./providers/aisstream";
import { fetchCeruleanSlicks, type CeruleanSlick } from "./providers/cerulean";
import { fetchGfwSarDetections } from "./providers/gfw";

export type FootprintGeometry = {
  type: "Polygon" | "MultiPolygon";
  coordinates: number[][][] | number[][][][];
};

export type SceneWeather = {
  latitude: number;
  longitude: number;
  validAtUtc: string | null;
  waveHeightM: number | null;
  waveDirectionDeg: number | null;
  wavePeriodS: number | null;
  cloudCoverPct: number | null;
  windSpeedKmh: number | null;
  beaufortWindForce: number | null;
};

export type SarScene = {
  id: string;
  datetime: string;
  geometry: FootprintGeometry;
  centroid: { lat: number; lng: number };
  polarizations: string[];
  orbitState: string | null;
  platform: string | null;
  collection: string;
  weather: SceneWeather | null;
};

export type GfwSarDetection = {
  id: string;
  timestampUtc: string;
  lat: number;
  lng: number;
  detections: number;
  vesselId: string | null;
  mmsi: string | null;
  shipName: string | null;
  matched: boolean | null;
};

export type DataSourceState = {
  name: string;
  status: "connected" | "key-required" | "unavailable" | "live";
  detail: string;
};
export type { AisVessel, CeruleanSlick };
export type ProviderStatus = { id: string; name: string; status: "live" | "key_required" | "unavailable"; count: number; detail: string };

type StacFeature = {
  id?: string;
  collection?: string;
  geometry?: FootprintGeometry | null;
  properties?: Record<string, unknown>;
};
type StacCollection = { features?: StacFeature[] };
type WeatherResponse = { latitude?: number; longitude?: number; current?: Record<string, unknown> };
type Snapshot = {
  sarScenes: SarScene[];
  gfwSarDetections: GfwSarDetection[];
  ceruleanSlicks: CeruleanSlick[];
  aisVessels: AisVessel[];
  dataSources: DataSourceState[];
  providers: ProviderStatus[];
};

const BBOX = [66, 6, 96, 24];
const CACHE_MS = 5 * 60_000;
let cachedSnapshot: { expiresAt: number; value: Snapshot } | undefined;
let pendingSnapshot: Promise<Snapshot> | undefined;

function geometryPoints(geometry: FootprintGeometry) {
  const rings = geometry.type === "Polygon"
    ? geometry.coordinates as number[][][]
    : (geometry.coordinates as number[][][][]).flat();
  return rings.flat().filter((point) => Number.isFinite(point[0]) && Number.isFinite(point[1]));
}

function centroidOf(geometry: FootprintGeometry) {
  const points = geometryPoints(geometry);
  const unique = points.length > 1 && points[0][0] === points.at(-1)?.[0] && points[0][1] === points.at(-1)?.[1]
    ? points.slice(0, -1)
    : points;
  if (!unique.length) return null;
  const sum = unique.reduce((result, point) => ({ lng: result.lng + point[0], lat: result.lat + point[1] }), { lng: 0, lat: 0 });
  return { lng: sum.lng / unique.length, lat: sum.lat / unique.length };
}

async function fetchJson(url: string, init: RequestInit = {}) {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(5_000), next: { revalidate: 300 } });
  if (!response.ok) throw new Error(`Upstream request failed (${response.status}).`);
  return response.json();
}

async function fetchScenesFrom(endpoint: string, collection: string): Promise<SarScene[]> {
  const catalog = await fetchJson(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/geo+json, application/json" },
    body: JSON.stringify({ collections: [collection], bbox: BBOX, limit: 12, sortby: [{ field: "properties.datetime", direction: "desc" }] }),
  }) as StacCollection;
  const features = catalog.features ?? [];
  return features.flatMap((feature) => {
    const properties = feature.properties ?? {};
    const geometry = feature.geometry;
    const center = geometry && centroidOf(geometry);
    const datetime = typeof properties.datetime === "string" ? properties.datetime : null;
    if (!feature.id || !geometry || !center || !datetime) return [];
    return [{
      id: feature.id,
      datetime,
      geometry,
      centroid: center,
      polarizations: Array.isArray(properties["sar:polarizations"]) ? properties["sar:polarizations"].filter((item): item is string => typeof item === "string") : [],
      orbitState: typeof properties["sat:orbit_state"] === "string" ? properties["sat:orbit_state"] : null,
      platform: typeof properties.platform === "string" ? properties.platform : null,
      collection: feature.collection ?? collection,
      weather: null,
    } satisfies SarScene];
  }).sort((a, b) => Date.parse(b.datetime) - Date.parse(a.datetime));
}

async function fetchScenes() {
  try {
    const scenes = await fetchScenesFrom("https://stac.dataspace.copernicus.eu/v1/search", "sentinel-1-grd");
    return { scenes, source: "Copernicus Data Space Sentinel-1 STAC" };
  } catch {
    const scenes = await fetchScenesFrom("https://planetarycomputer.microsoft.com/api/stac/v1/search", "sentinel-1-rtc");
    return { scenes, source: "Microsoft Planetary Computer Sentinel-1 STAC" };
  }
}

function asLocations<T>(value: T | T[]): T[] {
  return Array.isArray(value) ? value : [value];
}

function beaufortFromWindKmh(speed: number | null) {
  if (speed === null || !Number.isFinite(speed)) return null;
  const limits = [1, 5, 11, 19, 28, 38, 49, 61, 74, 88, 102, 117];
  return limits.findIndex((limit) => speed < limit) === -1 ? 12 : limits.findIndex((limit) => speed < limit);
}

async function addWeather(scenes: SarScene[]) {
  if (!scenes.length) return scenes;
  const latitudes = scenes.map((scene) => scene.centroid.lat.toFixed(4)).join(",");
  const longitudes = scenes.map((scene) => scene.centroid.lng.toFixed(4)).join(",");
  const qs = `latitude=${latitudes}&longitude=${longitudes}&current=`;
  const marineUrl = `https://marine-api.open-meteo.com/v1/marine?${qs}wave_height,wave_direction,wave_period&timezone=GMT&cell_selection=sea`;
  const cloudUrl = `https://api.open-meteo.com/v1/forecast?${qs}cloud_cover,wind_speed_10m&timezone=GMT`;
  try {
    const [marineRaw, cloudRaw] = await Promise.all([fetchJson(marineUrl), fetchJson(cloudUrl)]);
    const marine = asLocations(marineRaw as WeatherResponse | WeatherResponse[]);
    const cloud = asLocations(cloudRaw as WeatherResponse | WeatherResponse[]);
    return scenes.map((scene, index) => {
      const sea = marine[index]?.current ?? marine[0]?.current ?? {};
      const sky = cloud[index]?.current ?? cloud[0]?.current ?? {};
      const waveHeight = typeof sea.wave_height === "number" ? sea.wave_height : null;
      const wind = typeof sky.wind_speed_10m === "number" ? sky.wind_speed_10m : null;
      const cloudCover = typeof sky.cloud_cover === "number" ? sky.cloud_cover : null;
      return {
        ...scene,
        weather: {
          latitude: typeof marine[index]?.latitude === "number" ? marine[index].latitude as number : scene.centroid.lat,
          longitude: typeof marine[index]?.longitude === "number" ? marine[index].longitude as number : scene.centroid.lng,
          validAtUtc: typeof sea.time === "string" ? `${sea.time}:00Z` : typeof sky.time === "string" ? `${sky.time}:00Z` : null,
          waveHeightM: waveHeight,
          waveDirectionDeg: typeof sea.wave_direction === "number" ? sea.wave_direction : null,
          wavePeriodS: typeof sea.wave_period === "number" ? sea.wave_period : null,
          cloudCoverPct: cloudCover,
          windSpeedKmh: wind,
          beaufortWindForce: beaufortFromWindKmh(wind),
        },
      } satisfies SarScene;
    });
  } catch {
    return scenes;
  }
}

async function loadSnapshot(): Promise<Snapshot> {
  let scenes: SarScene[] = [];
  let sceneSource = "Copernicus Data Space Sentinel-1 STAC";
  let sceneError = false;
  try {
    const result = await fetchScenes();
    scenes = await addWeather(result.scenes);
    sceneSource = result.source;
  } catch {
    sceneError = true;
  }
  const [gfw, cerulean, ais] = await Promise.allSettled([fetchGfwSarDetections(), fetchCeruleanSlicks(), fetchAisStreamVessels()]);
  const gfwResult = gfw.status === "fulfilled" ? gfw.value : { status: "unavailable" as const, cells: [], note: "GFW request failed." };
  const ceruleanResult = cerulean.status === "fulfilled" ? cerulean.value : { status: "unavailable" as const, slicks: [], fetchedAtUtc: new Date().toISOString(), note: "Cerulean request failed." };
  const aisResult = ais.status === "fulfilled" ? ais.value : { status: "unavailable" as const, vessels: [], note: "AISStream request failed." };
  const gfwSarDetections: GfwSarDetection[] = gfwResult.cells.map((cell) => ({ id: cell.id, timestampUtc: cell.timestampUtc, lat: cell.lat, lng: cell.lng, detections: cell.detections, vesselId: null, mmsi: null, shipName: null, matched: cell.matchedStatus }));
  const weatherAvailable = scenes.some((scene) => scene.weather !== null && (scene.weather.cloudCoverPct !== null || scene.weather.waveHeightM !== null));
  const dataSources: DataSourceState[] = [
    { name: sceneSource, status: sceneError ? "unavailable" : "connected", detail: sceneError ? "Scene catalogue did not respond." : `${scenes.length} scene footprints returned.` },
    { name: "Open-Meteo Marine + Forecast", status: weatherAvailable ? "connected" : "unavailable", detail: weatherAvailable ? "Current model conditions for scene centroids." : "Weather provider did not return conditions." },
    { name: "SkyTruth Cerulean", status: ceruleanResult.status === "live" ? "live" : "unavailable", detail: ceruleanResult.note ?? `${ceruleanResult.slicks.length} slick features returned.` },
    { name: "Global Fishing Watch v3 SAR detections", status: gfwResult.status === "live" ? "live" : gfwResult.status === "key_required" ? "key-required" : "unavailable", detail: gfwResult.note ?? `${gfwSarDetections.length} detection cells; provider data is delayed several days.` },
    { name: "AISStream.io", status: aisResult.status === "live" ? "live" : aisResult.status === "key_required" ? "key-required" : "unavailable", detail: aisResult.note ?? `${aisResult.vessels.length} vessel positions collected in a short stream window.` },
  ];
  const toProviderStatus = (id: string, name: string, status: ProviderStatus["status"], count: number, detail: string): ProviderStatus => ({ id, name, status, count, detail });
  const providers = [
    toProviderStatus("sentinel1", "Sentinel-1 STAC", sceneError ? "unavailable" : "live", scenes.length, sceneError ? "Scene catalog did not respond." : `${scenes.length} image footprints.`),
    toProviderStatus("openmeteo", "Open-Meteo", weatherAvailable ? "live" : "unavailable", scenes.filter((s) => s.weather).length, weatherAvailable ? "Marine and forecast context at scene centroids." : "Weather context unavailable."),
    toProviderStatus("cerulean", "SkyTruth Cerulean", ceruleanResult.status, ceruleanResult.slicks.length, ceruleanResult.note ?? `${ceruleanResult.slicks.length} slick features.`),
    toProviderStatus("gfw", "GFW v3 SAR", gfwResult.status, gfwSarDetections.length, gfwResult.note ?? `${gfwSarDetections.length} detection cells.`),
    toProviderStatus("aisstream", "AISStream.io", aisResult.status, aisResult.vessels.length, aisResult.note ?? `${aisResult.vessels.length} positions collected.`),
  ];
  return { sarScenes: scenes, gfwSarDetections, ceruleanSlicks: ceruleanResult.slicks, aisVessels: aisResult.vessels, dataSources, providers };
}

type PointWeather = { status: "live" | "unavailable"; latitude: number; longitude: number; timeUtc: string | null; waveHeightM: number | null; wavePeriodS: number | null; windSpeedKmh: number | null; cloudCoverPct: number | null; note?: string };
const pointWeatherCache = new Map<string, { until: number; value: PointWeather }>();
export async function fetchPointWeather(lat: number, lng: number): Promise<PointWeather> {
  const key = `${lat.toFixed(2)},${lng.toFixed(2)}`; const cached = pointWeatherCache.get(key); if (cached && cached.until > Date.now()) return cached.value;
  try {
    const qs = `latitude=${lat}&longitude=${lng}&current=`;
    const [marine, forecast] = await Promise.all([fetchJson(`https://marine-api.open-meteo.com/v1/marine?${qs}wave_height,wave_period&timezone=GMT&cell_selection=sea`), fetchJson(`https://api.open-meteo.com/v1/forecast?${qs}cloud_cover,wind_speed_10m&timezone=GMT`)]);
    const m = (marine as WeatherResponse).current ?? {}; const f = (forecast as WeatherResponse).current ?? {};
    const value: PointWeather = { status: "live", latitude: lat, longitude: lng, timeUtc: typeof m.time === "string" ? `${m.time}:00Z` : typeof f.time === "string" ? `${f.time}:00Z` : null, waveHeightM: typeof m.wave_height === "number" ? m.wave_height : null, wavePeriodS: typeof m.wave_period === "number" ? m.wave_period : null, windSpeedKmh: typeof f.wind_speed_10m === "number" ? f.wind_speed_10m : null, cloudCoverPct: typeof f.cloud_cover === "number" ? f.cloud_cover : null };
    pointWeatherCache.set(key, { value, until: Date.now() + 300_000 }); return value;
  } catch { const value: PointWeather = { status: "unavailable", latitude: lat, longitude: lng, timeUtc: null, waveHeightM: null, wavePeriodS: null, windSpeedKmh: null, cloudCoverPct: null, note: "Open-Meteo did not return current marine and weather context." }; pointWeatherCache.set(key, { value, until: Date.now() + 60_000 }); return value; }
}

export async function getRealMaritimeSnapshot(): Promise<Snapshot> {
  if (cachedSnapshot && cachedSnapshot.expiresAt > Date.now()) return cachedSnapshot.value;
  if (pendingSnapshot) return pendingSnapshot;
  pendingSnapshot = loadSnapshot().then((value) => {
    cachedSnapshot = { value, expiresAt: Date.now() + CACHE_MS };
    return value;
  }).finally(() => { pendingSnapshot = undefined; });
  return pendingSnapshot;
}
