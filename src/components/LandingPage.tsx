"use client";

import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  FileCheck2,
  Flame,
  MessageSquareQuote,
  RefreshCw,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { BRIEFREADY_STORAGE_KEY } from "@/hooks/useBriefState";
import { MAX_MESSAGE_LENGTH } from "@/lib/apiContracts";
import { savePendingAudit } from "@/lib/pendingAudit";
import { SAMPLE_PRESETS, type SamplePreset } from "@/lib/samplePresets";
import type { ProjectDomain } from "@/lib/schemas";

const DOMAIN_OPTIONS: Array<{ value: ProjectDomain; label: string }> = [
  { value: "web_dev", label: "Web Development" },
  { value: "ui_ux", label: "UI/UX Design" },
  { value: "content", label: "Content & Copywriting" },
  { value: "general", label: "General" },
];

interface DeckCard {
  id: string;
  presetId: string | null;
  shortTitle: string;
  title: string;
  summary: string;
  ctaLabel: string;
  bgClass: string;
  dotColor: string;
  glyph: "bakery" | "saas" | "coffee" | "custom";
}

const DECK_CARDS: DeckCard[] = [
  {
    id: "bakery",
    presetId: "whatsapp-web-dev",
    shortTitle: "Web Dev",
    title: "Bakery WhatsApp",
    summary:
      "Audits vague words like modern, ASAP, and etc. into a concrete 4-page scope brief.",
    ctaLabel: "Run live audit",
    bgClass: "bg-[#ffe81a] text-[#14151a]",
    dotColor: "#eab308",
    glyph: "bakery",
  },
  {
    id: "saas",
    presetId: "saas-ui-ux-email",
    shortTitle: "UI / UX",
    title: "SaaS Redesign",
    summary:
      "Catches missing breakpoints, user role matrices, and Q3 board demo dates before Figma work.",
    ctaLabel: "Run live audit",
    bgClass: "bg-[#ffa3e0] text-[#14151a]",
    dotColor: "#ec4899",
    glyph: "saas",
  },
  {
    id: "coffee",
    presetId: "coffee-landing-chat",
    shortTitle: "Copy",
    title: "Coffee Launch",
    summary:
      "Separates landing copy, welcome emails, and unconfirmed pricing tiers from a tight budget chat.",
    ctaLabel: "Run live audit",
    bgClass: "bg-[#4d8dff] text-[#14151a]",
    dotColor: "#2563eb",
    glyph: "coffee",
  },
  {
    id: "custom",
    presetId: null,
    shortTitle: "Custom",
    title: "Your Own Thread",
    summary:
      "Paste any raw client email, Slack thread, or WhatsApp chat and audit it straight in your browser.",
    ctaLabel: "Paste message",
    bgClass: "bg-[#79eca8] text-[#14151a]",
    dotColor: "#16a34a",
    glyph: "custom",
  },
];

type WorkspacePreviewKey = "audit" | "brief" | "grill" | "reconcile";

interface WorkspacePreviewConfig {
  key: WorkspacePreviewKey;
  label: string;
  headline: string;
  description: string;
  rows: Array<{ title: string; copy: string }>;
  ctaLabel: string;
  ctaHref: string;
  bars: Array<{
    value: string;
    label: string;
    heightPercent: number;
    stripeClass: string;
  }>;
  highlights: string[];
}

const WORKSPACE_PREVIEWS: WorkspacePreviewConfig[] = [
  {
    key: "audit",
    label: "Fact Audit",
    headline: "Verify every requirement against exact client wording",
    description:
      "Every extracted fact is matched to an exact character span inside the locked client message thread. Anything unverified is downgraded automatically.",
    rows: [
      {
        title: "Click-to-locate verbatim highlights",
        copy: "Select any audit item to highlight its exact source sentence in the locked left pane.",
      },
      {
        title: "Deterministic vague-trap scanner",
        copy: "Flags subjective terms like modern, clean, ASAP, or etc. with a clear delivery risk explanation.",
      },
      {
        title: "Strict zero-hallucination guard",
        copy: "Missing specs like hosting, budget, or sign-off owner stay marked To be confirmed instead of guessed.",
      },
    ],
    ctaLabel: "Launch live audit",
    ctaHref: "/dashboard?preset=whatsapp-web-dev",
    bars: [
      { value: "100%", label: "Exact offsets", heightPercent: 92, stripeClass: "stripe-blue" },
      { value: "15", label: "Vague traps", heightPercent: 78, stripeClass: "stripe-amber" },
      { value: "0", label: "Invented specs", heightPercent: 64, stripeClass: "stripe-green" },
      { value: "3 tiers", label: "Risk ranking", heightPercent: 84, stripeClass: "stripe-pink" },
    ],
    highlights: [
      "Deterministic offset verification runs after every model response",
      "Filter active items by Confirmed, Unclear, or Missing in one click",
      "Edit details or dismiss out-of-scope items with instant score updates",
    ],
  },
  {
    key: "brief",
    label: "Draft Brief",
    headline: "Build an editable client brief with clear provenance",
    description:
      "Six structured brief sections stay synchronized with your audit, clearly separating client-quoted facts from freelancer clarifications and open gaps.",
    rows: [
      {
        title: "Six structured scope sections",
        copy: "Covers deliverables, features, constraints, timeline, responsibilities, and definition of done.",
      },
      {
        title: "Inline click-to-edit specification sheet",
        copy: "Refine any section directly while keeping the original client message thread completely locked.",
      },
      {
        title: "Ready for Markdown, text, or print PDF",
        copy: "Export clean client-ready briefs and deliverables checklists without extra formatting cleanup.",
      },
    ],
    ctaLabel: "Preview brief studio",
    ctaHref: "/dashboard?preset=saas-ui-ux-email",
    bars: [
      { value: "6", label: "Scope fields", heightPercent: 86, stripeClass: "stripe-blue" },
      { value: "3 tags", label: "Provenance", heightPercent: 74, stripeClass: "stripe-green" },
      { value: "4", label: "Export modes", heightPercent: 68, stripeClass: "stripe-amber" },
      { value: "100%", label: "Print ready", heightPercent: 94, stripeClass: "stripe-pink" },
    ],
    highlights: [
      "Clearing a section automatically restores the explicit To be confirmed guard",
      "Tracks Client-Quoted vs. Freelancer-Clarified provenance per section",
      "Generates an ink-friendly print sheet via browser Print / PDF",
    ],
  },
  {
    key: "grill",
    label: "Grill Mode",
    headline: "Triage every high-risk gap in sixty seconds",
    description:
      "Step through unresolved ambiguities ranked from highest to lowest delivery risk. Confirm what you already know, or queue sharp questions for the client.",
    rows: [
      {
        title: "Risk-sorted rapid interview",
        copy: "Tackles timeline, payment, and handoff blockers first so nothing slips through kickoff.",
      },
      {
        title: "One-click quick clarifications",
        copy: "Pick common domain answers or type your own decision to mark items Freelancer-Clarified.",
      },
      {
        title: "Automatic checklist unblocking",
        copy: "Resolving a gap immediately unlocks dependent deliverable tasks and updates Scope Readiness.",
      },
    ],
    ctaLabel: "Try Grill Mode",
    ctaHref: "/dashboard?preset=coffee-landing-chat",
    bars: [
      { value: "High", label: "Risk first", heightPercent: 95, stripeClass: "stripe-pink" },
      { value: "3 paths", label: "Triage actions", heightPercent: 76, stripeClass: "stripe-blue" },
      { value: "Live", label: "Score update", heightPercent: 88, stripeClass: "stripe-green" },
      { value: "Keys", label: "Tab & Enter", heightPercent: 70, stripeClass: "stripe-amber" },
    ],
    highlights: [
      "Keyboard-friendly modal flow with Enter to clarify and Esc to return",
      "Customize queued client questions before adding them to your outreach draft",
      "Dismiss non-applicable items so readiness reflects true project risk",
    ],
  },
  {
    key: "reconcile",
    label: "Reply Reconcile",
    headline: "Paste the client follow-up and watch gaps resolve live",
    description:
      "Keep your entire thread in one place. When the client replies with answers, BriefReady diffs their new message against open gaps and updates the brief.",
    rows: [
      {
        title: "Append-only verbatim message history",
        copy: "Message #1 stays locked while Client Reply #1 is appended with independent quote highlights.",
      },
      {
        title: "Preserves your manual edits",
        copy: "Items you already clarified remain intact while newly answered gaps flip to Client-Quoted.",
      },
      {
        title: "Built-in sample follow-ups for demos",
        copy: "Every demo preset includes a realistic client reply so you can test reconciliation in one click.",
      },
    ],
    ctaLabel: "Test reply diffing",
    ctaHref: "/dashboard?preset=whatsapp-web-dev",
    bars: [
      { value: "Multi", label: "Turn thread", heightPercent: 85, stripeClass: "stripe-blue" },
      { value: "100%", label: "Edit safe", heightPercent: 92, stripeClass: "stripe-green" },
      { value: "Auto", label: "Unblocks tasks", heightPercent: 80, stripeClass: "stripe-amber" },
      { value: "1-click", label: "Sample reply", heightPercent: 72, stripeClass: "stripe-pink" },
    ],
    highlights: [
      "Flags newly introduced vague words even inside follow-up replies",
      "Formats ready-to-send questions for both Email and WhatsApp / Slack",
      "Summarizes exactly how many gaps resolved and tasks unblocked",
    ],
  },
];

const MARQUEE_ITEMS = [
  "Exact Substring Offset Verification",
  "Zero Hallucinated Specifications",
  "Explicit To Be Confirmed Guards",
  "25+ Vague Scope Trap Scanner",
  "Interactive Grill Mode Triage",
  "Multi-Turn Reply Reconciliation",
  "Browser-Only Stateless Privacy",
  "Markdown & Print-Ready Exports",
];

function DeckGlyph({ glyph }: { glyph: DeckCard["glyph"] }) {
  if (glyph === "bakery") {
    return (
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#14151a] text-[#ffe81a] shadow-sm">
        <MessageSquareQuote className="h-6 w-6" aria-hidden="true" />
      </div>
    );
  }
  if (glyph === "saas") {
    return (
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#14151a] text-[#ffa3e0] shadow-sm">
        <FileCheck2 className="h-6 w-6" aria-hidden="true" />
      </div>
    );
  }
  if (glyph === "coffee") {
    return (
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#14151a] text-[#79eca8] shadow-sm">
        <Flame className="h-6 w-6" aria-hidden="true" />
      </div>
    );
  }
  return (
    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#14151a] text-white shadow-sm">
      <RefreshCw className="h-6 w-6" aria-hidden="true" />
    </div>
  );
}

const PRESET_DOT_COLORS: Record<string, string> = {
  "whatsapp-web-dev": "#eab308",
  "saas-ui-ux-email": "#ec4899",
  "coffee-landing-chat": "#2563eb",
};

export function LandingPage() {
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const [hasSavedSession, setHasSavedSession] = useState(false);
  const [deckIndex, setDeckIndex] = useState(1);
  const [activePreview, setActivePreview] = useState<WorkspacePreviewKey>("audit");
  const [rawInput, setRawInput] = useState("");
  const [selectedDomain, setSelectedDomain] = useState<ProjectDomain>("web_dev");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(BRIEFREADY_STORAGE_KEY);
      setHasSavedSession(Boolean(saved));
    } catch {
      setHasSavedSession(false);
    }
  }, []);

  const prevDeckIndex = (deckIndex - 1 + DECK_CARDS.length) % DECK_CARDS.length;
  const nextDeckIndex = (deckIndex + 1) % DECK_CARDS.length;
  const currentCard = DECK_CARDS[deckIndex];
  const leftCard = DECK_CARDS[prevDeckIndex];
  const rightCard = DECK_CARDS[nextDeckIndex];

  const currentPreview =
    WORKSPACE_PREVIEWS.find((item) => item.key === activePreview) ??
    WORKSPACE_PREVIEWS[0];

  const isOverLimit = rawInput.length > MAX_MESSAGE_LENGTH;

  const launchPreset = (presetId: string) => {
    router.push(`/dashboard?preset=${encodeURIComponent(presetId)}`);
  };

  const handleLoadIntoComposer = (preset: SamplePreset) => {
    setRawInput(preset.rawText);
    setSelectedDomain(preset.domain);
    const inputEl = document.getElementById("landing-message-input");
    inputEl?.focus();
  };

  const handleSubmitCustomAudit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawInput.trim() || isOverLimit) return;
    savePendingAudit({ rawText: rawInput.trim(), domain: selectedDomain });
    router.push("/dashboard?pending=1");
  };

  const handleDeckPrimaryAction = () => {
    if (currentCard.presetId) {
      launchPreset(currentCard.presetId);
    } else {
      document.getElementById("demo")?.scrollIntoView({ behavior: "smooth" });
      window.setTimeout(() => {
        document.getElementById("landing-message-input")?.focus();
      }, 350);
    }
  };

  return (
    <div className="min-h-screen bg-white text-[var(--ink-primary)] overflow-x-clip">
      {/* Compact Single-Line Sticky Header */}
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-[background-color,border-color,backdrop-filter] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          scrolled
            ? "border-b border-[var(--border-subtle)] bg-white/90 backdrop-blur-md"
            : "border-b border-transparent bg-transparent"
        }`}
      >
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4 px-5 sm:px-8">
          <BrandMark href="/" />

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-1.5"
          >
            {[
              { href: "#demo", label: "Try demo" },
              { href: "#workspace", label: "Workspace" },
              { href: "#how-it-works", label: "How it works" },
              { href: "#guarantees", label: "Guarantees" },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="rounded-full bg-[var(--bg-canvas)] px-4 py-1.5 text-[14px] font-medium text-[var(--ink-secondary)] transition-[background-color,color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[var(--bg-muted)] hover:text-[var(--ink-primary)]"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-obsidian)] px-4 py-2 text-[14px] font-semibold text-white shadow-[var(--shadow-xs)] transition-[transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:opacity-90 active:scale-[0.98]"
            >
              <span>{hasSavedSession ? "Resume studio" : "Open studio"}</span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Stage: Bleeds seamlessly to y = 0 behind borderless header */}
        <section className="relative overflow-hidden bg-white pt-24 pb-10 sm:pt-28 sm:pb-14">
          {/* Concentric Subtle Orbital Dotted Rings (OrbitBridge Signature Geometry) */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1200 760"
            fill="none"
            className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 h-[760px] w-[1200px] opacity-80"
          >
            <circle
              cx="600"
              cy="410"
              r="210"
              stroke="#e5e8ef"
              strokeWidth="1.25"
              strokeDasharray="3 7"
            />
            <circle
              cx="600"
              cy="410"
              r="340"
              stroke="#e5e8ef"
              strokeWidth="1.25"
              strokeDasharray="3 8"
            />
            <circle
              cx="600"
              cy="410"
              r="470"
              stroke="#eaedf3"
              strokeWidth="1.25"
              strokeDasharray="3 9"
            />
            <ellipse
              cx="600"
              cy="410"
              rx="540"
              ry="240"
              stroke="#eff1f5"
              strokeWidth="1.2"
              strokeDasharray="2 7"
            />
          </svg>

          <div className="relative mx-auto max-w-[1280px] px-5 sm:px-8">
            {/* Concise 1-2 line lead copy */}
            <p className="mx-auto max-w-md text-center text-[15px] leading-snug font-medium text-[var(--ink-secondary)]">
              Extract verbatim client facts, catch vague scope traps, and build
              an editable brief before you quote.
            </p>

            {/* Monumental Centered Display Headline + Inline Sculptural Token + Tilted Pill CTA */}
            <div className="mt-6 flex flex-col items-center text-center">
              <h1 className="font-display text-[clamp(3rem,8vw,6.25rem)] font-bold leading-[0.94] tracking-[-0.045em] text-[var(--ink-primary)]">
                <span className="inline-flex flex-wrap items-center justify-center gap-x-4 gap-y-3 sm:gap-x-6">
                  <span>TURN</span>
                  {/* Inline sculptural verified-scope emblem */}
                  <span
                    className="relative inline-flex h-[0.92em] w-[0.92em] items-center justify-center rounded-[22px] bg-[var(--bg-obsidian)] text-white shadow-[var(--shadow-md)] align-middle"
                    aria-hidden="true"
                  >
                    <span className="absolute -top-1.5 -right-1.5 flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full bg-[#79eca8] text-[#14151a] shadow-sm">
                      <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4 stroke-[3]" />
                    </span>
                    <svg
                      viewBox="0 0 40 40"
                      className="h-[54%] w-[54%]"
                      fill="none"
                    >
                      <rect
                        x="6"
                        y="5"
                        width="28"
                        height="30"
                        rx="6"
                        stroke="currentColor"
                        strokeWidth="2.6"
                      />
                      <path
                        d="M13 15.5H27"
                        stroke="currentColor"
                        strokeWidth="2.6"
                        strokeLinecap="round"
                      />
                      <path
                        d="M13 22H22"
                        stroke="#ffe81a"
                        strokeWidth="2.6"
                        strokeLinecap="round"
                      />
                      <path
                        d="M13 28.5H19"
                        stroke="#ffa3e0"
                        strokeWidth="2.6"
                        strokeLinecap="round"
                      />
                    </svg>
                  </span>
                  <a
                    href="#demo"
                    className="inline-flex items-center gap-2 rounded-full bg-[var(--bg-obsidian)] px-6 py-3 sm:px-7 sm:py-3.5 font-sans text-[15px] sm:text-[16px] font-semibold tracking-normal text-white shadow-[var(--shadow-cta)] -rotate-[5deg] transition-[transform,background-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:rotate-0 hover:bg-[#23252f] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-primary)]"
                  >
                    <span>Try a demo</span>
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                </span>
                <span className="mt-2 block">CHATS TO BRIEFS!</span>
              </h1>
            </div>

            {/* Interactive Fanned Chromatic Demo Deck (OrbitBridge Hero Stage) */}
            <div className="relative mx-auto mt-10 sm:mt-12 flex max-w-[780px] items-center justify-center">
              <button
                type="button"
                onClick={() => setDeckIndex(prevDeckIndex)}
                aria-label={`View ${leftCard.title} demo card`}
                className="z-20 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-white text-[var(--ink-primary)] shadow-[var(--shadow-xs)] transition-[transform,border-color,background-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-canvas)] active:scale-95"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>

              <div className="relative mx-3 sm:mx-8 flex min-h-[296px] sm:h-[304px] w-full max-w-[540px] items-end justify-center">
                {/* Left Fanned Card */}
                <button
                  type="button"
                  onClick={() => setDeckIndex(prevDeckIndex)}
                  aria-label={`Select ${leftCard.title}`}
                  className={`hidden sm:flex absolute left-3 bottom-0 h-[232px] w-[196px] -rotate-[13deg] flex-col justify-end rounded-[24px] p-5 text-left shadow-[var(--shadow-sm)] transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1.5 ${leftCard.bgClass}`}
                >
                  <span className="font-display text-[22px] font-bold tracking-[-0.03em] [writing-mode:vertical-rl] rotate-180 self-start">
                    {leftCard.shortTitle}
                  </span>
                </button>

                {/* Right Fanned Card */}
                <button
                  type="button"
                  onClick={() => setDeckIndex(nextDeckIndex)}
                  aria-label={`Select ${rightCard.title}`}
                  className={`hidden sm:flex absolute right-3 bottom-0 h-[232px] w-[196px] rotate-[13deg] flex-col justify-end items-end rounded-[24px] p-5 text-right shadow-[var(--shadow-sm)] transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1.5 ${rightCard.bgClass}`}
                >
                  <span className="font-display text-[22px] font-bold tracking-[-0.03em] [writing-mode:vertical-rl]">
                    {rightCard.shortTitle}
                  </span>
                </button>

                {/* Center Active Chromatic Card */}
                <div
                  className={`relative z-10 flex min-h-[288px] sm:h-[292px] w-full max-w-[300px] flex-col items-center justify-between gap-4 rounded-[26px] p-6 text-center shadow-[var(--shadow-md)] transition-[transform,background-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${currentCard.bgClass}`}
                >
                  <DeckGlyph glyph={currentCard.glyph} />

                  <div className="space-y-1.5">
                    <h2 className="font-display text-[26px] font-bold tracking-[-0.03em] leading-tight">
                      {currentCard.title}
                    </h2>
                    <p className="text-[14px] leading-snug opacity-90">
                      {currentCard.summary}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleDeckPrimaryAction}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#14151a] px-5 py-2.5 text-[14px] font-semibold text-white transition-[transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:opacity-90 active:scale-[0.98]"
                  >
                    <span>{currentCard.ctaLabel}</span>
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setDeckIndex(nextDeckIndex)}
                aria-label={`View ${rightCard.title} demo card`}
                className="z-20 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-white text-[var(--ink-primary)] shadow-[var(--shadow-xs)] transition-[transform,border-color,background-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-canvas)] active:scale-95"
              >
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>

        {/* Quick-Access Interactive Demo Dock + Live Custom Input */}
        <section
          id="demo"
          className="scroll-mt-20 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-16 sm:py-24"
        >
          <div className="mx-auto max-w-[1280px] px-5 sm:px-8 space-y-10">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl space-y-2.5">
                <h2 className="font-display text-[clamp(2rem,4vw,2.75rem)] font-bold leading-[1.06] tracking-[-0.035em] text-[var(--ink-primary)]">
                  Try any messy client message in one click.
                </h2>
                <p className="text-[15px] leading-relaxed text-[var(--ink-muted)] max-w-[60ch]">
                  Pick a realistic pre-loaded thread below to launch the live
                  studio immediately, or paste your own WhatsApp, email, or
                  Slack chat into the box.
                </p>
              </div>
              <p className="text-[14px] font-medium text-[var(--ink-muted)] tabular-nums">
                3 demo threads · Instant browser audit
              </p>
            </div>

            {/* 3 One-Click Demo Cards (OrbitBridge Demo Dock Aesthetic) */}
            <div className="grid gap-4 md:grid-cols-3">
              {SAMPLE_PRESETS.map((preset) => (
                <article
                  key={preset.id}
                  className="group flex flex-col justify-between rounded-[22px] border border-[var(--border-subtle)] bg-white p-5 shadow-[var(--shadow-xs)] transition-[transform,border-color,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-sm)]"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{
                            backgroundColor:
                              PRESET_DOT_COLORS[preset.id] ?? "#2563eb",
                          }}
                          aria-hidden="true"
                        />
                        <h3 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
                          {preset.label}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => launchPreset(preset.id)}
                        aria-label={`Launch ${preset.label} in studio`}
                        className="shrink-0 rounded-full p-1.5 text-[var(--ink-muted)] transition-[background-color,color] duration-150 group-hover:bg-[var(--bg-canvas)] group-hover:text-[var(--ink-primary)]"
                      >
                        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    <p className="text-[14px] text-[var(--ink-muted)]">
                      {preset.channel} · {preset.clientPersona}
                    </p>

                    <p className="text-[14px] leading-relaxed text-[var(--ink-secondary)] line-clamp-3">
                      &ldquo;{preset.rawText}&rdquo;
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
                    <button
                      type="button"
                      onClick={() => launchPreset(preset.id)}
                      className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[var(--ink-primary)] transition-colors duration-150 hover:text-[var(--accent-primary)]"
                    >
                      <span>Run live audit</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleLoadIntoComposer(preset)}
                      className="text-[14px] font-medium text-[var(--ink-muted)] transition-colors duration-150 hover:text-[var(--ink-primary)]"
                    >
                      Edit text first
                    </button>
                  </div>
                </article>
              ))}
            </div>

            {/* Direct Custom Message Composer */}
            <form
              onSubmit={handleSubmitCustomAudit}
              className="rounded-[24px] border border-[var(--border-subtle)] bg-white p-6 sm:p-8 shadow-[var(--shadow-sm)] space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-[20px] font-semibold tracking-[-0.025em] text-[var(--ink-primary)]">
                    Or paste your own client thread
                  </h3>
                  <p className="mt-1 text-[14px] text-[var(--ink-muted)]">
                    Choose a domain lens so BriefReady checks for the right missing specs.
                  </p>
                </div>

                {/* Connected Segmented Domain Toggle */}
                <div
                  role="radiogroup"
                  aria-label="Project domain"
                  className="inline-flex flex-wrap items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1"
                >
                  {DOMAIN_OPTIONS.map((opt) => {
                    const active = selectedDomain === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setSelectedDomain(opt.value)}
                        className={`rounded-full px-3.5 py-1.5 text-[14px] font-medium transition-[background-color,color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          active
                            ? "bg-[var(--bg-obsidian)] text-white shadow-[var(--shadow-xs)]"
                            : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="landing-message-input" className="sr-only">
                  Raw client message
                </label>
                <textarea
                  id="landing-message-input"
                  rows={5}
                  value={rawInput}
                  onChange={(e) => setRawInput(e.target.value)}
                  placeholder="Paste the client's raw WhatsApp, email, or Slack message here with typos, slang, and contradictions intact..."
                  className="w-full rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 px-4 py-3.5 text-[15px] leading-relaxed text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]/80 transition-[border-color,background-color] duration-150 focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="text-[14px] text-[var(--ink-muted)] tabular-nums">
                  <span
                    className={
                      isOverLimit
                        ? "font-semibold text-[var(--status-missing-text)]"
                        : ""
                    }
                  >
                    {rawInput.length.toLocaleString()} /{" "}
                    {MAX_MESSAGE_LENGTH.toLocaleString()} characters
                  </span>
                  {" · "}Stateless browser session
                </p>

                <button
                  type="submit"
                  disabled={!rawInput.trim() || isOverLimit}
                  className="inline-flex items-center gap-2 rounded-full bg-[var(--bg-obsidian)] px-6 py-3 text-[15px] font-semibold text-white shadow-[var(--shadow-sm)] transition-[transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:opacity-90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span>Run fact-verified audit</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </form>
          </div>
        </section>

        {/* Interactive Workspace Preview Switcher (OrbitBridge Platform Section) */}
        <section
          id="workspace"
          className="scroll-mt-20 border-t border-[var(--border-subtle)] bg-white py-16 sm:py-24"
        >
          <div className="mx-auto max-w-[1280px] px-5 sm:px-8 space-y-10">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-xl space-y-2.5">
                <h2 className="font-display text-[clamp(2rem,4vw,2.75rem)] font-bold leading-[1.06] tracking-[-0.035em] text-[var(--ink-primary)]">
                  Explore what the studio verifies before kickoff.
                </h2>
                <p className="text-[15px] leading-relaxed text-[var(--ink-muted)]">
                  Switch between the four core studio views to inspect how raw
                  client messages become signed deliverables.
                </p>
              </div>

              {/* Connected Pill Tab Bar */}
              <div
                role="tablist"
                aria-label="Studio workspace previews"
                className="inline-flex flex-wrap items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1.5 self-start lg:self-auto"
              >
                {WORKSPACE_PREVIEWS.map((tab) => {
                  const selected = activePreview === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setActivePreview(tab.key)}
                      className={`rounded-full px-4 py-2 text-[14px] font-semibold transition-[background-color,color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        selected
                          ? "bg-[var(--bg-obsidian)] text-white shadow-[var(--shadow-pill)]"
                          : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-12 items-stretch">
              {/* Left Detail Card */}
              <div className="lg:col-span-7 flex flex-col justify-between rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/65 p-7 sm:p-8">
                <div>
                  <h3 className="font-display text-[24px] font-semibold tracking-[-0.025em] text-[var(--ink-primary)]">
                    {currentPreview.headline}
                  </h3>
                  <p className="mt-2.5 text-[15px] leading-relaxed text-[var(--ink-muted)] max-w-[60ch]">
                    {currentPreview.description}
                  </p>

                  <div className="mt-7 divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
                    {currentPreview.rows.map((row) => (
                      <div key={row.title} className="py-4">
                        <h4 className="font-display text-[16px] font-semibold text-[var(--ink-primary)]">
                          {row.title}
                        </h4>
                        <p className="mt-1 text-[15px] leading-relaxed text-[var(--ink-muted)]">
                          {row.copy}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-6 pt-2">
                  <Link
                    href={currentPreview.ctaHref}
                    className="inline-flex items-center gap-2 rounded-full bg-[var(--bg-obsidian)] px-5 py-2.5 text-[14px] font-semibold text-white transition-[transform,opacity] duration-150 hover:opacity-90 active:scale-[0.98]"
                  >
                    <span>{currentPreview.ctaLabel}</span>
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              {/* Right Diagonal-Striped Visual Benchmark Card (OrbitBridge Signature Chart) */}
              <div className="lg:col-span-5 flex flex-col justify-between rounded-[24px] border border-[var(--border-subtle)] bg-white p-7 sm:p-8 shadow-[var(--shadow-sm)]">
                <div>
                  <h3 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
                    Deterministic engine profile
                  </h3>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--ink-muted)]">
                    Measured guarantees enforced locally on every audit and
                    follow-up reconciliation.
                  </p>

                  {/* 4 Diagonal-Striped Columns */}
                  <div className="mt-8 grid grid-cols-4 gap-3 items-end h-[180px]">
                    {currentPreview.bars.map((bar) => (
                      <div
                        key={bar.label}
                        className="flex h-full flex-col items-center justify-end gap-2"
                      >
                        <span className="text-[14px] font-semibold text-[var(--ink-primary)] tabular-nums">
                          {bar.value}
                        </span>
                        <div className="w-full flex-1 flex items-end">
                          <div
                            className={`w-full rounded-[16px] transition-[height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${bar.stripeClass}`}
                            style={{ height: `${bar.heightPercent}%` }}
                          />
                        </div>
                        <span className="text-[13px] font-medium text-[var(--ink-muted)] text-center leading-tight">
                          {bar.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-8 border-t border-[var(--border-subtle)] pt-5">
                  <h4 className="text-[14px] font-semibold text-[var(--ink-primary)]">
                    Included in {currentPreview.label}
                  </h4>
                  <ul className="mt-3 space-y-2 text-[15px] text-[var(--ink-secondary)]">
                    {currentPreview.highlights.map((bullet) => (
                      <li key={bullet} className="flex items-start gap-2.5">
                        <span
                          className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-primary)]"
                          aria-hidden="true"
                        />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Three-Step Workflow Section (OrbitBridge Loop Section) */}
        <section
          id="how-it-works"
          className="scroll-mt-20 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-16 sm:py-24"
        >
          <div className="mx-auto max-w-[1280px] px-5 sm:px-8 space-y-10">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl space-y-2.5">
                <h2 className="font-display text-[clamp(2rem,4vw,2.75rem)] font-bold leading-[1.06] tracking-[-0.035em] text-[var(--ink-primary)]">
                  How one messy message turns into a signed scope.
                </h2>
                <p className="text-[15px] leading-relaxed text-[var(--ink-muted)]">
                  Follow three deterministic steps across any pre-loaded demo or
                  your own client conversation.
                </p>
              </div>
              <p className="text-[14px] font-medium text-[var(--ink-muted)] tabular-nums">
                6 brief sections · 4 export formats · 0 invented details
              </p>
            </div>

            <div className="grid gap-5 md:grid-cols-3">
              {[
                {
                  stepLabel: "Step 1: Audit raw message",
                  title: "Verify quotes and expose traps",
                  body: "Paste a rambling WhatsApp or email thread. BriefReady locks the source verbatim, tags confirmed requirements with exact offsets, and highlights vague traps like modern or ASAP.",
                  linkText: "Try the Bakery thread",
                  href: "/dashboard?preset=whatsapp-web-dev",
                },
                {
                  stepLabel: "Step 2: Grill open gaps",
                  title: "Triage high-risk blockers fast",
                  body: "Run Grill Mode to clear ambiguities ranked by delivery risk. Fill in decisions you already know as Freelancer-Clarified, or queue focused questions for the client.",
                  linkText: "Try the SaaS email",
                  href: "/dashboard?preset=saas-ui-ux-email",
                },
                {
                  stepLabel: "Step 3: Reconcile and export",
                  title: "Diff replies and ship the brief",
                  body: "Paste the client's follow-up reply to resolve open gaps automatically, unblock your deliverables checklist, and export a clean Markdown or print PDF brief.",
                  linkText: "Try the Coffee launch",
                  href: "/dashboard?preset=coffee-landing-chat",
                },
              ].map((step) => (
                <article
                  key={step.stepLabel}
                  className="flex flex-col justify-between rounded-[24px] border border-[var(--border-subtle)] bg-white p-7 shadow-[var(--shadow-xs)]"
                >
                  <div className="space-y-3">
                    <p className="text-[14px] font-semibold text-[var(--accent-primary)]">
                      {step.stepLabel}
                    </p>
                    <h3 className="font-display text-[21px] font-semibold tracking-[-0.025em] text-[var(--ink-primary)]">
                      {step.title}
                    </h3>
                    <p className="text-[15px] leading-relaxed text-[var(--ink-muted)]">
                      {step.body}
                    </p>
                  </div>

                  <div className="mt-7 pt-2">
                    <Link
                      href={step.href}
                      className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[var(--ink-primary)] transition-colors duration-150 hover:text-[var(--accent-primary)]"
                    >
                      <span>{step.linkText}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* High-Contrast Obsidian Guarantees Band (OrbitBridge Trust Section) */}
        <section
          id="guarantees"
          className="scroll-mt-20 bg-[var(--bg-obsidian)] text-white"
        >
          {/* Capability Marquee */}
          <div className="overflow-hidden border-b border-white/10 py-4">
            <div className="animate-marquee flex items-center gap-8 text-[14px] font-medium text-white/75">
              {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
                <span key={`${item}-${idx}`} className="inline-flex items-center gap-8 whitespace-nowrap">
                  <span>{item}</span>
                  <span className="h-1 w-1 rounded-full bg-white/35" aria-hidden="true" />
                </span>
              ))}
            </div>
          </div>

          <div className="mx-auto max-w-[1280px] px-5 py-20 sm:px-8 sm:py-24 space-y-12">
            <div className="max-w-2xl space-y-3">
              <h2 className="font-display text-[clamp(2rem,4.2vw,3rem)] font-bold leading-[1.06] tracking-[-0.035em] text-white">
                Built to refuse guesswork, even when client messages are chaos.
              </h2>
              <p className="text-[15px] leading-relaxed text-white/75 max-w-[60ch]">
                Most AI brief generators quietly invent timelines, tech stacks,
                and pricing tiers. BriefReady enforces deterministic checks so
                every requirement has proof or an explicit warning.
              </p>
            </div>

            <div className="grid gap-8 md:grid-cols-3">
              {[
                {
                  title: "Verbatim proof or nothing",
                  body: "Every confirmed claim must map to an exact substring inside the original client thread. If a quote cannot be verified, it is downgraded to unconfirmed automatically.",
                },
                {
                  title: "AI surfaces gaps, you decide",
                  body: "BriefReady separates Client-Quoted facts from Freelancer-Clarified notes and To be confirmed blockers so your client never sees invented promises.",
                },
                {
                  title: "Browser-only stateless sessions",
                  body: "Your client conversations stay strictly inside your browser's local storage. Clear the session anytime with zero database retention or account signup.",
                },
              ].map((pillar) => (
                <div
                  key={pillar.title}
                  className="border-t border-white/15 pt-6 space-y-2.5"
                >
                  <h3 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-white">
                    {pillar.title}
                  </h3>
                  <p className="text-[15px] leading-relaxed text-white/70">
                    {pillar.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-[var(--border-subtle)] bg-white py-12">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-3 lg:col-span-2">
              <BrandMark href="/" />
              <p className="max-w-sm text-[14px] leading-relaxed text-[var(--ink-muted)]">
                Fact-verified requirement auditing, rapid scope triage, and
                multi-turn reply reconciliation for freelancers and studios.
              </p>
            </div>

            <div className="space-y-2.5">
              <h3 className="font-display text-[15px] font-semibold text-[var(--ink-primary)]">
                Quick Demos
              </h3>
              <ul className="space-y-2 text-[14px] text-[var(--ink-muted)]">
                {SAMPLE_PRESETS.map((preset) => (
                  <li key={preset.id}>
                    <Link
                      href={`/dashboard?preset=${preset.id}`}
                      className="transition-colors duration-150 hover:text-[var(--ink-primary)]"
                    >
                      {preset.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2.5">
              <h3 className="font-display text-[15px] font-semibold text-[var(--ink-primary)]">
                Studio
              </h3>
              <ul className="space-y-2 text-[14px] text-[var(--ink-muted)]">
                <li>
                  <Link
                    href="/dashboard"
                    className="transition-colors duration-150 hover:text-[var(--ink-primary)]"
                  >
                    Open Dashboard
                  </Link>
                </li>
                <li>
                  <a
                    href="#demo"
                    className="transition-colors duration-150 hover:text-[var(--ink-primary)]"
                  >
                    Paste Custom Message
                  </a>
                </li>
                <li>
                  <a
                    href="#guarantees"
                    className="transition-colors duration-150 hover:text-[var(--ink-primary)]"
                  >
                    Verification Guarantees
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-6 text-[14px] text-[var(--ink-muted)]">
            <p>BriefReady · Fact-Verified Scope Studio</p>
            <p>Stateless browser session · No account required</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
