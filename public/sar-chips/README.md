# SAR training chips

Add 512 × 512 PNG or WebP images here and list each item in `manifest.json`.
The manifest is a JSON array (comments are not valid JSON); each record uses:

```json
{
  "id": "dataset-chip-id",
  "file": "/sar-chips/dataset-chip-id.webp",
  "category": "DARK_VESSEL",
  "width": 512,
  "height": 512,
  "target": { "x": 256, "y": 212, "radius": 30 },
  "windKnots": 8,
  "note": "Training attribution and scenario note"
}
```

Supported categories are `DARK_VESSEL`, `OIL_SLICK`, `NATURAL_LOOKALIKE`, and
`CLEAR_SECTOR`. Use only imagery with redistribution rights and retain dataset
attribution and label provenance. An empty manifest means the renderer uses
the authored procedural training scenes.
