# Phantom Tide — 90-second demo script

**Setup:** Open the local or deployed demo at `/`. All observations are synthetic; say so before presenting this as evidence.

| Time | On screen | Narration |
|---|---|---|
| 0:00–0:10 | Live operations dashboard | “Ships can disappear from AIS, and monsoon cloud can block optical imagery. Phantom Tide pairs simulated SAR returns with AIS reports to surface mismatches for review.” |
| 0:10–0:22 | Animated EOS-04 swath; contact register | “The scan sweep is a visual demo. The underlying contacts are deterministic sample observations across the Indian EEZ.” |
| 0:22–0:34 | Open a contact dossier; drag the X-Ray slider | “The dossier keeps the evidence beside the contact. Drag the comparison to move between a cloud-obscured optical view and a simulated SAR return.” |
| 0:34–0:50 | Select a matched vessel; trigger blackout, reset, then spoof | “A red-team test removes the selected AIS beacon, then resets. The spoof test displaces the reported position; the SAR hull stays fixed and the map draws the mismatch vector.” |
| 0:50–1:08 | Open Catch Verification; select KOC-TUNA-884 and MUM-PRAWN-309 | “The seafood demo checks a declared catch location against nearby unmatched hull and low-backscatter SAR anomalies. One sample batch clears the check; another is held for review.” |
| 1:08–1:20 | Run a custom coordinate audit; show a nearby anomaly | “A custom coordinate can be audited with a chosen review radius. The endpoint validates the coordinates and radius before returning its findings.” |
| 1:20–1:30 | Open SAR Challenge, then return to dashboard | “The challenge makes the same signal-reading problem interactive. Every record here is synthetic, so these outputs are a prototype workflow, not an operational or regulatory decision.” |

## One-click route

On `/`, **Guided Demo** opens the Konkan slick dossier, then switches to a matched vessel and applies a GPS spoof. The remaining steps can be shown manually.
