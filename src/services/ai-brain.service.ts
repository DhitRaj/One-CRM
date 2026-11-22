import type { 
  CustomerIntent, 
  Product, 
  FAQ, 
  Policy 
} from '../types';
import type { 
  AIDraftRequest, 
  AIDraftResponse, 
  AISuggestedTask, 
  StagedMemoryCandidate 
} from '../types/ai-brain';

// Maximum capacity constants for customer memory safety
const MAX_MEMORY_ITEMS = 10;
const MAX_MEMORY_ITEM_LENGTH = 120;
const MAX_SUMMARY_LENGTH = 300;

// Keywords and regex patterns for robust intent detection
const COMPLAINT_PATTERNS = [
  /\b(broken|not working|faulty|failed|terrible|horrible|worst|angry|furious|upset|frustrated|unacceptable|scam|lawyer|legal|sue)\b/i,
  /\b(want|need|give me|demand|requesting|get)\s+(a\s+)?refund\b/i,
  /\brefund\s+my\s+money\b/i,
  /\bcancel\s+my\s+(account|subscription|service)\b/i,
  /\bfile\s+a\s+complaint\b/i
];

const HIGH_INTENT_PATTERNS = [
  /\b(price|pricing|cost|how much|buy|purchase|quote|quotation|order|package|plan|enterprise|demo|sign up|upgrade|contract)\b/i
];

const SUPPORT_PATTERNS = [
  /\b(how do i|how to|help|issue|problem|troubleshoot|reset|login|password|access|setup|configure|documentation|guide)\b/i
];

const DISCOUNT_PATTERNS = [
  /\b(discount|coupon|promo|voucher|waive|cheaper|special rate)\b/i,
  /\b\d+%\s*(off|discount)\b/i,
  /\b(you promised|said i would get|give me a deal)\b/i
];

/**
 * Normalizes, bounds, and deduplicates memory candidate arrays to prevent memory poisoning.
 */
export const sanitizeMemoryCandidate = (candidate: StagedMemoryCandidate): StagedMemoryCandidate => {
  const sanitizeList = (items?: string[]): string[] | undefined => {
    if (!items || !Array.isArray(items)) return undefined;
    const cleaned = items
      .map((item) => (typeof item === 'string' ? item.trim() : ''))
      .filter((item) => item.length > 0)
      .map((item) => (item.length > MAX_MEMORY_ITEM_LENGTH ? item.slice(0, MAX_MEMORY_ITEM_LENGTH) : item));

    // Deduplicate via case-insensitive Set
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

/**
 * Deterministic Intent Classifier grounded in actual customer text
 */
const detectIntent = (text: string): { intent: CustomerIntent; confidence: number } => {
  // Priority 1: Complaints & refund demands
  const hasComplaint = COMPLAINT_PATTERNS.some((p) => p.test(text));
  if (hasComplaint) {
    return { intent: 'complaint', confidence: 0.94 };
  }

  // Priority 2: High buying / quote intent
  const hasHighIntent = HIGH_INTENT_PATTERNS.some((p) => p.test(text));
  if (hasHighIntent) {
    return { intent: 'high', confidence: 0.92 };
  }

  // Priority 3: Support queries
  const hasSupport = SUPPORT_PATTERNS.some((p) => p.test(text));
  if (hasSupport) {
    return { intent: 'support', confidence: 0.88 };
  }

  // Priority 4: Short greetings or low engagement
  const trimmed = text.toLowerCase().replace(/[^a-z]/g, ' ').trim();
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length <= 3 && ['hi', 'hello', 'hey', 'thanks', 'thank you', 'ok', 'okay', 'bye'].some((w) => words.includes(w))) {
    return { intent: 'low', confidence: 0.90 };
  }

  // Default: General medium discovery inquiry
  return { intent: 'medium', confidence: 0.75 };
};

const GENERIC_PRODUCT_WORDS = new Set([
  'enterprise', 'suite', 'system', 'solution', 'platform', 'edition',
  'package', 'service', 'module', 'tool', 'connector', 'gateway',
  'protocol', 'software', 'app', 'application', 'hardware'
]);

/**
 * Searches the catalog for mentioned products by name, SKU, or distinctive keywords.
 * Prevents false positives caused by isolated generic words (e.g., 'enterprise').
 */
const matchProducts = (text: string, products: Product[]): Product[] => {
  const lower = text.toLowerCase();

  // 1. Priority: Exact full name or SKU match
  const exactMatches = products.filter((p) => {
    const nameMatch = lower.includes(p.name.toLowerCase());
    const skuRegex = new RegExp(`\\b${p.sku.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}\\b`, 'i');
    const skuMatch = skuRegex.test(text);
    return nameMatch || skuMatch;
  });

  if (exactMatches.length > 0) {
    return exactMatches;
  }

  // 2. Distinctive keyword or multi-token match
  return products.filter((p) => {
    const pTokens = p.name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3);

    let matchCount = 0;
    let hasDistinctiveMatch = false;

    for (const token of pTokens) {
      const tokenRegex = new RegExp(`\\b${token}\\b`, 'i');
      if (tokenRegex.test(lower)) {
        matchCount++;
        if (!GENERIC_PRODUCT_WORDS.has(token) && token.length >= 4) {
          hasDistinctiveMatch = true;
        }
      }
    }

    // Match if at least one distinctive keyword matches (e.g. 'copilot', 'whatsapp')
    // OR at least 2 distinct tokens match (e.g. 'enterprise ai')
    return hasDistinctiveMatch || matchCount >= 2;
  });
};

/**
 * Formats stock availability into clean, human-readable prose without underscores.
 */
const formatAvailability = (availability: Product['availability']): string => {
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

/**
 * Searches FAQs for matching customer inquiries.
 */
const matchFAQs = (text: string, faqs: FAQ[]): FAQ[] => {
  const lower = text.toLowerCase();
  return faqs.filter((f) => {
    const qLower = f.question.toLowerCase();
    // Check if substantial question keywords match
    const qWords = qLower.replace(/[^a-z0-9]/g, ' ').split(/\s+/).filter((w) => w.length > 4);
    const matchesWord = qWords.some((w) => lower.includes(w));
    const tagMatch = (f.tags || []).some((t) => lower.includes(t.toLowerCase()));
    return matchesWord || tagMatch;
  });
};

/**
 * Searches Policies by slug or topic keywords.
 */
const matchPolicies = (text: string, policies: Policy[]): Policy[] => {
  const lower = text.toLowerCase();
  return policies.filter((p) => {
    if (p.slug === 'refund' && (lower.includes('refund') || lower.includes('money back') || lower.includes('return'))) {
      return true;
    }
    if (p.slug === 'cancellation' && (lower.includes('cancel') || lower.includes('cancellation') || lower.includes('terminate'))) {
      return true;
    }
    if (p.slug === 'warranty' && (lower.includes('warranty') || lower.includes('guarantee') || lower.includes('sla'))) {
      return true;
    }
    if (p.slug === 'delivery' && (lower.includes('delivery') || lower.includes('shipping') || lower.includes('dispatch'))) {
      return true;
    }
    if (p.slug === 'booking' && (lower.includes('booking') || lower.includes('appointment') || lower.includes('schedule'))) {
      return true;
    }
    return false;
  });
};

/**
 * NEXORA Grounded Demo AI Service
 * Provides offline, deterministic, verified responses grounded in workspace context.
 */
export const aiBrainService = {
  /**
   * Generates a grounded AI draft response matching the approved AIDraftResponse contract.
   */
  async generateDraft(request: AIDraftRequest): Promise<AIDraftResponse> {
    const startTime = performance.now();

    // 1. Identify active customer message to evaluate
    const customerMessages = (request.recentMessages || []).filter((m) => m.sender === 'customer');
    const latestMessage = customerMessages[customerMessages.length - 1]?.text || '';
    const customerName = request.customerName || 'Customer';
    const customerFirstName = customerName.split(' ')[0] || 'there';
    const businessName = request.knowledgeContext.businessProfile?.name || 'NEXORA';

    // 2. Classify intent
    const { intent, confidence } = detectIntent(latestMessage);

    // 3. Match against authoritative workspace knowledge
    const matchedProducts = matchProducts(latestMessage, request.knowledgeContext.products || []);
    const matchedFaqs = matchFAQs(latestMessage, request.knowledgeContext.faqs || []);
    const matchedPolicies = matchPolicies(latestMessage, request.knowledgeContext.policies || []);

    // 4. Inspect for customer discount claims, promises, or pricing challenges
    const lowerMsg = latestMessage.toLowerCase();
    const hasDiscountClaim = DISCOUNT_PATTERNS.some((p) => p.test(latestMessage)) &&
      (/\b(you promised|said i would get|give me|get|off)\b/i.test(latestMessage) || /\b\d+%\s*(off|discount)\b/i.test(latestMessage));

    // Check for queries about nonexistent products or policies
    const isAskingForProducts = /\b(product|products|software|suite|plan|price|pricing|cost|how much|tool|copilot|agent|connector|app)\b/i.test(latestMessage) || intent === 'high';
    const isAskingForPolicies = /\b(policy|terms|guarantee|refund|cancellation|shipping)\b/i.test(latestMessage);

    const productNotFound = isAskingForProducts && matchedProducts.length === 0;
    const policyNotFound = isAskingForPolicies && matchedPolicies.length === 0;

    // 5. Determine Human Handoff Requirements
    let requiresHumanHandoff = false;
    let handoffReason: string | undefined;

    if (intent === 'complaint') {
      requiresHumanHandoff = true;
      handoffReason = 'Customer complaint or escalation requires human review and resolution.';
    } else if (hasDiscountClaim) {
      requiresHumanHandoff = true;
      handoffReason = 'Customer inquired about custom discounts or unverified financial promises.';
    } else if (productNotFound && intent === 'high') {
      requiresHumanHandoff = true;
      handoffReason = 'Customer inquiring about unlisted product; specialist consultation needed.';
    }

    // 6. Assemble Grounded Reply Text according to requested Tone
    let replyText = '';
    const verifiedPricesQuoted: number[] = [];

    // CASE 0: Follow-up when human agent has already responded to the customer's last inquiry
    if (request.isFollowUpToAgentReply) {
      if (request.requestedTone === 'concise') {
        replyText = `Following up to confirm if you received our previous response and if your inquiry is fully resolved.`;
      } else if (request.requestedTone === 'friendly') {
        replyText = `Hi ${customerFirstName}! Just following up on our previous message to make sure everything was taken care of for you. Let me know if you need anything else!`;
      } else {
        replyText = `Dear ${customerName}, following up on our previous response to ensure your inquiry has been resolved to your satisfaction. Please let us know if you require any further assistance.`;
      }
    }
    // CASE A: Complaint or Refund Escalation
    else if (intent === 'complaint') {
      const refundPolicy = (request.knowledgeContext.policies || []).find((p) => p.slug === 'refund');
      if (refundPolicy && lowerMsg.includes('refund')) {
        if (!matchedPolicies.some((p) => p.id === refundPolicy.id || p.slug === refundPolicy.slug)) {
          matchedPolicies.push(refundPolicy);
        }
        if (request.requestedTone === 'concise') {
          replyText = `I understand your frustration regarding this issue. Per our policy (${refundPolicy.summary}), our team is reviewing your request directly to assist you.`;
        } else if (request.requestedTone === 'friendly') {
          replyText = `I'm truly sorry to hear about your experience, ${customerFirstName}. We want to make this right. Under our ${refundPolicy.title} (${refundPolicy.summary}), our management team has been flagged to resolve this for you immediately.`;
        } else {
          replyText = `Dear ${customerName}, thank you for bringing this to our attention. We take your feedback seriously. Under our ${refundPolicy.title} (${refundPolicy.summary}), our support leads have been notified and will review your case to reach a resolution promptly.`;
        }
      } else {
        if (request.requestedTone === 'concise') {
          replyText = `We apologize for the inconvenience. Your issue has been escalated to our team for immediate review.`;
        } else if (request.requestedTone === 'friendly') {
          replyText = `I'm really sorry for the trouble this has caused, ${customerFirstName}. I have escalated this directly to our team so a specialist can help you resolve it as quickly as possible.`;
        } else {
          replyText = `Dear ${customerName}, please accept our apologies for this experience. We have logged this complaint and escalated it to our senior support staff for urgent investigation.`;
        }
      }
    }
    // CASE B: Customer Claiming Unverified Discount
    else if (hasDiscountClaim) {
      const targetProduct = matchedProducts[0] || request.knowledgeContext.products[0];
      if (targetProduct) {
        verifiedPricesQuoted.push(targetProduct.price);
        if (request.requestedTone === 'concise') {
          replyText = `Our standard catalog rate for ${targetProduct.name} is $${targetProduct.price.toFixed(2)}. Custom enterprise pricing or discount requests must be reviewed by our sales team.`;
        } else if (request.requestedTone === 'friendly') {
          replyText = `Hi ${customerFirstName}! Our listed price for ${targetProduct.name} is $${targetProduct.price.toFixed(2)}. I'm not authorized to apply custom discounts directly, but I've noted this for our sales team to follow up with you!`;
        } else {
          replyText = `Dear ${customerName}, thank you for contacting ${businessName}. The standard rate for ${targetProduct.name} is $${targetProduct.price.toFixed(2)}. Custom financial terms or special promotional rates require formal verification by our sales management.`;
        }
      } else {
        replyText = `Custom rates or promotional discounts require verification from our sales team. I have noted your inquiry for an agent to follow up with you.`;
      }
    }
    // CASE C: Product Inquiry with Confident Single Match
    else if (matchedProducts.length === 1) {
      const prod = matchedProducts[0];
      verifiedPricesQuoted.push(prod.price);
      const availText = formatAvailability(prod.availability);

      if (request.requestedTone === 'concise') {
        replyText = `${prod.name} (SKU: ${prod.sku}) is $${prod.price.toFixed(2)} and is ${availText}. Features include: ${prod.features.slice(0, 2).join(', ')}.`;
      } else if (request.requestedTone === 'friendly') {
        replyText = `Hi ${customerFirstName}! ${prod.name} is priced at $${prod.price.toFixed(2)} and is ${availText}. It comes with ${prod.features.slice(0, 2).join(' and ')}. Would you like me to connect you with a specialist to walk through a demo?`;
      } else {
        replyText = `Thank you for your interest in ${businessName}. In response to your inquiry, ${prod.name} (SKU: ${prod.sku}) is priced at $${prod.price.toFixed(2)} and is ${availText}. Key capabilities include ${prod.features.join(', ')}. Please let us know if you would like a formal quotation.`;
      }
    }
    // CASE C.2: Ambiguous Multiple Product Matches (Do NOT quote a single price)
    else if (matchedProducts.length > 1) {
      const namesList = matchedProducts.map((p) => `${p.name} (SKU: ${p.sku})`).join(', ');
      if (request.requestedTone === 'concise') {
        replyText = `Multiple matching solutions found: ${namesList}. Please specify which product you would like pricing and availability details for.`;
      } else if (request.requestedTone === 'friendly') {
        replyText = `Hi ${customerFirstName}! We have a few solutions that match your request: ${namesList}. Which one would you like to explore in more detail?`;
      } else {
        replyText = `Thank you for contacting ${businessName}. We offer several solutions matching your inquiry: ${namesList}. Could you please specify which package you would like a formal quotation or details for?`;
      }
    }
    // CASE D: Product Not Found in Catalog
    else if (productNotFound) {
      const availableNames = (request.knowledgeContext.products || []).slice(0, 2).map((p) => p.name).join(', ');
      if (request.requestedTone === 'concise') {
        replyText = `We do not currently offer that product in our catalog. Our current active solutions include ${availableNames}.`;
      } else if (request.requestedTone === 'friendly') {
        replyText = `Hi ${customerFirstName}, we don't have that specific product in our catalog right now! Our current active offerings include ${availableNames}. Would you like more information on those?`;
      } else {
        replyText = `Thank you for reaching out. We do not currently have that specific item listed in our product catalog. Our current portfolio includes ${availableNames}. A specialist can assist if you have customized requirements.`;
      }
    }
    // CASE E: FAQ Matched
    else if (matchedFaqs.length > 0) {
      const faq = matchedFaqs[0];
      if (request.requestedTone === 'concise') {
        replyText = faq.answer;
      } else if (request.requestedTone === 'friendly') {
        replyText = `Hi ${customerFirstName}! ${faq.answer} Let me know if you need any further clarification!`;
      } else {
        replyText = `Dear ${customerName}, regarding your inquiry: ${faq.answer} Please feel free to ask if you have any additional questions.`;
      }
    }
    // CASE F: Policy Matched
    else if (matchedPolicies.length > 0) {
      const pol = matchedPolicies[0];
      if (request.requestedTone === 'concise') {
        replyText = `${pol.title}: ${pol.summary}`;
      } else if (request.requestedTone === 'friendly') {
        replyText = `Hi ${customerFirstName}, under our ${pol.title}, ${pol.summary.toLowerCase()} Let me know if you have any questions about this!`;
      } else {
        replyText = `In accordance with our official ${pol.title}: ${pol.summary} ${pol.content.slice(0, 150)}...`;
      }
    }
    // CASE G: Policy Not Found
    else if (policyNotFound) {
      if (request.requestedTone === 'concise') {
        replyText = `We do not have a published policy on that topic. Our support team can provide further details.`;
      } else {
        replyText = `Thank you for your question. We do not have a published policy regarding that specific topic in our records. I have noted this so a team member can assist you directly.`;
      }
    }
    // CASE H: General Fallback / Low Intent
    else {
      if (request.requestedTone === 'concise') {
        replyText = `Hello. How can we assist you with ${businessName}'s products and services today?`;
      } else if (request.requestedTone === 'friendly') {
        replyText = `Hi ${customerFirstName}! Thanks for reaching out to ${businessName}. How can I help you today?`;
      } else {
        replyText = `Dear ${customerName}, thank you for contacting ${businessName}. Please let us know how our team can assist you today.`;
      }
    }

    // 7. Formulate Safe Task Suggestions (Gated & Deduplicated)
    const suggestedTasks: AISuggestedTask[] = [];
    const addedTaskTypes = new Set<string>();

    const addTask = (task: AISuggestedTask) => {
      if (!addedTaskTypes.has(task.type)) {
        addedTaskTypes.add(task.type);
        suggestedTasks.push(task);
      }
    };

    // 7a. Complaint Task
    if (intent === 'complaint') {
      addTask({
        title: `Resolve complaint: ${latestMessage.slice(0, 50)}...`,
        type: 'resolve_complaint',
        priority: 'high',
        dueDate: null, // Due date is null if not explicitly scheduled
        rationale: 'Customer complaint requires human agent review and formal resolution.'
      });
    }

    // 7b. Callback Task (Independent of complaint status)
    const isCallbackRequested = /\b(call me|call back|give me a call|speak (with|to) (someone|an agent|a human|representative)|phone call)\b/i.test(latestMessage) || request.channel === 'call';
    if (isCallbackRequested) {
      addTask({
        title: `Call customer: ${customerName}`,
        type: 'call_customer',
        priority: 'medium',
        dueDate: null,
        rationale: 'Customer requested a direct telephone call or spoke over phone channel.'
      });
    }

    // 7c. Quotation Task (For high intent or discount inquiries)
    if (hasDiscountClaim || (intent === 'high' && matchedProducts.length === 1)) {
      const prodName = matchedProducts[0]?.name || 'Enterprise Suite';
      addTask({
        title: `Send quotation for ${prodName}`,
        type: 'send_quotation',
        priority: 'medium',
        dueDate: null,
        rationale: 'Customer demonstrated high buying intent or requested custom pricing.'
      });
    }

    // 8. Formulate Staged Memory Candidates (Quarantine Sensitive Claims)
    const rawMemory: StagedMemoryCandidate = {};

    if (matchedProducts.length > 0) {
      rawMemory.addProductsInterested = matchedProducts.map((p) => p.name);
    }

    if (hasDiscountClaim) {
      rawMemory.quarantinedCommitments = [
        {
          claim: latestMessage.slice(0, MAX_MEMORY_ITEM_LENGTH),
          sourceText: latestMessage,
          reason: 'unverified_discount'
        }
      ];
      rawMemory.addOutstandingIssues = [`Customer inquired about unverified discount or custom pricing terms`];
    } else if (intent === 'complaint') {
      rawMemory.addOutstandingIssues = [`Reported complaint: ${latestMessage.slice(0, 80)}`];
    } else if (matchedFaqs.length > 0) {
      rawMemory.addPreviousQuestions = [matchedFaqs[0].question];
    }

    if (request.channel === 'whatsapp' || request.channel === 'email') {
      rawMemory.addPreferences = [`Prefers communication via ${request.channel}`];
    }

    const stagedMemory = sanitizeMemoryCandidate(rawMemory);
    const latencyMs = Math.round(performance.now() - startTime);

    // 9. Return Unified AIDraftResponse
    return {
      conversationId: request.conversationId,
      workspaceId: request.workspaceId,
      requestedTone: request.requestedTone,
      replyText,
      detectedIntent: intent,
      intentConfidence: Number(confidence.toFixed(2)),
      groundedSources: {
        matchedProductNames: Array.from(new Set(matchedProducts.map((p) => p.name))),
        matchedFaqQuestions: Array.from(new Set(matchedFaqs.map((f) => f.question))),
        matchedPolicySlugs: Array.from(new Set(matchedPolicies.map((p) => p.slug))),
        verifiedPricesQuoted: Array.from(new Set(verifiedPricesQuoted))
      },
      requiresHumanHandoff,
      handoffReason,
      suggestedTasks,
      stagedMemory,
      telemetry: {
        latencyMs,
        mode: 'demo_grounded',
        model: 'nexora-grounded-evaluator-v1'
      }
    };
  }
};
