import { z } from "zod";
import { ProjectDomainSchema } from "../core/schemas";
import { IngestResultSchema } from "../core/mediaContracts";
import { MAX_MESSAGE_LENGTH } from "../core/apiContracts";

const PENDING_AUDIT_KEY = "briefready_pending_audit_v1";

const PendingAuditSchema = z.object({
  rawText: z.string().max(MAX_MESSAGE_LENGTH),
  domain: ProjectDomainSchema,
  attachment: IngestResultSchema.optional(),
}).refine(p => Boolean(p.rawText.trim() || p.attachment));
export type PendingAuditPayload = z.infer<typeof PendingAuditSchema>;

export function savePendingAudit(payload: PendingAuditPayload): boolean {
  try {
    window.sessionStorage.setItem(PENDING_AUDIT_KEY, JSON.stringify(PendingAuditSchema.parse(payload)));
    return true;
  } catch {
    return false;
  }
}

export function consumePendingAudit(): PendingAuditPayload | null {
  try {
    const raw = window.sessionStorage.getItem(PENDING_AUDIT_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(PENDING_AUDIT_KEY);
    return PendingAuditSchema.parse(JSON.parse(raw));
  } catch {
    return null;
  }
}
