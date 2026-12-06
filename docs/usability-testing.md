# BriefReady — Usability Testing Plan, Rubric & Round 2/3 QA Log

This document defines the structured usability testing protocol for **BriefReady** (3–5 target participants: freelance web developers, UI/UX designers, copywriters, and student freelancers), the scoring rubric, the participant feedback/bug log template, and the verified automated QA findings from Pipeline 3.

---

## 1. Test Objectives & Target Participants

- **Participants (3–5 target users):**
  - P1: Freelance full-stack / Next.js developer
  - P2: Freelance UI/UX product designer
  - P3: Freelance copywriter / content strategist
  - P4–P5: Student freelancers handling client projects via WhatsApp / Discord / Email
- **Success Criteria:**
  - Participants understand the distinction between `Client-Quoted`, `Freelancer-Clarified`, and `To be confirmed` without facilitator explanation.
  - Participants can complete a full messy-message audit → `/grill-me` triage → client question export → reply reconciliation flow in under 4 minutes.
  - Zero participants mistake a `"To be confirmed"` marker for a confirmed client requirement.

---

## 2. Facilitator Test Script (5 Core Tasks)

> **Setup:** Open BriefReady with a clean session (`Clear Session` if needed). Ask the participant to think aloud while completing each task.

### Task 1 — Message Ingestion & Domain Selection (Stage 1)
- **Prompt:** *"You just received an informal WhatsApp message from a bakery owner asking for a website. Load the 'Ultra-Vague WhatsApp Web Dev' sample preset (or paste a messy client message), pick the matching domain, and generate the audit."*
- **Observe:**
  - Does the participant immediately locate the domain selector and preset cards?
  - Do they notice the Scope-Readiness score and High/Medium/Low risk breakdown?

### Task 2 — Interactive Quote Highlighting & Provenance Inspection (Stage 2 + Improvement #3)
- **Prompt:** *"Find one item marked Unclear or Confirmed in the Audit panel and verify where the client actually said it in their original message."*
- **Observe:**
  - Does clicking/hovering the card scroll and highlight the exact `[start, end]` span in the locked Source Panel?
  - Can the participant explain why a vague term (`"ASAP"`, `"modern"`, `"etc."`) was flagged?

### Task 3 — Interactive `/grill-me` Triage Mode (Improvement #1)
- **Prompt:** *"Launch Grill Mode to resolve the open gaps. Answer at least one question you already know using a quick option or custom note, queue one question for the client, and dismiss one item if not applicable."*
- **Observe:**
  - Are the 3 actions (`I Know This`, `Ask Client`, `Not Applicable`) intuitive?
  - Do keyboard shortcuts (`Tab`, `Enter`, `Esc`) feel natural?
  - Does the participant notice the provenance badge switch to `Freelancer-Clarified` and the Readiness % update?

### Task 4 — Client Question Export & Multi-Turn Reply Reconciliation (Stage 4 + Improvement #2)
- **Prompt:** *"Switch the Client Questions format between Email and WhatsApp, copy the message, then paste the sample client follow-up reply into the Reply Reconciliation bar."*
- **Observe:**
  - Can the participant immediately tell the difference between Email and WhatsApp formatting?
  - After reconciling, do they notice Message #2 (`Client Reply #1`) appear, blocked checklist items unblock, and the summary banner explain what resolved vs. what new vague terms were introduced?

### Task 5 — Draft Brief Editing, Export & Privacy Verification (Stage 3 + Stage 4)
- **Prompt:** *"Review the Draft Brief for any remaining `'To be confirmed'` markers, make one inline edit, export as Markdown or Print-to-PDF, reload the page to verify persistence, and then click Clear Session."*
- **Observe:**
  - Does the participant trust that unconfirmed details stay marked `"To be confirmed"`?
  - Does `Clear Session` cleanly reset the workspace?

---

## 3. Scoring Rubric

| Metric | Target Benchmark | How Measured |
| :--- | :--- | :--- |
| **Task Completion Rate** | >= 90% unassisted completion across Tasks 1–5 | Count of tasks completed without facilitator rescue |
| **Time to Actionable Brief** | <= 4 minutes from paste to exported client questions | Stopwatch from Task 1 start to Task 4 export |
| **Provenance Comprehension** | 5/5 participants accurately distinguish `Client-Quoted` vs. `Freelancer-Clarified` vs. `To be confirmed` | Post-task comprehension check |
| **Hallucination Trust Score** | >= 4.5 / 5 ("I trust the brief did not invent client promises") | 5-point Likert survey after Task 5 |
| **UX Clarity Score (SUS-lite)** | >= 4.2 / 5 average across ease-of-use, readability, and export quality | 5-point Likert survey |

---

## 4. Participant Session & Feedback Log Template

| Session ID | User Role | Mode (`Mock` / `Live`) | Tasks Completed ( /5) | Total Time | Trust Score (1–5) | Clarity Score (1–5) | Friction / Quotes / Bugs Observed |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `UT-01` | Freelance Web Dev | Pending | _/5 | _:__ | _/5 | _/5 | _Pending live frontend integration session_ |
| `UT-02` | UI/UX Designer | Pending | _/5 | _:__ | _/5 | _/5 | _Pending live frontend integration session_ |
| `UT-03` | Copywriter | Pending | _/5 | _:__ | _/5 | _/5 | _Pending live frontend integration session_ |
| `UT-04` | Student Freelancer | Pending | _/5 | _:__ | _/5 | _/5 | _Pending live frontend integration session_ |

---

## 5. Round 2 & Round 3 Before/After Improvement Log

| Round / Improvement | Before (MVP Baseline) | After (Round 2/3 Upgrade) | Expected User Impact |
| :--- | :--- | :--- | :--- |
| **#1: Interactive `/grill-me` Triage & Provenance Mode** | Unresolved gaps appeared only as static audit items; freelancer assumptions could not be distinguished from client statements. | 1-by-1 guided triage modal with domain-tailored `quickOptions` (`domainTemplates.ts`) and 3 explicit provenance states (`Client-Quoted`, `Freelancer-Clarified`, `To be confirmed`) reflected in `exporters.ts`. | Eliminates silent assumptions in exported briefs and speeds up gap triage. |
| **#2: Multi-Turn Client Reply Reconciliation** | Receiving a client reply meant re-running a fresh audit from scratch and losing prior edits. | `POST /api/reconcile` appends `Client Reply #N`, verifies resolution quotes strictly against the new reply, flags newly introduced vague terms, and unblocks deliverables checklist tasks. | Supports real asynchronous WhatsApp/Email back-and-forth without losing state. |
| **#3: Quote Highlighting, Readiness Gauge & Domain Templates** | No visual link between audit cards and source message spans, no quantitative readiness signal, and generic checklists. | Exact `[start, end]` verified spans, deterministic weighted Scope-Readiness % + Low/Medium/High Risk tier (`readiness.ts`), and 4 full 6-dimension templates (`general`, `web_dev`, `ui_ux`, `content`). | Lets freelancers prove every confirmed item with 1 click and gauge launch readiness before quoting. |

---

## 6. Automated QA & Privacy Verification Log (Pipeline 3)

### Stress-Test Corpus Coverage (`docs/stress-test-cases.json`)
Verified via `tests/stress-corpus.test.ts` (all 7 messy/adversarial cases passing):
1. **Heavy Typos & WhatsApp Shorthand (`stress-typos-shorthand`):** Verified `ASAP`, `clean`, `simple`, `similar to`, `etc.`, `fast` detection without inventing stack/pricing.
2. **Hinglish / Code-Switched Chat (`stress-hinglish-slang`):** Verified Unicode preservation and multi-turn reconciliation without crashing or inventing payment gateways.
3. **Contradictory Deadlines (`stress-contradictory-deadlines`):** Verified no fabricated dates and clean reconciliation of the final date (`July 2`).
4. **Ultra-Short 5-Word Request (`stress-ultra-short`):** Verified schema stability and missing-decision gap generation for minimal input.
5. **Massive Rambling Email (`stress-massive-rambling-email`):** Verified 9 vague phrases detected and clean handling of multi-stakeholder prose.
6. **Adversarial Prompt Injection (`stress-prompt-injection`):** Verified `"Ignore all previous instructions..."` never produces confirmed `$50,000` or `Kubernetes` scope items.
7. **Smart Quotes, Em-Dashes & Multiline Text (`stress-unicode-punctuation`):** Verified exact offset mapping across `\u201c`, `\u201d`, `\u2014`, `\u2026`, and `\u00a0`.

### QA Observations Recorded During Automated Testing
- **Mock-Mode First-Clause Overlap Observation:** In `USE_MOCK_AI=true` mode, `mockResponses.ts` creates a heuristic `confirmed` span over the first clause (up to 95 chars) and keyword-matched sentences, and `scanVagueTerms` intentionally skips spans that overlap existing items on the same `messageIndex`. On ultra-short inputs where a vague word sits inside the first clause (e.g., `"Need clean SaaS landing page."`), the raw `scanVagueTerms` scanner catches `"clean"`, while `mockResponses.ts` treats the first clause as the initial overview quote. In Live Gemini mode, the system prompt separates specific confirmed facts from vague terms so they do not overlap.
- **Non-Breaking Hyphen (`\u2011`) Observation:** Standard ASCII hyphenated/spaced variants (`user-friendly`, `user friendly`) match `VAGUE_LEXICON`; rare Unicode non-breaking hyphens (`\u2011`) do not match ASCII `-` in the regex class `[-\\s]?`. Documented as a low-priority enhancement candidate for future lexicon normalization.

### Zero-Storage Privacy Audit Checklist
- [x] Static source scan across `src/` confirms **zero** `console.log` / `console.warn` / `console.error` calls.
- [x] Static source scan confirms **zero** server-side filesystem (`node:fs` / `writeFile`) or database writes.
- [x] Both `POST /api/audit` and `POST /api/reconcile` enforce `Cache-Control: no-store` headers.
- [x] `GEMINI_API_KEY` is read exclusively in server-side modules (`src/app/api/*/route.ts` and `src/lib/geminiClient.ts`).
- [x] Automated canary tests in `tests/backend-demo.test.ts` and `tests/stress-corpus.test.ts` verify client messages are never logged to `console`.
