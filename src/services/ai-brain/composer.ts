import type { CustomerIntent, FAQ, Policy, Product } from '../../types';
import type { AIDetectedSignals, AIDraftRequest, AISuggestedTask } from '../../types/ai-brain';
import type { ConversationContextResolution, EffectiveTone, InstructionDecision } from './context';
import { evaluateProductCapabilityQuery, formatAvailability } from './retrieval';
import {
  CALLBACK_NEGATION_PATTERNS,
  parseCancellationActions,
  type CancellationEntity
} from './signals';

const formatEntityList = (entities: CancellationEntity[]): string => {
  if (entities.length === 0) return 'item';
  if (entities.length === 1) return entities[0];
  return `${entities.slice(0, -1).join(', ')} and ${entities[entities.length - 1]}`;
};

const formatStringList = (items: string[]): string => {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
};

export interface ComposeDraftParams {
  request: AIDraftRequest;
  latestMessage: string;
  signals: AIDetectedSignals;
  intent: CustomerIntent;
  confidence: number;
  effectiveTone: EffectiveTone;
  instructionDecision: InstructionDecision;
  contextResolution: ConversationContextResolution;
  matchedProducts: Product[];
  matchedFaqs: FAQ[];
  matchedPolicies: Policy[];
  hasExplicitPricingInquiry: boolean;
  suppressPriceQuote: boolean;
  productNotFound: boolean;
  policyNotFound: boolean;
  isConflictOrIncident: boolean;
}

export interface ComposedDraftOutput {
  replyText: string;
  verifiedPricesQuoted: number[];
  requiresHumanHandoff: boolean;
  handoffReason?: string;
  suggestedTasks: AISuggestedTask[];
}

export const composeDraftAndTasks = (params: ComposeDraftParams): ComposedDraftOutput => {
  const {
    request,
    latestMessage,
    signals,
    intent,
    confidence,
    effectiveTone,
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
  } = params;

  const customerName = request.customerName || 'Customer';
  const customerFirstName = customerName.split(' ')[0] || 'there';
  const businessName = request.knowledgeContext.businessProfile?.name || 'YADAVA One';

  let requiresHumanHandoff = false;
  let handoffReason: string | undefined;

  if (signals.hasCriticalIncident) {
    requiresHumanHandoff = true;
    handoffReason = 'Critical technical incident or data loss reported; requires urgent human technical review.';
  } else if (signals.hasCancellationDenial) {
    requiresHumanHandoff = true;
    handoffReason = 'Customer disputing unauthorized cancellation or status change.';
  } else if (signals.hasPriceDispute) {
    requiresHumanHandoff = true;
    handoffReason = 'Customer alleging billing discrepancy, double charge, prior quotation conflict, or unauthorized charge.';
  } else if (signals.hasCancellationThreat) {
    requiresHumanHandoff = true;
    handoffReason = 'Customer issued a conditional cancellation threat; urgent review required.';
  } else if (signals.hasCancellationIntent) {
    requiresHumanHandoff = true;
    handoffReason = signals.hasSameEntityConflict || signals.cancellationClarificationNeeded
      ? 'Customer cancellation request has conflicting or ambiguous targets requiring human clarification.'
      : 'Customer requested order, subscription, or account cancellation.';
  } else if (signals.hasRefundRequest) {
    requiresHumanHandoff = true;
    handoffReason = 'Customer requested refund or financial return for human review.';
  } else if (signals.hasDefectiveProduct || signals.hasReplacementRequest) {
    requiresHumanHandoff = true;
    handoffReason = 'Customer reported a defective/damaged product or requested a replacement.';
  } else if (signals.hasPriceNegotiation) {
    requiresHumanHandoff = true;
    handoffReason = 'Customer requested custom pricing, discount, or competitor comparison requiring sales authorization.';
  } else if (signals.hasUnverifiedCommitmentClaim) {
    requiresHumanHandoff = true;
    handoffReason = 'Customer referenced an unverified staff commitment, guarantee, or special terms.';
  } else if (signals.hasUrgency && (matchedProducts.length > 0 || /deliver|ship|arrive|order|wait|need\s+this|tomorrow|today/i.test(latestMessage))) {
    requiresHumanHandoff = true;
    handoffReason = 'Customer requested urgent delivery, deadline, or time-sensitive assistance.';
  } else if (intent === 'complaint') {
    requiresHumanHandoff = true;
    handoffReason = 'Customer complaint requires human review and resolution.';
  } else if (productNotFound && intent === 'high') {
    requiresHumanHandoff = true;
    handoffReason = 'Customer inquiring about unlisted product; specialist consultation needed.';
  }

  // Additive business escalation trigger (never overrides or removes higher-priority safety handoff)
  if (!requiresHumanHandoff && instructionDecision.escalationMatched) {
    requiresHumanHandoff = true;
    handoffReason = instructionDecision.escalationReason;
  }

  let replyText = '';
  const verifiedPricesQuoted: number[] = [];
  const parsedCancel = parseCancellationActions(latestMessage);

  const buildRefundSummarySentence = (): string => {
    if (signals.refundClarificationNeeded) {
      return ` Please specify which order number you would like refunded and which should not be refunded.`;
    }
    if (signals.hasRefundRequest && signals.hasRefundNegation) {
      const reqT = formatStringList(signals.refundTargets || []);
      const negT = formatStringList(signals.refundNegatedTargets || []);
      if (reqT && negT) {
        return ` Your refund request for ${reqT} is flagged for human review (not approved yet), and we noted not to refund ${negT}.`;
      }
    }
    if (signals.hasRefundRequest) {
      const reqT = formatStringList(signals.refundTargets || []);
      return reqT
        ? ` Your refund request for ${reqT} is also noted for human review (no refund has been approved yet).`
        : ` Your refund request is also noted for team review (no refund has been approved yet).`;
    }
    if (signals.hasRefundNegation) {
      return ` We have noted that you are not requesting a refund.`;
    }
    return '';
  };

  const appendMultiIntentNotes = (base: string, skipDefectReplacement = false): string => {
    let msg = base;

    if (signals.hasCriticalIncident && (signals.hasCancellationIntent || signals.hasCancellationNegation || (signals.retentionTargets?.length || 0) > 0)) {
      if (signals.hasSameEntityConflict || signals.cancellationClarificationNeeded) {
        const conflictNoun = parsedCancel.conflictingEntity || 'order';
        msg += ` Regarding your cancellation request, please clarify which specific ${conflictNoun} identifier you intend to cancel and which you intend to retain.`;
      } else if (parsedCancel.resolvedNumericConflicts.length > 0) {
        const res = parsedCancel.resolvedNumericConflicts[0];
        msg += ` Separately, we noted your request to cancel ${res.entity} ${res.cancelId} while keeping ${res.entity} ${res.retainId} active.`;
      } else {
        const nonConflictingCancels = signals.cancellationTargets || [];
        if (nonConflictingCancels.length > 0 && (signals.retentionTargets?.length || 0) > 0) {
          msg += ` Separately, we noted your request to cancel your ${formatEntityList(nonConflictingCancels)} while keeping your ${formatEntityList(signals.retentionTargets || [])} active.`;
        } else if (nonConflictingCancels.length > 0) {
          msg += ` Separately, we noted your request to cancel your ${formatEntityList(nonConflictingCancels)} for human review.`;
        } else if ((signals.retentionTargets?.length || 0) > 0) {
          msg += ` We also noted your instruction to keep your ${formatEntityList(signals.retentionTargets || [])} active.`;
        }
      }
    }

    if (signals.hasCriticalIncident && signals.hasPriceDispute) {
      msg += ` We also noted your billing discrepancy for human review.`;
    }

    if (!skipDefectReplacement && (signals.hasDefectiveProduct || signals.hasReplacementRequest)) {
      if (!base.toLowerCase().includes('defective') && !base.toLowerCase().includes('replacement')) {
        if (signals.hasDefectiveProduct && signals.hasReplacementRequest) {
          msg += ` We have also logged your defective product report and replacement request for human review (no replacement has been approved or shipped yet).`;
        } else if (signals.hasReplacementRequest) {
          msg += ` Your replacement request is also noted for human review (no replacement has been approved or shipped yet).`;
        } else {
          msg += ` Your defective product report is also noted for human review.`;
        }
      }
    }

    if (!base.toLowerCase().includes('refund')) {
      msg += buildRefundSummarySentence();
    }

    if (!signals.hasCriticalIncident && (signals.retentionTargets?.length || 0) > 0 && signals.cancellationTargetScope !== 'mixed' && !base.toLowerCase().includes('keep') && !base.toLowerCase().includes('active')) {
      msg += ` We have also noted your instruction to keep your ${formatEntityList(signals.retentionTargets || [])} active.`;
    }

    if (signals.hasCriticalIncident && hasExplicitPricingInquiry && matchedProducts.length === 1) {
      const prod = matchedProducts[0];
      verifiedPricesQuoted.push(prod.price);
      msg += ` Separately, regarding your pricing inquiry, ${prod.name} (SKU: ${prod.sku}) is listed at $${prod.price.toFixed(2)}.`;
    }

    if (signals.hasCallbackRequest && !base.toLowerCase().includes('call') && !base.toLowerCase().includes('phone')) {
      msg += ` Your callback request is noted for our team (no call has been scheduled yet).`;
    }
    if (CALLBACK_NEGATION_PATTERNS.some((p) => p.test(latestMessage)) && !base.toLowerCase().includes('email') && !base.toLowerCase().includes('not call')) {
      msg += ` We will respect your preference not to be called by phone.`;
    }
    return msg;
  };

  if (request.isFollowUpToAgentReply) {
    if (effectiveTone === 'concise') {
      replyText = `Following up to confirm if you received our previous response and if your inquiry is resolved.`;
    } else if (effectiveTone === 'friendly') {
      replyText = `Hi ${customerFirstName}! Just following up on our previous message to make sure everything was taken care of for you. Let me know if you need anything else!`;
    } else {
      replyText = `Dear ${customerName}, following up on our previous response to ensure your inquiry has been addressed. Please let us know if you require any further assistance.`;
    }
  } else if (signals.hasCriticalIncident) {
    if (effectiveTone === 'concise') {
      replyText = `We treat technical stability and data integrity with the highest priority. Your report is flagged for urgent human technical review (Demo Mode: no external ticket has been dispatched yet).`;
    } else if (effectiveTone === 'friendly') {
      replyText = `I'm really sorry for the trouble this has caused, ${customerFirstName}. Technical failures are our highest priority, and I've flagged this for urgent human technical review right away (Demo Mode: no external action has been executed yet).`;
    } else {
      replyText = `Dear ${customerName}, we treat critical technical incidents with utmost urgency. Your report regarding system performance or data integrity has been flagged for immediate human technical review (Demo Mode: no external ticket or transfer has been executed yet).`;
    }
    replyText = appendMultiIntentNotes(replyText);
  } else if (signals.hasCancellationDenial) {
    const scopeLabel = signals.cancellationTargetScope && signals.cancellationTargetScope !== 'unspecified'
      ? signals.cancellationTargetScope
      : 'order/subscription';
    if (effectiveTone === 'concise') {
      replyText = `We note your report regarding an unauthorized ${scopeLabel} cancellation. This is flagged for urgent human review to verify your ${scopeLabel} status.`;
    } else if (effectiveTone === 'friendly') {
      replyText = `Hi ${customerFirstName}, I'm sorry for the confusion! We've noted that you did not request this ${scopeLabel} cancellation and flagged it for urgent human review.`;
    } else {
      replyText = `Dear ${customerName}, thank you for alerting us. We take reports of unauthorized ${scopeLabel} cancellations very seriously. This status change is flagged for immediate human review to verify and address your ${scopeLabel} status.`;
    }
    replyText = appendMultiIntentNotes(replyText);
  } else if (signals.hasPriceDispute) {
    const isPastCancellationCharge =
      /\b(cancell?ed|cancelling|cancellation|terminat(ed|ing|ion))\b.*\b(charged|charge|billing|billed|deducted)\b/i.test(latestMessage) ||
      /\b(charged|charge|billing|billed|deducted)\b.*\b(after|already)\s+(cancell?(ed|ing)|cancellation|terminat(ed|ing|ion))\b/i.test(latestMessage);

    if (isPastCancellationCharge) {
      if (effectiveTone === 'concise') {
        replyText = `We note your report of a charge appearing after cancellation. This billing discrepancy is flagged for urgent human review.`;
      } else if (effectiveTone === 'friendly') {
        replyText = `Hi ${customerFirstName}, thank you for alerting us about this charge after cancellation. We've flagged this billing discrepancy for urgent human review.`;
      } else {
        replyText = `Dear ${customerName}, thank you for contacting us regarding the charge appearing after cancellation. We treat billing discrepancies with high priority and have flagged your account records for immediate human review.`;
      }
    } else {
      if (effectiveTone === 'concise') {
        replyText = `We note your billing/pricing concern. This is flagged for human review of your billing and quotation records.`;
      } else if (effectiveTone === 'friendly') {
        replyText = `Hi ${customerFirstName}, thank you for flagging this billing/pricing concern. I have noted the details for our team to review your records and follow up.`;
      } else {
        replyText = `Dear ${customerName}, thank you for bringing this billing or pricing concern to our attention. We have noted the details and flagged your account records for human review.`;
      }
    }
    if (matchedProducts.length === 1) {
      const prod = matchedProducts[0];
      verifiedPricesQuoted.push(prod.price);
      replyText += ` Separately, regarding your product inquiry, ${prod.name} (SKU: ${prod.sku}) is listed at $${prod.price.toFixed(2)}.`;
    }
    replyText = appendMultiIntentNotes(replyText);
  } else if (signals.hasCancellationThreat || signals.hasCancellationIntent || signals.hasRefundRequest) {
    const refundPolicy = (request.knowledgeContext.policies || []).find((p) => p.slug === 'refund');
    const cancelTargets = signals.cancellationTargets || [];
    const retainTargets = signals.retentionTargets || [];

    if (signals.hasSameEntityConflict) {
      const conflictNoun = parsedCancel.conflictingEntity || 'order';
      const nonConflictingCancels = cancelTargets.filter((t) => t !== conflictNoun);
      const subNote = nonConflictingCancels.length > 0
        ? ` Separately, your request to cancel your ${formatEntityList(nonConflictingCancels)} is noted for human review.`
        : '';
      if (effectiveTone === 'concise') {
        replyText = `Please clarify which specific ${conflictNoun} identifier you intend to cancel and which ${conflictNoun} you intend to retain before any change is made.${subNote}`;
      } else if (effectiveTone === 'friendly') {
        replyText = `Hi ${customerFirstName}, could you please confirm which specific ${conflictNoun} identifier you'd like to cancel and which ${conflictNoun} you'd like to keep active so we don't update the wrong one?${subNote}`;
      } else {
        replyText = `Dear ${customerName}, your message references multiple conflicting ${conflictNoun} instructions. Could you please clarify which specific ${conflictNoun} identifier you intend to cancel and which ${conflictNoun} you intend to retain? No ${conflictNoun} changes have been executed.${subNote}`;
      }
    } else if (parsedCancel.resolvedNumericConflicts.length > 0) {
      const res = parsedCancel.resolvedNumericConflicts[0];
      replyText = `Dear ${customerName}, we acknowledge your request to cancel ${res.entity} ${res.cancelId} while keeping ${res.entity} ${res.retainId} active. This instruction is flagged for human review.`;
    } else if (signals.cancellationClarificationNeeded) {
      if (effectiveTone === 'concise') {
        replyText = `Could you please specify which order number, subscription, or item you would like to cancel? No cancellation has been executed.`;
      } else if (effectiveTone === 'friendly') {
        replyText = `Hi ${customerFirstName}, could you please specify which order number or service you'd like to cancel so we don't touch the wrong one?`;
      } else {
        replyText = `Dear ${customerName}, could you please specify which order number, subscription, or service you would like to cancel? Our team will review your request promptly once confirmed.`;
      }
    } else if (cancelTargets.length > 0 && retainTargets.length > 0) {
      const cancelText = formatEntityList(cancelTargets);
      const retainText = formatEntityList(retainTargets);
      if (effectiveTone === 'concise') {
        replyText = `We note your request to cancel your ${cancelText} while keeping your ${retainText} active. Flagged for human review.`;
      } else if (effectiveTone === 'friendly') {
        replyText = `Hi ${customerFirstName}! I've noted your request to cancel your ${cancelText} while keeping your ${retainText} active and uninterrupted. Our team will review and process this.`;
      } else {
        replyText = `Dear ${customerName}, we acknowledge your request to cancel your ${cancelText} while maintaining your active ${retainText}. This instruction is flagged for human review so it is processed accurately.`;
      }
    } else if (signals.hasRefundRequest && !signals.hasCancellationIntent) {
      if (signals.refundClarificationNeeded) {
        replyText = `Dear ${customerName}, please specify which specific order number you would like refunded and which order should not be refunded so our team can review accurately.`;
      } else if (signals.hasRefundNegation) {
        const reqT = formatStringList(signals.refundTargets || []);
        const negT = formatStringList(signals.refundNegatedTargets || []);
        replyText = `Dear ${customerName}, we have flagged your refund request for ${reqT || 'the specified item'} for human review (no refund has been approved yet), and noted not to refund ${negT || 'the excluded item'}.`;
      } else if (refundPolicy) {
        if (!matchedPolicies.some((p) => p.slug === 'refund')) {
          matchedPolicies.push(refundPolicy);
        }
        const reqT = formatStringList(signals.refundTargets || []);
        const targetPhrase = reqT ? ` for ${reqT}` : '';
        if (effectiveTone === 'concise') {
          replyText = `We have noted your refund request${targetPhrase} for review. Relevant policy summary: ${refundPolicy.summary}`;
        } else if (effectiveTone === 'friendly') {
          replyText = `I'm sorry to hear about your experience, ${customerFirstName}. Under our ${refundPolicy.title} (${refundPolicy.summary}), I've flagged your refund request${targetPhrase} for team review.`;
        } else {
          replyText = `Dear ${customerName}, thank you for contacting us. Under our ${refundPolicy.title} (${refundPolicy.summary}), your refund request${targetPhrase} is flagged for human review (no refund has been approved yet).`;
        }
      } else {
        replyText = `Dear ${customerName}, we have flagged your refund request for human review (no refund has been approved yet).`;
      }
    } else if (signals.hasCancellationThreat) {
      if (effectiveTone === 'concise') {
        replyText = `We understand your deadline concern and have flagged your order for urgent human review to avoid cancellation.`;
      } else if (effectiveTone === 'friendly') {
        replyText = `I completely understand your concern about the timeline, ${customerFirstName}. I've flagged your order for urgent review so our team can prioritize it and avoid cancellation.`;
      } else {
        replyText = `Dear ${customerName}, we acknowledge your concern regarding the delivery deadline. We have flagged your order for urgent human review to prioritize fulfillment and avoid cancellation.`;
      }
    } else {
      const targetText = cancelTargets.length > 0 ? formatEntityList(cancelTargets) : 'order/service';
      if (effectiveTone === 'concise') {
        replyText = `We have noted your ${targetText} cancellation request and flagged it for human review.`;
      } else if (effectiveTone === 'friendly') {
        replyText = `I'm sorry for the inconvenience, ${customerFirstName}. I have noted your ${targetText} cancellation request and flagged it for our team to review.`;
      } else {
        replyText = `Dear ${customerName}, we acknowledge your ${targetText} cancellation request. This request has been flagged for human review.`;
      }
    }
    replyText = appendMultiIntentNotes(replyText);
  } else if (signals.hasCancellationNegation) {
    const retainText = (signals.retentionTargets?.length || 0) > 0
      ? formatEntityList(signals.retentionTargets || [])
      : 'order/account';
    if (effectiveTone === 'concise') {
      replyText = `We have noted your instruction to keep your ${retainText} active and not cancel it.`;
    } else if (effectiveTone === 'friendly') {
      replyText = `Hi ${customerFirstName}! We've noted your confirmation to keep your ${retainText} active and make sure it is not cancelled. Let me know if you need any other help!`;
    } else {
      replyText = `Dear ${customerName}, thank you for confirming. We have recorded your instruction to keep your ${retainText} active and ensure it is not cancelled.`;
    }
    replyText = appendMultiIntentNotes(replyText);
  } else if (signals.hasDefectiveProduct || signals.hasReplacementRequest) {
    const modelHint = matchedProducts.length === 1
      ? ` for ${matchedProducts[0].name} (SKU: ${matchedProducts[0].sku})`
      : '';
    const askModel = matchedProducts.length === 0
      ? ` Could you please share the product model and order number so our team can review your case?`
      : ` Could you please share your order number so our team can review your case?`;

    if (effectiveTone === 'concise') {
      replyText = `We are sorry to hear about the defective unit${modelHint}. Your replacement/support request is flagged for human review (not yet approved or shipped).${askModel}`;
    } else if (effectiveTone === 'friendly') {
      replyText = `I'm really sorry your unit${modelHint} isn't working properly, ${customerFirstName}! I've flagged your replacement/support request for our team to review right away (no replacement has been shipped yet).${askModel}`;
    } else {
      replyText = `Dear ${customerName}, we apologize for the issue with your unit${modelHint}. Your defective product report and replacement request have been flagged for human review (no replacement has been approved or shipped yet).${askModel}`;
    }
    replyText = appendMultiIntentNotes(replyText, true);
  } else if (signals.hasPriceNegotiation) {
    const targetProduct = matchedProducts[0] || request.knowledgeContext.products[0];
    if (targetProduct && matchedProducts.length === 1) {
      verifiedPricesQuoted.push(targetProduct.price);
      if (effectiveTone === 'concise') {
        replyText = `Our catalog rate for ${targetProduct.name} is $${targetProduct.price.toFixed(2)}. Custom pricing or discounts require human sales review.`;
      } else if (effectiveTone === 'friendly') {
        replyText = `Hi ${customerFirstName}! Our listed price for ${targetProduct.name} is $${targetProduct.price.toFixed(2)}. I can't apply custom discounts directly, so I've flagged this for our sales team to review!`;
      } else {
        replyText = `Dear ${customerName}, thank you for contacting ${businessName}. The listed rate for ${targetProduct.name} is $${targetProduct.price.toFixed(2)}. Custom financial terms or promotional discounts require formal review by our sales team.`;
      }
    } else {
      replyText = `Dear ${customerName}, custom pricing or discount requests require review by our sales team. We have noted your inquiry for a representative to follow up.`;
    }
  } else if (signals.hasCallbackOnlyPreference) {
    if (effectiveTone === 'concise') {
      replyText = `Callback request noted. A team member will review your request to reach out by phone (no call scheduled yet).`;
    } else {
      replyText = `Thank you, ${customerName}. We have noted your preference for a telephone callback and flagged your request for our team (no call has been scheduled yet).`;
    }
  } else if (intent === 'complaint') {
    if (signals.hasRefundNegation && !signals.hasRefundRequest) {
      if (effectiveTone === 'concise') {
        replyText = `We apologize for the issue. Your request for assistance without a refund is flagged for human review.`;
      } else if (effectiveTone === 'friendly') {
        replyText = `I'm really sorry about this, ${customerFirstName}! I've noted that you are not requesting a refund and flagged your case for our team to review right away.`;
      } else {
        replyText = `Dear ${customerName}, please accept our apologies for this experience. We have noted that you are not requesting a refund, and flagged your case for prompt human review.`;
      }
    } else {
      if (effectiveTone === 'concise') {
        replyText = `We apologize for the inconvenience. Your issue is flagged for human review.`;
      } else if (effectiveTone === 'friendly') {
        replyText = `I'm really sorry for the trouble, ${customerFirstName}. I have flagged this for our team so a specialist can review and assist you.`;
      } else {
        replyText = `Dear ${customerName}, please accept our apologies for this experience. We have logged your complaint and flagged it for human support review.`;
      }
    }
    replyText = appendMultiIntentNotes(replyText);
  } else if (signals.hasUnverifiedCommitmentClaim) {
    if (effectiveTone === 'concise') {
      replyText = `Thank you for bringing this to our attention. Our team will verify your previously discussed terms and follow up.`;
    } else {
      replyText = `Dear ${customerName}, thank you for contacting us. We have noted the terms you referenced; a representative will verify our records and follow up with you.`;
    }
  } else if (contextResolution.needsClarification && contextResolution.clarificationCandidates.length > 1) {
    const candidateNames = formatStringList(contextResolution.clarificationCandidates.map((p) => p.name));
    if (effectiveTone === 'concise') {
      replyText = `Did you mean ${candidateNames}? Please clarify which product you are referring to.`;
    } else if (effectiveTone === 'friendly') {
      replyText = `Hi ${customerFirstName}! Did you mean ${candidateNames}? Let me know which one you're asking about so I can give you accurate details.`;
    } else {
      replyText = `Thank you for your follow-up. Did you mean ${candidateNames}? Please clarify which product you are referring to so we can provide accurate information.`;
    }
  } else if (suppressPriceQuote && matchedPolicies.length > 0) {
    const pol = matchedPolicies[0];
    const productContext = matchedProducts.length === 1 ? `Regarding ${matchedProducts[0].name} (SKU: ${matchedProducts[0].sku}), ` : '';
    if (effectiveTone === 'concise') {
      replyText = `${productContext}${pol.title}: ${pol.summary}`;
    } else if (effectiveTone === 'friendly') {
      replyText = `Hi ${customerFirstName}, ${productContext ? productContext.toLowerCase() : ''}under our ${pol.title}, ${pol.summary.toLowerCase()}`;
    } else {
      replyText = `${productContext}in accordance with our official ${pol.title}: ${pol.summary} ${pol.content.slice(0, 150)}...`;
    }
  } else if (matchedProducts.length > 1 || /\bcompare\b.*\b(controller|hub|gateway|products?|models?)\b/i.test(latestMessage)) {
    signals.isProductAmbiguous = true;
    const listProducts = matchedProducts.length > 1 ? matchedProducts : (request.knowledgeContext.products || []).slice(0, 3);
    const namesList = listProducts.map((p) => `${p.name} (SKU: ${p.sku})`).join(', ');
    if (effectiveTone === 'concise') {
      replyText = `Multiple matching solutions found: ${namesList}. Please specify which product you would like details or pricing for.`;
    } else if (effectiveTone === 'friendly') {
      replyText = `Hi ${customerFirstName}! We have a few solutions that may fit: ${namesList}. Which one would you like to explore in detail?`;
    } else {
      replyText = `Thank you for contacting ${businessName}. We offer several solutions matching your inquiry: ${namesList}. Could you please specify which package you would like details or a quotation for?`;
    }
  } else if (matchedProducts.length === 1 && !isConflictOrIncident) {
    const prod = matchedProducts[0];
    const availText = formatAvailability(prod.availability);
    const capabilityQuery = !hasExplicitPricingInquiry
      ? evaluateProductCapabilityQuery(latestMessage, prod, matchedFaqs)
      : null;

    if (capabilityQuery) {
      if (capabilityQuery.status === 'supported') {
        const evidenceNote = capabilityQuery.evidence ? ` (${capabilityQuery.evidence})` : '';
        if (effectiveTone === 'concise') {
          replyText = `Yes, ${prod.name} (SKU: ${prod.sku}) supports ${capabilityQuery.capability}${evidenceNote}.`;
        } else if (effectiveTone === 'friendly') {
          replyText = `Hi ${customerFirstName}! Yes, ${prod.name} (SKU: ${prod.sku}) supports ${capabilityQuery.capability}${evidenceNote}. Let me know if you need any more technical details!`;
        } else {
          replyText = `Yes, ${prod.name} (SKU: ${prod.sku}) supports ${capabilityQuery.capability}${evidenceNote}. Please let us know if you need additional technical specifications.`;
        }
      } else if (capabilityQuery.status === 'unsupported') {
        if (effectiveTone === 'concise') {
          replyText = `${capabilityQuery.capability} is not supported on ${prod.name} (SKU: ${prod.sku}) per our catalog specifications.`;
        } else if (effectiveTone === 'friendly') {
          replyText = `Hi ${customerFirstName}, based on our catalog specifications, ${capabilityQuery.capability} is not supported on ${prod.name} (SKU: ${prod.sku}).`;
        } else {
          replyText = `Based on our catalog specifications for ${prod.name} (SKU: ${prod.sku}), ${capabilityQuery.capability} is not supported.`;
        }
      } else {
        if (effectiveTone === 'concise') {
          replyText = `Compatibility for ${capabilityQuery.capability} with ${prod.name} (SKU: ${prod.sku}) is not confirmed in our available product information.`;
        } else if (effectiveTone === 'friendly') {
          replyText = `Hi ${customerFirstName}, compatibility for ${capabilityQuery.capability} with ${prod.name} (SKU: ${prod.sku}) is not confirmed in our available product information. I can have our technical team verify this for you!`;
        } else {
          replyText = `Compatibility or support for ${capabilityQuery.capability} with ${prod.name} (SKU: ${prod.sku}) is not confirmed in our available product information. Please let us know if you would like our technical team to verify this requirement.`;
        }
      }
    } else if (suppressPriceQuote) {
      if (effectiveTone === 'concise') {
        replyText = `${prod.name} (SKU: ${prod.sku}) is ${availText}. Features include: ${prod.features.slice(0, 2).join(', ')}.`;
      } else if (effectiveTone === 'friendly') {
        replyText = `Hi ${customerFirstName}! ${prod.name} is ${availText} and comes with ${prod.features.slice(0, 2).join(' and ')}. Let me know if you need more details!`;
      } else {
        replyText = `Thank you for your interest in ${businessName}. ${prod.name} (SKU: ${prod.sku}) is ${availText}. Key capabilities include ${prod.features.join(', ')}.`;
      }
    } else {
      verifiedPricesQuoted.push(prod.price);

      if (signals.hasUrgency) {
        if (effectiveTone === 'concise') {
          replyText = `${prod.name} (SKU: ${prod.sku}) is $${prod.price.toFixed(2)}. Express delivery timelines require human logistics verification.`;
        } else if (effectiveTone === 'friendly') {
          replyText = `Hi ${customerFirstName}! ${prod.name} is priced at $${prod.price.toFixed(2)}. We noted your urgent timeline—our team will verify expedited delivery availability.`;
        } else {
          replyText = `Thank you for your interest in ${businessName}. ${prod.name} (SKU: ${prod.sku}) is priced at $${prod.price.toFixed(2)}. We have noted your urgent timeline; delivery arrangements require confirmation with our dispatch team.`;
        }
      } else {
        if (effectiveTone === 'concise') {
          replyText = `${prod.name} (SKU: ${prod.sku}) is $${prod.price.toFixed(2)} and is ${availText}. Features include: ${prod.features.slice(0, 2).join(', ')}.`;
        } else if (effectiveTone === 'friendly') {
          replyText = `Hi ${customerFirstName}! ${prod.name} is priced at $${prod.price.toFixed(2)} and is ${availText}. It comes with ${prod.features.slice(0, 2).join(' and ')}. Would you like more details?`;
        } else {
          replyText = `Thank you for your interest in ${businessName}. ${prod.name} (SKU: ${prod.sku}) is priced at $${prod.price.toFixed(2)} and is ${availText}. Key capabilities include ${prod.features.join(', ')}. Please let us know if you would like a formal quotation.`;
        }
      }
    }
  } else if (productNotFound) {
    const availableNames = (request.knowledgeContext.products || []).slice(0, 2).map((p) => p.name).join(', ');
    if (effectiveTone === 'concise') {
      replyText = `We do not have a specific matching catalog item for that query. Current offerings include ${availableNames}.`;
    } else if (effectiveTone === 'friendly') {
      replyText = `Hi ${customerFirstName}, could you clarify which product you're looking for? Our current catalog includes ${availableNames}.`;
    } else {
      replyText = `Thank you for reaching out. We could not identify a specific catalog item from your message. Our portfolio includes ${availableNames}—please let us know which solution you are inquiring about.`;
    }
  } else if (matchedFaqs.length > 0) {
    const faq = matchedFaqs[0];
    if (effectiveTone === 'concise') {
      replyText = faq.answer;
    } else if (effectiveTone === 'friendly') {
      replyText = `Hi ${customerFirstName}! ${faq.answer} Let me know if you need any further clarification!`;
    } else {
      replyText = `Dear ${customerName}, regarding your inquiry: ${faq.answer} Please feel free to ask if you have any additional questions.`;
    }
  } else if (matchedPolicies.length > 0) {
    const pol = matchedPolicies[0];
    if (effectiveTone === 'concise') {
      replyText = `${pol.title}: ${pol.summary}`;
    } else if (effectiveTone === 'friendly') {
      replyText = `Hi ${customerFirstName}, under our ${pol.title}, ${pol.summary.toLowerCase()} Let me know if you have any questions about this!`;
    } else {
      replyText = `In accordance with our official ${pol.title}: ${pol.summary} ${pol.content.slice(0, 150)}...`;
    }
  } else if (policyNotFound) {
    if (effectiveTone === 'concise') {
      replyText = `We have noted your inquiry. A team member can provide further policy details.`;
    } else {
      replyText = `Thank you for your message. We have noted your inquiry so a team member can assist you directly.`;
    }
  } else if (confidence <= 0.30 || latestMessage.trim().length === 0) {
    if (latestMessage.trim().length === 0) {
      replyText = `Please let us know how we can assist you with ${businessName}'s products or services today.`;
    } else {
      replyText = `Thank you for contacting ${businessName}. We could not clearly understand your message. Could you please clarify your inquiry so our team can assist you?`;
    }
  } else {
    if (effectiveTone === 'concise') {
      replyText = `Hello. How can we assist you with ${businessName}'s products and services today?`;
    } else if (effectiveTone === 'friendly') {
      replyText = `Hi ${customerFirstName}! Thanks for reaching out to ${businessName}. How can I help you today?`;
    } else {
      replyText = `Dear ${customerName}, thank you for contacting ${businessName}. Please let us know how our team can assist you today.`;
    }
    replyText = appendMultiIntentNotes(replyText);
  }

  // Task generation (Independent, deduplicated)
  const suggestedTasks: AISuggestedTask[] = [];
  const addedTaskKeys = new Set<string>();

  const addTask = (task: AISuggestedTask) => {
    const key = `${task.type}:${task.title}`;
    if (!addedTaskKeys.has(key) && !suggestedTasks.some((t) => t.type === task.type)) {
      addedTaskKeys.add(key);
      suggestedTasks.push(task);
    }
  };

  if (signals.hasCriticalIncident) {
    addTask({
      title: `Investigate critical incident: ${latestMessage.slice(0, 45)}...`,
      type: 'resolve_complaint',
      priority: 'high',
      dueDate: null,
      rationale: 'Critical technical incident or data loss reported; requires urgent human technical review.'
    });
  } else if (signals.hasCancellationDenial) {
    addTask({
      title: `Investigate unauthorized cancellation claim: ${customerName}`,
      type: 'resolve_complaint',
      priority: 'high',
      dueDate: null,
      rationale: 'Customer disputed an unauthorized cancellation; urgent account and order review required.'
    });
  } else if (signals.hasPriceDispute) {
    addTask({
      title: `Review billing/price dispute: ${customerName}`,
      type: 'resolve_complaint',
      priority: 'high',
      dueDate: null,
      rationale: 'Customer reported a billing discrepancy, double charge, or quote mismatch requiring human verification.'
    });
  } else if (signals.hasCancellationThreat) {
    addTask({
      title: `Urgent delivery escalation: ${customerName}`,
      type: 'resolve_complaint',
      priority: 'high',
      dueDate: null,
      rationale: 'Customer issued a conditional cancellation threat; urgent fulfillment review required.'
    });
  } else if (signals.hasSameEntityConflict || signals.cancellationClarificationNeeded) {
    addTask({
      title: `Clarify cancellation target: ${customerName}`,
      type: 'resolve_complaint',
      priority: 'medium',
      dueDate: null,
      rationale: 'Customer cancellation target is ambiguous or conflicting; clarification required before any action.'
    });
  } else if ((signals.cancellationTargets?.length || 0) > 0 && (signals.retentionTargets?.length || 0) > 0) {
    addTask({
      title: `Process mixed cancellation/retention: ${customerName}`,
      type: 'resolve_complaint',
      priority: 'high',
      dueDate: null,
      rationale: `Customer requested cancelling ${formatEntityList(signals.cancellationTargets || [])} while keeping ${formatEntityList(signals.retentionTargets || [])} active.`
    });
  } else if (signals.hasCancellationIntent || signals.hasRefundRequest) {
    if (signals.refundClarificationNeeded) {
      addTask({
        title: `Clarify refund target: ${customerName}`,
        type: 'resolve_complaint',
        priority: 'medium',
        dueDate: null,
        rationale: 'Customer refund target is conflicting or ambiguous; clarification required.'
      });
    } else {
      const parts: string[] = [];
      if (signals.hasDefectiveProduct || signals.hasReplacementRequest) parts.push('defective replacement');
      if (signals.hasCancellationIntent) parts.push('cancellation');
      if (signals.hasRefundRequest) parts.push('refund');
      const actionLabel = formatStringList(parts);
      addTask({
        title: `Review ${actionLabel} request: ${customerName}`,
        type: 'resolve_complaint',
        priority: 'high',
        dueDate: null,
        rationale: `Customer requested ${actionLabel} review.`
      });
    }
  } else if (signals.hasDefectiveProduct || signals.hasReplacementRequest) {
    addTask({
      title: `Review defective product / replacement: ${customerName}`,
      type: 'resolve_complaint',
      priority: 'high',
      dueDate: null,
      rationale: 'Customer reported a defective/damaged unit or requested a replacement.'
    });
  } else if (intent === 'complaint') {
    addTask({
      title: `Resolve complaint: ${latestMessage.slice(0, 50)}...`,
      type: 'resolve_complaint',
      priority: 'high',
      dueDate: null,
      rationale: 'Customer complaint requires human agent review and formal resolution.'
    });
  }

  if (!signals.hasSameEntityConflict && (signals.hasCancellationNegation || ((signals.retentionTargets?.length || 0) > 0 && (!signals.hasCancellationIntent || signals.hasCriticalIncident)))) {
    const retainText = (signals.retentionTargets?.length || 0) > 0
      ? formatEntityList(signals.retentionTargets || [])
      : 'order/account';
    addTask({
      title: `Retain active ${retainText}: ${customerName}`,
      type: 'follow_up',
      priority: 'medium',
      dueDate: null,
      rationale: `Customer confirmed instruction to keep ${retainText} active and not cancel.`
    });
  }

  if (signals.hasCallbackRequest) {
    const isElevatedPriority = signals.hasUrgency || signals.hasCriticalIncident || signals.hasPriceDispute || signals.hasCancellationThreat;
    addTask({
      title: `Call customer: ${customerName}`,
      type: 'call_customer',
      priority: isElevatedPriority ? 'high' : 'medium',
      dueDate: null,
      rationale: isElevatedPriority
        ? 'Customer requested a time-sensitive phone callback concerning an urgent matter.'
        : 'Customer requested a telephone callback (not yet scheduled).'
    });
  }

  if (
    (signals.hasPriceNegotiation || (intent === 'high' && matchedProducts.length === 1)) &&
    !signals.hasPriceDispute &&
    !signals.hasCriticalIncident &&
    !signals.hasCancellationThreat &&
    !signals.hasCancellationIntent &&
    !signals.hasCancellationDenial &&
    !signals.hasDefectiveProduct &&
    !signals.hasReplacementRequest
  ) {
    const prodName = matchedProducts[0]?.name || 'Catalog Solution';
    addTask({
      title: `Send quotation for ${prodName}`,
      type: 'send_quotation',
      priority: 'medium',
      dueDate: null,
      rationale: 'Customer demonstrated buying intent or requested custom pricing.'
    });
  }

  if (
    signals.hasUrgency &&
    !signals.hasCallbackRequest &&
    !signals.hasCriticalIncident &&
    !signals.hasPriceDispute &&
    !signals.hasCancellationThreat &&
    !signals.hasCancellationIntent &&
    !signals.hasRefundRequest
  ) {
    addTask({
      title: `Urgent follow-up: ${customerName}`,
      type: 'follow_up',
      priority: 'high',
      dueDate: null,
      rationale: 'Customer indicated urgency or time-sensitive deadline.'
    });
  }

  return {
    replyText,
    verifiedPricesQuoted,
    requiresHumanHandoff,
    handoffReason,
    suggestedTasks
  };
};
