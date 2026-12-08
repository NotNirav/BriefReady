import type { ProjectDomain } from "../core/schemas";

const PENDING_AUDIT_KEY = "briefready_pending_audit_v1";

export interface PendingAuditPayload {
  rawText: string;
  domain: ProjectDomain;
}

export function savePendingAudit(payload: PendingAuditPayload): void {
  try {
    window.sessionStorage.setItem(PENDING_AUDIT_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

export function consumePendingAudit(): PendingAuditPayload | null {
  try {
    const raw = window.sessionStorage.getItem(PENDING_AUDIT_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(PENDING_AUDIT_KEY);
    const parsed = JSON.parse(raw) as Partial<PendingAuditPayload>;
    if (
      typeof parsed.rawText === "string" &&
      parsed.rawText.trim().length > 0 &&
      (parsed.domain === "general" ||
        parsed.domain === "web_dev" ||
        parsed.domain === "ui_ux" ||
        parsed.domain === "content")
    ) {
      return { rawText: parsed.rawText, domain: parsed.domain };
    }
    return null;
  } catch {
    return null;
  }
}
