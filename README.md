<div align="center">

# BriefReady

**Turn messy WhatsApp, Slack, and email client chats into fact-verified, editable project briefs in seconds. Zero invented specs.**

[![Live on Vercel](https://img.shields.io/badge/Live%20Demo-Vercel-14151a?style=for-the-badge&logo=vercel)](https://brief-ready-three-mocha.vercel.app)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-2563eb?style=for-the-badge&logo=nextdotjs)](https://nextjs.org/)
[![Google Gemini](https://img.shields.io/badge/Google%20Gemini-3.5%20Flash-16a34a?style=for-the-badge&logo=google)](https://ai.google.dev/)
[![Tests](https://img.shields.io/badge/Vitest-57%2F57%20Passing-047857?style=for-the-badge)](tests/)
[![Zero Storage](https://img.shields.io/badge/Privacy-Zero%20Server%20Storage-b45309?style=for-the-badge)](#security-and-zero-storage-privacy)

**[Open Live App](https://brief-ready-three-mocha.vercel.app)** · **[Launch Studio Workspace](https://brief-ready-three-mocha.vercel.app/dashboard)** · **[1-Click Contradiction Demo](https://brief-ready-three-mocha.vercel.app/dashboard?preset=contradictory-hinglish-web)** · **[`llms.txt`](https://brief-ready-three-mocha.vercel.app/llms.txt)**

</div>

---

## Live Links (Try Immediately, No Sign-In Required)

| Experience | Direct URL | What It Shows |
| :--- | :--- | :--- |
| **Landing & Intake** | [brief-ready-three-mocha.vercel.app](https://brief-ready-three-mocha.vercel.app) | Product overview, live interactive feature preview, preset deck, and message composer |
| **Bento Studio Workspace** | [/dashboard](https://brief-ready-three-mocha.vercel.app/dashboard) | Full split-pane workspace with locked source thread, audit cards, brief editor, checklist, and exports |
| **Bakery WhatsApp Audit** | [/dashboard?preset=whatsapp-web-dev](https://brief-ready-three-mocha.vercel.app/dashboard?preset=whatsapp-web-dev) | Catches 8 vague traps (`modern`, `ASAP`, `clean`, `simple`, `similar to`, `etc.`, `lightweight`, `fast`) |
| **SaaS UI/UX Email Audit** | [/dashboard?preset=saas-ui-ux-email](https://brief-ready-three-mocha.vercel.app/dashboard?preset=saas-ui-ux-email) | Surfaces missing breakpoints, user roles, design handoff format, and board demo deadline |
| **Contradiction & Hinglish Stress Demo** | [/dashboard?preset=contradictory-hinglish-web](https://brief-ready-three-mocha.vercel.app/dashboard?preset=contradictory-hinglish-web) | Detects conflicting dates (`next Friday` vs. `28 June`), tight budget vs. Stripe e-commerce tension, and Hinglish phrasing |
| **Agent-Readable Spec** | [/llms.txt](https://brief-ready-three-mocha.vercel.app/llms.txt) | Clean Markdown specification for LLMs and developer tools |

---

## Why BriefReady? (Before vs. After)

Freelancers lose hours and margin when vague client messages turn into silent assumptions. Standard AI summarizers make this worse by guessing missing tech stacks, deadlines, or deliverables. **BriefReady** pairs Gemini with a deterministic TypeScript verification layer so nothing enters a brief without proof.

| What the Client Sends | Typical AI Summarizer | BriefReady |
| :--- | :--- | :--- |
| *"Need a modern bakery site ASAP, similar to Blue Bottle, online ordering etc."* | Invents React/Next.js stack, 5 pages, and a 2-week timeline | Marks unstated specs **`To be confirmed`** and flags 8 vague traps |
| *"Launch next Friday, wait actually 28 June... budget is tight"* | Picks one date silently and ignores the cost tension | Flags **`Conflicting Dates`** and **`Tight Budget vs. Complex Scope`** with dual quote jumps |
| *"We need 4 pages, Stripe pickup checkout, launch June 20"* (Follow-up reply) | Rewrites everything from scratch | Verifies new quotes against `Client Reply #1`, unblocks checklist tasks, and raises Readiness % live |

---

## Key Features

### 1. Zero-Hallucination Verbatim Quote Engine & Auto-Demotion
- Every `Confirmed` requirement must pass deterministic substring and normalized-offset verification (`src/lib/core/verifier.ts`), proving `rawText.slice(start, end) === quote`.
- **Auto-Demotion Guardrail:** If the LLM ever cites a quote that does not exist verbatim in the client's message, deterministic TypeScript automatically demotes it from `Confirmed` to `Unclear` (`To be confirmed`, `quoteSpan: null`).

### 2. 15-Term Deterministic Vague-Trap Scanner & Interactive Spotlight
- Guaranteed detection across 15 high-risk subjective terms (`modern`, `simple`, `clean`, `quickly`, `ASAP`, `fast`, `soon`, `user-friendly`, `professional`, `etc.`, `similar to`, `nice`, `good-looking`, `lightweight`, `tight`) in `src/lib/core/vagueLexicon.ts`.
- Click any highlighted trap pill in the **Vague Traps Spotlight** or any Audit card to jump straight to its exact `[start, end]` span inside the locked **Client Messages** panel.

### 3. Automatic Contradiction & Scope-Tension Detector
- Deterministic cross-message analyzer (`src/lib/core/contradictions.ts`) catches:
  - Competing calendar deadlines within a message or across follow-up replies
  - Tight-budget vs. complex-feature mismatches
  - Rush timelines vs. multi-part deliverables
  - Cross-message quantity or pricing reversals (e.g., `4 pages` changed to `8 pages`)
- Displays clickable dual quote pills (`Initial Request: "next Friday"` vs. `Initial Request: "28 June"`) in `ContradictionsBanner` so you can verify both sides in one click.

### 4. Interactive `/grill-me` Triage & Explicit Provenance Mode
- One-click **Start Grill Mode** launches a keyboard-accessible (`Tab`, `Enter`, `Esc`) 60-second interview sorted from **High** to **Low** delivery risk.
- Every brief section and audit item carries an explicit provenance badge:
  - **`Client-quoted`** (verified verbatim from client messages)
  - **`Freelancer-clarified`** (resolved directly by you in Grill Mode or inline edit)
  - **`To be confirmed`** (explicit open gap waiting on client input)

### 5. Multi-Turn Client Reply Reconciliation & Live Scope Readiness
- Paste any client follow-up into **Paste client follow-up reply** (`POST /api/reconcile`) or click **Reconcile sample reply** in the Spotlight card.
- Verifies resolution quotes strictly against the new `Client Reply #N` message, unblocks dependent deliverables checklist items, and recalculates the weighted **Scope Readiness %** and **Low / Medium / High Risk** tier live.

### 6. Zero-Server Shareable Client Review Links (`#snapshot=`) & Full Export Suite
- **Copy client review link:** Encodes the entire schema-validated brief into a `#snapshot=` URL fragment (`src/lib/utils/snapshot.ts`) that opens cleanly in Incognito with zero server database calls, complete with a **Clone into my editable studio** button.
- **Portable Backups & Client Exports:** Download `.briefready.json` backups (and re-import anytime), copy risk-grouped **Email** or punchy **WhatsApp/Slack** question lists, download **Markdown** or **Plain Text**, or print an ink-friendly **PDF**.

### 7. Multi-Brief Local Studio History & 30-Step Undo/Redo
- Automatically saves up to 10 recent client briefs in browser `localStorage` (`briefready_history_v1`) with instant switching via **Briefs (N)** in the studio header.
- Full 30-step **Undo / Redo** (`Ctrl+Z` / `Ctrl+Shift+Z` and header buttons) across every audit edit, Grill Mode resolution, brief update, checklist action, and reply reconciliation.

---

## 60-Second Live Demo Walkthrough

Run this directly on **[brief-ready-three-mocha.vercel.app](https://brief-ready-three-mocha.vercel.app)** (or run `npm run demo https://brief-ready-three-mocha.vercel.app` from your terminal):

1. Open **[Contradiction & Hinglish Stress Demo](https://brief-ready-three-mocha.vercel.app/dashboard?preset=contradictory-hinglish-web)** and click the conflict pills in the red **Scope Contradictions & Tensions** banner to jump to exact quotes inside the locked message thread.
2. Click any yellow pill in **Vague traps spotlight** to spotlight subjective terms like `modern`, `simple`, `ASAP`, and `tight`.
3. Click **Start Grill Mode** to resolve 1 or 2 gaps with quick options, watch provenance switch to **Freelancer-clarified**, and test `Ctrl+Z` / **Undo**.
4. Click **Reconcile sample reply** in the spotlight card (or paste a reply in the left panel) to watch **Client Reply #1** verify new quotes, unblock checklist tasks, and raise Scope Readiness live.
5. Open **Export brief -> Copy client review link**, paste that `#snapshot=...` URL into a fresh Incognito window, and verify the shared brief loads instantly with zero backend storage.

---

## Hybrid Architecture (Gemini + Deterministic Guardrails)

```mermaid
flowchart LR
    U["Client Message + Domain"] --> API["POST /api/audit (Zod + 100 KB Cap)"]
    API -->|"Live Gemini Mode"| GEM["geminiClient.ts (gemini-3.5-flash-lite + 1-retry repair)"]
    API -->|"Deterministic Offline Mode"| MOCK["mockResponses.ts"]
    GEM --> ZOD["Strict Zod Validation"]
    ZOD --> VER["verifier.ts (Exact/Normalized Offsets + Auto-Demotion)"]
    MOCK --> VER
    VER --> LEX["vagueLexicon.ts (15 Trap Terms)"]
    LEX --> CON["contradictions.ts (Dates, Budget/Urgency, Reversals)"]
    CON --> RDY["readiness.ts (Weighted % + Risk Tier)"]
    RDY --> OUT["Stateless BriefState JSON (Cache-Control: no-store)"]
```

---

## Security & Zero-Storage Privacy

- **Zero Server Persistence:** No database, no server session store, and zero file-system writes of client data.
- **Zero Client-Text Logging:** Verified via static scan (`0` `console.*` calls across `src/`) and canary privacy tests in `tests/integration/backend-demo.test.ts` and `tests/security/stress-corpus.test.ts`.
- **Hardened HTTP & API Boundaries:** `next.config.ts` enforces `Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`. Both `/api/audit` and `/api/reconcile` enforce pre-parse byte limits (`100 KB` / `400 KB` -> HTTP `413`), return `Cache-Control: no-store`, and sanitize upstream errors.
- **57/57 Automated Tests Passing:** Unit, integration, security, and adversarial stress-corpus suites verified on every build.

---

## Repository Structure

```text
BriefReady/
├── demos/                              # Judge demo guide, curated scenarios & automated CLI runner
│   ├── README.md
│   ├── demo-scenarios.json
│   └── run-demo.mjs
├── docs/                               # Architecture plan, Round 2 reference, stress corpus & usability log
│   ├── implementation-plan.md
│   ├── round2-submission.md
│   ├── stress-test-cases.json
│   └── usability-testing.md
├── public/
│   ├── llms.txt                        # Served at /llms.txt
│   └── visuals/                        # Custom 3D hero & floating landing visuals
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── audit/route.ts          # POST /api/audit (stateless, Zod + byte-capped)
│   │   │   └── reconcile/route.ts      # POST /api/reconcile (stateless, Zod + byte-capped)
│   │   ├── dashboard/page.tsx          # Split-pane Bento Studio workspace
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx                    # Landing page
│   ├── components/
│   │   ├── landing/                    # LandingPage, BrandMark
│   │   ├── studio/                     # Split-pane panels, GrillModeModal, ContradictionsBanner, Exports, History
│   │   └── ui/                         # StatusBadges, ProvenanceBadge, RiskBadge
│   ├── hooks/
│   │   └── useBriefState.ts            # Session, multi-brief history, undo/redo, snapshot cloning
│   └── lib/
│       ├── core/                       # schemas, apiContracts, verifier, vagueLexicon, contradictions, readiness
│       ├── ai/                         # geminiClient (with 1-retry repair pass), mockResponses
│       ├── data/                       # domainTemplates, samplePresets
│       └── utils/                      # exporters, snapshot (#snapshot= & JSON), pendingAudit
├── tests/
│   ├── unit/                           # verifier, vagueLexicon, contradictions, readiness, exporters, snapshot-history
│   ├── integration/                    # smoke, backend-demo, frontend-demo
│   └── security/                       # security headers/HTTP 413/static scan, 7-case stress-corpus
├── eslint.config.mjs
├── llms.txt
├── next.config.ts
├── package.json
├── tsconfig.json
└── vitest.config.ts
```

---

## Local Development & Verification

BriefReady is live on Vercel at **[https://brief-ready-three-mocha.vercel.app](https://brief-ready-three-mocha.vercel.app)**. To run locally:

```bash
npm install
cp .env.example .env.local   # Set GEMINI_API_KEY (or USE_MOCK_AI=true for offline deterministic mode)
npm run dev                  # http://localhost:3000
```

Verification & demo commands:

```bash
npm run typecheck            # TypeScript strict check (tsc --noEmit)
npm run lint                 # ESLint flat config (0 errors, 0 warnings)
npm test                     # Full Vitest suite (11 files, 57 tests)
npm run build                # Production Next.js build
node demos/run-demo.mjs https://brief-ready-three-mocha.vercel.app
```

---

## Coming Next in Round 3

1. **Multimodal Voice Note, Screenshot & PDF Ingestion:** Drop WhatsApp audio notes, Figma/UI screenshots, and RFP PDFs directly into the composer with timestamp and page-anchored provenance spans.
2. **Scope-to-Estimate Breakdown & Diffed Change-Order Generator:** Turn confirmed deliverables into milestone effort/cost ranges (`Freelancer-estimated`) and auto-generate Change Order addenda whenever client replies alter locked scope.
3. **Interactive Client Sign-Off Links & Workspace Sync:** Let clients answer `"To be confirmed"` items directly inside shared review links, with 1-click export to Notion, Linear, and Slack.

---

## Team & Tech Disclosure

- **Built By:** Nirav Neve (Backend & Verification Engine), Khushi Kolhe (UI & Interactive Studio), Sanika Shinde (Domain Intelligence, Exporters & Automated QA)
- **AI & Models:** Google Gemini API (`@google/genai` SDK, `gemini-3.5-flash-lite` default with `gemini-3.5-flash` fallback and 1-retry repair pass)
- **Stack:** Next.js 15, React 19, TypeScript, Tailwind CSS v4, Zod, Vitest, Lucide React
