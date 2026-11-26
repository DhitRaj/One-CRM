import type { Product, FAQ, Policy } from '../../types';
import type { AIDetectedSignals } from '../../types/ai-brain';
import { detectSignals } from './signals';

const GENERIC_PRODUCT_WORDS = new Set([
  'enterprise', 'suite', 'system', 'solution', 'platform', 'edition',
  'package', 'service', 'module', 'tool', 'connector',
  'protocol', 'software', 'app', 'application', 'hardware',
  'audio', 'matrix', 'linear', 'ultra', 'pro', 'minimalist',
  'array', 'device', 'unit', 'units', 'telemetry', 'cabin', 'pendant',
  'controller', 'gateway', 'hub', 'luminaire'
]);

const normalizeStem = (word: string): string => {
  const lower = word.toLowerCase();
  if (lower.endsWith('ies') && lower.length > 4) {
    return lower.slice(0, -3) + 'y';
  }
  if (lower.endsWith('es') && lower.length > 4) {
    return lower.slice(0, -2);
  }
  if (lower.endsWith('s') && lower.length > 3 && !lower.endsWith('ss')) {
    return lower.slice(0, -1);
  }
  return lower;
};

export const matchProducts = (text: string, products: Product[]): Product[] => {
  const lower = text.toLowerCase();

  const NON_PRODUCT_CONTEXTS = [
    /\b(architecture|framework|infrastructure|database|network|backend)\b/i,
    /\bnot\s+interested\s+in\s+buying\b/i,
    /\bhelp\s+with\s+billing,\s*not\s+buying\b/i,
    /\bnot\s+(buying|purchasing|shopping)\b/i,
    /\bi\s+bought\s+(your\s+)?(controller|hub|gateway|device|unit)\b/i
  ];
  if (NON_PRODUCT_CONTEXTS.some((p) => p.test(text))) {
    return [];
  }

  const isAudioOrUsbHub = /\b(audio|music|studio|usb|sound)\s+hub\b/i.test(text) && !/\b(energy|optimizer)\b/i.test(text);

  const rawTokens = lower.replace(/[^a-z0-9]/g, ' ').split(/\s+/).filter((w) => w.length >= 3);
  const stemmedTokens = new Set(rawTokens.map(normalizeStem));

  const exactMatches = products.filter((p) => {
    if (isAudioOrUsbHub && (p.name.toLowerCase().includes('energy optimizer hub') || p.sku.toUpperCase() === 'NXR-ENG-HUB' || p.sku.toUpperCase() === 'NEO-HUB-01')) {
      return false;
    }
    const nameMatch = lower.includes(p.name.toLowerCase());
    const skuRegex = new RegExp(`\\b${p.sku.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}\\b`, 'i');
    const skuMatch = skuRegex.test(text);
    return nameMatch || skuMatch;
  });

  if (exactMatches.length > 0) {
    return exactMatches;
  }

  return products.filter((p) => {
    if (isAudioOrUsbHub && (p.name.toLowerCase().includes('energy optimizer hub') || p.sku.toUpperCase() === 'NXR-ENG-HUB' || p.sku.toUpperCase() === 'NEO-HUB-01')) {
      return false;
    }
    const pTokens = p.name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3);

    let matchCount = 0;
    let hasDistinctiveMatch = false;

    for (const token of pTokens) {
      const stem = normalizeStem(token);
      if (rawTokens.includes(token) || stemmedTokens.has(stem)) {
        matchCount++;
        if (!GENERIC_PRODUCT_WORDS.has(token) && !GENERIC_PRODUCT_WORDS.has(stem) && token.length >= 3) {
          hasDistinctiveMatch = true;
        }
      }
    }

    const GENERIC_CATEGORY_WORDS = new Set(['system', 'systems', 'hardware', 'core', 'architecture', 'service', 'services', 'platform', 'app']);
    const categoryWords = p.category
      .toLowerCase()
      .replace(/[^a-z0-9]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !GENERIC_CATEGORY_WORDS.has(w));
    const hasCategoryMatch = categoryWords.some((cw) => rawTokens.includes(cw) || stemmedTokens.has(normalizeStem(cw)));

    return hasDistinctiveMatch || matchCount >= 2 || hasCategoryMatch;
  });
};

/**
 * Finds catalog products explicitly mentioned in a message, ordered by first appearance.
 * Used for bounded multi-turn ordinal/anaphoric resolution without treating agent text as specs/price truth.
 */
export const findOrderedCatalogProducts = (text: string, products: Product[]): Product[] => {
  const lower = text.toLowerCase();
  const positioned: Array<{ product: Product; index: number }> = [];

  for (const product of products) {
    const nameIdx = lower.indexOf(product.name.toLowerCase());
    const skuIdx = lower.indexOf(product.sku.toLowerCase());
    const idx = nameIdx >= 0 && skuIdx >= 0
      ? Math.min(nameIdx, skuIdx)
      : Math.max(nameIdx, skuIdx);
    if (idx >= 0) {
      positioned.push({ product, index: idx });
    }
  }

  positioned.sort((a, b) => a.index - b.index);
  return positioned.map((entry) => entry.product);
};

export const formatAvailability = (availability: Product['availability']): string => {
  switch (availability) {
    case 'in_stock':
      return 'available for immediate onboarding';
    case 'low_stock':
      return 'currently low stock';
    case 'out_of_stock':
      return 'currently out of stock';
    case 'preorder':
      return 'available for preorder';
    default:
      return String(availability).replace(/_/g, ' ');
  }
};

export const matchFAQs = (text: string, faqs: FAQ[]): FAQ[] => {
  const lower = text.toLowerCase();
  const isAudioHubQuery = /\b(audio|music|studio|usb|sound)\s+hub\b/i.test(text);
  return faqs.filter((f) => {
    if (isAudioHubQuery && !f.question.toLowerCase().includes('hub')) {
      return false;
    }
    const qLower = f.question.toLowerCase();
    const qWords = qLower.replace(/[^a-z0-9]/g, ' ').split(/\s+/).filter((w) => w.length > 4);
    const matchesWord = qWords.some((w) => lower.includes(w));
    const tagMatch = (f.tags || []).some((t) => lower.includes(t.toLowerCase()));
    return matchesWord || tagMatch;
  });
};

export const matchPolicies = (text: string, policies: Policy[], signals?: AIDetectedSignals): Policy[] => {
  const lower = text.toLowerCase();
  const sig = signals || detectSignals(text);

  return policies.filter((p) => {
    if (p.slug === 'refund') {
      if (sig.hasRefundNegation && !sig.hasRefundRequest) {
        return false;
      }
      return lower.includes('refund') || lower.includes('money back') || lower.includes('return');
    }
    if (p.slug === 'cancellation') {
      const isPastCancellationDispute =
        /\b(cancell?ed|cancelling|cancellation|terminat(ed|ing|ion))\b.*\b(charged|charge|billing|billed|deducted)\b/i.test(text) ||
        /\b(charged|charge|billing|billed|deducted)\b.*\b(after|already)\s+(cancell?(ed|ing)|cancellation|terminat(ed|ing|ion))\b/i.test(text);
      if (isPastCancellationDispute || sig.hasCancellationNegation || sig.hasCancellationDenial) {
        return false;
      }
      return lower.includes('cancel') || lower.includes('cancellation') || lower.includes('terminate');
    }
    if (p.slug === 'warranty' && (lower.includes('warranty') || lower.includes('guarantee') || lower.includes('sla'))) {
      return true;
    }
    if (p.slug === 'delivery' && !sig.hasRefundRequest && (lower.includes('delivery') || lower.includes('shipping') || lower.includes('dispatch') || lower.includes('freight'))) {
      return true;
    }
    if (p.slug === 'booking' && (lower.includes('booking') || lower.includes('appointment') || lower.includes('schedule') || lower.includes('technician'))) {
      return true;
    }
    return false;
  });
};

export interface CapabilityEvaluationResult {
  capability: string;
  status: 'supported' | 'unsupported' | 'unconfirmed';
  evidence?: string;
}

const CAPABILITY_QUERY_PATTERNS = [
  /(?:does|can|will|is)\s+(?:it|this(?:\s+\w+)?|the\s+\w+|[^?.!]+?)\s+(?:support|work\s+with|compatible\s+with|integrate\s+with|connect\s+to)\s+([a-z0-9._+/-]+(?:\s+[a-z0-9._+/-]+){0,2})/i,
  /(?:support|compatible|compatibility|integration|connect)\s+(?:for|with)\s+([a-z0-9._+/-]+(?:\s+[a-z0-9._+/-]+){0,2})/i
];

/**
 * Evaluates whether a message asks a capability/compatibility question about a resolved product,
 * grounding the answer strictly in that product's features/description and unambiguous product-specific FAQs.
 */
export const evaluateProductCapabilityQuery = (
  text: string,
  product: Product,
  matchedFaqs: FAQ[]
): CapabilityEvaluationResult | null => {
  const sentences = text.split(/[?.!]+/).map((s) => s.trim()).filter(Boolean);
  let capability: string | undefined;

  for (const sentence of sentences) {
    for (const pattern of CAPABILITY_QUERY_PATTERNS) {
      const match = sentence.match(pattern);
      if (match?.[1]) {
        const candidate = match[1].replace(/[?.!,;:\s]+$/g, '').trim();
        if (candidate && !/^(it|that|this|them|those|anything|everything)$/i.test(candidate)) {
          capability = candidate;
          break;
        }
      }
    }
    if (capability) break;
  }

  if (!capability) return null;

  const escaped = capability.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const capRegex = new RegExp(`\\b${escaped}\\b`, 'i');

  const productSpecificFaqTexts = matchedFaqs
    .filter((f) => {
      const combined = `${f.question} ${f.answer}`.toLowerCase();
      return combined.includes(product.name.toLowerCase()) || combined.includes(product.sku.toLowerCase());
    })
    .map((f) => f.answer);

  const trustedSegments = [
    ...product.features,
    product.description,
    ...productSpecificFaqTexts
  ];
  const trustedCorpus = trustedSegments.join(' ');

  const negativePatterns = [
    new RegExp(`(?:does\\s+not|doesn'?t|not\\s+compatible\\s+with|no\\s+support\\s+for|unsupported|incompatible\\s+with)\\s+(?:[\\w\\s,/-]{0,25})?\\b${escaped}\\b`, 'i'),
    new RegExp(`\\b${escaped}\\b\\s+(?:is\\s+)?(?:not\\s+supported|unsupported|not\\s+available|incompatible)`, 'i')
  ];

  if (negativePatterns.some((p) => p.test(trustedCorpus))) {
    return { capability, status: 'unsupported' };
  }

  const matchedFeature = trustedSegments.find((seg) => capRegex.test(seg));
  if (matchedFeature) {
    return {
      capability,
      status: 'supported',
      evidence: product.features.find((f) => capRegex.test(f)) || matchedFeature
    };
  }

  return { capability, status: 'unconfirmed' };
};
