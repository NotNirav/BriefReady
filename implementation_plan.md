# BriefReady — 3-Pipeline Parallel Engineering & Implementation Plan

## Goal Description

Build **BriefReady**, a stateless Next.js 15 (App Router) + TypeScript + Tailwind CSS web application powered by the Google Gemini API and a deterministic anti-hallucination verification layer. BriefReady converts messy, informal client messages (WhatsApp, email, Slack) into fact-verified, editable project briefs—**never inventing missing details** (`"To be confirmed"`), enforcing verbatim quote verification in deterministic TypeScript, and delivering all 4 workflow stages plus the 3 named Round 2/3 improvements:

1. **Interactive `/grill-me` Triage & Provenance Mode** (`Client-Quoted` vs. `Freelancer-Clarified` vs. `To be confirmed`)
2. **Multi-Turn Client Reply Reconciliation** (paste-back loop resolving `"To be confirmed"` gaps with new verified quotes)
3. **Interactive Quote Highlighting & Deterministic Scope-Readiness Score** (click-to-scroll `[start, end]` highlights + `Low/Medium/High Risk` score + domain templates)

This plan structures the entire build into **Phase 0 (Shared Contract Scaffold on `main`)** followed by **3 completely independent parallel pipelines** on separate Git branches so all three teammates can work simultaneously with near-zero merge conflicts, culminating in a clean 3-step merge sequence.

---

## Git Branching Strategy: Multiple Feature Branches (Recommended)

> [!IMPORTANT]
> **Decision Confirmed:** Use **multiple feature branches branched off a shared Phase 0 scaffold on `main`**, NOT a single branch.

### Why Multiple Branches Beat a Single Branch Here
- **Zero stepping on toes:** Each teammate commits freely at their own pace without `git pull --rebase` collisions or broken half-finished builds blocking the other two.
- **Locked Contracts First:** Phase 0 commits `package.json`, `tsconfig.json`, Tailwind theme tokens, `src/lib/schemas.ts`, API request/response contracts, and deterministic mock API handlers to `main` *before* anyone branches.
- **Strict File Ownership:** Every file edited during Phases 1–3 belongs to **exactly one branch**, making the final merge almost entirely fast-forward / conflict-free.

```mermaid
flowchart LR
    M0["main: Phase 0 Scaffold + Schemas + Mock APIs"] --> B1["feat/backend-ai (Nirav)"]
    M0 --> B2["feat/frontend-ui (Khushi)"]
    M0 --> B3["feat/qa-content (Sanika)"]

    B3 -->|"Merge #1 (Pure TS + Tests + Docs)"| M1["main: + Data/Exporters/Tests"]
    B1 -->|"Merge #2 (Real Gemini + Verifier)"| M2["main: + Live Backend"]
    B2 -->|"Merge #3 (Full Split-Pane UI)"| M3["main: Final Integrated BriefReady"]
```

---

## Strict File Ownership Matrix (Zero-Overlap Partition)

After Phase 0 is committed to `main`, each pipeline ONLY modifies its assigned files:

| File / Directory | Owner Pipeline | Branch | Purpose |
| :--- | :--- | :--- | :--- |
| `package.json`, `tsconfig.json`, `next.config.*`, `vitest.config.ts`, `src/lib/schemas.ts`, `src/lib/apiContracts.ts`, `src/app/globals.css`, `src/app/layout.tsx`, `.env.example` | **Locked in Phase 0** | `main` | Shared contracts, dependencies, Cream/Charcoal/White theme tokens |
| `src/lib/verifier.ts` | **Pipeline 1 (Backend)** | `feat/backend-ai` | Deterministic substring/offset verifier & auto-demotion guardrail |
| `src/lib/vagueLexicon.ts` | **Pipeline 1 (Backend)** | `feat/backend-ai` | Curated vague-term scanner + risk explanations |
| `src/lib/readiness.ts` | **Pipeline 1 (Backend)** | `feat/backend-ai` | Deterministic Scope-Readiness % & Risk Tier calculator |
| `src/lib/geminiClient.ts` | **Pipeline 1 (Backend)** | `feat/backend-ai` | Gemini API wrapper (`responseSchema`, system prompt, repair pass) |
| `src/lib/mockResponses.ts` | **Pipeline 1 (Backend)** | `feat/backend-ai` | Deterministic mock fallback when `USE_MOCK_AI=true` or no API key |
| `src/app/api/audit/route.ts` | **Pipeline 1 (Backend)** | `feat/backend-ai` | `POST /api/audit` stateless extraction + verification endpoint |
| `src/app/api/reconcile/route.ts` | **Pipeline 1 (Backend)** | `feat/backend-ai` | `POST /api/reconcile` multi-turn reply reconciliation endpoint |
| `src/app/page.tsx` | **Pipeline 2 (Frontend)** | `feat/frontend-ui` | Main workspace, `localStorage` persistence, state orchestration |
| `src/hooks/useBriefState.ts` | **Pipeline 2 (Frontend)** | `feat/frontend-ui` | State reducer, inline edits, Grill Mode actions, Clear Session |
| `src/components/SourcePanel.tsx` | **Pipeline 2 (Frontend)** | `feat/frontend-ui` | Locked client messages + click-to-scroll `[start, end]` highlighter |
| `src/components/AuditList.tsx` | **Pipeline 2 (Frontend)** | `feat/frontend-ui` | 3-tier Confirmed/Unclear/Missing cards + provenance badges |
| `src/components/GrillModeModal.tsx` | **Pipeline 2 (Frontend)** | `feat/frontend-ui` | 1-by-1 interactive triage modal (`Tab`/`Enter`/`Esc` keyboard UX) |
| `src/components/DraftBriefEditor.tsx` | **Pipeline 2 (Frontend)** | `feat/frontend-ui` | Fact-only editable brief with `"To be confirmed"` markers |
| `src/components/DeliverablesChecklist.tsx` | **Pipeline 2 (Frontend)** | `feat/frontend-ui` | Ready vs. Blocked checkable deliverables list |
| `src/components/ClientQuestionsPanel.tsx` | **Pipeline 2 (Frontend)** | `feat/frontend-ui` | Risk-ranked questions with Email / WhatsApp formatting toggle |
| `src/components/ReadinessMeter.tsx` | **Pipeline 2 (Frontend)** | `feat/frontend-ui` | Transparent Scope-Readiness % and Low/Medium/High Risk gauge |
| `src/components/ReplyReconcileBar.tsx` | **Pipeline 2 (Frontend)** | `feat/frontend-ui` | Paste follow-up client reply UI + diff feedback |
| `src/components/ExportToolbar.tsx` | **Pipeline 2 (Frontend)** | `feat/frontend-ui` | 1-click Copy, Markdown/TXT download, Print-to-PDF |
| `src/lib/samplePresets.ts` | **Pipeline 3 (QA/Content)** | `feat/qa-content` | 3 realistic pre-loaded presets + follow-up sample replies |
| `src/lib/domainTemplates.ts` | **Pipeline 3 (QA/Content)** | `feat/qa-content` | Expected missing-decision checklists for General, Web Dev, UI/UX, Content |
| `src/lib/exporters.ts` | **Pipeline 3 (QA/Content)** | `feat/qa-content` | Pure formatters for Email, WhatsApp/Slack, Markdown, Plain Text |
| `tests/**/*.test.ts` | **Pipeline 3 (QA/Content)** | `feat/qa-content` | Vitest unit tests, hallucination stress tests, exporter tests |
| `docs/usability-testing.md`, `docs/stress-test-cases.json`, `README.md` | **Pipeline 3 (QA/Content)** | `feat/qa-content` | Stress-test corpus, usability log template, setup & AI disclosure |

> [!TIP]
> **Golden Rule for Zero Conflicts:** If anyone needs a new npm package or a change to `src/lib/schemas.ts`, agree on it first and apply it on `main` (or flag it for final merge) rather than silently editing `package.json` or `schemas.ts` on a feature branch.

---

## Phase 0 — Shared Foundation Scaffold (Executed on `main` First)

Before the 3 branches are cut, we scaffold the complete runnable skeleton on `main` so all imports compile from Minute 1:

### Proposed Phase 0 Files
- **[NEW] Next.js 15 + TypeScript + Tailwind CSS project** in `BriefReady/` (`@google/genai`, `zod`, `lucide-react`, `vitest`)
- **[NEW] `src/lib/schemas.ts`**: Exact Zod schemas and TypeScript types (`RequirementCategorySchema`, `RequirementStatusSchema`, `ProvenanceSchema`, `RiskLevelSchema`, `QuoteSpanSchema`, `AuditItemSchema`, `ChecklistItemSchema`, `BriefStateSchema`, plus `AuditRequestSchema` and `ReconcileRequestSchema`).
- **[NEW] `src/app/globals.css` & `src/app/layout.tsx`**: Cream (`#F6F2EA`), Sand (`#EEE8DD`), White (`#FFFFFF`), Warm Border (`#DFD8CC`), Charcoal (`#22211F` / `#524F4A`), Bronze (`#B36A42`), and accessible status badge tokens + `@media print` stylesheet.
- **[NEW] Typed Stubs for Cross-Pipeline Imports**:
  - `src/lib/samplePresets.ts` (minimal typed stub with the 3 presets so Frontend can render presets immediately)
  - `src/lib/domainTemplates.ts` (minimal typed stub returning domain checklists so Backend can import immediately)
  - `src/lib/exporters.ts` (minimal typed stub exporting `formatEmailQuestions`, `formatWhatsAppQuestions`, `formatMarkdownBrief`, `formatPlainTextBrief`)
  - `src/lib/mockResponses.ts` + mock-capable `src/app/api/audit/route.ts` & `src/app/api/reconcile/route.ts` (automatically returns realistic, schema-valid `BriefState` JSON when `USE_MOCK_AI=true` or `GEMINI_API_KEY` is missing)
- **[NEW] `vitest.config.ts` & `tests/smoke.test.ts`**: Confirms Vitest runs cleanly out of the box.
- **[NEW] `.env.example`**: Documents `GEMINI_API_KEY` and `USE_MOCK_AI=false`.
- **Git Branch Creation**: Commit Phase 0 to `main`, then create `feat/backend-ai`, `feat/frontend-ui`, and `feat/qa-content`.

---

## The Three Parallel Pipelines (3 Steps Each)

### Pipeline 1: Backend & AI Engine — Nirav Neve (`feat/backend-ai`)

**Goal:** Build the deterministic zero-hallucination verification engine, vague-term scanner, readiness calculator, and stateless Gemini-powered API routes.

#### Step 1 — Deterministic Guardrails & Core Audit API (MVP)
1. **`src/lib/verifier.ts`**:
   - Implement `findVerifiedSpan(rawText: string, quote: string)`:
     - Exact substring match first.
     - Fallback normalized match (smart quotes `“”‘’` → straight quotes, collapsed whitespace, case-insensitive fallback) that maps back to exact original `[start, end]` character offsets in `rawText`.
   - Implement `verifyAuditItems(messages, rawItems)`:
     - Checks every `confirmed` and `unclear` item's `quoteSpan`.
     - **Auto-Demotion Guardrail:** If a `confirmed` item has no verified verbatim substring in `messages[messageIndex].rawText`, automatically demote `status` to `"unclear"`, set `quoteSpan.verified = false` (or `null`), and append a warning in `riskRationale` so no hallucinated claim ever renders as `Confirmed (Client-Quoted)`.
2. **`src/lib/vagueLexicon.ts`**:
   - Curated dictionary of subjective/unquantified trap words (`"modern"`, `"simple"`, `"clean"`, `"quickly"`, `"ASAP"`, `"fast"`, `"soon"`, `"user-friendly"`, `"professional"`, `"etc."`, `"similar to"`, `"nice"`, `"good-looking"`, `"lightweight"`, `"tight"`).
   - `scanVagueTerms(rawText, messageIndex, existingItems)` returns guaranteed `Unclear` items with exact `[start, end]` offsets, delivery risk explanations, and suggested clarifying questions—merging without duplicating terms Gemini already caught.
3. **`src/lib/geminiClient.ts` & `src/app/api/audit/route.ts`**:
   - Validate request body with `AuditRequestSchema` (`rawText`, `domain`).
   - If `USE_MOCK_AI === "true"` or `!process.env.GEMINI_API_KEY`, return deterministic mock response from `mockResponses.ts`.
   - Otherwise call `@google/genai` (`gemini-2.5-flash`) with strict JSON `responseSchema`, domain-specific missing-decision hints from `domainTemplates.ts`, and a strict zero-hallucination system prompt.
   - Run Zod validation → `verifyAuditItems` → `scanVagueTerms` → `calculateReadiness` → return `BriefState` JSON. Zero logging of client text.

#### Step 2 — Multi-Turn Reply Reconciliation & Readiness Engine (Improvements #2 & #3)
1. **`src/lib/readiness.ts`**:
   - Deterministic `calculateReadiness(auditItems)` ignoring `dismissed: true` items:
     - Computes `confirmedCount`, `unclearCount`, `missingCount`, `percentage` (weighted: confirmed = 1.0, unclear = 0.25, missing = 0), and `riskTier` (`>= 75%` and 0 high-risk gaps → `low`, `45%–74%` → `medium`, `< 45%` or `>= 3` high-risk gaps → `high`).
2. **`src/app/api/reconcile/route.ts`**:
   - Accepts `{ currentState: BriefState, replyText: string }`.
   - Appends `replyText` as `messages[nextIndex]` (`"Client Reply #N"`).
   - Prompts Gemini to ONLY resolve existing `unclear`/`missing` items that `replyText` explicitly answers (citing verbatim quotes from `replyText`) and flag any *new* requirements or vague terms.
   - Runs `verifyAuditItems` against the new message index (preventing hallucinated resolutions) and runs `scanVagueTerms` on `replyText` to catch newly introduced vague words.
   - Updates `briefSummary` (preserving `"To be confirmed"` for still-unresolved gaps), updates `checklist` (`blocked: false` for newly unblocked tasks), recomputes `readinessScore`, and returns `{ updatedState, reconciliationSummary }`.

#### Step 3 — Error Handling, Repair Pass & Edge-Case Hardening
1. Add 1-retry targeted repair pass in `geminiClient.ts` if Gemini returns invalid JSON or >2 unverified quotes.
2. Handle edge cases cleanly with structured HTTP 400/422/503 responses: empty/whitespace input, excessively long messages (>20k chars), non-English/Hinglish text, contradictory dates.
3. Verify zero server-side persistence or console logging of `rawText`.

---

### Pipeline 2: Frontend & Interactive Workspace — Khushi Kolhe (`feat/frontend-ui`)

**Goal:** Build the warm editorial Cream/Charcoal/White split-pane workspace, all 4 stages, full inline editing, and the interactive UI for all 3 improvements—running smoothly against Phase 0's mock APIs while Backend is built in parallel.

#### Step 1 — Split-Pane Core Workspace & Inline Editing (MVP)
1. **`src/hooks/useBriefState.ts`**:
   - Manages `BriefState | null`, active `highlightedSpan`, `isLoading`, `error`, and automatic `localStorage` save/restore (`briefready_session_v1`) + **Clear Session** action.
   - Exposes clean mutation helpers: `updateAuditItem`, `updateBriefSection`, `toggleChecklistItem`, `addChecklistItem`, `deleteChecklistItem`, `resolveViaGrillMode`, `dismissAuditItem`.
2. **`src/app/page.tsx`**:
   - **Stage 1 Empty/Ingest View:** Clean editorial paste area, **Project Domain Selector** (`General`, `Web Development`, `UI/UX Design`, `Content & Copywriting`), and **3 One-Click Sample Preset cards** (imported from `samplePresets.ts`).
   - **Active Split-Pane Workspace:** Responsive 2-column layout (locked `SourcePanel` on left ~38%, tabbed/stacked workspace on right ~62%: *Audit*, *Draft Brief*, *Checklist*, *Client Questions*).
3. **Core MVP Components:**
   - `SourcePanel.tsx`: Displays pinned original message(s) with timestamps and labels (`Initial Request`, `Client Reply #1`).
   - `AuditList.tsx`: Grouped/filterable 3-tier list (`Confirmed`, `Unclear`, `Missing`) with icon+text badges (never color-only), risk rationale, verbatim quote preview, and inline edit controls.
   - `DraftBriefEditor.tsx`: Structured 6-section brief with highlighted `"To be confirmed"` badges and click-to-edit textareas.
   - `DeliverablesChecklist.tsx`: Separates **Ready to Start** vs. **Blocked Pending Client Answer** rows; supports check/uncheck, inline edit, add custom task, delete.
   - `ClientQuestionsPanel.tsx`: Risk-ranked (`High` → `Medium` → `Low`) editable questions with **Email** vs. **WhatsApp/Slack** format toggle (calling `exporters.ts`).
   - `ExportToolbar.tsx`: 1-click Copy Questions, Copy/Download Markdown, Download Plain Text, and Print-to-PDF (`window.print()`).

#### Step 2 — The Three Named Improvements UI
1. **Improvement #1 — `GrillModeModal.tsx`**:
   - Launches from a prominent **"Start Grill Mode (N gaps)"** CTA button.
   - Steps through `Unclear` and `Missing` items one at a time, sorted High → Medium → Low risk.
   - Displays quoted vague phrase (if `Unclear`), delivery risk explanation, clickable `quickOptions` chips + free-text answer box, and 3 explicit actions:
     - `I Know This (Clarify Now)` → sets `status: "confirmed"`, `provenance: "freelancer_clarified"`, updates Draft Brief & Readiness Score.
     - `Ask Client (Queue Question)` → keeps `"To be confirmed"`, confirms question in `ClientQuestionsPanel`.
     - `Not Applicable (Dismiss)` → sets `dismissed: true`, recalculates Readiness Score.
   - Full keyboard support (`Tab`, `Enter`, `Esc`) and progress bar (`Question 2 of 7`).
   - Add visual Provenance Badges (`Client-Quoted`, `Freelancer-Clarified`, `To be confirmed`) across `AuditList.tsx` and `DraftBriefEditor.tsx`.
2. **Improvement #2 — `ReplyReconcileBar.tsx`**:
   - Collapsible bar in the Source Panel / header: *"Paste Client Follow-Up Reply"*.
   - Calls `POST /api/reconcile`, appends Message #2 to `SourcePanel`, and displays a clear summary banner (e.g., *"3 gaps resolved with verified quotes • 1 new vague term flagged"*).
3. **Improvement #3 — Interactive Quote Highlighting & `ReadinessMeter.tsx`**:
   - Clicking/hovering any `Confirmed` or `Unclear` card sets `highlightedSpan`; `SourcePanel.tsx` splits the message text at `[start, end]`, wraps the span in `<mark>` with bronze focus ring (`#B36A42`), and smoothly scrolls it into view.
   - `ReadinessMeter.tsx`: Compact header card showing Scope-Readiness `%`, `Low / Medium / High Risk` pill, and breakdown counts (`Confirmed / Unclear / Missing`) that update live after Grill Mode or Reply Reconciliation.

#### Step 3 — Accessibility, Responsive Polish & Print-to-PDF
1. Verify WCAG AA contrast on Cream/Charcoal tokens, keyboard focus rings, ARIA labels, and icon+text status badges.
2. Polish `@media print` layout so Print-to-PDF outputs a clean, ink-friendly client-ready brief without modal chrome or toolbars.
3. Add clear loading skeletons and graceful error banners for API failures.

---

### Pipeline 3: Content Modules, Automated QA & Documentation — Sanika Shinde (`feat/qa-content`)

**Goal:** Own the domain intelligence data modules, pure export formatters, automated Vitest hallucination & unit test suite, stress-test corpus, and Round 2/3 documentation.

#### Step 1 — Presets, Domain Templates & Export Formatters (MVP)
1. **`src/lib/samplePresets.ts`**:
   - Polish the 3 realistic sample presets from `prompt.md` (Ultra-Vague WhatsApp Web Dev, Partial SaaS UI/UX Redesign Email, Messy Coffee Subscription Landing Page Chat), plus matching realistic **Client Follow-Up Reply** samples for instant demo of Improvement #2.
2. **`src/lib/domainTemplates.ts`**:
   - Define structured expected-decision checklists for all 4 domains (`general`, `web_dev`, `ui_ux`, `content`) mapped to the 6 core dimensions (`deliverables`, `features`, `constraints`, `timeline`, `responsibilities`, `definition_of_done`), including tailored `quickOptions` for Grill Mode.
3. **`src/lib/exporters.ts`**:
   - Pure, unit-tested formatters:
     - `formatEmailQuestions(state)` (polite greeting, numbered risk-grouped questions, sign-off)
     - `formatWhatsAppQuestions(state)` (short, punchy bulleted chat message)
     - `formatMarkdownBrief(state)` (full Markdown brief with provenance tags, `"To be confirmed"` markers, checklist, and open questions)
     - `formatPlainTextBrief(state)` (clean plaintext version)

#### Step 2 — Automated Unit & Hallucination Stress-Test Suite (Vitest)
1. **`tests/verifier.test.ts`**:
   - Tests exact substring match, smart-quote/whitespace normalization, multi-message `messageIndex` verification, and **critical auto-demotion test** (ensuring an LLM-hallucinated quote is NEVER allowed to remain `confirmed` + `client_quoted`).
2. **`tests/vagueLexicon.test.ts`**:
   - Tests 100% catch rate on trap words (`modern`, `quickly`, `ASAP`, `simple`, `user-friendly`, `etc.`), accurate `[start, end]` offsets, and deduplication against existing items.
3. **`tests/readiness.test.ts` & `tests/exporters.test.ts`**:
   - Tests Readiness % / Risk Tier boundaries, dismissed-item exclusion, and Markdown/Email/WhatsApp output formatting (including verifying `"To be confirmed"` appears for unresolved items).
4. **`docs/stress-test-cases.json`**:
   - 6+ messy real-world test inputs: typos, Hinglish/slang, contradictory deadlines, ultra-short 5-word request, massive rambling email, and adversarial prompt-injection-style client text.

#### Step 3 — Privacy Audit, Usability Testing & Round 2/3 Documentation
1. **`README.md`**:
   - Architecture overview (Hybrid Deterministic + Gemini pipeline diagram), local setup instructions (`npm install`, `.env.local`, `USE_MOCK_AI=true` vs. live Gemini), Vercel deployment guide, privacy/zero-storage verification, and complete **AI Disclosure** (Gemini model, libraries, dev tools).
2. **`docs/usability-testing.md`**:
   - Structured usability test script for 3–5 target users (freelancers/students), scoring rubric, bug/feedback log, and before/after improvement log for Round 2 & Round 3 judging evidence.

---

## Final Integration & Merge Protocol

When all three pipelines finish (or at the end of Step 1 MVP and again at Step 3):

1. **Merge #1: `feat/qa-content` → `main`**
   - Pure TypeScript modules (`samplePresets.ts`, `domainTemplates.ts`, `exporters.ts`), tests, and docs. Zero conflicts expected.
2. **Merge #2: `feat/backend-ai` → `main`**
   - Replaces Phase 0 mock stubs in `api/audit/route.ts` and `api/reconcile/route.ts` with real Gemini + deterministic verifier logic, wired to `domainTemplates.ts` from Merge #1.
   - Run `npm test` immediately to verify `verifier.test.ts`, `vagueLexicon.test.ts`, and `readiness.test.ts` all pass!
3. **Merge #3: `feat/frontend-ui` → `main`**
   - Brings in `page.tsx`, `useBriefState.ts`, and all 9 components, wired to `samplePresets.ts`, `exporters.ts`, and the live API routes.
4. **End-to-End Verification & Deployment**
   - Run full build + test suite + live Gemini smoke test across all 3 presets + reply reconciliation + Vercel deploy check.

---

## Verification Plan

### Automated Tests (Vitest)
```powershell
npm test
```
- `tests/smoke.test.ts` (Phase 0) — validates Zod schemas and mock API contract integrity.
- `tests/verifier.test.ts` — validates exact match, punctuation normalization, and hallucination auto-demotion.
- `tests/vagueLexicon.test.ts` — validates 100% trap-word detection and offset accuracy.
- `tests/readiness.test.ts` — validates deterministic Readiness % and Risk Tier transitions.
- `tests/exporters.test.ts` — validates Email, WhatsApp, Markdown, and Plain Text outputs.

### Production Build Check
```powershell
npm run build
```
- Confirms zero TypeScript errors, zero ESLint/Next.js build errors, and Vercel deployment readiness.

### Manual End-to-End Verification
1. **Mock Mode Check (`USE_MOCK_AI=true`):** Load all 3 sample presets → confirm Split-Pane renders, Quote Highlighting scrolls and marks exact text, Grill Mode updates provenance badges & Readiness Score, Reply Reconciliation appends Message #2, and all 4 export options work.
2. **Live Gemini Mode (`GEMINI_API_KEY` set):** Run all 3 presets + 2 messy stress-test inputs from `docs/stress-test-cases.json` → verify every `Confirmed` badge has an exact highlighted quote in the Source Panel and zero invented details appear in the Draft Brief.
3. **Privacy Check:** Confirm network requests only hit `/api/audit` and `/api/reconcile`, reload page to confirm `localStorage` recovery, click **Clear Session** to confirm clean wipe.

---

## Next Step Upon Approval

Once you approve this plan, I will immediately execute **Phase 0 on `main`**:
1. Scaffold the Next.js 15 + TypeScript + Tailwind + Vitest project in `BriefReady/`.
2. Write `src/lib/schemas.ts`, theme tokens (`globals.css`, `layout.tsx`), typed stubs (`samplePresets.ts`, `domainTemplates.ts`, `exporters.ts`), and mock-capable `/api/audit` + `/api/reconcile` routes.
3. Run `npm test` and `npm run build` to verify Phase 0 is 100% green.
4. Commit Phase 0 to `main` and create the 3 ready-to-use branches: `feat/backend-ai`, `feat/frontend-ui`, and `feat/qa-content`.
