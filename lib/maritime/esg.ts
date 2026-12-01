import { correlateSarWithAis, haversineKm } from "@/lib/maritime/matcher";
import { REFERENCE_AIS_BEACONS, REFERENCE_SAR_DETECTIONS } from "@/lib/maritime/reference-data";

export interface SeafoodBatch {
  batchId: string; exporter: string; species: string; portOfLanding: string;
  harvestRegion: string; lat: number; lng: number; weightKg: number; harvestDateUtc: string;
}

export const REFERENCE_SEAFOOD_BATCHES: SeafoodBatch[] = [
  { batchId: "KOC-TUNA-884", exporter: "Malabar Blue Exports Pvt. Ltd.", species: "Yellowfin Tuna", portOfLanding: "Kochi Fishing Harbour", harvestRegion: "Arabian Sea (Kochi Approach)", lat: 9.84, lng: 75.89, weightKg: 4200, harvestDateUtc: "2026-11-21T16:10:00Z" },
  { batchId: "MUM-PRAWN-309", exporter: "Konkan Marine Traders", species: "Wild-Caught Indian White Prawns", portOfLanding: "Sassoon Dock, Mumbai", harvestRegion: "Arabian Sea (Offshore Fishing Zone)", lat: 18.45, lng: 71.18, weightKg: 2850, harvestDateUtc: "2026-11-21T16:11:00Z" },
  { batchId: "RAT-SARDINE-417", exporter: "WestCoast Pelagics Co.", species: "Indian Oil Sardine", portOfLanding: "Ratnagiri Port", harvestRegion: "Arabian Sea (Konkan EEZ)", lat: 16.9, lng: 72.4, weightKg: 5100, harvestDateUtc: "2026-11-21T16:12:00Z" },
  { batchId: "CHN-MACKEREL-512", exporter: "Coromandel SeaFoods Ltd.", species: "Indian Mackerel", portOfLanding: "Kasimedu Harbour, Chennai", harvestRegion: "Bay of Bengal (Chennai Lane)", lat: 13.06, lng: 80.73, weightKg: 3600, harvestDateUtc: "2026-11-21T16:16:00Z" },
];

export function verifySeafoodBatch(lat: number, lng: number, radiusKm = 75) {
  const contacts = correlateSarWithAis(REFERENCE_SAR_DETECTIONS, REFERENCE_AIS_BEACONS);
  const nearbyThreats = contacts
    .filter((contact) => contact.status === "GHOST_VESSEL" || contact.status === "OIL_SLICK")
    .map((contact) => ({ contactId: contact.contactId, sarId: contact.sarId, status: contact.status, region: contact.region, mission: contact.mission, confidence: contact.confidence, distanceKm: Number(haversineKm(lat, lng, contact.lat, contact.lng).toFixed(1)), explanation: contact.explanation }))
    .filter((threat) => threat.distanceKm <= radiusKm)
    .sort((a, b) => a.distanceKm - b.distanceKm);
  const status = nearbyThreats.length ? "COMPLIANCE_HOLD" : "VERIFIED_CLEAN";
  return {
    status, radiusKm, checkedAgainstMission: "ISRO EOS-04 C-Band & ISRO-NASA NISAR SAR", nearbyThreats,
    summary: status === "VERIFIED_CLEAN"
      ? `No flagged exercise observations were found within ${radiusKm} km of the declared harvest coordinates in the reference records.`
      : `Review required: ${nearbyThreats.length} flagged SAR anomaly/anomalies found within ${radiusKm} km of the declared harvest coordinates.`,
    referenceOnly: true,
  };
}
