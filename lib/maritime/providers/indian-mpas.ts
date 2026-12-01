// Approximate screening reference points, not legal boundary geometries. Verify against the applicable Gazette / authority GIS before compliance use.
export const INDIAN_MPA_REFERENCE = [
  { id: "gulf-of-mannar", name: "Gulf of Mannar Marine National Park", lat: 9.15, lng: 79.10, source: "Tamil Nadu Forest Department; Gazette notification" },
  { id: "mahatma-gandhi", name: "Mahatma Gandhi Marine National Park (Wandoor)", lat: 11.58, lng: 92.60, source: "MoEFCC Protected Areas of India" },
  { id: "gulf-of-kutch", name: "Gulf of Kachchh Marine National Park", lat: 22.42, lng: 69.60, source: "MoEFCC Protected Areas of India" },
  { id: "malvan", name: "Malvan Marine Sanctuary", lat: 16.05, lng: 73.45, source: "MoEFCC Protected Areas of India" },
  { id: "gahirmatha", name: "Gahirmatha Marine Sanctuary", lat: 20.75, lng: 87.05, source: "MoEFCC Protected Areas of India" },
  { id: "sundarbans", name: "Sundarbans Tiger Reserve coastal region", lat: 21.78, lng: 88.70, source: "MoEFCC Protected Areas of India" },
] as const;
