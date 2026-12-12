"use client";

import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { BriefState, SignOffMetadata } from "@/lib/core/schemas";
import {
  type ClientRecordedResponse,
  decodeSignOffReceiptHash,
  SignOffReceiptSchema,
  type SignOffSessionRecord,
} from "@/lib/core/signoff";

interface SignOffModalProps {
  open: boolean;
  state: BriefState;
  digestValid: boolean;
  onClose: () => void;
  onCreatedLink: (meta: SignOffMetadata) => void;
  onApplyReceipt: (
    submission: ClientRecordedResponse,
    meta: Pick<
      SignOffMetadata,
      "token" | "reviewUrl" | "createdAt" | "expiresAt"
    >,
    targetBriefId?: string
  ) => Promise<{ resolvedCount: number; unblockedCount: number } | null>;
}

export function SignOffModal({
  open,
  state,
  digestValid,
  onClose,
  onCreatedLink,
  onApplyReceipt,
}: SignOffModalProps) {
  const [greeting, setGreeting] = useState(
    "Please review the confirmed scope below, answer any open questions, and approve to lock kickoff."
  );
  const [includeRiskRationale, setIncludeRiskRationale] = useState(true);
  const [creating, setCreating] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [receiptInput, setReceiptInput] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [open, onClose]);

  if (!open) return null;

  const signOff = state.signOff;

  const handleGenerate = async () => {
    setCreating(true);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/signoff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          state,
          greeting,
          includeRiskRationale,
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        portableReviewPath?: string;
        reviewPath?: string;
        briefDigest?: string;
        createdAt?: string;
        expiresAt?: string;
        error?: string;
      };
      if (!res.ok || !data.token || !data.briefDigest) {
        setError(data.error ?? "Could not create client sign-off link.");
        setCreating(false);
        return;
      }

      const fullUrl = `${window.location.origin}${data.portableReviewPath ?? data.reviewPath ?? `/review/${data.token}`}`;
      const meta: SignOffMetadata = {
        token: data.token,
        reviewUrl: fullUrl,
        status: "pending",
        briefDigest: data.briefDigest,
        createdAt: data.createdAt ?? new Date().toISOString(),
        expiresAt:
          data.expiresAt ??
          new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        clientName: null,
        clientEmail: null,
        respondedAt: null,
        clientNote: null,
      };
      onCreatedLink(meta);
      setStatusMessage("Interactive client sign-off link created.");
    } catch {
      setError("Network error creating sign-off link.");
    } finally {
      setCreating(false);
    }
  };

  const handleCopyUrl = async () => {
    if (!signOff?.reviewUrl) return;
    try {
      await navigator.clipboard.writeText(signOff.reviewUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      setError("Clipboard access was blocked by the browser.");
    }
  };

  const handleCheckRemote = async () => {
    if (!signOff?.token) return;
    setChecking(true);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await fetch(
        `/api/signoff/${encodeURIComponent(signOff.token)}`,
        { cache: "no-store" }
      );
      const data = (await res.json()) as {
        session?: SignOffSessionRecord;
        error?: string;
      };
      if (!res.ok || !data.session) {
        setError(
          data.error ??
            "Session not found on this server instance. Ask client for their receipt link or JSON."
        );
        return;
      }
      if (!data.session.response) {
        setStatusMessage("Waiting for client response (still pending).");
        return;
      }
      const applied = await onApplyReceipt(data.session.response, {
        token: signOff.token,
        reviewUrl: signOff.reviewUrl,
        createdAt: data.session.createdAt,
        expiresAt: data.session.expiresAt,
      });
      if (applied) {
        setStatusMessage(
          `Synced client sign-off (${applied.resolvedCount} answers resolved, ${applied.unblockedCount} tasks unblocked).`
        );
      }
    } catch {
      setError("Network error checking client sign-off status.");
    } finally {
      setChecking(false);
    }
  };

  const handleImportReceiptText = async (raw: string) => {
    setError(null);
    setStatusMessage(null);

    const decodedHash = decodeSignOffReceiptHash(raw);
    if (decodedHash.ok) {
      const r = decodedHash.receipt;
      const applied = await onApplyReceipt(
        r.response,
        {
          token: r.token,
          reviewUrl: signOff?.reviewUrl ?? `/review/${r.token}`,
          createdAt: r.createdAt,
          expiresAt: r.expiresAt,
        },
        r.briefId
      );
      if (applied) {
        setReceiptInput("");
        setStatusMessage(
          `Imported receipt from ${r.response.clientName} (${applied.resolvedCount} resolved).`
        );
      }
      return;
    }

    try {
      const parsed = SignOffReceiptSchema.safeParse(JSON.parse(raw));
      if (!parsed.success) {
        setError("Input is neither a valid signed receipt link nor receipt JSON.");
        return;
      }
      const r = parsed.data;
      const applied = await onApplyReceipt(
        r.response,
        {
          token: r.token,
          reviewUrl: signOff?.reviewUrl ?? `/review/${r.token}`,
          createdAt: r.createdAt,
          expiresAt: r.expiresAt,
        },
        r.briefId
      );
      if (applied) {
        setReceiptInput("");
        setStatusMessage(
          `Imported receipt from ${r.response.clientName} (${applied.resolvedCount} resolved).`
        );
      }
    } catch {
      setError(decodedHash.error);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Client sign-off portal link"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl rounded-[24px] border border-[var(--border-subtle)] bg-white p-6 shadow-[var(--shadow-md)] space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-[var(--accent-primary)]" />
            <div>
              <h2 className="font-display text-[18px] font-semibold text-[var(--ink-primary)]">
                Interactive Client Sign-Off Portal
              </h2>
              <p className="text-[12.5px] text-[var(--ink-muted)]">
                Private freelancer notes are automatically stripped before
                sharing.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign-off modal"
            className="rounded-full p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-canvas)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {signOff && !digestValid && (
          <div className="rounded-[14px] border border-[var(--status-unclear-border)] bg-[var(--status-unclear-bg)] px-3.5 py-2.5 text-[12.5px] text-[var(--status-unclear-text)]">
            This brief was edited after the last sign-off link/approval.
            Generate a fresh link to re-verify the SHA-256 scope seal.
          </div>
        )}

        <div className="space-y-3 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 p-4">
          <label
            htmlFor="signoff-greeting"
            className="block text-[12.5px] font-semibold text-[var(--ink-secondary)]"
          >
            Optional greeting for client
          </label>
          <textarea
            id="signoff-greeting"
            rows={2}
            value={greeting}
            onChange={(e) => setGreeting(e.target.value)}
            className="w-full rounded-[12px] border border-[var(--border-subtle)] bg-white px-3 py-2 text-[13px] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <label className="inline-flex items-center gap-2 text-[12.5px] text-[var(--ink-secondary)]">
            <input
              type="checkbox"
              checked={includeRiskRationale}
              onChange={(e) => setIncludeRiskRationale(e.target.checked)}
              className="rounded border-[var(--border-strong)]"
            />
            <span>Include delivery risk explanations in client view</span>
          </label>

          <div className="pt-1 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={creating}
              onClick={() => void handleGenerate()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-obsidian)] px-4 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {creating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Link2 className="h-3.5 w-3.5" />
              )}
              <span>
                {signOff ? "Regenerate sign-off link" : "Create sign-off link"}
              </span>
            </button>
          </div>
        </div>

        {signOff && (
          <div className="space-y-3 rounded-[18px] border border-[var(--border-subtle)] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-[var(--ink-primary)]">
                Active Review Link ({signOff.status.replace("_", " ")})
              </span>
              <span className="text-[11.5px] text-[var(--ink-muted)] tabular-nums">
                Digest {signOff.briefDigest.slice(0, 10)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-1.5 text-[12.5px] font-semibold text-[var(--ink-primary)] hover:border-[var(--accent-primary)]"
              >
                {copiedUrl ? (
                  <Check className="h-3.5 w-3.5 text-[var(--status-confirmed-text)]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedUrl ? "Link copied" : "Copy sign-off link"}</span>
              </button>

              <a
                href={signOff.reviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-white px-3.5 py-1.5 text-[12.5px] font-semibold text-[var(--accent-primary)] hover:border-[var(--accent-primary)]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Open client portal</span>
              </a>

              <button
                type="button"
                disabled={checking}
                onClick={() => void handleCheckRemote()}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-white px-3.5 py-1.5 text-[12.5px] font-semibold text-[var(--ink-primary)] hover:border-[var(--border-strong)] disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${checking ? "animate-spin" : ""}`}
                />
                <span>Check for client response</span>
              </button>
            </div>
          </div>
        )}

        {/* Portable Receipt Import Fallback */}
        <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-semibold text-[var(--ink-secondary)]">
              Or paste a client&apos;s signed receipt link / JSON
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                await handleImportReceiptText(await file.text());
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--accent-primary)] hover:underline"
            >
              <Upload className="h-3 w-3" />
              <span>Upload receipt .json</span>
            </button>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={receiptInput}
              onChange={(e) => setReceiptInput(e.target.value)}
              placeholder="Paste #signoff-receipt=... link or receipt JSON"
              className="flex-1 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 px-3 py-1.5 text-[12.5px] focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              disabled={!receiptInput.trim()}
              onClick={() => void handleImportReceiptText(receiptInput)}
              className="rounded-full bg-[var(--bg-obsidian)] px-3.5 py-1.5 text-[12.5px] font-semibold text-white disabled:opacity-40"
            >
              Sync receipt
            </button>
          </div>
        </div>

        {statusMessage && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-[12px] border border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] px-3.5 py-2.5 text-[13px] text-[var(--status-confirmed-text)]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-[12px] border border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] px-3.5 py-2.5 text-[13px] text-[var(--status-missing-text)]"
          >
            {error}
          </div>
        )}
      </div>
    </div>
  );
}
