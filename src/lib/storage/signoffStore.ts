import {
  type SignOffSessionRecord,
  SignOffSessionRecordSchema,
} from "../core/signoff";

export const DEFAULT_SIGNOFF_TTL_SECONDS = 7 * 24 * 60 * 60;
const MAX_MEMORY_ENTRIES = 500;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;

interface MemoryEntry {
  record: SignOffSessionRecord;
  expiresAtMs: number;
}

const GLOBAL_STORE_KEY = "__briefready_signoff_store__";

function getMemoryStore(): Map<string, MemoryEntry> {
  const g = globalThis as unknown as Record<
    string,
    Map<string, MemoryEntry> | undefined
  >;
  if (!g[GLOBAL_STORE_KEY]) {
    g[GLOBAL_STORE_KEY] = new Map<string, MemoryEntry>();
  }
  return g[GLOBAL_STORE_KEY]!;
}

function getRedisCredentials(): { url: string; token: string } | null {
  const url =
    process.env.UPSTASH_REDIS_REST_URL?.trim() ||
    process.env.KV_REST_API_URL?.trim();
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN?.trim() ||
    process.env.KV_REST_API_TOKEN?.trim();
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ""), token };
}

export function isValidSignOffToken(token: string): boolean {
  return TOKEN_PATTERN.test(token);
}

export function isPersistentStoreConfigured(): boolean {
  return getRedisCredentials() !== null;
}

function evictExpiredFromMemory(store: Map<string, MemoryEntry>, nowMs: number) {
  for (const [key, entry] of store.entries()) {
    if (entry.expiresAtMs <= nowMs) {
      store.delete(key);
    }
  }
  if (store.size > MAX_MEMORY_ENTRIES) {
    const oldest = Array.from(store.entries())[0]?.[0];
    if (oldest) store.delete(oldest);
  }
}

async function redisCommand(
  commandParts: Array<string | number>
): Promise<unknown> {
  const creds = getRedisCredentials();
  if (!creds) throw new Error("Redis credentials not configured.");

  const res = await fetch(creds.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${creds.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(commandParts),
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`Sign-off store request failed (${res.status}).`);
  }
  const data = (await res.json()) as { result?: unknown };
  return data.result ?? null;
}

function redisKey(token: string): string {
  return `briefready:signoff:${token}`;
}

export async function createSignOffSession(
  record: SignOffSessionRecord,
  ttlSeconds: number = DEFAULT_SIGNOFF_TTL_SECONDS
): Promise<void> {
  const validated = SignOffSessionRecordSchema.parse(record);
  if (!isValidSignOffToken(validated.token)) {
    throw new Error("Invalid sign-off token format.");
  }

  const creds = getRedisCredentials();
  if (creds) {
    await redisCommand([
      "SET",
      redisKey(validated.token),
      JSON.stringify(validated),
      "EX",
      ttlSeconds,
    ]);
    return;
  }

  const store = getMemoryStore();
  const nowMs = Date.now();
  evictExpiredFromMemory(store, nowMs);
  store.set(validated.token, {
    record: validated,
    expiresAtMs: nowMs + ttlSeconds * 1000,
  });
}

export async function getSignOffSession(
  token: string
): Promise<SignOffSessionRecord | null> {
  if (!isValidSignOffToken(token)) return null;

  const creds = getRedisCredentials();
  if (creds) {
    const raw = await redisCommand(["GET", redisKey(token)]);
    if (typeof raw !== "string" || !raw) return null;
    try {
      const parsed = SignOffSessionRecordSchema.safeParse(JSON.parse(raw));
      if (!parsed.success) return null;
      if (Date.parse(parsed.data.expiresAt) <= Date.now()) return null;
      return parsed.data;
    } catch {
      return null;
    }
  }

  const store = getMemoryStore();
  const entry = store.get(token);
  if (!entry) return null;
  if (entry.expiresAtMs <= Date.now()) {
    store.delete(token);
    return null;
  }
  return entry.record;
}

export async function updateSignOffSession(
  token: string,
  updated: SignOffSessionRecord,
  ttlSeconds: number = DEFAULT_SIGNOFF_TTL_SECONDS
): Promise<SignOffSessionRecord> {
  const validated = SignOffSessionRecordSchema.parse(updated);
  if (!isValidSignOffToken(token) || validated.token !== token) {
    throw new Error("Invalid sign-off session token.");
  }

  const remainingMs = Math.max(
    60_000,
    Date.parse(validated.expiresAt) - Date.now()
  );
  const effectiveTtl = Math.min(ttlSeconds, Math.ceil(remainingMs / 1000));

  const creds = getRedisCredentials();
  if (creds) {
    await redisCommand([
      "SET",
      redisKey(token),
      JSON.stringify(validated),
      "EX",
      effectiveTtl,
    ]);
    return validated;
  }

  const store = getMemoryStore();
  store.set(token, {
    record: validated,
    expiresAtMs: Date.now() + effectiveTtl * 1000,
  });
  return validated;
}

export function clearMemorySignOffStoreForTests(): void {
  getMemoryStore().clear();
}
