# Phantom Tide — QA checklist

All checks use the synthetic demo dataset and should be run locally before deployment.

## Build and code quality

- [ ] `npm run typecheck`
- [ ] `npm run lint`
- [ ] `npm run build`
- [ ] Confirm `.env.local` is not part of the Vercel upload or Git commit.

## Operations dashboard

- [ ] `/` loads with the 11 SAR sample returns and 6 AIS beacons.
- [ ] Contact filters and distance/time gates update classifications.
- [ ] Forecast horizon updates projected positions.
- [ ] EOS-04 swath animates, can be disabled, and can be re-enabled.
- [ ] Dossier opens by keyboard and pointer and closes with Escape or close button.
- [ ] X-Ray slider drags and exposes the underlying SAR canvas; labels show cloud percentage and sensor band.
- [ ] AIS blackout changes the selected matched return to a ghost; reset returns to baseline.
- [ ] GPS spoof moves the claimed position while the SAR return stays fixed; a mismatch vector and distance label appear.
- [ ] Guided Demo opens the Konkan oil slick, then shows a spoofed matched vessel.

## ESG verifier

- [ ] `/esg` lists four sample batches.
- [ ] KOC-TUNA-884 and CHN-MACKEREL-512 return `VERIFIED_CLEAN`.
- [ ] MUM-PRAWN-309 and RAT-SARDINE-417 return `COMPLIANCE_HOLD` with nearby anomaly evidence.
- [ ] Valid custom coordinates return an audit; invalid latitude/longitude and radius return HTTP 400.
- [ ] Unknown batch IDs return HTTP 404.
- [ ] Print/export opens a legible certificate view.
- [ ] Demo and non-regulatory disclaimers remain visible before and after printing.

## Regression and responsive checks

- [ ] `/challenge` loads and completes a mission; score/leaderboard fallback still works without Supabase.
- [ ] Dossier generation still works with the deterministic fallback when Gemini credentials are absent.
- [ ] Check dashboard, dossier, and ESG verifier at desktop and narrow mobile widths.
- [ ] Confirm all controls have visible focus, descriptive labels, and usable keyboard interaction.
