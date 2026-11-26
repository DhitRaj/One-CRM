import type { AIInstructionConfig, Product } from '../../types';
import type { AIDraftRequest } from '../../types/ai-brain';
import { findOrderedCatalogProducts } from './retrieval';

export type EffectiveTone = 'professional' | 'friendly' | 'concise';

export interface InstructionDecision {
  effectiveTone: EffectiveTone;
  escalationMatched: boolean;
  escalationReason?: string;
}

export interface ConversationContextResolution {
  resolvedProducts: Product[];
  needsClarification: boolean;
  clarificationCandidates: Product[];
}

const MAX_CONTEXT_WINDOW = 10;
const MAX_ESCALATION_RULES = 10;

/**
 * Resolves supported business instructions under explicit safety precedence:
 * 1. System safety & deterministic safety constraints (always enforced in signals/composer)
 * 2. Verified business catalog & policies
 * 3. Supported aiInstructions (tone, concise formatting, additive escalation triggers)
 * 4. Customer preferences
 *
 * Unsupported operational directives (e.g., discounts, shipping promises, bypassing handoff) are ignored.
 */
export const resolveBusinessInstructions = (
  aiInstructions: Partial<AIInstructionConfig> | undefined,
  requestedTone: EffectiveTone,
  memoryPrefersConcise: boolean,
  latestMessage: string
): InstructionDecision => {
  let effectiveTone: EffectiveTone = requestedTone;

  if (requestedTone === 'professional' && aiInstructions) {
    if (aiInstructions.tone === 'direct_concise') {
      effectiveTone = 'concise';
    } else if (aiInstructions.tone === 'warm_approachable') {
      effectiveTone = 'friendly';
    } else if (
      Array.isArray(aiInstructions.generalRules) &&
      aiInstructions.generalRules.some((r) => /\b(concise|brief|short)\b/i.test(r))
    ) {
      effectiveTone = 'concise';
    }
  }

  if (effectiveTone === 'professional' && memoryPrefersConcise) {
    effectiveTone = 'concise';
  }

  let escalationMatched = false;
  let escalationReason: string | undefined;

  if (Array.isArray(aiInstructions?.escalationTriggers)) {
    const lowerMsg = latestMessage.toLowerCase();
    for (const rule of aiInstructions.escalationTriggers.slice(0, MAX_ESCALATION_RULES)) {
      if (typeof rule !== 'string') continue;
      const wordsMatch = rule.match(/words?\s*:\s*(.+)$/i);
      if (wordsMatch) {
        const terms = wordsMatch[1]
          .split(/,|\bor\b/i)
          .map((t) => t.trim().toLowerCase())
          .filter((t) => t.length >= 3);
        const hit = terms.find((term) => new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(lowerMsg));
        if (hit) {
          escalationMatched = true;
          escalationReason = `Matched configured escalation trigger (${hit}).`;
          break;
        }
      }
    }
  }

  return {
    effectiveTone,
    escalationMatched,
    escalationReason
  };
};

const ORDINAL_FOLLOWUP_PATTERN = /\b(first|1st|second|2nd|third|3rd|fourth|4th)\s+(?:one|product|model|unit|option|item)?\b|\bthe\s+(first|1st|second|2nd|third|3rd|fourth|4th)\b/i;
const ANAPHORIC_FOLLOWUP_PATTERN = /\b(its|that\s+one|this\s+one|that\s+product|that\s+unit|that\s+model|what\s+about\s+(?:it|installation|warranty|delivery|specs|features|bacnet|mqtt)|(?:does|can|will|is)\s+it|(?:price|cost|warranty|specs?|details?|features?)\s+(?:of|for|on)\s+it)\b/i;

const getOrdinalIndex = (text: string): number => {
  if (/\b(second|2nd)\b/i.test(text)) return 1;
  if (/\b(third|3rd)\b/i.test(text)) return 2;
  if (/\b(fourth|4th)\b/i.test(text)) return 3;
  return 0;
};

/**
 * Bounded, deterministic multi-turn reference resolution.
 * Inspects ONLY the immediately preceding conversational exchange (up to 2 messages prior to the latest customer turn)
 * so intervening unrelated turns invalidate stale product context.
 * Never treats prior agent/AI text as verified specs, pricing, or policy truth.
 */
export const resolveConversationContext = (
  recentMessages: AIDraftRequest['recentMessages'],
  products: Product[],
  latestMessage: string,
  currentMatchedProducts: Product[]
): ConversationContextResolution => {
  if (currentMatchedProducts.length > 0 || !Array.isArray(recentMessages) || recentMessages.length <= 1) {
    return { resolvedProducts: [], needsClarification: false, clarificationCandidates: [] };
  }

  const isOrdinal = ORDINAL_FOLLOWUP_PATTERN.test(latestMessage);
  const isAnaphoric = ANAPHORIC_FOLLOWUP_PATTERN.test(latestMessage);
  if (!isOrdinal && !isAnaphoric) {
    return { resolvedProducts: [], needsClarification: false, clarificationCandidates: [] };
  }

  const windowMessages = recentMessages.slice(-MAX_CONTEXT_WINDOW);
  let lastCustomerIdx = -1;
  for (let i = windowMessages.length - 1; i >= 0; i--) {
    if (windowMessages[i].sender === 'customer') {
      lastCustomerIdx = i;
      break;
    }
  }
  const priorMessages = lastCustomerIdx > 0 ? windowMessages.slice(0, lastCustomerIdx) : [];
  const immediateExchange = priorMessages.slice(-2);

  if (isOrdinal) {
    const targetIndex = getOrdinalIndex(latestMessage);

    for (let i = immediateExchange.length - 1; i >= 0; i--) {
      const ordered = findOrderedCatalogProducts(immediateExchange[i].text, products);
      if (ordered.length >= 2) {
        if (targetIndex < ordered.length && ordered[targetIndex]) {
          return {
            resolvedProducts: [ordered[targetIndex]],
            needsClarification: false,
            clarificationCandidates: []
          };
        }
        return {
          resolvedProducts: [],
          needsClarification: true,
          clarificationCandidates: ordered.slice(0, 3)
        };
      }
    }
    return { resolvedProducts: [], needsClarification: false, clarificationCandidates: [] };
  }

  for (let i = immediateExchange.length - 1; i >= 0; i--) {
    const ordered = findOrderedCatalogProducts(immediateExchange[i].text, products);
    if (ordered.length === 1) {
      return {
        resolvedProducts: [ordered[0]],
        needsClarification: false,
        clarificationCandidates: []
      };
    }
    if (ordered.length > 1) {
      return {
        resolvedProducts: [],
        needsClarification: true,
        clarificationCandidates: ordered.slice(0, 3)
      };
    }
  }

  return { resolvedProducts: [], needsClarification: false, clarificationCandidates: [] };
};
