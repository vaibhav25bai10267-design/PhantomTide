# Phantom Tide

Phantom Tide is a maritime scene-catalogue and review workspace for India’s Exclusive Economic Zone. It displays Copernicus Sentinel-1 acquisition footprints, Open-Meteo marine and forecast context, and optional Global Fishing Watch SAR vessel-detection reports. Its image-interpretation and catch-record modules are separate authored training exercises.

## Run locally

Requirements: Node.js 20.9 or newer and npm.

1. Run `npm install`.
2. Copy `.env.example` to `.env.local`.
3. Run `npm run dev`.
4. Open `http://localhost:3000`.

Sentinel-1 catalogue metadata and Open-Meteo conditions load without credentials. Add `GFW_API_TOKEN` to enable Global Fishing Watch vessel-detection cells; GFW’s SAR reporting window has a multi-day delay. If the Copernicus Data Space catalogue is unavailable, scene discovery falls back to Microsoft Planetary Computer. The radar page shows each provider’s current connection status.

The landing globe uses NASA’s Blue Marble global composite (January 2004) as a geographic texture. The radar basemap uses Esri’s World Dark Gray tiles and label layer with the India EEZ outline from VLIZ Marine Regions v12 (2023). These are geographic references; the Blue Marble image is not current satellite imagery, and the EEZ boundary is a generalized map reference rather than a navigational chart.

## Optional integrations

- `GFW_API_TOKEN` enables Global Fishing Watch SAR vessel-detection reports.
- `GEMINI_API_KEY` enables a server-side analyst briefing. `GEMINI_MODEL` is optional and defaults to `gemini-3.8-flash`.
- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` enable leaderboard persistence. Apply `supabase/schema.sql` in the Supabase SQL editor first.

Keep `.env.local` private. `.env.example` contains variable names only.

## Routes

- `/` — mission landing page with navigation to the data workspace and training modules.
- `/radar` — Sentinel-1 scene footprints, scene metadata, Open-Meteo conditions, and optional GFW detection cells.
- `/challenge` — five-scene image interpretation exercise, score card, and leaderboard. Scene imagery and answer keys are authored training content.
- `/esg` — catch-coordinate review using bundled reference records. Results are not compliance certification.
- `GET /api/detections` — Sentinel-1 STAC scenes, centroid weather context, source connection state, and GFW results when configured.
- `GET /api/esg`, `GET /api/esg?batchId=<id>`, `POST /api/esg` — reference shipment records and coordinate reviews.
- `POST /api/dossier` — `{ contact }` to generate an analyst briefing and alert burst.
- `GET /api/leaderboard`, `POST /api/leaderboard` — fetch or submit training scores.

Satellite scene footprints describe image coverage; they are not ship detections. Open-Meteo values are model output at scene centroids. GFW vessel detections have a provider reporting delay. The exercise modules do not use provider imagery or operational vessel records. Do not use the catch review as legal, sustainability, or export certification.

## Checks

Run `npm run lint`, `npm run typecheck`, and `npm run build`.

## Project notes

- [QA checklist](docs/QA_CHECKLIST.md)
- [Pitch outline](docs/PITCH_CONTENT.md)
