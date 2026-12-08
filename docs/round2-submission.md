# Round 2 — The Build (Submission Reference)

> Reference sheet aligned with the **Round 2 — The Build** submission form. Every item listed below reflects verified, working functionality in `main`.

---

## Completed Features (Running in Product)

- **Fact-Verified Requirement Audit (`POST /api/audit`)**: Separates raw client messages (WhatsApp, email, Slack, Hinglish) into `Confirmed`, `Unclear`, and `Missing` items across 6 scope dimensions and 4 domains (`general`, `web_dev`, `ui_ux`, `content`), keeping unmentioned details explicitly marked `"To be confirmed"`.
- **Deterministic Verbatim Quote Verifier & Auto-Demotion (`src/lib/verifier.ts`)**: Verifies every `confirmed` + `client_quoted` item against exact or normalized `[start, end]` character offsets (`rawText.slice(start, end) === quote`) and automatically demotes any unverified claim to `unclear` (`to_be_confirmed`).
- **Curated 15-Term Vague-Trap Scanner (`src/lib/vagueLexicon.ts`)**: Deterministically catches subjective/unquantified phrases (`modern`, `simple`, `clean`, `quickly`, `ASAP`, `fast`, `soon`, `user-friendly`, `professional`, `etc.`, `similar to`, `nice`, `good-looking`, `lightweight`, `tight`) with delivery risk rationales and clickable highlights.
- **Deterministic Contradiction & Scope-Tension Detector (`src/lib/contradictions.ts` + `ContradictionsBanner.tsx`)**: Flags conflicting dates, tight-budget-vs-complex-scope tensions, rush-timeline-vs-complexity tensions, and cross-message numeric/pricing reversals with dual click-to-highlight quote pills.
- **Interactive `/grill-me` Triage & Provenance Mode (`GrillModeModal.tsx`)**: Steps through `Unclear` and `Missing` gaps sorted `High -> Medium -> Low` risk with keyboard navigation (`Tab`, `Enter`, `Esc`), quick domain options, and explicit `Client-Quoted` vs. `Freelancer-Clarified` vs. `To be confirmed` provenance tracking.
- **Multi-Turn Client Reply Reconciliation (`POST /api/reconcile` + `ReplyReconcileBar.tsx`)**: Appends `Client Reply #N`, verifies resolution quotes strictly against the new reply message index, catches new vague terms and contradictions, unblocks dependent checklist tasks, and recalculates Scope Readiness %.
- **Interactive Split-Pane Bento Studio (`LandingPage.tsx`, `/dashboard`, `SourcePanel.tsx`, `ReadinessMeter.tsx`, `DraftBriefEditor.tsx`, `DeliverablesChecklist.tsx`, `ClientQuestionsPanel.tsx`)**: Click-to-scroll quote highlighting, inline editing, checkable Ready vs. Blocked deliverables, and risk-ranked Email / WhatsApp question formatting.
- **Zero-Server Shareable Client Review Links (`#snapshot=...`) & `.briefready.json` Import/Export (`src/lib/snapshot.ts`, `ExportToolbar.tsx`)**: Generates self-contained URL-fragment review links (usable in incognito with zero server storage) plus portable JSON backups, Markdown/TXT downloads, and ink-friendly Print/PDF view.
- **Multi-Brief Local Workspace Switcher & Undo/Redo (`WorkspaceHistoryDrawer.tsx`, `useBriefState.ts`)**: Saves up to 10 recent client briefs in browser `localStorage` (`briefready_history_v1`) and supports 30-step `Ctrl+Z` / `Ctrl+Shift+Z` studio undo/redo.

---

## Technology & Implementation Details

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript (strict), Tailwind CSS v4, `lucide-react`, Space Grotesk + Plus Jakarta Sans via `next/font/google`.
- **AI & Verification Pipeline:** `@google/genai` (`gemini-3.5-flash-lite` default with automatic fallback to `gemini-3.5-flash` and a 1-retry targeted repair pass for malformed JSON or `>2` unverified quotes), strict `Zod` schema validation (`src/lib/schemas.ts`), followed by deterministic `verifyAuditItems`, `scanVagueTerms`, `detectContradictions`, and `calculateReadiness`.
- **Security & Stateless Privacy:** Zero database or server-side persistence, strict request byte-size caps (`100 KB` audit / `400 KB` reconcile → HTTP `413`), `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, `Content-Security-Policy`, `X-Frame-Options: DENY`, `Strict-Transport-Security`, and sanitized API error messages.
- **QA & Verification:** 11 Vitest suites covering verifier auto-demotion, vague lexicon, contradictions, readiness math, exporters, 7 stress/adversarial cases (`docs/stress-test-cases.json`), snapshot/history round-trips, security headers, and live Gemini API E2E (`demos/run-demo.mjs`).

---

## What Changed Since Round 1 & Why

1. **Gemini Model Update (`gemini-2.5-flash` → `gemini-3.5-flash-lite` + `gemini-3.5-flash` fallback):** Live verification against the Gemini API returned `404 NOT_FOUND` for `gemini-2.5-flash` on the project API key and recommended `gemini-3.5-flash-lite`. We updated the default model and added an automatic fallback to `gemini-3.5-flash` for transient `404`/`503` errors.
2. **Dedicated Landing Page (`/`) + Studio Workspace (`/dashboard`):** Split the initial intake view into a clear `/` landing experience (live preview switcher, 1-click demo cards, and direct message composer) routing seamlessly into the `/dashboard` split-pane Bento Studio.
3. **Added 3 Round 2 Depth Features:** Added deterministic Contradiction & Scope-Tension Detection (`src/lib/contradictions.ts`), Zero-Server `#snapshot=` Shareable Links & `.briefready.json` Import/Export (`src/lib/snapshot.ts`), and Multi-Brief Local History + `Ctrl+Z`/`Ctrl+Shift+Z` Undo/Redo (`WorkspaceHistoryDrawer.tsx`, `useBriefState.ts`).

---

## Known Limitations / What Does Not Work Yet

- **Text-Only Input in Round 2:** Voice notes, screenshots, and PDF uploads are not yet supported in Round 2 (client conversations must be pasted as text or imported as `.briefready.json`).
- **Browser-Local Persistence Only:** Saved briefs and edits live in browser `localStorage` (`briefready_session_v1` / `briefready_history_v1`); clearing browser data or switching devices without exporting `.briefready.json` or copying a `#snapshot=` link does not sync across browsers.
- **Very Long Snapshot Links:** If a multi-turn brief exceeds 120,000 encoded URL-hash characters, `Copy client review link` instructs the user to use `Download .briefready.json` instead.

---

## Three Major Improvements Committed for Round 3

### Improvement 1 — Multimodal Voice Note, Screenshot & PDF Ingestion
Allow freelancers to drop client WhatsApp voice notes (`.mp3`/`.ogg`/`.wav`), Figma/app screenshots, and RFP PDFs directly into the audit composer. Using Gemini multimodal understanding paired with timestamp/page-anchored provenance spans (`audioStartSec..audioEndSec` or `pageNumber + excerpt`), BriefReady will extract confirmed facts, vague claims, and missing specs from mixed-media client threads with the same zero-fabrication guardrails.

### Improvement 2 — Automated Scope-to-Estimate & Diffed Change-Order Generator
Turn confirmed deliverables and complexity signals into transparent milestone effort/cost ranges (marked `Freelancer-Estimated` provenance so estimates are never confused with client quotes). When a follow-up client reply in `/api/reconcile` introduces net-new scope or changes quantities/deadlines relative to the baseline brief, BriefReady will automatically generate a diffed **Change Order Addendum** with impact summary and client-ready approval language.

### Improvement 3 — Live Client Approval Portal & Workspace Integrations
Upgrade shareable `#snapshot=` links into an interactive client approval workflow where clients can directly fill in `"To be confirmed"` items and sign off on scope inside a clean review link, plus 1-click export/sync of locked briefs, checklists, and open questions to **Notion**, **Linear**, and **Slack**.
