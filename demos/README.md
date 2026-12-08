# BriefReady — 60-Second Judge & User Demo Guide

## 1. Automated CLI Demo (`npm run demo`)

Start the app locally (`npm run dev` or `npm run build && npm run start`), then run:

```bash
npm run demo
# or against any deployed URL:
node demos/run-demo.mjs https://your-briefready-url.vercel.app
```

The script automatically verifies:
- `GET /`, `GET /dashboard`, and `GET /llms.txt` return HTTP `200` with security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`).
- `POST /api/audit` across all 4 curated scenarios in `demos/demo-scenarios.json`:
  - Verifies every `confirmed` + `client_quoted` item has `verified: true` and exact `rawText.slice(start, end) === quote`.
  - Verifies deterministic contradiction detection on `contradictory-hinglish-web` (`next Friday` vs. `28 June`, `Budget is tight` vs. `e-commerce`).
- `POST /api/reconcile` with a follow-up client reply resolves open gaps with verified quotes from `Client Reply #1`, unblocks checklist items, and increases Scope Readiness %.

---

## 2. Interactive Browser Walkthrough (Incognito-Ready)

1. Open `/dashboard` (or click **Open studio** / a preset deck card from `/`).
2. **Load Contradiction & Hinglish Stress Demo** in the right-hand presets list:
   - Inspect the **Scope Contradictions & Tensions** banner (`next Friday` vs. `28 June`, `Budget is tight` vs. `e-commerce`).
   - Click either quote pill inside the banner to jump and highlight the exact verbatim span inside the locked **Client Messages** panel.
3. **Run Interactive `/grill-me` Mode:**
   - Click **Start Grill Mode**, clarify 1–2 items with **I Know This**, and observe provenance flip to **Freelancer-clarified** and Scope Readiness update live.
   - Press `Ctrl+Z` (outside text inputs) or click **Undo** in the header to test studio undo/redo.
4. **Paste Follow-Up Reply (`POST /api/reconcile`):**
   - Expand **Paste client follow-up reply**, click **Load sample reply**, and click **Reconcile reply**.
   - Verify **Client Reply #1** appends cleanly and dependent checklist items unblock.
5. **Zero-Server Shareable Client Review Link (Test in Incognito):**
   - Open **Export brief → Copy client review link** (or **Download `.briefready.json`**).
   - Open the copied `#snapshot=...` URL in a fresh **Incognito / Private** window: the full brief renders from the URL fragment alone with zero server storage, plus a **Clone into my editable studio** button.
6. **Multi-Brief Local Workspace Switcher:**
   - Click **Briefs (N)** in the studio header to switch between saved local briefs or import a `.briefready.json` backup.
