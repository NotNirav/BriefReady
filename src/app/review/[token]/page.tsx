"use client";

import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCheck2,
  HelpCircle,
  Loader2,
  Lock,
  Send,
  ShieldCheck,
} from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { BrandMark } from "@/components/landing/BrandMark";
import {
  CATEGORY_LABELS,
  DOMAIN_LABELS,
  ProvenanceBadge,
  RiskBadge,
} from "@/components/ui/StatusBadges";
import { TO_BE_CONFIRMED } from "@/lib/core/apiContracts";
import {
  decodeSignOffPayloadHash,
  encodeSignOffReceiptHash,
  type SignOffSessionRecord,
} from "@/lib/core/signoff";
import { getOpenQuestions } from "@/lib/utils/exporters";

export default function ClientReviewPortalPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token ?? "";

  const [session, setSession] = useState<SignOffSessionRecord | null>(null);
  const [fallbackUsed, setFallbackUsed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientNote, setClientNote] = useState("");
  const [decision, setDecision] = useState<"approved" | "changes_requested">(
    "approved"
  );
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [receiptHash, setReceiptHash] = useState<string | null>(null);
  const [copiedReceipt, setCopiedReceipt] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setLoadError(null);

      try {
        const res = await fetch(`/api/signoff/${encodeURIComponent(token)}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = (await res.json()) as { session: SignOffSessionRecord };
          if (!active) return;
          setSession(data.session);
          if (data.session.response) {
            setReceiptHash(
              encodeSignOffReceiptHash({
                token: data.session.token,
                briefId: data.session.brief.id,
                briefDigest: data.session.briefDigest,
                createdAt: data.session.createdAt,
                expiresAt: data.session.expiresAt,
                response: data.session.response,
              })
            );
          }
          setLoading(false);
          return;
        }
      } catch {
        // Fallback to URL fragment payload if available
      }

      if (typeof window !== "undefined" && window.location.hash) {
        const decoded = decodeSignOffPayloadHash(window.location.hash);
        if (decoded.ok && decoded.session.token === token) {
          if (!active) return;
          setSession(decoded.session);
          setFallbackUsed(true);
          setLoading(false);
          return;
        }
      }

      if (!active) return;
      setLoadError(
        "This review link is invalid or has expired. Ask the freelancer to generate a fresh link."
      );
      setLoading(false);
    }

    if (token) void load();
    return () => {
      active = false;
    };
  }, [token]);

  const openQuestions = useMemo(
    () => (session ? getOpenQuestions(session.brief) : []),
    [session]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || submitting) return;
    setSubmitting(true);
    setSubmitError(null);

    const formattedAnswers = Object.entries(answers)
      .map(([auditItemId, answer]) => ({
        auditItemId,
        answer: answer.trim(),
      }))
      .filter((a) => a.answer.length > 0);

    try {
      const res = await fetch(`/api/signoff/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientName,
          clientEmail,
          decision,
          clientNote,
          answers: formattedAnswers,
          briefDigest: session.briefDigest,
          ...(fallbackUsed ? { fallbackSession: session } : {}),
        }),
      });

      const data = (await res.json()) as {
        session?: SignOffSessionRecord;
        receiptHash?: string;
        error?: string;
      };

      if (!res.ok || !data.session || !data.receiptHash) {
        setSubmitError(data.error ?? "Unable to submit sign-off response.");
        setSubmitting(false);
        return;
      }

      setSession(data.session);
      setReceiptHash(data.receiptHash);
    } catch {
      setSubmitError("Network error submitting response. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const receiptLink =
    typeof window !== "undefined" && receiptHash
      ? `${window.location.origin}/dashboard${receiptHash}`
      : "";

  const handleCopyReceipt = async () => {
    if (!receiptLink) return;
    try {
      await navigator.clipboard.writeText(receiptLink);
      setCopiedReceipt(true);
      window.setTimeout(() => setCopiedReceipt(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadReceipt = () => {
    if (!session || !session.response) return;
    const payload = {
      token: session.token,
      briefId: session.brief.id,
      briefDigest: session.briefDigest,
      createdAt: session.createdAt,
      expiresAt: session.expiresAt,
      response: session.response,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `briefready-signoff-${session.token.slice(0, 8)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] flex items-center justify-center p-6">
        <div className="flex items-center gap-3 rounded-[20px] border border-[var(--border-subtle)] bg-white px-6 py-4 shadow-[var(--shadow-xs)]">
          <Loader2 className="h-5 w-5 animate-spin text-[var(--accent-primary)]" />
          <span className="text-[14px] font-medium text-[var(--ink-primary)]">
            Loading client scope review...
          </span>
        </div>
      </div>
    );
  }

  if (loadError || !session) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] p-6">
        <header className="mx-auto max-w-4xl pb-6">
          <BrandMark href="/" />
        </header>
        <div className="mx-auto max-w-xl rounded-[24px] border border-[var(--status-missing-border)] bg-white p-8 shadow-[var(--shadow-xs)] text-center space-y-3">
          <AlertCircle className="mx-auto h-8 w-8 text-[var(--status-missing-text)]" />
          <h1 className="font-display text-[22px] font-semibold text-[var(--ink-primary)]">
            Sign-off link unavailable
          </h1>
          <p className="text-[14px] text-[var(--ink-secondary)]">
            {loadError ?? "This link has expired or does not exist."}
          </p>
        </div>
      </div>
    );
  }

  const { brief } = session;
  const s = brief.briefSummary;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <header className="border-b border-[var(--border-subtle)] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <BrandMark href="/" />
          <div className="flex items-center gap-2 text-[12px] font-medium text-[var(--ink-muted)]">
            <Lock className="h-3.5 w-3.5 text-[var(--status-confirmed-text)]" />
            <span>SHA-256 Digest {session.briefDigest.slice(0, 10)}</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-6">
        {/* Top Brief Header */}
        <section className="rounded-[24px] border border-[var(--border-subtle)] bg-white p-6 sm:p-7 shadow-[var(--shadow-xs)] space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--status-clarified-border)] bg-[var(--status-clarified-bg)] px-3 py-1 text-[12px] font-semibold text-[var(--status-clarified-text)]">
                <FileCheck2 className="h-3.5 w-3.5" />
                Client Scope Review Portal
              </span>
              <h1 className="mt-3 font-display text-[1.75rem] sm:text-[2.1rem] font-semibold tracking-[-0.03em] text-[var(--ink-primary)]">
                {s.projectTitle}
              </h1>
              <p className="mt-1 text-[13.5px] text-[var(--ink-muted)]">
                {DOMAIN_LABELS[brief.domain]} · Scope Readiness{" "}
                <strong className="text-[var(--ink-primary)]">
                  {brief.readinessScore.percentage}%
                </strong>{" "}
                · Expires{" "}
                {new Date(session.expiresAt).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </p>
            </div>

            {session.response && (
              <div
                className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[13px] font-semibold ${
                  session.status === "approved"
                    ? "border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] text-[var(--status-confirmed-text)]"
                    : "border-[var(--status-unclear-border)] bg-[var(--status-unclear-bg)] text-[var(--status-unclear-text)]"
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                <span>
                  {session.status === "approved"
                    ? `Approved by ${session.response.clientName}`
                    : `Changes requested by ${session.response.clientName}`}
                </span>
              </div>
            )}
          </div>

          {session.greeting && (
            <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 text-[14px] text-[var(--ink-secondary)]">
              {session.greeting}
            </div>
          )}
        </section>

        {/* Submitted Confirmation Receipt */}
        {session.response && receiptHash && (
          <section className="rounded-[24px] border border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] p-6 shadow-[var(--shadow-xs)] space-y-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-[var(--status-confirmed-text)]" />
              <div>
                <h2 className="font-display text-[18px] font-semibold text-[var(--status-confirmed-text)]">
                  Response recorded ({session.status === "approved" ? "Scope Approved" : "Answers Submitted"})
                </h2>
                <p className="mt-1 text-[13.5px] text-[var(--ink-secondary)]">
                  Recorded on{" "}
                  {new Date(session.response.respondedAt).toLocaleString()} with
                  {` ${session.response.answers.length}`} answered question(s).
                  Send the receipt link or JSON back to your freelancer to sync
                  your answers directly into the project studio.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void handleCopyReceipt()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-obsidian)] px-4 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
              >
                {copiedReceipt ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>
                  {copiedReceipt
                    ? "Receipt link copied"
                    : "Copy signed receipt link"}
                </span>
              </button>

              <button
                type="button"
                onClick={handleDownloadReceipt}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-white px-4 py-2 text-[13px] font-semibold text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download receipt .json</span>
              </button>
            </div>
          </section>
        )}

        {/* 6-Section Fact-Verified Brief */}
        <section className="rounded-[24px] border border-[var(--border-subtle)] bg-white p-6 sm:p-7 shadow-[var(--shadow-xs)] space-y-4">
          <h2 className="font-display text-[18px] font-semibold text-[var(--ink-primary)]">
            Project Scope Summary
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {(
              [
                ["Deliverables", s.deliverables],
                ["Features", s.features],
                ["Constraints", s.constraints],
                ["Timeline", s.timeline],
                ["Responsibilities", s.responsibilities],
                ["Definition of Done", s.definitionOfDone],
              ] as const
            ).map(([label, val]) => {
              const isTbc =
                val.trim().toLowerCase() === TO_BE_CONFIRMED.toLowerCase();
              return (
                <div
                  key={label}
                  className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[13px] font-semibold text-[var(--ink-secondary)]">
                      {label}
                    </h3>
                    {isTbc && <ProvenanceBadge provenance="to_be_confirmed" />}
                  </div>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--ink-primary)]">
                    {val}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Deliverables Checklist */}
        <section className="rounded-[24px] border border-[var(--border-subtle)] bg-white p-6 sm:p-7 shadow-[var(--shadow-xs)] space-y-3">
          <h2 className="font-display text-[18px] font-semibold text-[var(--ink-primary)]">
            Deliverables & Readiness ({brief.checklist.length})
          </h2>
          <div className="divide-y divide-[var(--border-subtle)]">
            {brief.checklist.map((chk) => (
              <div
                key={chk.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[13.5px]"
              >
                <div>
                  <span className="font-medium text-[var(--ink-primary)]">
                    {chk.title}
                  </span>
                  <span className="ml-2 text-[12px] text-[var(--ink-muted)]">
                    ({CATEGORY_LABELS[chk.category]})
                  </span>
                </div>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold ${
                    chk.blocked
                      ? "border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] text-[var(--status-missing-text)]"
                      : "border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] text-[var(--status-confirmed-text)]"
                  }`}
                >
                  {chk.blocked ? "Pending your confirmation" : "Ready"}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Interactive Open Questions + Sign-Off Form */}
        {!session.response && (
          <form
            onSubmit={handleSubmit}
            className="rounded-[24px] border border-[var(--border-subtle)] bg-white p-6 sm:p-7 shadow-[var(--shadow-xs)] space-y-6"
          >
            <div>
              <h2 className="font-display text-[18px] font-semibold text-[var(--ink-primary)]">
                Confirm Open Questions & Sign Off ({openQuestions.length} open)
              </h2>
              <p className="mt-1 text-[13.5px] text-[var(--ink-muted)]">
                Answer any open items below (optional quick options provided),
                enter your name, and submit your decision.
              </p>
            </div>

            {openQuestions.length > 0 && (
              <div className="space-y-4">
                {openQuestions.map((item, idx) => (
                  <div
                    key={item.id}
                    className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[var(--ink-primary)]">
                        <HelpCircle className="h-4 w-4 text-[var(--accent-primary)]" />
                        <span>
                          {idx + 1}. {item.clarifyingQuestion ?? item.title}
                        </span>
                      </span>
                      <RiskBadge riskLevel={item.riskLevel} />
                    </div>

                    {item.quickOptions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {item.quickOptions.map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() =>
                              setAnswers((prev) => ({
                                ...prev,
                                [item.id]: opt,
                              }))
                            }
                            className={`rounded-full border px-2.5 py-1 text-[12px] font-medium transition-colors ${
                              answers[item.id] === opt
                                ? "border-[var(--bg-obsidian)] bg-[var(--bg-obsidian)] text-white"
                                : "border-[var(--border-subtle)] bg-white text-[var(--ink-secondary)] hover:border-[var(--accent-primary)]"
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    )}

                    <input
                      type="text"
                      value={answers[item.id] ?? ""}
                      onChange={(e) =>
                        setAnswers((prev) => ({
                          ...prev,
                          [item.id]: e.target.value,
                        }))
                      }
                      placeholder="Type your confirmation or leave blank..."
                      className="w-full rounded-[12px] border border-[var(--border-subtle)] bg-white px-3 py-2 text-[13.5px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]/70 focus:border-[var(--accent-primary)] focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2 border-t border-[var(--border-subtle)] pt-5">
              <div>
                <label
                  htmlFor="client-name-input"
                  className="block text-[13px] font-semibold text-[var(--ink-secondary)]"
                >
                  Your Full Name *
                </label>
                <input
                  id="client-name-input"
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="e.g., Rohan Mehta"
                  className="mt-1.5 w-full rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 px-3 py-2 text-[14px] focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="client-email-input"
                  className="block text-[13px] font-semibold text-[var(--ink-secondary)]"
                >
                  Work Email (optional)
                </label>
                <input
                  id="client-email-input"
                  type="email"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  placeholder="rohan@company.com"
                  className="mt-1.5 w-full rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 px-3 py-2 text-[14px] focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="client-note-input"
                className="block text-[13px] font-semibold text-[var(--ink-secondary)]"
              >
                Additional Notes (optional)
              </label>
              <textarea
                id="client-note-input"
                rows={3}
                value={clientNote}
                onChange={(e) => setClientNote(e.target.value)}
                placeholder="Any extra context, links, or timing notes..."
                className="mt-1.5 w-full rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 px-3 py-2 text-[14px] focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setDecision("approved")}
                className={`rounded-full border px-4 py-2 text-[13px] font-semibold transition-colors ${
                  decision === "approved"
                    ? "border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] text-[var(--status-confirmed-text)]"
                    : "border-[var(--border-subtle)] bg-white text-[var(--ink-secondary)]"
                }`}
              >
                Approve & Sign Off Scope
              </button>
              <button
                type="button"
                onClick={() => setDecision("changes_requested")}
                className={`rounded-full border px-4 py-2 text-[13px] font-semibold transition-colors ${
                  decision === "changes_requested"
                    ? "border-[var(--status-unclear-border)] bg-[var(--status-unclear-bg)] text-[var(--status-unclear-text)]"
                    : "border-[var(--border-subtle)] bg-white text-[var(--ink-secondary)]"
                }`}
              >
                Submit Answers / Request Changes
              </button>
            </div>

            {submitError && (
              <div
                role="alert"
                className="rounded-[12px] border border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] px-3.5 py-2.5 text-[13px] text-[var(--status-missing-text)]"
              >
                {submitError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !clientName.trim()}
              className="inline-flex items-center gap-2 rounded-full bg-[var(--bg-obsidian)] px-6 py-2.5 text-[14px] font-semibold text-white shadow-[var(--shadow-sm)] transition-opacity hover:opacity-90 disabled:opacity-45"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Recording response...</span>
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  <span>Submit Signed Response</span>
                </>
              )}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
