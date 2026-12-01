import {
  AisBeacon,
  ConfidenceLevel,
  MatchedContact,
  MatchOptions,
  MatchStatus,
  SarDetection,
} from "@/types/maritime";

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const safeA = Math.min(1, Math.max(0, a));
  return 2 * R * Math.atan2(Math.sqrt(safeA), Math.sqrt(1 - safeA));
}

export function projectDrift(
  lat: number,
  lng: number,
  headingDeg: number,
  speedKnots: number,
  hoursAhead: number
): { lat: number; lng: number } {
  if (hoursAhead <= 0 || speedKnots <= 0) {
    return { lat, lng };
  }
  const distanceKm = speedKnots * 1.852 * hoursAhead;
  const headingRad = (headingDeg * Math.PI) / 180;
  const latRad = (lat * Math.PI) / 180;

  const dLat = (distanceKm * Math.cos(headingRad)) / 111.32;
  const dLng =
    (distanceKm * Math.sin(headingRad)) /
    (111.32 * Math.max(0.2, Math.cos(latRad)));

  return {
    lat: Number((lat + dLat).toFixed(4)),
    lng: Number((lng + dLng).toFixed(4)),
  };
}

function clampConfidence(value: number): number {
  return Math.max(10, Math.min(99, Math.round(value)));
}

function toConfidenceLevel(score: number): ConfidenceLevel {
  if (score >= 75) return "HIGH";
  if (score >= 50) return "MEDIUM";
  return "LOW";
}

export function correlateSarWithAis(
  sarList: SarDetection[],
  aisList: AisBeacon[],
  options: MatchOptions = {}
): MatchedContact[] {
  const maxDistanceKm = options.maxDistanceKm ?? 5;
  const maxMinutes = options.maxMinutes ?? 30;
  const hoursAhead = Math.max(0, Math.min(24, options.hoursAhead ?? 0));
  const blackoutSet = new Set(options.blackoutMmsis ?? []);
  const spoofSet = new Set(options.spoofedMmsis ?? []);
  const spoofOffsetKm = Math.max(1, Math.min(200, options.spoofOffsetKm ?? 65));
  const effectiveAisList = aisList
    .filter((beacon) => !blackoutSet.has(beacon.mmsi))
    .map((beacon) => {
      if (!spoofSet.has(beacon.mmsi)) return beacon;
      const claimed = projectDrift(beacon.lat, beacon.lng, 45, spoofOffsetKm / 1.852, 1);
      return { ...beacon, lat: claimed.lat, lng: claimed.lng };
    });

  return sarList.map((sar) => {
    const sarMs = Date.parse(sar.timestampUtc);
    let bestMatch: {
      beacon: AisBeacon;
      distanceKm: number;
      timeDiffMinutes: number;
    } | null = null;

    let nearestStaleAis: {
      beacon: AisBeacon;
      distanceKm: number;
      timeDiffMinutes: number;
    } | null = null;

    for (const beacon of effectiveAisList) {
      const beaconMs = Date.parse(beacon.timestampUtc);
      if (!Number.isFinite(sarMs) || !Number.isFinite(beaconMs)) continue;

      const distanceKm = haversineKm(sar.lat, sar.lng, beacon.lat, beacon.lng);
      const timeDiffMinutes = Math.abs(sarMs - beaconMs) / 60000;

      if (distanceKm <= maxDistanceKm && timeDiffMinutes <= maxMinutes) {
        if (!bestMatch || distanceKm < bestMatch.distanceKm) {
          bestMatch = { beacon, distanceKm, timeDiffMinutes };
        }
      } else if (
        distanceKm <= maxDistanceKm &&
        beaconMs <= sarMs &&
        timeDiffMinutes > maxMinutes
      ) {
        if (!nearestStaleAis || distanceKm < nearestStaleAis.distanceKm) {
          nearestStaleAis = { beacon, distanceKm, timeDiffMinutes };
        }
      }
    }

    const projected = projectDrift(
      sar.lat,
      sar.lng,
      sar.headingDeg,
      sar.speedKnots,
      hoursAhead
    );
    const projectedSlickAreaSqKm =
      sar.slickAreaSqKm > 0
        ? Number((sar.slickAreaSqKm * (1 + hoursAhead * 0.08)).toFixed(2))
        : 0;

    const weatherPenalty =
      Math.max(0, sar.seaStateBeaufort - 3) * 3 +
      (sar.monsoonCloudCoverPct > 80 ? 4 : 0);

    if (bestMatch) {
      const proximityBonus = Math.max(0, 12 - bestMatch.distanceKm * 2);
      const confidence = clampConfidence(
        84 + proximityBonus - weatherPenalty * 0.5
      );
      const status: MatchStatus = "MATCHED_VESSEL";
      const distRounded = Number(bestMatch.distanceKm.toFixed(2));
      const minsRounded = Math.round(bestMatch.timeDiffMinutes);

      return {
        contactId: `PT-${sar.sarId}`,
        sarId: sar.sarId,
        mission: sar.mission,
        region: sar.region,
        status,
        lat: sar.lat,
        lng: sar.lng,
        projectedLat: projected.lat,
        projectedLng: projected.lng,
        timestampUtc: sar.timestampUtc,
        headingDeg: sar.headingDeg,
        speedKnots: sar.speedKnots,
        estimatedLengthM: sar.estimatedLengthM,
        slickAreaSqKm: sar.slickAreaSqKm,
        projectedSlickAreaSqKm,
        monsoonCloudCoverPct: sar.monsoonCloudCoverPct,
        matchedAis: bestMatch.beacon,
        distanceKm: distRounded,
        timeDiffMinutes: minsRounded,
        confidence,
        confidenceLevel: toConfidenceLevel(confidence),
        explanation: `Verified vessel: ${sar.mission} contact matched AIS beacon ${bestMatch.beacon.vesselName} (MMSI ${bestMatch.beacon.mmsi}) within ${distRounded} km and ${minsRounded} min despite ${sar.monsoonCloudCoverPct}% cloud cover.`,
        factors: [
          `Matched AIS ${bestMatch.beacon.mmsi} (${bestMatch.beacon.vesselName})`,
          `Distance: ${distRounded} km (gate <= ${maxDistanceKm} km)`,
          `Time offset: ${minsRounded} min (gate <= ${maxMinutes} min)`,
          `Hull match: SAR ${sar.estimatedLengthM} m vs AIS ${bestMatch.beacon.reportedLengthM} m`,
        ],
      };
    }

    const originalMatch = aisList.find((beacon) => {
      const beaconMs = Date.parse(beacon.timestampUtc);
      return Number.isFinite(sarMs) && Number.isFinite(beaconMs) &&
        haversineKm(sar.lat, sar.lng, beacon.lat, beacon.lng) <= maxDistanceKm &&
        Math.abs(sarMs - beaconMs) / 60000 <= maxMinutes &&
        (blackoutSet.has(beacon.mmsi) || spoofSet.has(beacon.mmsi));
    });
    const simulationTag = originalMatch
      ? blackoutSet.has(originalMatch.mmsi) ? "LIVE_BLACKOUT" as const : "LIVE_SPOOF" as const
      : null;
    const spoofedAis = simulationTag === "LIVE_SPOOF" && originalMatch
      ? (() => {
          const claimed = projectDrift(originalMatch.lat, originalMatch.lng, 45, spoofOffsetKm / 1.852, 1);
          return { mmsi: originalMatch.mmsi, vesselName: originalMatch.vesselName, claimedLat: claimed.lat, claimedLng: claimed.lng, offsetKm: Math.round(haversineKm(sar.lat, sar.lng, claimed.lat, claimed.lng)) };
        })()
      : null;
    const isOilSlick = sar.slickAreaSqKm >= 1.5 && sar.backscatterDb <= -18;
    const status: MatchStatus = isOilSlick ? "OIL_SLICK" : "GHOST_VESSEL";
    const sizeScore = isOilSlick
      ? Math.min(18, sar.slickAreaSqKm * 0.8)
      : Math.min(18, sar.estimatedLengthM * 0.14);

    const staleBonus = nearestStaleAis ? 8 : 0;
    const confidence = simulationTag ? (simulationTag === "LIVE_BLACKOUT" ? 96 : 98) : clampConfidence(68 + sizeScore + staleBonus - weatherPenalty);

    const factors = [
      ...(simulationTag === "LIVE_BLACKOUT" ? ["BLACKOUT ALERT: AIS transponder signal removed in the scenario — contact reclassified as an unmatched vessel."] : []),
      ...(simulationTag === "LIVE_SPOOF" ? [`SPOOF ALERT: the scenario places the AIS claim ${spoofedAis?.offsetKm ?? spoofOffsetKm} km from the radar observation.`] : []),
      `No active AIS beacon within ${maxDistanceKm} km and ${maxMinutes} min`,
      ...(nearestStaleAis
        ? [
            `Stale AIS detected: ${nearestStaleAis.beacon.vesselName} went silent ${Math.round(nearestStaleAis.timeDiffMinutes)} min before SAR pass`,
          ]
        : []),
      isOilSlick
        ? `Damped SAR backscatter (${sar.backscatterDb} dB) across ${sar.slickAreaSqKm} km² slick`
        : `Unmatched SAR hull/wake (${sar.estimatedLengthM} m est., ${sar.backscatterDb} dB)`,
      `${sar.mission} penetrated ${sar.monsoonCloudCoverPct}% cloud cover (Sea State ${sar.seaStateBeaufort})`,
    ];

    const explanation = simulationTag === "LIVE_SPOOF"
      ? `GPS spoof scenario: the radar observation is near ${originalMatch?.vesselName ?? "the vessel"} while its AIS report claims to be about ${spoofedAis?.offsetKm ?? spoofOffsetKm} km away.`
      : isOilSlick
      ? `Suspected illegal oil slick: ${sar.mission} detected a ${sar.slickAreaSqKm} km² dark low-backscatter patch (${sar.backscatterDb} dB) in ${sar.region} with no active AIS ship nearby.`
      : nearestStaleAis
        ? `Ghost Vessel alert (AIS blackout): ${sar.mission} locked a ~${sar.estimatedLengthM} m vessel in ${sar.region}; nearest beacon (${nearestStaleAis.beacon.vesselName}) stopped broadcasting ${Math.round(nearestStaleAis.timeDiffMinutes)} min prior.`
        : `Ghost Vessel alert: ${sar.mission} detected an unbroadcasted ~${sar.estimatedLengthM} m vessel moving at ${sar.speedKnots} kn (${sar.headingDeg}°) in ${sar.region} with zero AIS match inside ${maxDistanceKm} km / ${maxMinutes} min.`;

    return {
      contactId: `PT-${sar.sarId}`,
      sarId: sar.sarId,
      mission: sar.mission,
      region: sar.region,
      status,
      lat: sar.lat,
      lng: sar.lng,
      projectedLat: projected.lat,
      projectedLng: projected.lng,
      timestampUtc: sar.timestampUtc,
      headingDeg: sar.headingDeg,
      speedKnots: sar.speedKnots,
      estimatedLengthM: sar.estimatedLengthM,
      slickAreaSqKm: sar.slickAreaSqKm,
      projectedSlickAreaSqKm,
      monsoonCloudCoverPct: sar.monsoonCloudCoverPct,
      matchedAis: null,
      distanceKm: nearestStaleAis
        ? Number(nearestStaleAis.distanceKm.toFixed(2))
        : null,
      timeDiffMinutes: nearestStaleAis
        ? Math.round(nearestStaleAis.timeDiffMinutes)
        : null,
      confidence,
      confidenceLevel: toConfidenceLevel(confidence),
      explanation,
      factors,
      spoofedAis,
      simulationTag,
    };
  });
}
