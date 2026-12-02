# Phantom Tide

Phantom Tide is a maritime scene catalogue and review workspace focused on India’s Exclusive Economic Zone (EEZ). It brings satellite acquisition coverage, marine-weather context, and optional provider-reported vessel and slick observations into one analyst-oriented interface. Catch-coordinate screening and SAR interpretation are presented as review and training workflows, not as compliance certification.

## Live deployment

Visit the production site: [https://phantom-tide.vercel.app](https://phantom-tide.vercel.app)

## Interface

The interface uses a deep-ocean navy and space palette with mint/teal and marine-blue accents. Angular grid lines, high-contrast typography, and compact telemetry labels carry through the landing page and the `/radar`, `/esg`, and `/challenge` workspaces. Amber and rose remain available for operational map layers and review states.

The landing page includes a locally rendered Earth backdrop, workspace navigation, live provider metadata, an interactive four-step workflow explainer, and a coordinate shortcut into catch review. The shared navigation menu links to surveillance, verification, training, and data-source information.

## Data and capabilities

- Copernicus Data Space Sentinel-1 STAC scene metadata and acquisition footprints, with a Microsoft Planetary Computer fallback.
- Open-Meteo marine and forecast context for scene centroids and coordinate reviews.
- Optional Global Fishing Watch SAR vessel-detection reports and AISStream vessel positions.
- SkyTruth Cerulean oil-slick observations where the upstream service is available.
- A Leaflet-based radar and catch-review map with provider state and source attribution.
- SAR interpretation training scenarios, scoring, and an optional Supabase-backed leaderboard.
- Optional Gemini-generated analyst briefings.

## Routes

| Path | Purpose |
| --- | --- |
| `/` | Product landing page, capability overview, and “How It Works” workflow. |
| `/radar` | Sentinel-1 acquisition footprints, scene metadata, weather context, and available provider observations. |
| `/esg` | Coordinate-based spatial review with provider status, weather context, and reference locations. The page also accepts `lat` and `lng` query parameters for a quick coordinate audit. |
| `/challenge` | SAR image-interpretation training with authored scenarios, scoring, and leaderboard. |
| `GET /api/detections` | Scene catalogue, weather context, provider availability, and configured provider observations. |
| `GET /api/esg`, `POST /api/esg` | Corridor presets and coordinate reviews. |
| `POST /api/dossier` | Generates an analyst briefing for a submitted contact. |
| `GET /api/leaderboard`, `POST /api/leaderboard` | Reads or submits challenge scores. |

## Run locally

Requirements: Node.js 20.9 or newer and npm.

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env.local` (PowerShell: `Copy-Item .env.example .env.local`; macOS/Linux: `cp .env.example .env.local`).
3. Start the development server: `npm run dev`
4. Open [http://localhost:3000](http://localhost:3000).

Sentinel-1 catalogue metadata and Open-Meteo context do not require credentials. Provider state is reported in the application when optional integrations are not configured or unavailable.

## Optional environment variables

| Variable | Purpose |
| --- | --- |
| `GFW_API_TOKEN` | Enables Global Fishing Watch SAR vessel-detection reports. The upstream reporting window has a multi-day delay. |
| `AISSTREAM_API_KEY` | Enables short-window AISStream vessel-position collection. |
| `GEMINI_API_KEY` | Enables server-side analyst briefings. |
| `GEMINI_MODEL` | Optional Gemini model override; the application defaults to `gemini-3.8-flash`. |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL for leaderboard persistence. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anonymous key for leaderboard persistence. |

For Supabase leaderboard persistence, apply [`supabase/schema.sql`](supabase/schema.sql) first. Keep `.env.local` private; `.env.example` contains variable names without credentials.

## Deploy to Vercel

Link this checkout to the Vercel project with `npx vercel` if it is not linked already. Deploy the current working tree to production with:

```bash
npx vercel --prod
```

Add any required optional provider keys in the Vercel project’s environment settings, then redeploy. Vercel deployment logs and status are available from the project dashboard.

## Data interpretation and limits

- Sentinel-1 footprints describe satellite image coverage; they do not identify ships.
- The landing globe uses NASA’s Blue Marble global composite (January 2004) as a geographic texture, not as current satellite imagery.
- Open-Meteo values are model output at scene centroids or submitted coordinates.
- Global Fishing Watch SAR reports have a multi-day reporting delay. AISStream and GFW availability depends on configuration and upstream service status.
- The India EEZ outline is a generalized reference from VLIZ Marine Regions v12 (2023), not a navigational chart or legal boundary determination.
- SAR challenge imagery and answer keys are authored training content, separate from operational provider feeds.
- Coordinate review is a screening aid, not legal, sustainability, export, or catch certification.

## Checks

```bash
npm run typecheck
npm run build
npm run lint
```

## Project notes

- [QA checklist](docs/QA_CHECKLIST.md)
- [Pitch outline](docs/PITCH_CONTENT.md)
