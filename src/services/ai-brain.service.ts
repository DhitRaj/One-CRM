import type { AIDraftRequest, AIDraftResponse } from '../types/ai-brain';
import { composeDraftAndTasks } from './ai-brain/composer';
import { resolveBusinessInstructions, resolveConversationContext } from './ai-brain/context';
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

/**
 * NEXORA Grounded Demo AI Service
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
        model: 'nexora-grounded-evaluator-v1'
      }
    };
  }
};
