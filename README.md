# BriefReady

**BriefReady** is a stateless Next.js 15 (App Router) + TypeScript + Tailwind CSS v4 application powered by the Google Gemini API and a deterministic anti-hallucination verification engine. It turns messy, informal client messages (WhatsApp, email, Slack, Hinglish) into fact-verified, editable project briefs—**never inventing missing details** (`"To be confirmed"`), enforcing verbatim quote verification in deterministic TypeScript, and surfacing contradictions and delivery risks before kickoff.

For AI coding agents and documentation crawlers, see [`llms.txt`](llms.txt) (also served at `/llms.txt`).

---

## Key Capabilities

1. **Fact-Verified Requirement Audit (`POST /api/audit`)**
   - Separates client input into **Confirmed** (`client_quoted`), **Unclear**, and **Missing** (`to_be_confirmed`) items across 6 core dimensions (`deliverables`, `features`, `constraints`, `timeline`, `responsibilities`, `definition_of_done`) and 4 project domains (`general`, `web_dev`, `ui_ux`, `content`).
   - Enforces a deterministic **Auto-Demotion Guardrail** (`src/lib/verifier.ts`): any `confirmed` item whose quote cannot be verified verbatim in the client's message is automatically demoted to `unclear` (`to_be_confirmed`, `quoteSpan: null`).
   - Scans for 15 curated subjective/unquantified trap words (`src/lib/vagueLexicon.ts`) with exact `[start, end]` character offsets.
2. **Deterministic Contradiction & Scope-Tension Detector (`src/lib/contradictions.ts`)**
   - Automatically detects conflicting calendar deadlines (same-message or across replies), tight-budget-vs-complex-scope tensions, rush-urgency-vs-complexity tensions, and cross-message numeric/pricing reversals.
   - Surfaces dual click-to-highlight quote pills in `ContradictionsBanner` to jump directly to both conflicting phrases inside the locked source thread.
3. **Interactive `/grill-me` Triage & Provenance Mode (`GrillModeModal.tsx`)**
   - Steps through `Unclear` and `Missing` gaps sorted `High → Medium → Low` risk with full keyboard navigation (`Tab`, `Enter`, `Esc`), quick domain options, and explicit `Client-Quoted` vs. `Freelancer-Clarified` vs. `To be confirmed` provenance tracking.
4. **Multi-Turn Client Reply Reconciliation (`POST /api/reconcile`)**
   - Appends follow-up client replies (`Client Reply #N`), verifies resolution quotes strictly against the new reply message index, flags newly introduced vague terms and cross-message contradictions, unblocks dependent checklist tasks, and recalculates Scope Readiness.
5. **Zero-Server Shareable Client Review Links & `.briefready.json` Snapshots (`src/lib/snapshot.ts`)**
   - Exports self-contained `#snapshot=...` URL-fragment review links (decoded purely in the browser, works in incognito with zero server storage) alongside `.briefready.json` backup export/import, Email/WhatsApp questions, Markdown, Plain Text, and Print/PDF.
6. **Multi-Brief Local Workspace Switcher & Studio Undo/Redo (`WorkspaceHistoryDrawer.tsx`, `useBriefState.ts`)**
   - Persists up to 10 recent client briefs in browser `localStorage` (`briefready_history_v1`) with instant switching and 30-step `Ctrl+Z` / `Ctrl+Shift+Z` studio undo/redo.

---

## Hybrid Architecture (Gemini + Deterministic Guardrails)

```mermaid
flowchart LR
    U["Client Message + Domain"] --> API["POST /api/audit (Zod + 100 KB Cap)"]
    API -->|"USE_MOCK_AI=true or no key"| MOCK["mockResponses.ts"]
    API -->|"Live mode"| GEM["geminiClient.ts (gemini-3.5-flash-lite + 1-retry repair)"]
    GEM --> ZOD["Strict Zod Validation"]
    ZOD --> VER["verifier.ts (Exact/Normalized Offsets + Auto-Demotion)"]
    MOCK --> VER
    VER --> LEX["vagueLexicon.ts (15 Curated Trap Terms)"]
    LEX --> CON["contradictions.ts (Dates, Budget/Urgency Tension, Reversals)"]
    CON --> RDY["readiness.ts (Weighted % + Risk Tier)"]
    RDY --> OUT["Stateless BriefState JSON (Cache-Control: no-store)"]
```

---

## Repository Structure

```text
BriefReady/
├── demos/                      # Judge walkthrough & automated CLI demo runner
│   ├── README.md
│   ├── demo-scenarios.json
│   └── run-demo.mjs
├── docs/                       # Architecture plan, Round 2 submission, QA & usability docs
│   ├── implementation-plan.md
│   ├── round2-submission.md
│   ├── stress-test-cases.json
│   └── usability-testing.md
├── public/
│   └── llms.txt                # Served at /llms.txt
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── audit/route.ts      # POST /api/audit (stateless, byte-capped)
│   │   │   └── reconcile/route.ts  # POST /api/reconcile (stateless, byte-capped)
│   │   ├── dashboard/page.tsx      # Split-pane Bento Studio workspace
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx                # Landing page & intake entry
│   ├── components/                 # 12 modular UI components + Contradictions & History Drawer
│   ├── hooks/
│   │   └── useBriefState.ts        # Session, local history, undo/redo, snapshot cloning
│   └── lib/                        # Pure TypeScript verification, Gemini, snapshots & exporters
├── tests/                          # 11 Vitest unit, security, stress-corpus & E2E suites
├── eslint.config.mjs
├── llms.txt
├── next.config.ts                  # CSP, HSTS, X-Frame-Options, nosniff security headers
├── package.json
├── tsconfig.json
└── vitest.config.ts
```

---

## Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local`:

```env
GEMINI_API_KEY=your_gemini_api_key_here
USE_MOCK_AI=false
```

- **Mock Mode (`USE_MOCK_AI=true` or unset `GEMINI_API_KEY`):** Runs deterministically offline while still executing `verifyAuditItems`, `scanVagueTerms`, `detectContradictions`, and `calculateReadiness`.
- **Live Gemini Mode (`USE_MOCK_AI=false` + `GEMINI_API_KEY` set):** Calls the Google Gemini API with structured JSON `responseSchema` and a 1-retry targeted repair pass.
- **Optional Model Override:** Set `GEMINI_MODEL` in `.env.local` to override the default (`gemini-3.5-flash-lite`).

### 3. Run Locally, Verify & Demo
```bash
npm run dev        # Start Next.js dev server at http://localhost:3000
npm run typecheck  # TypeScript check (tsc --noEmit)
npm run lint       # ESLint flat config check (0 errors / 0 warnings)
npm test           # Run full Vitest suite (11 test files)
npm run build      # Production build check
npm run demo       # Run automated CLI demo against http://127.0.0.1:3000 (or pass URL arg)
```

---

## Automated QA & Test Suite

| File | Scope |
| :--- | :--- |
| `tests/smoke.test.ts` | Phase 0 schema, presets, domain templates, exporters, and mock API contract smoke check |
| `tests/backend-demo.test.ts` | Backend verifier, vague lexicon, readiness, repair pass, error codes, and privacy canary tests |
| `tests/frontend-demo.test.ts` | Interactive split-pane highlighting, Grill Mode triage, inline edits, checklist CRUD, and multi-turn reconciliation |
| `tests/verifier.test.ts` | Exact/normalized `[start, end]` span matching, multi-message `allowedMessageIndices`, and auto-demotion guardrail |
| `tests/vagueLexicon.test.ts` | 100% detection across all 15 trap terms, word boundaries, hyphen/space variants, and message-level deduplication |
| `tests/contradictions.test.ts` | Conflicting dates, budget-vs-scope, urgency-vs-scope, cross-message reversals, and API integration |
| `tests/readiness.test.ts` | Weighted readiness percentage, dismissed-item exclusion, high-risk gap overrides, and Grill Mode transitions |
| `tests/exporters.test.ts` | Risk-grouped Email, punchy WhatsApp, provenance-tagged Markdown, and Plain Text outputs |
| `tests/snapshot-history.test.ts` | `#snapshot=` URL hash round-trip, `.briefready.json` import/export validation, and `localStorage` history helpers |
| `tests/security.test.ts` | Security headers (`CSP`, `HSTS`, `nosniff`, `DENY`), HTTP `413` byte caps, static XSS/logging scan, and `llms.txt` sync |
| `tests/stress-corpus.test.ts` | Executes all 7 messy & adversarial cases from `docs/stress-test-cases.json` |

---

## Security & Zero-Storage Guarantees

- **Zero server-side persistence:** Zero database connections, zero `node:fs` writes of user data, and zero server-side session storage.
- **Zero prompt/client-text logging:** Verified via static scan (`0` `console.*` calls in `src/`) and canary assertions in `tests/backend-demo.test.ts` and `tests/stress-corpus.test.ts`.
- **HTTP & API hardening:** `next.config.ts` applies `Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`. Both API routes enforce pre-parse byte limits (`100 KB` / `400 KB` → HTTP `413`), return `Cache-Control: no-store`, and sanitize upstream error strings.
- **Client-only session continuity:** Active sessions (`briefready_session_v1`), saved brief history (`briefready_history_v1`), and shareable `#snapshot=` URL fragments never touch a backend database.

---

## Round 3 Roadmap (Committed Next Improvements)

See [`docs/round2-submission.md`](docs/round2-submission.md) for the full Round 2 submission reference:

1. **Multimodal Voice Note, Screenshot & PDF Ingestion:** Accept client voice notes, UI screenshots, and RFP PDFs via Gemini multimodal parsing with timestamp/page-anchored provenance spans.
2. **Automated Scope-to-Estimate & Diffed Change-Order Generator:** Generate milestone effort/cost ranges from confirmed deliverables and auto-draft Change Order addenda when follow-up client replies expand locked scope.
3. **Live Client Approval Portal & Workspace Integrations:** Interactive client sign-off links for open `"To be confirmed"` items plus 1-click export/sync to Notion, Linear, and Slack.

---

## Vercel Deployment

1. Import the GitHub repository into Vercel.
2. Add environment variables in Project Settings:
   - `GEMINI_API_KEY` = your Google Gemini API key
   - `USE_MOCK_AI` = `false`
3. Deploy from `main` and run `node demos/run-demo.mjs https://your-deployment.vercel.app`.

---

## AI & Tooling Disclosure

- **LLM Provider & SDK:** Google Gemini API via official `@google/genai` SDK (`^1.0.0`).
- **Models Used:** Default `gemini-3.5-flash-lite` with automatic fallback to `gemini-3.5-flash` when `GEMINI_MODEL` is unset (overridable via `GEMINI_MODEL`).
- **Core Frameworks & Libraries:** Next.js 15 (`^15.3.0`), React 19 (`^19.0.0`), TypeScript (`^5.8.0`), Tailwind CSS v4 (`^4.0.0`), Zod (`^3.24.2`), Vitest (`^3.0.0`), `lucide-react`.
