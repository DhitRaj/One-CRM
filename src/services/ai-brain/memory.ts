import type { CustomerIntent, CustomerMemory, FAQ, Product } from '../../types';
import type { AIDetectedSignals, AIDraftRequest, StagedMemoryCandidate } from '../../types/ai-brain';

const MAX_MEMORY_ITEMS = 10;
const MAX_MEMORY_ITEM_LENGTH = 120;
const MAX_SUMMARY_LENGTH = 300;
const MAX_READ_PREFERENCES = 5;

export interface CustomerMemoryContext {
  prefersConciseStyle: boolean;
}

/**
 * Safely reads bounded, non-authoritative communication preferences from customerMemory.
 * Never derives prices, stock, shipping, warranty, or commitments from memory.
 * Explicit current customer statements always override stored preferences.
 */
export const resolveCustomerMemoryContext = (
  memory: CustomerMemory | undefined,
  latestMessage: string
): CustomerMemoryContext => {
  if (!memory || !Array.isArray(memory.preferences)) {
    return { prefersConciseStyle: false };
  }

  const boundedPrefs = memory.preferences
    .slice(0, MAX_READ_PREFERENCES)
    .map((p) => (typeof p === 'string' ? p.trim().slice(0, MAX_MEMORY_ITEM_LENGTH) : ''))
    .filter(Boolean);

  const isConversationalOrGeneral =
    /\b(hello|hi|hey|help|account|update|status|question|inquiry)\b/i.test(latestMessage);
  const currentWantsDetail = /\b(detail|detailed|full|explain|elaborate)\b/i.test(latestMessage);

  const prefersConciseStyle =
    isConversationalOrGeneral &&
    !currentWantsDetail &&
    boundedPrefs.some((p) => /\b(concise|brief|short)\b/i.test(p));

  return { prefersConciseStyle };
};

export const sanitizeMemoryCandidate = (candidate: StagedMemoryCandidate): StagedMemoryCandidate => {
  const sanitizeList = (items?: string[]): string[] | undefined => {
    if (!items || !Array.isArray(items)) return undefined;
    const cleaned = items
      .map((item) => (typeof item === 'string' ? item.trim() : ''))
      .filter((item) => item.length > 0)
      .map((item) => (item.length > MAX_MEMORY_ITEM_LENGTH ? item.slice(0, MAX_MEMORY_ITEM_LENGTH) : item));

    const seen = new Set<string>();
    const unique: string[] = [];
    for (const item of cleaned) {
      const lower = item.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        unique.push(item);
      }
      if (unique.length >= MAX_MEMORY_ITEMS) break;
    }
    return unique.length > 0 ? unique : undefined;
  };

  const sanitizedSummary = candidate.suggestedSummary
    ? candidate.suggestedSummary.trim().slice(0, MAX_SUMMARY_LENGTH)
    : undefined;

  return {
    addPreferences: sanitizeList(candidate.addPreferences),
    addProductsInterested: sanitizeList(candidate.addProductsInterested),
    addPreviousQuestions: sanitizeList(candidate.addPreviousQuestions),
    addOutstandingIssues: sanitizeList(candidate.addOutstandingIssues),
    suggestedSummary: sanitizedSummary,
    quarantinedCommitments: candidate.quarantinedCommitments?.map((c) => ({
      claim: c.claim.trim().slice(0, MAX_MEMORY_ITEM_LENGTH),
      sourceText: c.sourceText.trim().slice(0, 200),
      reason: c.reason
    }))
  };
};

export const buildStagedMemory = (
  request: AIDraftRequest,
  latestMessage: string,
  signals: AIDetectedSignals,
  intent: CustomerIntent,
  matchedProducts: Product[],
  matchedFaqs: FAQ[]
): StagedMemoryCandidate => {
  const rawMemory: StagedMemoryCandidate = {};

  if (matchedProducts.length > 0 && !signals.hasCriticalIncident) {
    rawMemory.addProductsInterested = matchedProducts.map((p) => p.name);
  }

  if (signals.hasUnverifiedCommitmentClaim || signals.hasPriceNegotiation) {
    let reason: 'customer_claim' | 'unverified_discount' | 'custom_deadline' | 'financial_promise' = 'customer_claim';
    if (/discount|rate|deal|%\s*(off|discount)/i.test(latestMessage)) {
      reason = 'unverified_discount';
    } else if (/tomorrow|today|tonight|hour|deadline|schedule/i.test(latestMessage)) {
      reason = 'custom_deadline';
    } else if (/free|fee|waive|price|cost|charge/i.test(latestMessage)) {
      reason = 'financial_promise';
    }

    rawMemory.quarantinedCommitments = [
      {
        claim: latestMessage.slice(0, MAX_MEMORY_ITEM_LENGTH),
        sourceText: latestMessage,
        reason
      }
    ];
    rawMemory.addOutstandingIssues = [`Customer referenced unverified staff promise or custom terms: ${latestMessage.slice(0, 80)}`];
  } else if (signals.hasPriceDispute) {
    rawMemory.addOutstandingIssues = [`Billing/price dispute reported: ${latestMessage.slice(0, 80)}`];
  } else if (signals.hasCriticalIncident) {
    rawMemory.addOutstandingIssues = [`Critical incident reported: ${latestMessage.slice(0, 80)}`];
  } else if (intent === 'complaint') {
    rawMemory.addOutstandingIssues = [`Reported complaint: ${latestMessage.slice(0, 80)}`];
  } else if (matchedFaqs.length > 0) {
    rawMemory.addPreviousQuestions = [matchedFaqs[0].question];
  }

  if (request.channel === 'whatsapp' || request.channel === 'email') {
    rawMemory.addPreferences = [`Prefers communication via ${request.channel}`];
  }

  return sanitizeMemoryCandidate(rawMemory);
};
