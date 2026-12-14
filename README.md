<div align="center">

# BriefReady

**Turn messy WhatsApp chats, Slack threads, emails, voice notes, screenshots, and PDFs into fact-verified project briefs, zero-guesswork estimates, signed client approvals, and live Notion/Linear/Slack tasks.**

[![Live on Vercel](https://img.shields.io/badge/Live%20Demo-Vercel-14151a?style=for-the-badge&logo=vercel)](https://brief-ready-three-mocha.vercel.app)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-2563eb?style=for-the-badge&logo=nextdotjs)](https://nextjs.org/)
[![Google Gemini](https://img.shields.io/badge/Google%20Gemini-Live%20AI-16a34a?style=for-the-badge&logo=google)](https://ai.google.dev/)
[![All 3 Improvements](https://img.shields.io/badge/Roadmap-3%2F3%20Completed-16a34a?style=for-the-badge)](docs/improvements.md)
[![Vitest](https://img.shields.io/badge/Tests-17%20Files%20%7C%2094%20Passed-2563eb?style=for-the-badge)](#verification-and-testing)

**[Open Live App](https://brief-ready-three-mocha.vercel.app)** · **[Launch Studio Workspace](https://brief-ready-three-mocha.vercel.app/dashboard)** · **[1-Click Contradiction Demo](https://brief-ready-three-mocha.vercel.app/dashboard?preset=contradictory-hinglish-web)** · **[Completed Improvements Report](docs/improvements.md)** · **[`llms.txt`](https://brief-ready-three-mocha.vercel.app/llms.txt)**

</div>

---

> **Project Status: 100% Complete & Live in Production**
> BriefReady is finished across every planned milestone: the core anti-hallucination AI studio, the polished interactive frontend, live Notion / Linear / Slack workspace connectors, **and all 3 major Round 3 improvements** (Multimodal Voice/PDF/Image Intake + Direct Voice Recording, Scope-to-Estimate & Change-Order Generator, and Interactive `/review/[token]` SHA-256 Client Sign-Off Portal) are shipped, verified with 94 automated tests, and live at **[brief-ready-three-mocha.vercel.app](https://brief-ready-three-mocha.vercel.app)**. Read the full engineering breakdown in **[`docs/improvements.md`](docs/improvements.md)**.

---

## Try It Live in 30 Seconds (No Sign-In Required)

| Experience | Direct URL | What It Demonstrates |
| :--- | :--- | :--- |
| **Landing, 3D Hero & Voice/File Intake** | [brief-ready-three-mocha.vercel.app](https://brief-ready-three-mocha.vercel.app) | Interactive 3D hero visual, live feature walkthrough, instant voice recording or attachment intake, and messy-chat composer |
| **Split-Pane Bento Studio** | [/dashboard](https://brief-ready-three-mocha.vercel.app/dashboard) | Locked source X-ray, surgical quote verification, Guided Tour, `/grill-me`, Estimate + Baseline Lock, Sign-Off Portal, and Workspace Sync |
| **Bakery WhatsApp Audit** | [/dashboard?preset=whatsapp-web-dev](https://brief-ready-three-mocha.vercel.app/dashboard?preset=whatsapp-web-dev) | Flags 8 subjective traps (`modern`, `ASAP`, `clean`, `simple`, `similar to`, `etc.`, `lightweight`, `fast`) into exact scope questions |
| **SaaS UI/UX Email Audit** | [/dashboard?preset=saas-ui-ux-email](https://brief-ready-three-mocha.vercel.app/dashboard?preset=saas-ui-ux-email) | Surfaces missing responsive breakpoints, user role matrices, design handoff format, and Q3 board demo dates |
| **Contradiction & Hinglish Stress Demo** | [/dashboard?preset=contradictory-hinglish-web](https://brief-ready-three-mocha.vercel.app/dashboard?preset=contradictory-hinglish-web) | Catches conflicting deadlines (`next Friday` vs. `28 June`), tight budget vs. Stripe checkout tension, and Hinglish phrasing with dual quote jumps |
| **Machine-Readable Spec** | [/llms.txt](https://brief-ready-three-mocha.vercel.app/llms.txt) | Clean Markdown API & architecture specification for LLM agents and tooling |

---

## Why BriefReady Wins (Before vs. After)

Agencies and freelancers lose hours and profit margin when vague client messages turn into silent assumptions. Generic AI wrappers make this problem worse by **hallucinating** tech stacks, timelines, page counts, and prices that the client never agreed to.

BriefReady pairs **Google Gemini AI** with a **deterministic TypeScript verification engine** so nothing enters a brief as confirmed unless it is proven directly from what the client said.

| Messy Client Input | Generic AI Wrapper | BriefReady |
| :--- | :--- | :--- |
| *"Make a very beautiful website soon that makes us happy and it should have 25 blue tokens and some buttons"* | Invents React/Next.js, 5 pages, a 2-week deadline, and guesses pricing | Splits surgically: **`"25 blue tokens"`** is green `Confirmed`; **`"very beautiful"`**, **`"soon"`**, **`"makes us happy"`**, **`"some buttons"`** are yellow `Unclear`; missing architecture stays **`To be confirmed`** |
| *"Need a quick landing page sooon with 3 sections, dark mode, animations etc"* | Ignores typos and overpromises animations | Confirms **`"3 sections"`** and **`"dark mode"`**, catches typo **`"sooon"`** verbatim, flags **`"etc"`**, and blocks scope creep upfront |
| *"Launch next Friday... wait actually 28 June... budget is tight, add Stripe checkout"* | Picks one date quietly and misses cost conflict | Surfaces red **`ContradictionsBanner`** (`Conflicting Dates` + `Tight Budget vs. Complex Scope`) with clickable dual quote spans |
| Client follows up: *"Also add 4 extra pages and push launch up"* | Overwrites the brief with no cost trail | **`scopeDiff.ts`** diffs against the locked baseline, computes delta hours/cost, and drafts a verbatim-quoted **Change Order** addendum |

---

## All 3 Completed Improvements ([`docs/improvements.md`](docs/improvements.md))

### Improvement 1: Multimodal Audio, Screenshot & PDF Intake + Direct Voice Recording
- **Attach files or record live (`POST /api/ingest`):** Drop voice notes (`MP3`, `OGG`, `WAV`, `M4A`), UI screenshots (`PNG`, `JPEG`, `WebP`), or PDF RFPs (`4 MB` limit, verified via magic bytes), or click **Record Voice Note** right inside the browser using our built-in `MediaRecorder` hook (`useVoiceRecorder.ts`).
- **Anchored Provenance (`MediaSourceViewer.tsx`):** Every extracted quote maps back to an exact audio timestamp, PDF page marker, or screenshot excerpt inside `SourcePanel`, while AI visual commentary is strictly quarantined from verified client quotes.

### Improvement 2: Deterministic Scope-to-Estimate Breakdown & Diffed Change-Order Generator
- **Zero-Fabrication Effort & Cost Engine (`estimator.ts`, `EstimatePanel.tsx`):** Computes milestone hour and currency ranges (`USD`, `EUR`, `GBP`, `INR`, `CAD`, `AUD`) strictly from **`Confirmed`** requirements and domain signals. Unconfirmed gaps stay visibly excluded so quotes never lie. Every calculated row carries an explicit **`Freelancer-estimated`** provenance badge, editable hourly rate, and contingency slider.
- **Baseline Snapshot Lock & Auto Change Orders (`scopeDiff.ts`, `ChangeOrderModal.tsx`):** Lock the confirmed baseline once approved. When follow-up client messages expand page counts, add features, squeeze timelines, or shift budget caps, BriefReady diffs every change against the locked baseline and generates an exportable Change Order tied to the client's exact trigger quote.

### Improvement 3: Interactive Client Sign-Off Portal (`/review/[token]`) & Live Notion, Linear, Slack Sync
- **Client-Safe Sign-Off Portal (`/review/[token]`):** Click **Send for sign-off** to create a login-free client review link (7-day TTL via Upstash Redis / Vercel KV REST + portable `#payload=` fallback). Private `freelancerNote` fields are stripped automatically before sharing. Clients answer open questions right inside the portal and click **Approve & Sign Off Scope**, stamping a canonical **SHA-256 scope digest** (`#signoff-receipt=` syncs back cleanly, and any later edit triggers an **`Edited since sign-off`** alert).
- **Live Notion, Linear & Slack Sync (`POST /api/integrations/export` + `/api/integrations/discover`):**
  - **Notion:** One-click **Load my pages** picker (`api.notion.com/v1/search`) plus live page creation (`api.notion.com/v1/pages`) with callout, summary bullets, `to_do` checkboxes, and numbered open questions.
  - **Linear:** One-click **Load my teams** dropdown plus GraphQL `issueCreate` mutations creating a master `[Scope Brief]` epic and prioritized subtasks (`[Blocked: TBC]` support).
  - **Slack:** Strictly allowlisted `https://hooks.slack.com/services/...` Block Kit webhooks with preflight **Validate webhook** check and zero token logging.
  - Includes a zero-credential **Preview JSON Payload (Dry Run)** inspector for instant demos.

---

## Core Platform & Craft Highlights

### 1. Live Google Gemini AI + Zero-Hallucination Guardrails
- **Multi-Model Failover & Repair (`geminiClient.ts`):** Runs `gemini-flash-lite-latest` with a 22s per-model timeout, automatic failover (`gemini-3.8-flash` -> `gemini-3.7-flash` -> `gemini-3.5-flash-lite`), `maxDuration = 60`, and a 1-retry JSON/quote repair pass.
- **Verbatim Offset Verifier (`verifier.ts`):** Every `Confirmed` quote must match character-for-character or normalized offsets (`rawText.slice(start, end) === quote`). Anything hallucinated is automatically demoted to `Unclear` (`To be confirmed`).
- **22+ Typo-Tolerant Vague Traps (`vagueLexicon.ts`) + Contradictions (`contradictions.ts`):** Deterministically catches subjective adjectives, unquantified counts (`"some buttons"`, `"a few screens"`), elongated typos (`"sooon"`, `"s00n"`, `"beautifull"`), competing calendar dates, and budget-vs-complexity clashes.

### 2. Polished, High-Craft Bento Studio Frontend
- **Interactive 3D Hero & Guided Onboarding Tour (`HeroInteractiveFigure.tsx`, `GuidedTour.tsx`):** Polished typographic workspace with a step-by-step interactive walkthrough, keyboard-accessible `/grill-me` triage (`Tab`, `Enter`, `Esc`), and one-click click-to-locate source highlighting.
- **Human Client Outreach (`exporters.ts`, `ClientQuestionsPanel.tsx`):** Generates client-ready **Email** and **WhatsApp / Slack** follow-ups with **`Friendly` / `Direct` / `Formal`** tone presets, automatic question deduplication, natural quote references, and zero ugly internal `[HIGH PRIORITY]` tags.
- **Brief Organization & Privacy-First Persistence (`WorkspaceHistoryDrawer.tsx`, `useBriefState.ts`):** Click-to-rename titles inline, optional `clientName` tags, searchable 30-brief `localStorage` workspace history, real project titles in the header switcher, 30-step `Ctrl+Z` / `Ctrl+Shift+Z` Undo/Redo, `#snapshot=` URL share links, `.briefready.json` backups, Markdown/TXT export, and clean Print/PDF stylesheets.

---

## Hybrid Architecture (AI + Deterministic Verification)

```mermaid
flowchart LR
    F["Typed Text / Voice Note / Screenshot / PDF"] --> ING["POST /api/ingest (4 MB + Magic Bytes)"]
    ING -->|"Anchored text & offsets"| API["POST /api/audit (Zod + 100 KB Cap)"]
    API -->|"Live Gemini Failover Chain"| GEM["geminiClient.ts (1-Retry Quote Repair)"]
    API -->|"Deterministic Offline Fallback"| MOCK["mockResponses.ts"]
    GEM --> VER["verifier.ts (Verbatim Offsets + Auto-Demotion)"]
    MOCK --> VER
    VER --> LEX["vagueLexicon.ts (22+ Rules & Typo Matcher) + contradictions.ts"]
    LEX --> EST["readiness.ts + estimator.ts + scopeDiff.ts"]
    EST --> UI["Bento Studio (/dashboard)"]
    UI --> PORTAL["Sign-Off Portal (/review/[token] + SHA-256 Digest)"]
    UI --> SYNC["Notion / Linear / Slack (/api/integrations/discover & export)"]
```

---

## Security & Zero-Storage Privacy

- **Zero Client-Text Logging:** Verified by static test scan (`0` `console.*` calls across `src/`) and canary privacy tests.
- **Hardened HTTP & SSRF Boundaries:** `next.config.ts` enforces strict `Content-Security-Policy` (supporting `blob:` media previews cleanly without opening external origins), `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`. Outbound integrations allowlist exact hosts (`api.notion.com`, `api.linear.app`, `https://hooks.slack.com/services/...`), enforce `Cache-Control: no-store`, and never persist user API tokens.
- **Pre-Parse Body Caps:** `/api/audit`, `/api/reconcile`, `/api/ingest`, `/api/signoff`, and `/api/integrations/export` enforce strict byte ceilings (`100 KB` to `4 MB` -> HTTP `413`).

---

## Repository Structure

Root stays clean with only top-level app configs, documentation, and environment template:

```text
BriefReady/
├── demos/                              # Judge demo guide, curated scenarios & CLI runner
├── docs/
│   ├── improvements.md                 # Complete summary & test evidence for all 3 improvements
│   ├── stress-test-cases.json          # 7 messy, Hinglish, contradictory & prompt-injection fixtures
│   └── plans/                          # Original architecture plan & Round 2/3 specs
├── public/
│   ├── llms.txt                        # Canonical agent-readable spec served at /llms.txt
│   └── visuals/                        # Custom 3D hero & floating landing assets
├── src/
│   ├── app/
│   │   ├── api/                        # audit, reconcile, ingest, signoff/[token], integrations/{discover,export}
│   │   ├── dashboard/page.tsx          # Split-pane Bento Studio workspace
│   │   ├── review/[token]/page.tsx     # Interactive Client Sign-Off Portal
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx                    # Landing page
│   ├── components/
│   │   ├── landing/                    # LandingPage, BrandMark, HeroInteractiveFigure
│   │   ├── studio/                     # Split-pane panels, AttachmentDropzone, EstimatePanel, ChangeOrderModal, SignOffModal, IntegrationsModal, GuidedTour, GrillMode, Exports
│   │   └── ui/                         # StatusBadges, ProvenanceBadge, RiskBadge
│   ├── hooks/                          # useBriefState, useAttachment, useVoiceRecorder
│   └── lib/
│       ├── core/                       # schemas, apiContracts, mediaContracts, verifier, vagueLexicon, contradictions, readiness, estimator, scopeDiff, signoff
│       ├── ai/                         # geminiClient, multimodalIngest, mockResponses
│       ├── data/                       # domainTemplates, samplePresets
│       ├── integrations/               # notion, linear, slack mappers & HTTPS clients
│       ├── storage/                    # signoffStore (Upstash Redis / Vercel KV REST + TTL memory fallback)
│       └── utils/                      # exporters, snapshot, pendingAudit, voiceNote
├── tests/
│   ├── vitest.config.ts                # Vitest config scoped neatly inside tests/
│   ├── unit/                           # verifier, vagueLexicon, contradictions, readiness, estimator, scope-diff, exporters, snapshot-history, signoff, multimodal
│   ├── integration/                    # smoke, backend-demo, frontend-demo, ingest-route, integrations
│   └── security/                       # CSP/HSTS headers, HTTP 413, SSRF guards, zero-log scan, 7-case stress corpus
├── .env.example                        # Environment variable template (Gemini, Upstash Redis, Notion/Linear/Slack defaults)
├── eslint.config.mjs
├── next.config.ts
├── package.json
├── postcss.config.mjs
├── README.md
└── tsconfig.json
```

---

## Local Development, Verification and Testing

BriefReady runs live at **[https://brief-ready-three-mocha.vercel.app](https://brief-ready-three-mocha.vercel.app)**. To run or verify locally:

```bash
npm install
cp .env.example .env.local   # Add GEMINI_API_KEY and set USE_MOCK_AI=false (or USE_MOCK_AI=true for offline deterministic mode)
npm run dev                  # http://localhost:3000
```

Full quality & demo verification:

```bash
npm run typecheck            # TypeScript strict check (tsc --noEmit) -> 0 errors
npm run lint                 # ESLint flat config -> 0 errors, 0 warnings
npm test                     # Vitest (tests/vitest.config.ts) -> 17 test files, 94 tests passed
npm run build                # Production Next.js build -> all 11 routes compiled
npm run demo https://brief-ready-three-mocha.vercel.app
```

---

## Team & Tech Stack

- **Built By:** Nirav Neve (Backend, AI Verification, Estimator & Sign-Off/Integration Architecture), Khushi Kolhe (3D Hero, Interactive Bento Studio & Guided Tour UX), Sanika Shinde (Multimodal/Voice Recording, Domain Intelligence, Exporters & Automated QA)
- **AI & Models:** Google Gemini API (`@google/genai` SDK, `gemini-flash-lite-latest` primary with automatic multi-model failover, 22s timeout guardrails, multimodal ingestion, and 1-retry JSON/quote repair)
- **Stack:** Next.js 15, React 19, TypeScript, Tailwind CSS v4, Zod, Vitest, Lucide React
