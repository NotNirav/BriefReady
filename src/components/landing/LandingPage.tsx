"use client";

import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  FileCheck2,
  Flame,
  MessageSquareQuote,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { BrandMark } from "@/components/landing/BrandMark";
import { HeroInteractiveFigure } from "@/components/landing/HeroInteractiveFigure";
import { BRIEFREADY_STORAGE_KEY } from "@/hooks/useBriefState";
import { MAX_MESSAGE_LENGTH } from "@/lib/core/apiContracts";
import { savePendingAudit } from "@/lib/utils/pendingAudit";
import { AttachmentDropzone } from "@/components/studio/AttachmentDropzone";
import { useAttachment } from "@/hooks/useAttachment";
import { SAMPLE_PRESETS, type SamplePreset } from "@/lib/data/samplePresets";
import type { ProjectDomain } from "@/lib/core/schemas";
import { scanVagueTerms } from "@/lib/core/vagueLexicon";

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
  glyph: "bakery" | "saas" | "coffee" | "custom";
}

const DECK_CARDS: DeckCard[] = [
  {
    id: "bakery",
    presetId: "whatsapp-web-dev",
    shortTitle: "Web Dev",
    title: "Bakery WhatsApp",
    summary:
      "Flags 8 vague traps like modern, ASAP, and etc. into a concrete 4-page scope brief.",
    ctaLabel: "Run live audit",
    bgClass: "bg-[#ffe81a] text-[#14151a]",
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
    glyph: "custom",
  },
];

type WorkspacePreviewKey = "audit" | "brief" | "grill" | "reconcile" | "handoff";

interface WorkspacePreviewConfig {
  key: WorkspacePreviewKey;
  label: string;
  headline: string;
  description: string;
  beforeLabel: string;
  beforeSnippet: string;
  afterTitle: string;
  afterOutcomes: Array<{
    tone: "confirmed" | "unclear" | "missing" | "clarified";
    label: string;
    detail: string;
  }>;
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
    headline: "Turn subjective client fluff into verified proof and traps",
    description:
      "Every extracted fact maps to an exact character offset inside the locked message thread. Subjective trap words get flagged with concrete risk explanations.",
    beforeLabel: "Raw WhatsApp message",
    beforeSnippet:
      '"Need a modern website ASAP... similar to Blue Bottle Coffee, with online ordering and contact form etc."',
    afterTitle: "Verified audit output",
    afterOutcomes: [
      {
        tone: "unclear",
        label: "High-risk trap: ASAP",
        detail: "Pinned to exact offset [48..52] with deadline question queued.",
      },
      {
        tone: "unclear",
        label: "Scope wildcard: etc.",
        detail: "Flagged before unpaid extra features sneak into build phase.",
      },
      {
        tone: "missing",
        label: "Missing: Payment & hosting",
        detail: "Held explicitly as To be confirmed instead of guessed by AI.",
      },
    ],
    ctaLabel: "Inspect live Fact Audit",
    ctaHref: "/dashboard?preset=whatsapp-web-dev",
    bars: [
      { value: "100%", label: "Exact offsets", heightPercent: 94, stripeClass: "stripe-blue" },
      { value: "15+", label: "Trap rules", heightPercent: 78, stripeClass: "stripe-amber" },
      { value: "100%", label: "Zero guesses", heightPercent: 92, stripeClass: "stripe-green" },
      { value: "3 tiers", label: "Risk ranking", heightPercent: 84, stripeClass: "stripe-pink" },
    ],
    highlights: [
      "Click any audit row to spotlight its exact substring in the source pane",
      "Filter by Confirmed, Unclear, or Missing directly from the bento chart",
      "Edit details inline or dismiss out-of-scope items with instant score sync",
    ],
  },
  {
    key: "brief",
    label: "Draft Brief",
    headline: "Keep provenance crystal clear across six scope sections",
    description:
      "Your editable brief tracks whether each requirement came straight from the client, was clarified by you, or is still waiting on confirmation.",
    beforeLabel: "Unverified brief risk",
    beforeSnippet:
      "Generic AI tools silently fill missing timelines, hosting stacks, and revision limits with plausible-sounding guesses.",
    afterTitle: "BriefReady provenance sheet",
    afterOutcomes: [
      {
        tone: "confirmed",
        label: "Client-quoted",
        detail: "Online ordering and contact form backed by verified quote spans.",
      },
      {
        tone: "clarified",
        label: "Freelancer-clarified",
        detail: "Decisions you confirm in Grill Mode are tagged clearly as your notes.",
      },
      {
        tone: "missing",
        label: "To be confirmed",
        detail: "Unanswered hosting, domain, and sign-off fields stay protected.",
      },
    ],
    ctaLabel: "Preview Draft Brief",
    ctaHref: "/dashboard?preset=saas-ui-ux-email",
    bars: [
      { value: "6", label: "Scope fields", heightPercent: 86, stripeClass: "stripe-blue" },
      { value: "3 tags", label: "Provenance", heightPercent: 74, stripeClass: "stripe-green" },
      { value: "4", label: "Export modes", heightPercent: 68, stripeClass: "stripe-amber" },
      { value: "100%", label: "Print ready", heightPercent: 94, stripeClass: "stripe-pink" },
    ],
    highlights: [
      "Clearing any field restores the explicit To be confirmed guard",
      "Click any brief section to refine wording inline without touching source text",
      "Export clean Markdown, plain text, or an ink-friendly PDF print sheet",
    ],
  },
  {
    key: "grill",
    label: "Grill Mode",
    headline: "Triage every high-risk gap in sixty seconds flat",
    description:
      "Step through ambiguities ranked from highest to lowest delivery risk. Confirm what you know with one tap, or queue sharp questions for the client.",
    beforeLabel: "High-risk blocker queued first",
    beforeSnippet:
      '"Payments, Forms & Backend Integrations" is missing from the thread and blocks checkout build tasks.',
    afterTitle: "Three instant triage paths",
    afterOutcomes: [
      {
        tone: "clarified",
        label: "Clarify now",
        detail: "Pick a quick option like Stripe pickup checkout to confirm immediately.",
      },
      {
        tone: "unclear",
        label: "Ask client",
        detail: "Edit the suggested question and queue it for email or WhatsApp.",
      },
      {
        tone: "confirmed",
        label: "Auto-unblock tasks",
        detail: "Dependent checklist blockers unlock live as Scope Readiness rises.",
      },
    ],
    ctaLabel: "Try Grill Mode live",
    ctaHref: "/dashboard?preset=coffee-landing-chat",
    bars: [
      { value: "High", label: "Risk first", heightPercent: 95, stripeClass: "stripe-pink" },
      { value: "3 paths", label: "Triage choices", heightPercent: 76, stripeClass: "stripe-blue" },
      { value: "Live", label: "Score update", heightPercent: 88, stripeClass: "stripe-green" },
      { value: "Keys", label: "Tab & Enter", heightPercent: 70, stripeClass: "stripe-amber" },
    ],
    highlights: [
      "Fast keyboard loop with Enter to confirm and Esc to return",
      "Pre-populated domain quick options speed up discovery call notes",
      "Dismiss irrelevant items so readiness matches real delivery risk",
    ],
  },
  {
    key: "reconcile",
    label: "Reply Reconcile",
    headline: "Paste the client follow-up and watch readiness surge live",
    description:
      "When the client sends answers back, BriefReady appends their reply to the locked thread, verifies new quotes, and flips resolved blockers to green.",
    beforeLabel: "Sample client reply #1",
    beforeSnippet:
      '"4 pages (Home, Menu, Order, Contact), Stripe checkout for local pickup only, launch target June 20, domain on Namecheap."',
    afterTitle: "Live reconciliation diff",
    afterOutcomes: [
      {
        tone: "confirmed",
        label: "Timeline & checkout confirmed",
        detail: "June 20 launch and Stripe pickup verified with exact reply quotes.",
      },
      {
        tone: "clarified",
        label: "Manual notes preserved",
        detail: "Any Freelancer-clarified edits stay protected during reconciliation.",
      },
      {
        tone: "confirmed",
        label: "Readiness jumps 21% to 75%+",
        detail: "Blocked deliverables unlock automatically in one click.",
      },
    ],
    ctaLabel: "Test 1-click reconciliation",
    ctaHref: "/dashboard?preset=whatsapp-web-dev",
    bars: [
      { value: "Multi", label: "Turn thread", heightPercent: 85, stripeClass: "stripe-blue" },
      { value: "100%", label: "Edit safe", heightPercent: 92, stripeClass: "stripe-green" },
      { value: "Auto", label: "Unblocks tasks", heightPercent: 80, stripeClass: "stripe-amber" },
      { value: "1-click", label: "Demo reply", heightPercent: 72, stripeClass: "stripe-pink" },
    ],
    highlights: [
      "Try sample client replies straight from the dashboard spotlight card",
      "Catches newly introduced vague words even inside follow-up replies",
      "Formats ready-to-send outreach for both Email and WhatsApp / Slack",
    ],
  },
  {
    key: "handoff",
    label: "Sign-Off & Sync",
    headline: "Collect client sign-off and push confirmed work straight into your stack",
    description:
      "Send a client-safe /review link with SHA-256 scope integrity, capture answers to open gaps, and sync confirmed tasks to Notion, Linear, or Slack.",
    beforeLabel: "Client review portal",
    beforeSnippet:
      '"Approved & signed off by Head of Product. Desktop 1440px + Admin/Viewer roles confirmed for July 15 demo."',
    afterTitle: "Verified studio handoff",
    afterOutcomes: [
      {
        tone: "confirmed",
        label: "SHA-256 Approved Scope Seal",
        detail: "Private freelancer notes stripped; client answers verified back into the brief.",
      },
      {
        tone: "clarified",
        label: "1-Click Notion, Linear & Slack Sync",
        detail: "Export pages, ready/blocked checklist issues, and Slack summaries cleanly.",
      },
      {
        tone: "confirmed",
        label: "Tamper-aware digest tracking",
        detail: "Any post-approval brief edit automatically flags the seal for re-confirmation.",
      },
    ],
    ctaLabel: "Try sign-off & sync",
    ctaHref: "/dashboard?preset=saas-ui-ux-email",
    bars: [
      { value: "SHA-256", label: "Scope seal", heightPercent: 95, stripeClass: "stripe-green" },
      { value: "3 apps", label: "Notion/Linear/Slack", heightPercent: 84, stripeClass: "stripe-blue" },
      { value: "0 leaks", label: "Note redaction", heightPercent: 90, stripeClass: "stripe-pink" },
      { value: "1-click", label: "Dry-run preview", heightPercent: 78, stripeClass: "stripe-amber" },
    ],
    highlights: [
      "Client portal answers merge straight back through verbatim verification",
      "Dry-run payload preview lets you inspect Notion, Linear, and Slack exports safely",
      "Strict SSRF and zero-token-storage guardrails on all integration routes",
    ],
  },
];

const MARQUEE_ITEMS = [
  "Exact Substring Offset Verification",
  "Zero Hallucinated Specifications",
  "Interactive Client Sign-Off Portal",
  "Notion, Linear & Slack Sync",
  "Deterministic Vague Scope Trap Scanner",
  "Interactive Grill Mode Triage",
  "Multi-Turn Reply Reconciliation",
  "SHA-256 Scope Integrity Seals",
];

const PRESET_CARD_THEMES: Record<
  string,
  {
    surface: string;
    border: string;
    dot: string;
    accentText: string;
    highlightBg: string;
  }
> = {
  "whatsapp-web-dev": {
    surface: "bg-[#fefce8]",
    border: "border-[#f5e699]",
    dot: "#eab308",
    accentText: "text-[#854d0e]",
    highlightBg: "bg-[#fde047]/80 text-[#14151a]",
  },
  "saas-ui-ux-email": {
    surface: "bg-[#fdf2f8]",
    border: "border-[#fbcfe8]",
    dot: "#ec4899",
    accentText: "text-[#9d174d]",
    highlightBg: "bg-[#f9a8d4]/80 text-[#14151a]",
  },
  "coffee-landing-chat": {
    surface: "bg-[#eff6ff]",
    border: "border-[#bfdbfe]",
    dot: "#2563eb",
    accentText: "text-[#1e40af]",
    highlightBg: "bg-[#93c5fd]/75 text-[#14151a]",
  },
};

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

function renderHighlightedTraps(
  rawText: string,
  highlightClass: string
): React.ReactNode {
  const matches = scanVagueTerms(rawText, 0)
    .filter((item) => item.quoteSpan)
    .map((item) => item.quoteSpan!)
    .sort((a, b) => a.start - b.start);

  if (matches.length === 0) return rawText;

  const nodes: React.ReactNode[] = [];
  let cursor = 0;

  for (const span of matches) {
    if (span.start < cursor) continue;
    if (span.start > cursor) {
      nodes.push(rawText.slice(cursor, span.start));
    }
    nodes.push(
      <mark
        key={`${span.start}-${span.end}`}
        className={`rounded px-1 py-0.5 font-semibold ${highlightClass}`}
      >
        {rawText.slice(span.start, span.end)}
      </mark>
    );
    cursor = span.end;
  }

  if (cursor < rawText.length) {
    nodes.push(rawText.slice(cursor));
  }

  return nodes;
}

export function LandingPage() {
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const [hasSavedSession, setHasSavedSession] = useState(false);
  const [deckIndex, setDeckIndex] = useState(0);
  const [activePreview, setActivePreview] =
    useState<WorkspacePreviewKey>("audit");
  const [rawInput, setRawInput] = useState("");
  const upload = useAttachment(rawInput);
  const [storageError, setStorageError] = useState(false);
  const [selectedDomain, setSelectedDomain] =
    useState<ProjectDomain>("web_dev");
  const [heroParallax, setHeroParallax] = useState({ x: 0, y: 0 });
  const [cycleTrapIdx, setCycleTrapIdx] = useState(0);
  const HERO_TRAPS = ["modern", "ASAP", "simple", "etc."];

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) return;
    const timer = window.setInterval(() => {
      setCycleTrapIdx((prev) => (prev + 1) % 4);
    }, 2200);
    return () => window.clearInterval(timer);
  }, []);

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

  const liveDetectedTraps = useMemo(() => {
    if (!upload.message.rawText.trim()) return [];
    return scanVagueTerms(upload.message.rawText, 0);
  }, [upload.message.rawText]);

  const prevDeckIndex = (deckIndex - 1 + DECK_CARDS.length) % DECK_CARDS.length;
  const nextDeckIndex = (deckIndex + 1) % DECK_CARDS.length;
  const currentCard = DECK_CARDS[deckIndex];
  const leftCard = DECK_CARDS[prevDeckIndex];
  const rightCard = DECK_CARDS[nextDeckIndex];

  const currentPreview =
    WORKSPACE_PREVIEWS.find((item) => item.key === activePreview) ??
    WORKSPACE_PREVIEWS[0];

  const { isOverLimit } = upload;

  const launchPreset = (presetId: string) => {
    router.push(`/dashboard?preset=${encodeURIComponent(presetId)}`);
  };

  const handleLoadIntoComposer = (preset: SamplePreset) => {
    upload.reset();
    setRawInput(preset.rawText);
    setSelectedDomain(preset.domain);
    const inputEl = document.getElementById("landing-message-input");
    inputEl?.focus();
  };

  const handleSubmitCustomAudit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!upload.canSubmit) return;
    if (!savePendingAudit({ rawText: rawInput.trim(), domain: selectedDomain, attachment: upload.attachment })) {
      setStorageError(true);
      return;
    }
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
        {/* Hero Stage: Fits cleanly within both 1280x800 and 1440x900 viewports */}
        <section
          onPointerMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const nx = (e.clientX - rect.left) / rect.width - 0.5;
            const ny = (e.clientY - rect.top) / rect.height - 0.5;
            setHeroParallax({ x: nx * 18, y: ny * 14 });
          }}
          onPointerLeave={() => setHeroParallax({ x: 0, y: 0 })}
          className="relative flex min-h-[min(100dvh,860px)] flex-col justify-center overflow-hidden bg-white pt-20 pb-8 sm:pt-24 sm:pb-10"
        >
          {/* Concentric Orbital Dotted Rings */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1200 760"
            fill="none"
            className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 h-[760px] w-[1200px] opacity-90"
          >
            <circle
              cx="600"
              cy="390"
              r="210"
              stroke="#e1e5ef"
              strokeWidth="1.25"
              strokeDasharray="3 7"
            />
            <circle
              cx="600"
              cy="390"
              r="340"
              stroke="#e5e8ef"
              strokeWidth="1.25"
              strokeDasharray="3 8"
            />
            <circle
              cx="600"
              cy="390"
              r="470"
              stroke="#eaedf3"
              strokeWidth="1.25"
              strokeDasharray="3 9"
            />
            <ellipse
              cx="600"
              cy="390"
              rx="540"
              ry="240"
              stroke="#eff1f5"
              strokeWidth="1.2"
              strokeDasharray="2 7"
            />
          </svg>

          {/* Parallax 3D Orbiting Objects (Properly scaled for desktop viewports) */}
          <div
            aria-hidden="true"
            className="pointer-events-none hidden lg:flex absolute left-[5%] xl:left-[10%] top-[48%] h-24 w-24 xl:h-28 xl:w-28 items-center justify-center rounded-[26px] border border-[#e7e9ef]/80 bg-white/85 p-3 shadow-[0_16px_32px_-14px_rgba(20,21,26,0.16)] backdrop-blur-xs"
            style={{
              transform: `translate3d(${heroParallax.x * -1.1}px, ${heroParallax.y * -1.1}px, 0) rotate(-7deg)`,
              transition: "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            <Image
              src="/visuals/float-loupe.jpg"
              alt=""
              width={96}
              height={96}
              className="h-full w-full object-contain brightness-[1.04] contrast-[1.06] mix-blend-multiply select-none"
            />
          </div>

          <div
            aria-hidden="true"
            className="pointer-events-none hidden lg:flex absolute right-[5%] xl:right-[10%] top-[20%] h-24 w-24 xl:h-28 xl:w-28 items-center justify-center rounded-[26px] border border-[#e7e9ef]/80 bg-white/85 p-3 shadow-[0_16px_32px_-14px_rgba(22,163,74,0.22)] backdrop-blur-xs"
            style={{
              transform: `translate3d(${heroParallax.x * 1.15}px, ${heroParallax.y * 0.95}px, 0) rotate(7deg)`,
              transition: "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            <Image
              src="/visuals/float-seal.jpg"
              alt=""
              width={96}
              height={96}
              className="h-full w-full object-contain brightness-[1.04] contrast-[1.06] mix-blend-multiply select-none"
            />
          </div>

          <div className="relative mx-auto w-full max-w-[1280px] px-5 sm:px-8">
            <p className="animate-hero-reveal mx-auto max-w-lg text-center text-[15px] leading-snug font-medium text-[var(--ink-secondary)]">
              Catch vague traps like{" "}
              <span
                key={HERO_TRAPS[cycleTrapIdx]}
                className="animate-word-pop inline-block rounded-md bg-[#fef08a] px-1.5 py-0.5 font-semibold text-[#14151a]"
              >
                &ldquo;{HERO_TRAPS[cycleTrapIdx]}&rdquo;
              </span>{" "}
              and turn raw client chats into a fact-verified brief before you
              quote.
            </p>

            {/* Monumental Display Headline + Interactive 3D Companion Medallion + Tilted Obsidian Pill */}
            <div className="mt-5 sm:mt-6 flex flex-col items-center text-center">
              <h1 className="font-display text-[clamp(2.75rem,6.8vw,5.5rem)] font-bold leading-[0.95] tracking-[-0.045em] text-[var(--ink-primary)]">
                <span
                  className="animate-hero-reveal inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-3 sm:gap-x-5"
                  style={{ animationDelay: "70ms" }}
                >
                  <span>TURN</span>
                  <HeroInteractiveFigure />
                  <a
                    href="#demo"
                    className="inline-flex items-center gap-2 rounded-full bg-[var(--bg-obsidian)] px-6 py-3 sm:px-7 sm:py-3.5 font-sans text-[15px] sm:text-[16px] font-semibold tracking-normal text-white shadow-[var(--shadow-cta)] -rotate-[5deg] transition-[transform,background-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:rotate-0 hover:scale-[1.03] hover:bg-[#23252f] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-primary)]"
                  >
                    <span>Try a demo</span>
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                </span>
                <span
                  className="animate-hero-reveal mt-2.5 block"
                  style={{ animationDelay: "150ms" }}
                >
                  CHATS TO BRIEFS!
                </span>
              </h1>
            </div>

            {/* Interactive Fanned Chromatic Demo Deck */}
            <div
              className="animate-hero-reveal relative mx-auto mt-8 sm:mt-9 flex max-w-[760px] items-center justify-center"
              style={{ animationDelay: "220ms" }}
            >
              <button
                type="button"
                onClick={() => setDeckIndex(prevDeckIndex)}
                aria-label={`View ${leftCard.title} demo card`}
                className="z-20 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-white text-[var(--ink-primary)] shadow-[var(--shadow-xs)] transition-[transform,border-color,background-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-canvas)] active:scale-95"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>

              <div className="relative mx-3 sm:mx-6 flex min-h-[268px] sm:h-[272px] w-full max-w-[520px] items-end justify-center">
                {/* Left Fanned Card */}
                <button
                  type="button"
                  onClick={() => setDeckIndex(prevDeckIndex)}
                  aria-label={`Select ${leftCard.title}`}
                  className={`hidden sm:flex absolute left-4 bottom-0 h-[214px] w-[184px] -rotate-[11deg] flex-col justify-start rounded-[24px] p-4 text-left shadow-[var(--shadow-sm)] transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-2 hover:-rotate-[8deg] ${leftCard.bgClass}`}
                >
                  <span className="font-display text-[17px] font-bold tracking-[-0.02em]">
                    {leftCard.shortTitle}
                  </span>
                </button>

                {/* Right Fanned Card */}
                <button
                  type="button"
                  onClick={() => setDeckIndex(nextDeckIndex)}
                  aria-label={`Select ${rightCard.title}`}
                  className={`hidden sm:flex absolute right-4 bottom-0 h-[214px] w-[184px] rotate-[11deg] flex-col justify-start items-end rounded-[24px] p-4 text-right shadow-[var(--shadow-sm)] transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-2 hover:rotate-[8deg] ${rightCard.bgClass}`}
                >
                  <span className="font-display text-[17px] font-bold tracking-[-0.02em]">
                    {rightCard.shortTitle}
                  </span>
                </button>

                {/* Center Active Chromatic Card */}
                <div
                  key={currentCard.id}
                  className={`animate-word-pop relative z-10 flex min-h-[260px] sm:h-[266px] w-full max-w-[306px] flex-col items-center justify-between gap-3.5 rounded-[26px] p-6 text-center shadow-[var(--shadow-md)] transition-[transform,background-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 ${currentCard.bgClass}`}
                >
                  <DeckGlyph glyph={currentCard.glyph} />

                  <div className="space-y-1">
                    <h2 className="font-display text-[24px] font-bold tracking-[-0.03em] leading-tight">
                      {currentCard.title}
                    </h2>
                    <p className="text-[13.5px] leading-snug opacity-90">
                      {currentCard.summary}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleDeckPrimaryAction}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#14151a] px-5 py-2 text-[14px] font-semibold text-white transition-[transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:opacity-90 active:scale-[0.98]"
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

        {/* Chromatic Quick-Access Demo Dock + Live X-Ray Composer */}
        <section
          id="demo"
          className="scroll-mt-20 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-16 sm:py-24"
        >
          <div className="mx-auto max-w-[1280px] px-5 sm:px-8 space-y-10">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl space-y-2.5">
                <h2 className="font-display text-[clamp(2rem,4vw,2.75rem)] font-bold leading-[1.06] tracking-[-0.035em] text-[var(--ink-primary)]">
                  See vague scope traps caught before you click.
                </h2>
                <p className="text-[15px] leading-relaxed text-[var(--ink-muted)] max-w-[60ch]">
                  Every highlighted word below is flagged by our deterministic
                  scanner. Launch any realistic client scenario in one click, or
                  paste your own thread to watch the live scan run.
                </p>
              </div>
              <p className="text-[14px] font-medium text-[var(--ink-muted)] tabular-nums">
                3 pre-loaded demos · Real-time trap scan
              </p>
            </div>

            {/* 3 Chromatic Pastel Demo Cards with Live Highlighted Trap Quotes */}
            <div className="grid gap-5 md:grid-cols-3">
              {SAMPLE_PRESETS.map((preset) => {
                const theme = PRESET_CARD_THEMES[preset.id] ?? {
                  surface: "bg-white",
                  border: "border-[var(--border-subtle)]",
                  dot: "#2563eb",
                  accentText: "text-[var(--accent-primary)]",
                  highlightBg: "bg-[#fde68a] text-[#14151a]",
                };
                const trapCount = scanVagueTerms(preset.rawText, 0).length;

                return (
                  <article
                    key={preset.id}
                    className={`group flex flex-col justify-between rounded-[24px] border p-6 shadow-[var(--shadow-xs)] transition-[transform,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:shadow-[var(--shadow-sm)] ${theme.surface} ${theme.border}`}
                  >
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: theme.dot }}
                            aria-hidden="true"
                          />
                          <span
                            className={`truncate text-[13.5px] font-semibold ${theme.accentText}`}
                          >
                            {preset.channel} · {preset.clientPersona}
                          </span>
                        </div>
                        <span
                          className={`shrink-0 whitespace-nowrap text-[13px] font-semibold tabular-nums ${theme.accentText}`}
                        >
                          {trapCount} traps
                        </span>
                      </div>

                      <h3 className="font-display text-[21px] font-bold tracking-[-0.025em] leading-snug text-[var(--ink-primary)]">
                        {preset.label}
                      </h3>

                      <p className="text-[14px] leading-relaxed text-[var(--ink-secondary)]">
                        &ldquo;
                        {renderHighlightedTraps(
                          preset.rawText,
                          theme.highlightBg
                        )}
                        &rdquo;
                      </p>
                    </div>

                    <div className="mt-6 flex items-center justify-between gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => launchPreset(preset.id)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-obsidian)] px-4 py-2 text-[14px] font-semibold text-white transition-[transform,opacity] duration-150 hover:opacity-90 active:scale-[0.98]"
                      >
                        <span>Open live audit</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleLoadIntoComposer(preset)}
                        className="text-[14px] font-semibold text-[var(--ink-secondary)] transition-colors duration-150 hover:text-[var(--ink-primary)]"
                      >
                        Edit text
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Direct Custom Message Composer with Live Client-Side Vague Scan */}
            <form
              onSubmit={handleSubmitCustomAudit}
              {...upload.dropProps}
              className="rounded-[24px] border border-[var(--border-subtle)] bg-white p-6 sm:p-8 shadow-[var(--shadow-sm)] space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-[21px] font-semibold tracking-[-0.025em] text-[var(--ink-primary)]">
                    Paste a client thread or attach a file
                  </h3>
                  <p className="mt-1 text-[14px] text-[var(--ink-muted)]">
                    Watch BriefReady spot vague scope words live as you paste,
                    then run the full fact-verified audit.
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
                  rows={4}
                  value={rawInput}
                  onChange={(e) => setRawInput(e.target.value)}
                  placeholder='Try typing: "Hey, need a modern, clean landing page ASAP with checkout etc. on a tight budget..."'
                  className="w-full rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 px-4 py-3.5 text-[15px] leading-relaxed text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]/80 transition-[border-color,background-color] duration-150 focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none"
                />
              </div>

              <AttachmentDropzone upload={upload} />
              {storageError && <p role="alert">Browser storage is unavailable. Open the dashboard to audit directly.</p>}
              {/* Real-Time Live Trap Detection Strip */}
              {liveDetectedTraps.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 rounded-[14px] border border-[var(--status-unclear-border)] bg-[var(--status-unclear-bg)] px-4 py-2.5 text-[14px] text-[var(--status-unclear-text)]">
                  <AlertTriangle
                    className="h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="font-semibold tabular-nums">
                    Live scan spotted {liveDetectedTraps.length} vague{" "}
                    {liveDetectedTraps.length === 1 ? "trap" : "traps"}:
                  </span>
                  <span className="text-[var(--ink-primary)]">
                    {liveDetectedTraps
                      .map((t) => `"${t.quoteSpan?.quote ?? t.title}"`)
                      .join(", ")}
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="text-[14px] text-[var(--ink-muted)] tabular-nums">
                  <span
                    className={
                      isOverLimit
                        ? "font-semibold text-[var(--status-missing-text)]"
                        : ""
                    }
                  >
                    {upload.message.rawText.length.toLocaleString()} /{" "}
                    {MAX_MESSAGE_LENGTH.toLocaleString()} characters
                  </span>
                  {" · "}Stateless browser session
                </p>

                <button
                  type="submit"
                  disabled={!upload.canSubmit}
                  className="inline-flex items-center gap-2 rounded-full bg-[var(--bg-obsidian)] px-6 py-3 text-[15px] font-semibold text-white shadow-[var(--shadow-sm)] transition-[transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:opacity-90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Sparkles className="h-4 w-4 text-[#ffe81a]" aria-hidden="true" />
                  <span>Run fact-verified audit</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </form>
          </div>
        </section>

        {/* Interactive Workspace Switcher with Visual Before / After Transformation */}
        <section
          id="workspace"
          className="scroll-mt-20 border-t border-[var(--border-subtle)] bg-white py-16 sm:py-24"
        >
          <div className="mx-auto max-w-[1280px] px-5 sm:px-8 space-y-10">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-xl space-y-2.5">
                <h2 className="font-display text-[clamp(2rem,4vw,2.75rem)] font-bold leading-[1.06] tracking-[-0.035em] text-[var(--ink-primary)]">
                  Inspect how raw chats transform inside the studio.
                </h2>
                <p className="text-[15px] leading-relaxed text-[var(--ink-muted)]">
                  Switch across the five verification stages to see what
                  BriefReady catches and proves automatically.
                </p>
              </div>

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
              {/* Left Visual Before -> After Stage */}
              <div className="lg:col-span-7 flex flex-col justify-between rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-7 sm:p-8">
                <div className="space-y-6">
                  <div>
                    <h3 className="font-display text-[24px] font-semibold tracking-[-0.025em] text-[var(--ink-primary)]">
                      {currentPreview.headline}
                    </h3>
                    <p className="mt-2 text-[15px] leading-relaxed text-[var(--ink-muted)] max-w-[60ch]">
                      {currentPreview.description}
                    </p>
                  </div>

                  {/* Raw Input Block */}
                  <div className="rounded-[16px] bg-white p-4 border-l-4 border-[#14151a] shadow-[var(--shadow-xs)]">
                    <p className="text-[13px] font-semibold text-[var(--ink-muted)]">
                      {currentPreview.beforeLabel}
                    </p>
                    <p className="mt-1 text-[15px] leading-relaxed text-[var(--ink-primary)]">
                      {currentPreview.beforeSnippet}
                    </p>
                  </div>

                  {/* Color-Coded Verified Outcomes */}
                  <div className="space-y-2.5">
                    <p className="text-[14px] font-semibold text-[var(--ink-secondary)]">
                      {currentPreview.afterTitle}
                    </p>
                    <div className="divide-y divide-[var(--border-subtle)] rounded-[16px] bg-white px-4 shadow-[var(--shadow-xs)]">
                      {currentPreview.afterOutcomes.map((outcome) => {
                        const dotColor =
                          outcome.tone === "confirmed"
                            ? "bg-[#16a34a]"
                            : outcome.tone === "unclear"
                              ? "bg-[#f59e0b]"
                              : outcome.tone === "clarified"
                                ? "bg-[#2563eb]"
                                : "bg-[#dc2626]";
                        return (
                          <div
                            key={outcome.label}
                            className="flex items-start gap-3 py-3.5"
                          >
                            <span
                              className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${dotColor}`}
                              aria-hidden="true"
                            />
                            <div>
                              <p className="text-[14px] font-semibold text-[var(--ink-primary)]">
                                {outcome.label}
                              </p>
                              <p className="text-[14px] text-[var(--ink-muted)]">
                                {outcome.detail}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="mt-7 pt-2">
                  <Link
                    href={currentPreview.ctaHref}
                    className="inline-flex items-center gap-2 rounded-full bg-[var(--bg-obsidian)] px-5 py-2.5 text-[14px] font-semibold text-white transition-[transform,opacity] duration-150 hover:opacity-90 active:scale-[0.98]"
                  >
                    <span>{currentPreview.ctaLabel}</span>
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              {/* Right Diagonal-Striped Benchmark Card */}
              <div className="lg:col-span-5 flex flex-col justify-between rounded-[24px] border border-[var(--border-subtle)] bg-white p-7 sm:p-8 shadow-[var(--shadow-sm)]">
                <div>
                  <h3 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
                    Deterministic engine profile
                  </h3>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--ink-muted)]">
                    Measured guarantees enforced locally on every audit and
                    follow-up reconciliation.
                  </p>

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
                  <ul className="mt-3 space-y-2.5 text-[15px] text-[var(--ink-secondary)]">
                    {currentPreview.highlights.map((bullet) => (
                      <li key={bullet} className="flex items-start gap-2.5">
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]"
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

        {/* Three-Step Sequential Editorial Band (Distinct Visual Cadence) */}
        <section
          id="how-it-works"
          className="scroll-mt-20 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-16 sm:py-24"
        >
          <div className="mx-auto max-w-[1280px] px-5 sm:px-8 space-y-12">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl space-y-2.5">
                <h2 className="font-display text-[clamp(2rem,4vw,2.75rem)] font-bold leading-[1.06] tracking-[-0.035em] text-[var(--ink-primary)]">
                  From chaotic kickoff message to signed scope in three moves.
                </h2>
                <p className="text-[15px] leading-relaxed text-[var(--ink-muted)]">
                  Walk through the complete loop in under two minutes with our
                  pre-seeded client threads and built-in sample replies.
                </p>
              </div>
            </div>

            <div className="grid gap-8 md:grid-cols-3">
              {[
                {
                  num: "1",
                  circleBg: "bg-[#ffe81a] text-[#14151a]",
                  title: "X-ray the raw client thread",
                  body: "BriefReady locks the original words verbatim, highlights every vague trap word inline, and marks missing domain specs To be confirmed.",
                  linkText: "Start with Bakery WhatsApp",
                  href: "/dashboard?preset=whatsapp-web-dev",
                },
                {
                  num: "2",
                  circleBg: "bg-[#ffa3e0] text-[#14151a]",
                  title: "Triage blockers in Grill Mode",
                  body: "Clear high-risk questions first. Tap quick answers for decisions you already know, or queue crisp client questions ready for Email and Slack.",
                  linkText: "Start with SaaS Email",
                  href: "/dashboard?preset=saas-ui-ux-email",
                },
                {
                  num: "3",
                  circleBg: "bg-[#79eca8] text-[#14151a]",
                  title: "Reconcile replies and ship",
                  body: "Trigger the 1-click sample client reply inside the dashboard to watch blockers flip to emerald green, tasks unlock, and readiness surge live.",
                  linkText: "Start with Coffee Launch",
                  href: "/dashboard?preset=coffee-landing-chat",
                },
              ].map((step) => (
                <div
                  key={step.num}
                  className="flex flex-col justify-between border-t-2 border-[var(--ink-primary)] pt-6"
                >
                  <div className="space-y-3.5">
                    <span
                      className={`inline-flex h-10 w-10 items-center justify-center rounded-full font-display text-[17px] font-bold shadow-[var(--shadow-xs)] ${step.circleBg}`}
                    >
                      {step.num}
                    </span>
                    <h3 className="font-display text-[22px] font-bold tracking-[-0.025em] text-[var(--ink-primary)]">
                      {step.title}
                    </h3>
                    <p className="text-[15px] leading-relaxed text-[var(--ink-secondary)]">
                      {step.body}
                    </p>
                  </div>

                  <div className="mt-6">
                    <Link
                      href={step.href}
                      className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[var(--ink-primary)] transition-colors duration-150 hover:text-[var(--accent-primary)]"
                    >
                      <span>{step.linkText}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* High-Contrast Obsidian Guarantees Band */}
        <section
          id="guarantees"
          className="scroll-mt-20 bg-[var(--bg-obsidian)] text-white"
        >
          <div className="overflow-hidden border-b border-white/10 py-4">
            <div className="animate-marquee flex items-center gap-8 text-[14px] font-medium text-white/75">
              {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
                <span
                  key={`${item}-${idx}`}
                  className="inline-flex items-center gap-8 whitespace-nowrap"
                >
                  <span>{item}</span>
                  <span
                    className="h-1 w-1 rounded-full bg-white/35"
                    aria-hidden="true"
                  />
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
                  accent: "bg-[#79eca8]",
                  title: "Verbatim proof or nothing",
                  body: "Every confirmed claim must map to an exact substring inside the original client thread. If a quote cannot be verified, it is downgraded to unconfirmed automatically.",
                },
                {
                  accent: "bg-[#ffe81a]",
                  title: "AI surfaces gaps, you decide",
                  body: "BriefReady separates Client-Quoted facts from Freelancer-Clarified notes and To be confirmed blockers so your client never sees invented promises.",
                },
                {
                  accent: "bg-[#ffa3e0]",
                  title: "Browser-only stateless sessions",
                  body: "Your client conversations stay strictly inside your browser's local storage. Clear the session anytime with zero database retention or account signup.",
                },
              ].map((pillar) => (
                <div
                  key={pillar.title}
                  className="border-t border-white/15 pt-6 space-y-2.5"
                >
                  <span
                    className={`block h-1.5 w-8 rounded-full ${pillar.accent}`}
                    aria-hidden="true"
                  />
                  <h3 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-white pt-1">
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
