"use client";

import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Layers,
  Loader2,
  Play,
  Send,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { BriefState } from "@/lib/core/schemas";

type Provider = "notion" | "linear" | "slack";

interface IntegrationsModalProps {
  open: boolean;
  state: BriefState;
  onClose: () => void;
}

export function IntegrationsModal({
  open,
  state,
  onClose,
}: IntegrationsModalProps) {
  const [provider, setProvider] = useState<Provider>("notion");
  const [configured, setConfigured] = useState<Record<Provider, boolean>>({
    notion: false,
    linear: false,
    slack: false,
  });

  const [notionKey, setNotionKey] = useState("");
  const [notionPageId, setNotionPageId] = useState("");
  const [linearKey, setLinearKey] = useState("");
  const [linearTeamId, setLinearTeamId] = useState("");
  const [linearIncludeBlocked, setLinearIncludeBlocked] = useState(true);
  const [slackWebhook, setSlackWebhook] = useState("");

  const [busy, setBusy] = useState(false);
  const [discoverBusy, setDiscoverBusy] = useState(false);
  const [discoveredItems, setDiscoveredItems] = useState<
    Array<{ id: string; title: string; url?: string }>
  >([]);
  const [previewJson, setPreviewJson] = useState<string>("");
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [resultBanner, setResultBanner] = useState<{
    summary: string;
    mode: "dry_run" | "live";
    externalUrl?: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void fetch("/api/integrations/export", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { configured?: Record<Provider, boolean> } | null) => {
        if (active && data?.configured) {
          setConfigured(data.configured);
        }
      })
      .catch(() => {});

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleEsc);
    return () => {
      active = false;
      window.removeEventListener("keydown", handleEsc);
    };
  }, [open, onClose]);

  if (!open) return null;

  const buildConfigPayload = () => {
    if (provider === "notion") {
      return { apiKey: notionKey, parentPageId: notionPageId };
    }
    if (provider === "linear") {
      return {
        apiKey: linearKey,
        teamId: linearTeamId,
        includeBlocked: linearIncludeBlocked,
      };
    }
    return { webhookUrl: slackWebhook };
  };

  const runExport = async (dryRun: boolean) => {
    setBusy(true);
    setError(null);
    setResultBanner(null);

    try {
      const res = await fetch("/api/integrations/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          state,
          dryRun,
          config: buildConfigPayload(),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        mode?: "dry_run" | "live";
        summary?: string;
        externalUrl?: string;
        previewPayload?: unknown;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Export failed.");
        return;
      }

      setPreviewJson(JSON.stringify(data.previewPayload, null, 2));
      setResultBanner({
        summary: data.summary ?? "Export completed.",
        mode: data.mode ?? (dryRun ? "dry_run" : "live"),
        externalUrl: data.externalUrl,
      });
    } catch {
      setError("Network error while exporting brief.");
    } finally {
      setBusy(false);
    }
  };

  const runDiscover = async () => {
    setDiscoverBusy(true);
    setError(null);
    setResultBanner(null);

    try {
      const res = await fetch("/api/integrations/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          apiKey:
            provider === "notion"
              ? notionKey
              : provider === "linear"
                ? linearKey
                : undefined,
          webhookUrl: provider === "slack" ? slackWebhook : undefined,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        items?: Array<{ id: string; title: string; url?: string }>;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Could not load workspace targets.");
        setDiscoveredItems([]);
        return;
      }

      const items = data.items ?? [];
      setDiscoveredItems(items);
      if (provider === "notion" && items[0] && !notionPageId.trim()) {
        setNotionPageId(items[0].id);
      }
      if (provider === "linear" && items[0] && !linearTeamId.trim()) {
        setLinearTeamId(items[0].id);
      }
      setResultBanner({
        summary:
          provider === "slack"
            ? "Webhook URL format verified and ready to send."
            : items.length > 0
              ? `Loaded ${items.length} ${provider === "notion" ? "pages" : "teams"}.`
              : `Connected, but no ${provider === "notion" ? "shared pages" : "teams"} found.`,
        mode: "live",
      });
    } catch {
      setError("Network error while checking integration credentials.");
    } finally {
      setDiscoverBusy(false);
    }
  };

  const handleCopyPayload = async () => {
    if (!previewJson) return;
    try {
      await navigator.clipboard.writeText(previewJson);
      setCopiedPayload(true);
      window.setTimeout(() => setCopiedPayload(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Workspace integrations export"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl rounded-[24px] border border-[var(--border-subtle)] bg-white p-6 shadow-[var(--shadow-md)] space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Layers className="h-5 w-5 text-[var(--accent-primary)]" />
            <div>
              <h2 className="font-display text-[18px] font-semibold text-[var(--ink-primary)]">
                Sync to Notion, Linear & Slack
              </h2>
              <p className="text-[12.5px] text-[var(--ink-muted)]">
                Credentials stay in memory for one request only and are never
                saved or logged.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close integrations modal"
            className="rounded-full p-1.5 text-[var(--ink-muted)] hover:bg-[var(--bg-canvas)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Provider Tabs */}
        <div className="flex gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1">
          {(
            [
              ["notion", "Notion"],
              ["linear", "Linear"],
              ["slack", "Slack"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setProvider(id);
                setError(null);
                setResultBanner(null);
                setPreviewJson("");
                setDiscoveredItems([]);
              }}
              className={`flex-1 rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                provider === id
                  ? "bg-[var(--bg-obsidian)] text-white"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              {label}
              {configured[id] ? " (Env Ready)" : ""}
            </button>
          ))}
        </div>

        {/* Provider Inputs */}
        <div className="space-y-3 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 p-4">
          {provider === "notion" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--ink-muted)]">
                <span>
                  Create a Notion internal integration, share a parent page with it, then click Load my pages.
                </span>
                <a
                  href="https://www.notion.so/profile/integrations"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[var(--accent-primary)] hover:underline"
                >
                  <span>Open Notion Integrations</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[12px] font-semibold text-[var(--ink-secondary)]">
                    Notion Integration Token
                  </label>
                  <input
                    type="password"
                    value={notionKey}
                    onChange={(e) => setNotionKey(e.target.value)}
                    placeholder={
                      configured.notion
                        ? "Configured on server (optional override)"
                        : "secret_... or ntn_..."
                    }
                    className="mt-1 w-full rounded-[10px] border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-[13px] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-[12px] font-semibold text-[var(--ink-secondary)]">
                      Parent Page ID
                    </label>
                    <button
                      type="button"
                      disabled={discoverBusy}
                      onClick={() => void runDiscover()}
                      className="text-[11.5px] font-semibold text-[var(--accent-primary)] hover:underline disabled:opacity-50"
                    >
                      {discoverBusy ? "Loading pages..." : "Load my pages"}
                    </button>
                  </div>
                  {discoveredItems.length > 0 && (
                    <select
                      aria-label="Choose Notion parent page"
                      value={notionPageId}
                      onChange={(e) => setNotionPageId(e.target.value)}
                      className="mt-1 w-full rounded-[10px] border border-[var(--accent-primary)] bg-white px-2.5 py-1.5 text-[13px] focus:outline-none"
                    >
                      {discoveredItems.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.title}
                        </option>
                      ))}
                    </select>
                  )}
                  <input
                    type="text"
                    value={notionPageId}
                    onChange={(e) => setNotionPageId(e.target.value)}
                    placeholder="32-char Notion Page ID (or pick above)"
                    className="mt-1 w-full rounded-[10px] border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-[13px] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {provider === "linear" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--ink-muted)]">
                <span>
                  Paste your Linear Personal API Key and click Load my teams to pick from a dropdown.
                </span>
                <a
                  href="https://linear.app/settings/api"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[var(--accent-primary)] hover:underline"
                >
                  <span>Open Linear API Keys</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[12px] font-semibold text-[var(--ink-secondary)]">
                    Linear API Key
                  </label>
                  <input
                    type="password"
                    value={linearKey}
                    onChange={(e) => setLinearKey(e.target.value)}
                    placeholder={
                      configured.linear
                        ? "Configured on server (optional override)"
                        : "lin_api_..."
                    }
                    className="mt-1 w-full rounded-[10px] border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-[13px] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-[12px] font-semibold text-[var(--ink-secondary)]">
                      Team
                    </label>
                    <button
                      type="button"
                      disabled={discoverBusy}
                      onClick={() => void runDiscover()}
                      className="text-[11.5px] font-semibold text-[var(--accent-primary)] hover:underline disabled:opacity-50"
                    >
                      {discoverBusy ? "Loading teams..." : "Load my teams"}
                    </button>
                  </div>
                  {discoveredItems.length > 0 && (
                    <select
                      aria-label="Choose Linear team"
                      value={linearTeamId}
                      onChange={(e) => setLinearTeamId(e.target.value)}
                      className="mt-1 w-full rounded-[10px] border border-[var(--accent-primary)] bg-white px-2.5 py-1.5 text-[13px] focus:outline-none"
                    >
                      {discoveredItems.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.title}
                        </option>
                      ))}
                    </select>
                  )}
                  <input
                    type="text"
                    value={linearTeamId}
                    onChange={(e) => setLinearTeamId(e.target.value)}
                    placeholder="Linear Team UUID (or pick above)"
                    className="mt-1 w-full rounded-[10px] border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-[13px] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-[12.5px] text-[var(--ink-secondary)]">
                <input
                  type="checkbox"
                  checked={linearIncludeBlocked}
                  onChange={(e) => setLinearIncludeBlocked(e.target.checked)}
                />
                <span>
                  Also create blocked deliverables tagged{" "}
                  <code>[Blocked: TBC]</code>
                </span>
              </label>
            </div>
          )}

          {provider === "slack" && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--ink-muted)]">
                <span>
                  Create an Incoming Webhook for any Slack channel and paste its URL below.
                </span>
                <a
                  href="https://api.slack.com/messaging/webhooks"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[var(--accent-primary)] hover:underline"
                >
                  <span>Create Slack Webhook</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-[12px] font-semibold text-[var(--ink-secondary)]">
                    Slack Incoming Webhook URL
                  </label>
                  <button
                    type="button"
                    disabled={discoverBusy}
                    onClick={() => void runDiscover()}
                    className="text-[11.5px] font-semibold text-[var(--accent-primary)] hover:underline disabled:opacity-50"
                  >
                    {discoverBusy ? "Checking..." : "Validate webhook"}
                  </button>
                </div>
                <input
                  type="password"
                  value={slackWebhook}
                  onChange={(e) => setSlackWebhook(e.target.value)}
                  placeholder={
                    configured.slack
                      ? "Configured on server (optional override)"
                      : "https://hooks.slack.com/services/..."
                  }
                  className="mt-1 w-full rounded-[10px] border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-[13px] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={() => void runExport(false)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-obsidian)] px-4 py-2 text-[13px] font-semibold text-white hover:opacity-90 disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span>
                Send to {provider === "notion" ? "Notion" : provider === "linear" ? "Linear" : "Slack"} (Live)
              </span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => void runExport(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-white px-4 py-2 text-[13px] font-semibold text-[var(--ink-primary)] hover:border-[var(--accent-primary)] disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Preview JSON Payload (Dry Run)</span>
            </button>
          </div>
        </div>

        {resultBanner && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] px-4 py-3 text-[13px] text-[var(--status-confirmed-text)]"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                <strong>
                  {resultBanner.mode === "dry_run" ? "Dry-Run:" : "Exported:"}
                </strong>{" "}
                {resultBanner.summary}
              </span>
            </div>
            {resultBanner.externalUrl && (
              <a
                href={resultBanner.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold underline"
              >
                <span>Open</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-[14px] border border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] px-4 py-3 text-[13px] text-[var(--status-missing-text)]"
          >
            {error}
          </div>
        )}

        {previewJson && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                Generated {provider} API payload
              </span>
              <button
                type="button"
                onClick={() => void handleCopyPayload()}
                className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--accent-primary)] hover:underline"
              >
                {copiedPayload ? (
                  <Check className="h-3 w-3" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                <span>{copiedPayload ? "Copied JSON" : "Copy JSON"}</span>
              </button>
            </div>
            <pre className="max-h-56 overflow-auto rounded-[14px] border border-[var(--border-subtle)] bg-[#14151a] p-3.5 text-[11.5px] leading-relaxed text-[#e5e8ef]">
              {previewJson}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
