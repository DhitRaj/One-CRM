// Shared pure security, CORS, rate-limiting, sanitization, and provider retry helpers
// for Supabase Edge Functions and Vitest unit tests. Zero Deno or Node runtime dependencies.

export const DEFAULT_RATE_LIMIT_MAX = 20;
export const DEFAULT_RATE_LIMIT_WINDOW_MS = 60_000;
export const DEFAULT_RATE_LIMIT_MAX_ENTRIES = 1000;

export interface RateLimitEntry {
  count: number;
  resetAt: number;
}

export class FixedWindowRateLimiter {
  private readonly store = new Map<string, RateLimitEntry>();
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private readonly maxEntries: number;

  constructor(
    maxRequests = DEFAULT_RATE_LIMIT_MAX,
    windowMs = DEFAULT_RATE_LIMIT_WINDOW_MS,
    maxEntries = DEFAULT_RATE_LIMIT_MAX_ENTRIES
  ) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
    this.maxEntries = maxEntries;
  }

  check(
    workspaceId: string,
    userId: string,
    nowMs = Date.now()
  ): { allowed: true; remaining: number } | { allowed: false; retryAfterSeconds: number } {
    for (const [k, entry] of this.store.entries()) {
      if (entry.resetAt <= nowMs) {
        this.store.delete(k);
      }
    }

    const key = `${workspaceId}:${userId}`;
    const existing = this.store.get(key);

    if (!existing) {
      while (this.store.size >= this.maxEntries) {
        const oldestKey = this.store.keys().next().value;
        if (oldestKey === undefined) break;
        this.store.delete(oldestKey);
      }
      this.store.set(key, { count: 1, resetAt: nowMs + this.windowMs });
      return { allowed: true, remaining: Math.max(0, this.maxRequests - 1) };
    }

    if (existing.count >= this.maxRequests) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((existing.resetAt - nowMs) / 1000)
      );
      return { allowed: false, retryAfterSeconds };
    }

    existing.count += 1;
    return { allowed: true, remaining: Math.max(0, this.maxRequests - existing.count) };
  }

  get size(): number {
    return this.store.size;
  }
}

export function isJsonContentType(contentTypeHeader: string | null | undefined): boolean {
  if (typeof contentTypeHeader !== 'string') {
    return false;
  }
  const mime = contentTypeHeader.split(';')[0]?.trim().toLowerCase();
  return mime === 'application/json';
}

export function resolveCorsOrigin(
  requestOrigin: string | null | undefined,
  allowedOriginsEnv: string | null | undefined
): string {
  if (!allowedOriginsEnv || !allowedOriginsEnv.trim()) {
    return '';
  }
  const allowlist = allowedOriginsEnv
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  if (allowlist.length === 0 || !requestOrigin) {
    return '';
  }

  return allowlist.includes(requestOrigin) ? requestOrigin : '';
}

export function buildCorsHeadersForOrigin(
  requestOrigin: string | null | undefined,
  allowedOriginsEnv: string | null | undefined
): Record<string, string> {
  const allowedOrigin = resolveCorsOrigin(requestOrigin, allowedOriginsEnv);
  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
  if (allowedOrigin) {
    headers['Access-Control-Allow-Origin'] = allowedOrigin;
  }
  return headers;
}

export function sanitizeUntrustedText(text: string): string {
  if (typeof text !== 'string') return '';
  return text.replace(/<\s*(\/?)\s*untrusted_context\b[^>]*>/gi, '[$1untrusted_context]');
}

export function serializeUntrustedContext(payload: Record<string, unknown>): string {
  const serialized = JSON.stringify(payload);
  const safeSerialized = sanitizeUntrustedText(serialized);
  return `<untrusted_context>\n${safeSerialized}\n</untrusted_context>`;
}

export interface OpenAIUsageMetrics {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export function extractOpenAIUsage(rawUsage: unknown): OpenAIUsageMetrics | undefined {
  if (!rawUsage || typeof rawUsage !== 'object' || Array.isArray(rawUsage)) {
    return undefined;
  }
  const u = rawUsage as Record<string, unknown>;
  const promptTokens = u.prompt_tokens ?? u.promptTokens;
  const completionTokens = u.completion_tokens ?? u.completionTokens;
  const totalTokens = u.total_tokens ?? u.totalTokens;

  if (
    typeof promptTokens !== 'number' ||
    !Number.isFinite(promptTokens) ||
    promptTokens < 0 ||
    typeof completionTokens !== 'number' ||
    !Number.isFinite(completionTokens) ||
    completionTokens < 0 ||
    typeof totalTokens !== 'number' ||
    !Number.isFinite(totalTokens) ||
    totalTokens < 0
  ) {
    return undefined;
  }

  return {
    promptTokens: Math.round(promptTokens),
    completionTokens: Math.round(completionTokens),
    totalTokens: Math.round(totalTokens),
  };
}

const RETRYABLE_PROVIDER_STATUSES = new Set([502, 503, 504]);

export function isRetryableProviderStatus(status: number): boolean {
  return RETRYABLE_PROVIDER_STATUSES.has(status);
}

function abortAwareSleep(ms: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) {
    const abortErr = new Error('The operation was aborted.');
    abortErr.name = 'AbortError';
    return Promise.reject(abortErr);
  }
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      const abortErr = new Error('The operation was aborted.');
      abortErr.name = 'AbortError';
      reject(abortErr);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

export async function fetchWithBoundedRetry(params: {
  execute: (signal: AbortSignal) => Promise<Response>;
  totalTimeoutMs?: number;
  retryDelayMs?: number;
  sleepFn?: (ms: number, signal: AbortSignal) => Promise<void>;
}): Promise<Response> {
  const totalTimeoutMs = params.totalTimeoutMs ?? 15000;
  const retryDelayMs = params.retryDelayMs ?? 300;
  const sleepFn = params.sleepFn ?? abortAwareSleep;

  const controller = new AbortController();
  const deadlineMs = Date.now() + totalTimeoutMs;
  const timeoutId = setTimeout(() => controller.abort(), totalTimeoutMs);

  try {
    let lastError: unknown = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      if (controller.signal.aborted) {
        const abortErr = new Error('The operation was aborted.');
        abortErr.name = 'AbortError';
        throw abortErr;
      }

      try {
        const res = await params.execute(controller.signal);
        if (attempt === 0 && isRetryableProviderStatus(res.status)) {
          const remainingMs = deadlineMs - Date.now();
          if (remainingMs > retryDelayMs + 50 && !controller.signal.aborted) {
            await sleepFn(retryDelayMs, controller.signal);
            continue;
          }
        }
        return res;
      } catch (err) {
        if (controller.signal.aborted || (err instanceof Error && err.name === 'AbortError')) {
          throw err;
        }
        lastError = err;
        if (attempt === 0) {
          const remainingMs = deadlineMs - Date.now();
          if (remainingMs > retryDelayMs + 50) {
            await sleepFn(retryDelayMs, controller.signal);
            continue;
          }
        }
        throw lastError;
      }
    }
    throw lastError ?? new Error('AI provider request failed.');
  } finally {
    clearTimeout(timeoutId);
  }
}
