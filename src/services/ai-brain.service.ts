import type { FAQ, Policy, Product } from '../types';
import type {
  AIDraftRequest,
  AIDraftResponse,
  StagedMemoryCandidate,
} from '../types/ai-brain';
import { supabase } from '../lib/supabase';
import { composeDraftAndTasks } from './ai-brain/composer';
import { resolveBusinessInstructions, resolveConversationContext } from './ai-brain/context';
import {
  validateLiveDraftRequest,
  validateLiveProviderOutput,
} from './ai-brain/live-validator';
import { buildStagedMemory, resolveCustomerMemoryContext } from './ai-brain/memory';
import { matchFAQs, matchPolicies, matchProducts } from './ai-brain/retrieval';
import {
  detectIntent,
  detectSignals,
  hasExplicitPriceSuppression,
  PRICE_NEGATION_PATTERNS
} from './ai-brain/signals';

export * from './ai-brain/signals';
export * from './ai-brain/retrieval';
export * from './ai-brain/memory';
export * from './ai-brain/context';

export type LiveAIErrorCode =
  | 'invalid_request'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'rate_limited'
  | 'service_unavailable'
  | 'timeout'
  | 'invalid_response'
  | 'network_error';

export class LiveAIDraftError extends Error {
  readonly code: LiveAIErrorCode;

  constructor(code: LiveAIErrorCode, message: string) {
    super(message);
    this.name = 'LiveAIDraftError';
    this.code = code;
  }
}

export interface LiveDraftInvocationParams {
  workspaceId: string;
  conversationId: string;
  requestedTone: 'professional' | 'friendly' | 'concise';
  latestCustomerMessage: string;
  products: ReadonlyArray<Pick<Product, 'name' | 'price'>>;
  faqs: ReadonlyArray<Pick<FAQ, 'question'>>;
  policies: ReadonlyArray<Pick<Policy, 'slug'>>;
  stagedMemory?: StagedMemoryCandidate;
  invokeFn?: (
    fnName: string,
    options: { body: { workspaceId: string; conversationId: string; requestedTone: string } }
  ) => Promise<{ data: unknown; error: unknown }>;
}

function mapEdgeFunctionError(error: unknown): LiveAIDraftError {
  const errObj = error && typeof error === 'object' ? (error as Record<string, unknown>) : null;
  const context =
    errObj?.context && typeof errObj.context === 'object'
      ? (errObj.context as Record<string, unknown>)
      : null;
  const status = typeof context?.status === 'number' ? context.status : undefined;

  if (status === 401) {
    return new LiveAIDraftError(
      'unauthorized',
      'Your session has expired. Please sign in again to generate a live AI draft.'
    );
  }
  if (status === 403) {
    return new LiveAIDraftError(
      'forbidden',
      'You do not have permission to generate AI drafts in this workspace.'
    );
  }
  if (status === 404) {
    return new LiveAIDraftError(
      'not_found',
      'This conversation could not be found in the active workspace.'
    );
  }
  if (status === 429) {
    return new LiveAIDraftError(
      'rate_limited',
      'AI draft rate limit reached. Please wait a moment and try again.'
    );
  }
  if (status === 504) {
    return new LiveAIDraftError(
      'timeout',
      'The live AI service timed out. Please try again.'
    );
  }
  if (status === 503) {
    return new LiveAIDraftError(
      'service_unavailable',
      'Live AI service is currently unavailable or not configured.'
    );
  }
  if (status === 502) {
    return new LiveAIDraftError(
      'invalid_response',
      'Live AI provider returned an invalid response. Please try again.'
    );
  }

  const name = typeof errObj?.name === 'string' ? errObj.name : '';
  if (name === 'FunctionsFetchError') {
    return new LiveAIDraftError(
      'network_error',
      'Unable to reach the live AI service. Check your connection and try again.'
    );
  }

  return new LiveAIDraftError(
    'service_unavailable',
    'Live AI draft generation failed. Please try again.'
  );
}

/**
 * YADAVA One Grounded Demo AI Service
 * Deterministic, offline, workspace-grounded AI Engine with strict safety boundaries.
 */
export const aiBrainService = {
  /**
   * Generates a grounded AI draft response matching the approved AIDraftResponse contract.
   */
  async generateDraft(request: AIDraftRequest): Promise<AIDraftResponse> {
    const startTime = performance.now();

    const customerMessages = (request.recentMessages || []).filter((m) => m.sender === 'customer');
    const latestMessage = customerMessages[customerMessages.length - 1]?.text || '';
    const products = request.knowledgeContext.products || [];

    const signals = detectSignals(latestMessage, request.channel);
    const { intent, confidence } = detectIntent(latestMessage, signals);

    const hasExplicitPricingInquiry = /\b(what\s+is\s+the\s+price|how\s+much|price\s+of|quote\s+for)\b/i.test(latestMessage);
    const suppressPriceQuote = hasExplicitPriceSuppression(latestMessage);
    const preserveIncidentEntities = /\bneither\b/i.test(latestMessage);

    const directMatchedProducts = (signals.hasCriticalIncident && !hasExplicitPricingInquiry && !preserveIncidentEntities)
      ? []
      : matchProducts(latestMessage, products);

    const isPriceNegated = PRICE_NEGATION_PATTERNS.some((p) => p.test(latestMessage));
    const isConflictOrIncident = Boolean(
      signals.hasCriticalIncident ||
      signals.hasPriceDispute ||
      signals.hasCancellationThreat ||
      signals.hasCancellationIntent ||
      signals.hasCancellationDenial ||
      signals.hasCancellationNegation ||
      signals.hasRefundNegation ||
      signals.hasDefectiveProduct ||
      signals.hasReplacementRequest ||
      isPriceNegated
    );

    const contextResolution = isConflictOrIncident
      ? { resolvedProducts: [], needsClarification: false, clarificationCandidates: [] }
      : resolveConversationContext(
        request.recentMessages,
        products,
        latestMessage,
        directMatchedProducts
      );

    const matchedProducts = directMatchedProducts.length > 0
      ? directMatchedProducts
      : contextResolution.resolvedProducts;

    const matchedFaqs = matchFAQs(latestMessage, request.knowledgeContext.faqs || []);
    const matchedPolicies = matchPolicies(latestMessage, request.knowledgeContext.policies || [], signals);

    const isAskingForProducts = !isConflictOrIncident && intent !== 'complaint' && (
      /\b(product|products|sell|do\s+you\s+(have|sell|offer)|item|items|catalog|compare)\b/i.test(latestMessage) ||
      (intent === 'high' && /\b(buy|purchase|quote|quotation|catalog|datasheet|package|specs?)\b/i.test(latestMessage))
    );
    const isAskingForPolicies = /\b(policy|terms|guarantee|refund|cancellation|shipping|warranty)\b/i.test(latestMessage);

    const productNotFound = isAskingForProducts && matchedProducts.length === 0 && !contextResolution.needsClarification;
    const policyNotFound = isAskingForPolicies && matchedPolicies.length === 0;

    const memoryContext = resolveCustomerMemoryContext(request.customerMemory, latestMessage);
    const instructionDecision = resolveBusinessInstructions(
      request.knowledgeContext.aiInstructions,
      request.requestedTone,
      memoryContext.prefersConciseStyle,
      latestMessage
    );

    const composed = composeDraftAndTasks({
      request,
      latestMessage,
      signals,
      intent,
      confidence,
      effectiveTone: instructionDecision.effectiveTone,
      instructionDecision,
      contextResolution,
      matchedProducts,
      matchedFaqs,
      matchedPolicies,
      hasExplicitPricingInquiry,
      suppressPriceQuote,
      productNotFound,
      policyNotFound,
      isConflictOrIncident
    });

    const stagedMemory = buildStagedMemory(
      request,
      latestMessage,
      signals,
      intent,
      matchedProducts,
      matchedFaqs
    );

    const latencyMs = Math.round(performance.now() - startTime);

    return {
      conversationId: request.conversationId,
      workspaceId: request.workspaceId,
      requestedTone: request.requestedTone,
      replyText: composed.replyText,
      detectedIntent: intent,
      intentConfidence: Number(confidence.toFixed(2)),
      detectedSignals: signals,
      groundedSources: {
        matchedProductNames: Array.from(new Set(matchedProducts.map((p) => p.name))),
        matchedFaqQuestions: Array.from(new Set(matchedFaqs.map((f) => f.question))),
        matchedPolicySlugs: Array.from(new Set(matchedPolicies.map((p) => p.slug))),
        verifiedPricesQuoted: Array.from(new Set(composed.verifiedPricesQuoted))
      },
      requiresHumanHandoff: composed.requiresHumanHandoff,
      handoffReason: composed.handoffReason,
      suggestedTasks: composed.suggestedTasks,
      stagedMemory,
      telemetry: {
        latencyMs,
        mode: 'demo_grounded',
        model: 'yadava-grounded-evaluator-v1'
      }
    };
  },

  /**
   * Invokes the authenticated Supabase Edge Function `generate-ai-draft` in Live mode,
   * sending only identifiers/tone and validating the untrusted response client-side.
   */
  async generateLiveDraft(params: LiveDraftInvocationParams): Promise<AIDraftResponse> {
    const reqCheck = validateLiveDraftRequest({
      workspaceId: params.workspaceId,
      conversationId: params.conversationId,
      requestedTone: params.requestedTone,
    });
    if (!reqCheck.ok) {
      throw new LiveAIDraftError(
        'invalid_request',
        'Invalid workspace or conversation context for live AI draft.'
      );
    }

    const startTime = performance.now();
    const invoke =
      params.invokeFn ??
      ((fnName: string, options: { body: Record<string, unknown> }) =>
        supabase.functions.invoke(fnName, options));

    let invokeResult: { data: unknown; error: unknown };
    try {
      invokeResult = await invoke('generate-ai-draft', {
        body: reqCheck.data,
      });
    } catch (err) {
      throw mapEdgeFunctionError(err);
    }

    if (invokeResult.error) {
      throw mapEdgeFunctionError(invokeResult.error);
    }

    const raw = invokeResult.data;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new LiveAIDraftError(
        'invalid_response',
        'Live AI service returned an invalid response.'
      );
    }

    const rawRecord = raw as Record<string, unknown>;
    const rawSources =
      rawRecord.groundedSources && typeof rawRecord.groundedSources === 'object'
        ? (rawRecord.groundedSources as Record<string, unknown>)
        : {};
    const rawTelemetry =
      rawRecord.telemetry && typeof rawRecord.telemetry === 'object'
        ? (rawRecord.telemetry as Record<string, unknown>)
        : {};

    const validated = validateLiveProviderOutput({
      rawOutput: {
        replyText: rawRecord.replyText,
        detectedIntent: rawRecord.detectedIntent,
        intentConfidence: rawRecord.intentConfidence,
        matchedProductNames: rawSources.matchedProductNames,
        matchedFaqQuestions: rawSources.matchedFaqQuestions,
        matchedPolicySlugs: rawSources.matchedPolicySlugs,
        quotedPrices: rawSources.verifiedPricesQuoted,
        requiresHumanHandoff: rawRecord.requiresHumanHandoff,
        handoffReason: rawRecord.handoffReason,
        suggestedTasks: rawRecord.suggestedTasks,
      },
      latestCustomerMessage: params.latestCustomerMessage,
      workspaceId: reqCheck.data.workspaceId,
      conversationId: reqCheck.data.conversationId,
      requestedTone: reqCheck.data.requestedTone,
      products: params.products,
      faqs: params.faqs,
      policies: params.policies,
      stagedMemory: params.stagedMemory ?? {},
      model: typeof rawTelemetry.model === 'string' && rawTelemetry.model ? rawTelemetry.model : 'live-llm',
      latencyMs:
        typeof rawTelemetry.latencyMs === 'number' && Number.isFinite(rawTelemetry.latencyMs)
          ? rawTelemetry.latencyMs
          : Math.round(performance.now() - startTime),
      usage: rawTelemetry.usage,
    });

    if (!validated.ok) {
      throw new LiveAIDraftError(
        'invalid_response',
        'Live AI response failed safety or grounding validation.'
      );
    }

    return validated.data;
  }
};
