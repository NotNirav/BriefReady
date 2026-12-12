import { z } from "zod";
import { TO_BE_CONFIRMED } from "./apiContracts";
import { calculateReadiness } from "./readiness";
import {
  type AuditItem,
  type BriefState,
  BriefStateSchema,
  type BriefSummary,
  type ChecklistItem,
  type ClientMessage,
  type RequirementCategory,
  type SignOffMetadata,
  SignOffStatusSchema,
} from "./schemas";
import { findVerifiedSpan, verifyAuditItems } from "./verifier";

export const SIGNOFF_PAYLOAD_HASH_PREFIX = "#payload=";
export const SIGNOFF_RECEIPT_HASH_PREFIX = "#signoff-receipt=";
export const MAX_SIGNOFF_HASH_LENGTH = 140_000;

export const ClientAnswerSchema = z.object({
  auditItemId: z.string().min(1),
  answer: z.string().trim().min(1).max(2000),
});
export type ClientAnswer = z.infer<typeof ClientAnswerSchema>;

export const ClientSignOffSubmissionSchema = z.object({
  clientName: z.string().trim().min(1, "Please enter your name.").max(120),
  clientEmail: z.string().trim().max(180).optional().default(""),
  decision: z.enum(["approved", "changes_requested"]),
  clientNote: z.string().trim().max(2000).optional().default(""),
  answers: z.array(ClientAnswerSchema).max(50).default([]),
  briefDigest: z.string().min(1),
});
export type ClientSignOffSubmission = z.infer<
  typeof ClientSignOffSubmissionSchema
>;

export const ClientRecordedResponseSchema = ClientSignOffSubmissionSchema.extend({
  respondedAt: z.string().min(1),
});
export type ClientRecordedResponse = z.infer<
  typeof ClientRecordedResponseSchema
>;

export const SignOffSessionRecordSchema = z.object({
  token: z.string().min(1),
  briefDigest: z.string().min(1),
  createdAt: z.string().min(1),
  expiresAt: z.string().min(1),
  status: SignOffStatusSchema,
  greeting: z.string().max(600).default(""),
  brief: BriefStateSchema,
  response: ClientRecordedResponseSchema.nullable().default(null),
});
export type SignOffSessionRecord = z.infer<typeof SignOffSessionRecordSchema>;

export const SignOffReceiptSchema = z.object({
  token: z.string().min(1),
  briefId: z.string().min(1),
  briefDigest: z.string().min(1),
  createdAt: z.string().min(1),
  expiresAt: z.string().min(1),
  response: ClientRecordedResponseSchema,
});
export type SignOffReceipt = z.infer<typeof SignOffReceiptSchema>;

function utf8ToBytes(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

function bytesToUtf8(bytes: Uint8Array): string {
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function base64UrlToBytes(b64Url: string): Uint8Array {
  if (!/^[A-Za-z0-9\-_]+$/.test(b64Url)) {
    throw new Error("Invalid base64url characters.");
  }
  const padded = b64Url
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(Math.ceil(b64Url.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Computes a deterministic SHA-256 hex digest over the canonical scope state
 * (excluding volatile timestamps and `signOff` metadata) so any post-approval
 * edit invalidates the digest seal.
 */
export async function computeBriefDigest(
  state: Pick<
    BriefState,
    "domain" | "briefSummary" | "auditItems" | "checklist"
  >
): Promise<string> {
  const canonicalPayload = {
    domain: state.domain,
    briefSummary: {
      projectTitle: state.briefSummary.projectTitle,
      deliverables: state.briefSummary.deliverables,
      features: state.briefSummary.features,
      constraints: state.briefSummary.constraints,
      timeline: state.briefSummary.timeline,
      responsibilities: state.briefSummary.responsibilities,
      definitionOfDone: state.briefSummary.definitionOfDone,
    },
    auditItems: state.auditItems.map((item) => ({
      id: item.id,
      category: item.category,
      title: item.title,
      detail: item.detail,
      status: item.status,
      provenance: item.provenance,
      riskLevel: item.riskLevel,
      clarifyingQuestion: item.clarifyingQuestion,
      dismissed: item.dismissed,
    })),
    checklist: state.checklist.map((chk) => ({
      id: chk.id,
      title: chk.title,
      category: chk.category,
      completed: chk.completed,
      blocked: chk.blocked,
      provenance: chk.provenance,
    })),
  };

  const data = utf8ToBytes(JSON.stringify(canonicalPayload));
  const copy = new Uint8Array(data.byteLength);
  copy.set(data);
  const hashBuffer = await crypto.subtle.digest("SHA-256", copy.buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Produces a client-safe copy of `BriefState`: strips private `freelancerNote`
 * fields and optionally hides internal delivery risk rationales.
 */
export function sanitizeBriefForClient(
  state: BriefState,
  options?: { includeRiskRationale?: boolean }
): BriefState {
  const includeRiskRationale = options?.includeRiskRationale ?? true;

  const sanitizedItems: AuditItem[] = state.auditItems.map((item) => ({
    ...item,
    freelancerNote: null,
    riskRationale: includeRiskRationale
      ? item.riskRationale
      : "Requires confirmation before project kickoff.",
  }));

  return BriefStateSchema.parse({
    ...state,
    auditItems: sanitizedItems,
    signOff: null,
  });
}

export function encodeSignOffPayloadHash(
  session: SignOffSessionRecord
): string {
  const validated = SignOffSessionRecordSchema.parse(session);
  const encoded = bytesToBase64Url(utf8ToBytes(JSON.stringify(validated)));
  const hash = `${SIGNOFF_PAYLOAD_HASH_PREFIX}${encoded}`;
  if (hash.length > MAX_SIGNOFF_HASH_LENGTH) {
    throw new Error("Brief payload exceeds URL portability limit.");
  }
  return hash;
}

export function decodeSignOffPayloadHash(
  hash: string
): { ok: true; session: SignOffSessionRecord } | { ok: false; error: string } {
  const trimmed = hash.trim();
  if (!trimmed.startsWith(SIGNOFF_PAYLOAD_HASH_PREFIX)) {
    return { ok: false, error: "Missing sign-off payload hash." };
  }
  if (trimmed.length > MAX_SIGNOFF_HASH_LENGTH) {
    return { ok: false, error: "Sign-off payload exceeds safe length limit." };
  }
  const encoded = trimmed.slice(SIGNOFF_PAYLOAD_HASH_PREFIX.length);
  if (!encoded) {
    return { ok: false, error: "Empty sign-off payload." };
  }
  try {
    const parsed = JSON.parse(bytesToUtf8(base64UrlToBytes(encoded)));
    const validated = SignOffSessionRecordSchema.safeParse(parsed);
    if (!validated.success) {
      return { ok: false, error: "Invalid sign-off payload schema." };
    }
    return { ok: true, session: validated.data };
  } catch {
    return { ok: false, error: "Unable to decode sign-off link payload." };
  }
}

export function encodeSignOffReceiptHash(receipt: SignOffReceipt): string {
  const validated = SignOffReceiptSchema.parse(receipt);
  const encoded = bytesToBase64Url(utf8ToBytes(JSON.stringify(validated)));
  return `${SIGNOFF_RECEIPT_HASH_PREFIX}${encoded}`;
}

export function decodeSignOffReceiptHash(
  hashOrUrl: string
): { ok: true; receipt: SignOffReceipt } | { ok: false; error: string } {
  const trimmed = hashOrUrl.trim();
  const hashIdx = trimmed.indexOf(SIGNOFF_RECEIPT_HASH_PREFIX);
  if (hashIdx === -1) {
    return { ok: false, error: "Input does not contain a signed receipt link." };
  }
  const fragment = trimmed.slice(hashIdx);
  if (fragment.length > MAX_SIGNOFF_HASH_LENGTH) {
    return { ok: false, error: "Signed receipt exceeds safe length limit." };
  }
  const encoded = fragment.slice(SIGNOFF_RECEIPT_HASH_PREFIX.length);
  if (!encoded) {
    return { ok: false, error: "Empty signed receipt payload." };
  }
  try {
    const parsed = JSON.parse(bytesToUtf8(base64UrlToBytes(encoded)));
    const validated = SignOffReceiptSchema.safeParse(parsed);
    if (!validated.success) {
      return { ok: false, error: "Signed receipt failed schema validation." };
    }
    return { ok: true, receipt: validated.data };
  } catch {
    return { ok: false, error: "Could not decode signed receipt." };
  }
}

const CATEGORY_TO_SUMMARY_KEY: Record<
  RequirementCategory,
  Exclude<keyof BriefSummary, "projectTitle">
> = {
  deliverables: "deliverables",
  features: "features",
  constraints: "constraints",
  timeline: "timeline",
  responsibilities: "responsibilities",
  definition_of_done: "definitionOfDone",
};

function mergeSummaryFact(current: string, addition: string): string {
  const clean = addition.trim();
  if (!clean) return current;
  const trimmed = current.trim();
  if (!trimmed || trimmed.toLowerCase() === TO_BE_CONFIRMED.toLowerCase()) {
    return clean;
  }
  if (trimmed.toLowerCase().includes(clean.toLowerCase())) {
    return current;
  }
  return `${trimmed}; ${clean}`;
}

/**
 * Applies a client's portal submission (answers + decision) onto a `BriefState`,
 * verifying every answered quote against the synthesized Client Sign-Off Portal
 * message, unblocking checklist rows, recalculating readiness, and stamping an
 * integrity digest seal.
 */
export async function applyClientSignOffToState(
  currentState: BriefState,
  submission: ClientRecordedResponse,
  meta: Pick<SignOffMetadata, "token" | "reviewUrl" | "createdAt" | "expiresAt">
): Promise<{
  updatedState: BriefState;
  resolvedCount: number;
  unblockedCount: number;
}> {
  const nextIndex = currentState.messages.length;
  const itemById = new Map(currentState.auditItems.map((i) => [i.id, i]));
  const answerById = new Map<string, string>();
  for (const entry of submission.answers) {
    const clean = entry.answer.trim();
    if (clean && itemById.has(entry.auditItemId)) {
      answerById.set(entry.auditItemId, clean);
    }
  }

  const lines: string[] = [
    `Client Sign-Off Portal (${submission.clientName}${submission.clientEmail ? ` <${submission.clientEmail}>` : ""}) — Decision: ${submission.decision === "approved" ? "Approved" : "Changes Requested"}`,
  ];

  for (const [itemId, ans] of answerById) {
    const item = itemById.get(itemId);
    if (item) {
      lines.push(`- ${item.title}: ${ans}`);
    }
  }

  if (submission.clientNote.trim()) {
    lines.push(`Note: ${submission.clientNote.trim()}`);
  }

  const portalRawText = lines.join("\n");
  const portalMessage: ClientMessage = {
    id: `msg-${nextIndex}`,
    index: nextIndex,
    label: `Client Sign-Off (${submission.clientName})`,
    rawText: portalRawText,
    timestamp: submission.respondedAt,
  };
  const updatedMessages = [...currentState.messages, portalMessage];

  const resolvedIds = new Set<string>();
  const candidateItems: AuditItem[] = currentState.auditItems.map((item) => {
    const answer = answerById.get(item.id);
    if (!answer) return item;

    const span = findVerifiedSpan(portalRawText, answer);
    resolvedIds.add(item.id);
    return {
      ...item,
      status: "confirmed",
      provenance: "client_quoted",
      detail: span.verified ? span.quote : answer,
      quoteSpan: span.verified
        ? {
            messageIndex: nextIndex,
            quote: span.quote,
            start: span.start,
            end: span.end,
            verified: true,
          }
        : null,
      clarifyingQuestion: null,
      dismissed: false,
    };
  });

  const verified = verifyAuditItems(updatedMessages, candidateItems);
  const finalAuditItems = verified.items;

  let unblockedCount = 0;
  const updatedChecklist: ChecklistItem[] = currentState.checklist.map(
    (chk) => {
      if (chk.blockedByAuditItemIds.length === 0) return chk;
      const remainingBlockers = chk.blockedByAuditItemIds.filter((id) => {
        if (resolvedIds.has(id)) return false;
        const target = finalAuditItems.find((a) => a.id === id);
        return target ? !target.dismissed && target.status !== "confirmed" : false;
      });
      const newlyUnblocked = chk.blocked && remainingBlockers.length === 0;
      if (newlyUnblocked) unblockedCount += 1;

      return {
        ...chk,
        blocked: remainingBlockers.length > 0,
        blockedByAuditItemIds: remainingBlockers,
        blockedReason: remainingBlockers.length > 0 ? chk.blockedReason : null,
        provenance:
          newlyUnblocked && chk.provenance === "to_be_confirmed"
            ? "client_quoted"
            : chk.provenance,
      };
    }
  );

  const updatedSummary: BriefSummary = { ...currentState.briefSummary };
  for (const item of finalAuditItems) {
    if (resolvedIds.has(item.id) && item.status === "confirmed") {
      const key = CATEGORY_TO_SUMMARY_KEY[item.category];
      updatedSummary[key] = mergeSummaryFact(updatedSummary[key], item.detail);
    }
  }

  const readinessScore = calculateReadiness(finalAuditItems);
  const draftUpdated: BriefState = {
    ...currentState,
    updatedAt: submission.respondedAt,
    messages:
      answerById.size > 0 || submission.clientNote.trim().length > 0
        ? updatedMessages
        : currentState.messages,
    auditItems: finalAuditItems,
    briefSummary: updatedSummary,
    checklist: updatedChecklist,
    readinessScore,
  };

  const finalDigest = await computeBriefDigest(draftUpdated);
  const updatedState = BriefStateSchema.parse({
    ...draftUpdated,
    signOff: {
      token: meta.token,
      reviewUrl: meta.reviewUrl,
      status: submission.decision,
      briefDigest: finalDigest,
      createdAt: meta.createdAt,
      expiresAt: meta.expiresAt,
      clientName: submission.clientName,
      clientEmail: submission.clientEmail.trim() || null,
      respondedAt: submission.respondedAt,
      clientNote: submission.clientNote.trim() || null,
    },
  });

  return {
    updatedState,
    resolvedCount: resolvedIds.size,
    unblockedCount,
  };
}
