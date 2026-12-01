export type MatchStatus = "MATCHED_VESSEL" | "GHOST_VESSEL" | "OIL_SLICK";
export type ConfidenceLevel = "HIGH" | "MEDIUM" | "LOW";

export interface SarDetection {
  sarId: string;
  mission: "ISRO EOS-04 (C-Band SAR)" | "ISRO-NASA NISAR (L/S-Band SAR)";
  region: string;
  timestampUtc: string;
  lat: number;
  lng: number;
  estimatedLengthM: number;
  headingDeg: number;
  speedKnots: number;
  backscatterDb: number; // ~ -5 dB bright hull/wake, <= -18 dB dark oil-damped patch
  slickAreaSqKm: number;
  seaStateBeaufort: number; // 1-9
  monsoonCloudCoverPct: number; // 0-100
}

export interface AisBeacon {
  mmsi: string;
  vesselName: string;
  vesselType: "Cargo" | "Tanker" | "Fishing" | "Offshore Support";
  timestampUtc: string;
  lat: number;
  lng: number;
  headingDeg: number;
  speedKnots: number;
  reportedLengthM: number;
}

export interface MatchOptions {
  maxDistanceKm?: number;
  maxMinutes?: number;
  hoursAhead?: number;
  blackoutMmsis?: string[];
  spoofedMmsis?: string[];
  spoofOffsetKm?: number;
}

export interface SpoofedAisReport {
  mmsi: string;
  vesselName: string;
  claimedLat: number;
  claimedLng: number;
  offsetKm: number;
}

export interface MatchedContact {
  contactId: string;
  sarId: string;
  mission: SarDetection["mission"];
  region: string;
  status: MatchStatus;
  lat: number;
  lng: number;
  projectedLat: number;
  projectedLng: number;
  timestampUtc: string;
  headingDeg: number;
  speedKnots: number;
  estimatedLengthM: number;
  slickAreaSqKm: number;
  projectedSlickAreaSqKm: number;
  monsoonCloudCoverPct: number;
  matchedAis: AisBeacon | null;
  distanceKm: number | null;
  timeDiffMinutes: number | null;
  confidence: number; // 0-100
  confidenceLevel: ConfidenceLevel;
  explanation: string;
  factors: string[];
  spoofedAis?: SpoofedAisReport | null;
  simulationTag?: "LIVE_BLACKOUT" | "LIVE_SPOOF" | null;
}
