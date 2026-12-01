import { NextRequest, NextResponse } from "next/server";
import { getRealMaritimeSnapshot } from "@/lib/maritime/real-data";
import { haversineKm } from "@/lib/maritime/matcher";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const rawDist = Number(searchParams.get("maxDistanceKm") ?? "5");
  const rawMins = Number(searchParams.get("maxMinutes") ?? "30");
  const rawHours = Number(searchParams.get("hoursAhead") ?? "0");
  const maxDistanceKm = Number.isFinite(rawDist) && rawDist > 0 ? Math.min(200, rawDist) : 5;
  const maxMinutes = Number.isFinite(rawMins) && rawMins > 0 ? Math.min(1440, rawMins) : 30;
  const hoursAhead = Number.isFinite(rawHours) && rawHours >= 0 ? Math.min(24, rawHours) : 0;
  const snapshot = await getRealMaritimeSnapshot();
  const matchedSarDetections = snapshot.gfwSarDetections.filter((detection) => detection.matched === true);
  const unmatchedSarDetections = snapshot.gfwSarDetections.filter((detection) => detection.matched !== true);
  const liveCorrelations = snapshot.gfwSarDetections.flatMap((detection) => {
    const observationTime = Date.parse(detection.timestampUtc); if (!Number.isFinite(observationTime)) return [];
    const candidate = snapshot.aisVessels.map((vessel) => ({ vessel, distanceKm: haversineKm(detection.lat, detection.lng, vessel.lat, vessel.lng), timeDiffMinutes: Math.abs(observationTime - Date.parse(vessel.timestampUtc)) / 60_000 }))
      .filter((item) => item.distanceKm <= maxDistanceKm && item.timeDiffMinutes <= maxMinutes + hoursAhead * 60)
      .sort((a, b) => a.distanceKm - b.distanceKm)[0];
    return candidate ? [{ detectionId: detection.id, mmsi: candidate.vessel.mmsi, vesselName: candidate.vessel.vesselName, distanceKm: Number(candidate.distanceKm.toFixed(2)), timeDiffMinutes: Number(candidate.timeDiffMinutes.toFixed(1)), matched: candidate.timeDiffMinutes <= maxMinutes }] : [];
  });

  return NextResponse.json({
    summary: {
      total: snapshot.gfwSarDetections.length,
      matched: matchedSarDetections.length,
      ghostVessels: unmatchedSarDetections.length,
      oilSlicks: snapshot.ceruleanSlicks.length,
      totalSlickAreaSqKm: Number(snapshot.ceruleanSlicks.reduce((sum, slick) => sum + (slick.areaKm2 ?? 0), 0).toFixed(2)),
      sarScenes: snapshot.sarScenes.length,
      sarDetections: snapshot.gfwSarDetections.length,
      gates: { maxDistanceKm, maxMinutes, hoursAhead },
    },
    // The catalog returns image footprints, not vessel positions. GFW scene
    // detection cells are kept separate instead of being misclassified by the
    // local point-to-point correlation engine.
    contacts: [],
    sarScenes: snapshot.sarScenes,
    gfwSarDetections: snapshot.gfwSarDetections,
    ceruleanSlicks: snapshot.ceruleanSlicks,
    aisVessels: snapshot.aisVessels,
    liveCorrelations,
    providers: snapshot.providers,
    dataOrigin: { sarScenes: "live", ceruleanSlicks: "live", gfwSarDetections: "live", aisVessels: "live", contacts: "reference" },
    dataSources: snapshot.dataSources,
    dataNotice: "Sentinel-1 footprints describe satellite acquisitions, not ship detections. GFW SAR vessel reports have an upstream multi-day delay.",
  }, { headers: { "Cache-Control": "no-store, max-age=0" } });
}
