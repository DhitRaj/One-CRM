import type {
  CustomerIntent,
  FAQ,
  Policy,
  PriorityLevel,
  Product,
  TaskType,
} from '../../types';
import type {
  AIDraftResponse,
  AISuggestedTask,
  StagedMemoryCandidate,
} from '../../types/ai-brain';
import { hasExplicitPriceSuppression } from './signals';
import {
  extractOpenAIUsage,
  extractPriceMentions,
  hasUnsafeFabricatedCommitment,
  type OpenAIUsageMetrics,
} from '../../../supabase/functions/generate-ai-draft/safety.ts';

export const MAX_LIVE_DRAFT_REQUEST_BYTES = 8192;
export const MAX_LIVE_REPLY_LENGTH = 4000;
export const MAX_LIVE_SUGGESTED_TASKS = 5;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const ALLOWED_TONES = new Set(['professional', 'friendly', 'concise'] as const);
const ALLOWED_INTENTS = new Set<CustomerIntent>([
  'high',
  'medium',
  'low',
  'support',
  'complaint',
]);
const ALLOWED_TASK_TYPES = new Set<TaskType>([
  'follow_up',
  'call_customer',
  'send_quotation',
  'resolve_complaint',
  'confirm_booking',
  'review_customer',
  'custom',
]);
const ALLOWED_PRIORITIES = new Set<PriorityLevel>(['high', 'medium', 'low']);

export interface LiveDraftHttpRequest {
  workspaceId: string;
  conversationId: string;
  requestedTone: 'professional' | 'friendly' | 'concise';
}

export type RequestValidationResult =
  | { ok: true; data: LiveDraftHttpRequest }
  | { ok: false; error: string };

export type ProviderValidationResult =
  | { ok: true; data: AIDraftResponse }
  | { ok: false; error: string };

export function isValidUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value.trim()) && value.trim() === value;
}

/**
 * Validates the incoming Edge Function HTTP payload (identifiers and tone only).
 */
export function validateLiveDraftRequest(
  rawBody: unknown,
  rawByteLength = 0
): RequestValidationResult {
  if (rawByteLength > MAX_LIVE_DRAFT_REQUEST_BYTES) {
    return { ok: false, error: 'Request payload exceeds maximum allowed size.' };
  }

  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }

  const body = rawBody as Record<string, unknown>;
  if (!isValidUuid(body.workspaceId)) {
    return { ok: false, error: 'Invalid workspaceId.' };
  }
  if (!isValidUuid(body.conversationId)) {
    return { ok: false, error: 'Invalid conversationId.' };
  }

  const tone = body.requestedTone;
  if (
    typeof tone !== 'string' ||
    !ALLOWED_TONES.has(tone as LiveDraftHttpRequest['requestedTone'])
  ) {
    return { ok: false, error: 'Unsupported requestedTone.' };
  }

  return {
    ok: true,
    data: {
      workspaceId: body.workspaceId,
      conversationId: body.conversationId,
      requestedTone: tone as LiveDraftHttpRequest['requestedTone'],
    },
  };
}

function validateSuggestedTasks(rawTasks: unknown): AISuggestedTask[] | null {
  if (!Array.isArray(rawTasks)) {
    return null;
  }

  const validated: AISuggestedTask[] = [];
  for (const item of rawTasks.slice(0, MAX_LIVE_SUGGESTED_TASKS)) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return null;
    }
    const t = item as Record<string, unknown>;
    if (typeof t.title !== 'string' || !t.title.trim() || t.title.trim().length > 160) {
      return null;
    }
    if (typeof t.type !== 'string' || !ALLOWED_TASK_TYPES.has(t.type as TaskType)) {
      return null;
    }
    if (
      typeof t.priority !== 'string' ||
      !ALLOWED_PRIORITIES.has(t.priority as PriorityLevel)
    ) {
      return null;
    }
    if (typeof t.rationale !== 'string' || !t.rationale.trim()) {
      return null;
    }
    if (t.dueDate !== undefined && t.dueDate !== null && typeof t.dueDate !== 'string') {
      return null;
    }

    validated.push({
      title: t.title.trim(),
      type: t.type as TaskType,
      priority: t.priority as PriorityLevel,
      dueDate: typeof t.dueDate === 'string' ? t.dueDate.trim() || null : null,
      rationale: t.rationale.trim(),
    });
  }

  return validated;
}

/**
 * Validates and grounds raw provider output against server-fetched workspace
 * records and deterministic safety rules (price suppression, catalog prices,
 * and anti-fabrication checks). Fails closed on any violation.
 */
export function validateLiveProviderOutput(params: {
  rawOutput: unknown;
  latestCustomerMessage: string;
  workspaceId: string;
  conversationId: string;
  requestedTone: 'professional' | 'friendly' | 'concise';
  products: ReadonlyArray<Pick<Product, 'name' | 'price'>>;
  faqs: ReadonlyArray<Pick<FAQ, 'question'>>;
  policies: ReadonlyArray<Pick<Policy, 'slug'>>;
  stagedMemory: StagedMemoryCandidate;
  model: string;
  latencyMs: number;
  usage?: unknown;
}): ProviderValidationResult {
  let parsed: unknown = params.rawOutput;
  if (typeof parsed === 'string') {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return { ok: false, error: 'Provider returned malformed JSON.' };
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Provider output must be a JSON object.' };
  }

  const obj = parsed as Record<string, unknown>;

  if (typeof obj.replyText !== 'string' || !obj.replyText.trim()) {
    return { ok: false, error: 'Provider output missing non-empty replyText.' };
  }
  const replyText = obj.replyText.trim();
  if (replyText.length > MAX_LIVE_REPLY_LENGTH) {
    return { ok: false, error: 'Provider replyText exceeds maximum length.' };
  }

  if (
    typeof obj.detectedIntent !== 'string' ||
    !ALLOWED_INTENTS.has(obj.detectedIntent as CustomerIntent)
  ) {
    return { ok: false, error: 'Provider output contains invalid detectedIntent.' };
  }

  if (
    typeof obj.intentConfidence !== 'number' ||
    !Number.isFinite(obj.intentConfidence) ||
    obj.intentConfidence < 0 ||
    obj.intentConfidence > 1
  ) {
    return { ok: false, error: 'Provider output contains invalid intentConfidence.' };
  }

  if (typeof obj.requiresHumanHandoff !== 'boolean') {
    return { ok: false, error: 'Provider output contains invalid requiresHumanHandoff.' };
  }

  if (
    obj.handoffReason !== undefined &&
    obj.handoffReason !== null &&
    typeof obj.handoffReason !== 'string'
  ) {
    return { ok: false, error: 'Provider output contains invalid handoffReason.' };
  }

  const suggestedTasks = validateSuggestedTasks(obj.suggestedTasks ?? []);
  if (suggestedTasks === null) {
    return { ok: false, error: 'Provider output contains invalid suggestedTasks.' };
  }

  if (hasUnsafeFabricatedCommitment(replyText)) {
    return {
      ok: false,
      error: 'Provider output contains an unauthorized commitment claim.',
    };
  }

  // Filter grounding references strictly against server-fetched workspace catalog
  const productByLowerName = new Map<string, Pick<Product, 'name' | 'price'>>();
  const catalogPrices = new Set<number>();
  for (const prod of params.products) {
    if (typeof prod.name === 'string' && prod.name.trim()) {
      productByLowerName.set(prod.name.trim().toLowerCase(), prod);
    }
    if (typeof prod.price === 'number' && Number.isFinite(prod.price) && prod.price >= 0) {
      catalogPrices.add(Number(prod.price.toFixed(2)));
    }
  }

  const matchedProductNames: string[] = [];
  if (Array.isArray(obj.matchedProductNames)) {
    const seen = new Set<string>();
    for (const rawName of obj.matchedProductNames) {
      if (typeof rawName !== 'string') continue;
      const found = productByLowerName.get(rawName.trim().toLowerCase());
      if (found && !seen.has(found.name)) {
        seen.add(found.name);
        matchedProductNames.push(found.name);
      }
    }
  }

  const faqByLowerQuestion = new Map<string, string>();
  for (const faq of params.faqs) {
    if (typeof faq.question === 'string' && faq.question.trim()) {
      faqByLowerQuestion.set(faq.question.trim().toLowerCase(), faq.question);
    }
  }

  const matchedFaqQuestions: string[] = [];
  if (Array.isArray(obj.matchedFaqQuestions)) {
    const seen = new Set<string>();
    for (const rawQ of obj.matchedFaqQuestions) {
      if (typeof rawQ !== 'string') continue;
      const found = faqByLowerQuestion.get(rawQ.trim().toLowerCase());
      if (found && !seen.has(found)) {
        seen.add(found);
        matchedFaqQuestions.push(found);
      }
    }
  }

  const policySlugs = new Set(params.policies.map((p) => p.slug));
  const matchedPolicySlugs: string[] = [];
  if (Array.isArray(obj.matchedPolicySlugs)) {
    const seen = new Set<string>();
    for (const rawSlug of obj.matchedPolicySlugs) {
      if (typeof rawSlug !== 'string') continue;
      const trimmed = rawSlug.trim();
      if (policySlugs.has(trimmed as Policy['slug']) && !seen.has(trimmed)) {
        seen.add(trimmed);
        matchedPolicySlugs.push(trimmed);
      }
    }
  }

  // Price suppression and catalog price verification
  const suppressPriceQuote = hasExplicitPriceSuppression(params.latestCustomerMessage);
  const rawQuotedPrices = Array.isArray(obj.quotedPrices) ? obj.quotedPrices : [];
  const verifiedPricesQuoted: number[] = [];

  for (const price of rawQuotedPrices) {
    if (typeof price !== 'number' || !Number.isFinite(price) || price < 0) {
      return { ok: false, error: 'Provider output contains invalid quotedPrices.' };
    }
    const normalized = Number(price.toFixed(2));
    if (!catalogPrices.has(normalized)) {
      return { ok: false, error: 'Provider quoted an unverified price.' };
    }
    if (!verifiedPricesQuoted.includes(price)) {
      verifiedPricesQuoted.push(price);
    }
  }

  const replyPriceMentions = extractPriceMentions(replyText);
  if (suppressPriceQuote && (verifiedPricesQuoted.length > 0 || replyPriceMentions.length > 0)) {
    return {
      ok: false,
      error: 'Provider leaked price information despite explicit price suppression.',
    };
  }

  for (const amount of replyPriceMentions) {
    if (!catalogPrices.has(Number(amount.toFixed(2)))) {
      return {
        ok: false,
        error: 'Provider replyText contains an unverified catalog price.',
      };
    }
  }

  const validatedUsage: OpenAIUsageMetrics | undefined = extractOpenAIUsage(params.usage);

  return {
    ok: true,
    data: {
      conversationId: params.conversationId,
      workspaceId: params.workspaceId,
      requestedTone: params.requestedTone,
      replyText,
      detectedIntent: obj.detectedIntent as CustomerIntent,
      intentConfidence: Number(obj.intentConfidence.toFixed(2)),
      groundedSources: {
        matchedProductNames,
        matchedFaqQuestions,
        matchedPolicySlugs,
        verifiedPricesQuoted: suppressPriceQuote ? [] : verifiedPricesQuoted,
      },
      requiresHumanHandoff: obj.requiresHumanHandoff,
      handoffReason:
        typeof obj.handoffReason === 'string' && obj.handoffReason.trim()
          ? obj.handoffReason.trim()
          : undefined,
      suggestedTasks,
      stagedMemory: params.stagedMemory,
      telemetry: {
        latencyMs: Math.max(0, Math.round(params.latencyMs)),
        mode: 'live_llm',
        model: params.model,
        ...(validatedUsage ? { usage: validatedUsage } : {}),
      },
    },
  };
}
