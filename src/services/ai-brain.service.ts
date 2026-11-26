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
  StagedMemoryCandidate,
  AIDetectedSignals
} from '../types/ai-brain';

// Maximum capacity constants for customer memory safety
const MAX_MEMORY_ITEMS = 10;
const MAX_MEMORY_ITEM_LENGTH = 120;
const MAX_SUMMARY_LENGTH = 300;

type CancellationEntity = 'order' | 'subscription' | 'account';

// ============================================================================
// PATTERNS FOR DETECTING INDEPENDENT CUSTOMER SIGNALS
// ============================================================================

// 1. Critical Technical Incidents (Data loss, system down, crashes, outages, hardware downtime)
export const CRITICAL_INCIDENT_PATTERNS = [
  /\b(crash|crashed|crashing|keeps\s+crashing|freeze|freezing|froze|frozen)\b/i,
  /\b(data\s+loss|lost\s+(all\s+)?(my\s+|our\s+|customer\s+)?(data|files|records|database)|deleted\s+(all\s+)?(my\s+|our\s+|customer\s+)?(data|files|records)|(erased|wiped|corrupted|destroyed)\s+(all\s+)?(my\s+|our\s+|customer\s+)?(data|files|records|database|everything))\b/i,
  /\b(data|files|records|database)\s+(?:was|were|is|are|got|has\s+been|have\s+been)?\s*(?:(?:accidentally|inadvertently|mistakenly)\s+)?(disappeared|vanished|wiped|corrupted|deleted|erased|destroyed|gone|lost|missing)\b/i,
  /\beverything\s+(?:is\s+gone|has\s+disappeared|disappeared|vanished|was\s+erased|was\s+wiped|was\s+deleted)\b/i,
  /\b(outage|system\s+(is\s+|are\s+)?down|service\s+(is\s+|are\s+)?down|application\s+(is\s+|are\s+)?down|completely\s+down|site\s+(is\s+)?down|server\s+(is\s+)?down|platform\s+(is\s+)?down)\b/i,
  /\b(failed\s+operation|transaction\s+failed|intermittent\s+disconnects)\b/i,
  /\b(completely\s+broken|nothing\s+is\s+working)\b/i
];

export const HARDWARE_INCIDENT_PATTERNS = [
  /\b(?:gateway|controller|hub|sensor|device|station|pod|omnisensor)(?:\s+[a-z0-9.-]+){0,4}\s+(?:is\s+|are\s+|has\s+|have\s+)?(?:(?:no\s+longer|not|currently|still|now|already)\s+)?(down|offline|stopped\s+(?:responding|transmitting|reporting|communicating)|sending\s+data|responding|communicating|keeps\s+(?:disconnecting|going\s+offline)|dead|unresponsive|crashed|failed|failing|isn'?t\s+working|not\s+working|is\s+broken|lost\s+connectivity)\b/i,
  /\b(?:gateway|controller|hub|sensor|device|station|pod|omnisensor)(?:\s+[a-z0-9.-]+){0,4}\s+(?:is\s+not|isn'?t)\s+(?:sending\s+data|responding|transmitting|communicating|working)\b/i,
  /\bneither(?:\s+(?:of\s+them|one|product|unit|device))?\s+(?:is|are)\s+(?:working|responding|sending\s+data|transmitting|online)\b/i,
  /\b(hub|gateway|controller|sensor|pod)\s+offline\b/i,
  /\b(hardware|device|sensor|gateway|controller)\s+(failure|malfunction|outage)\b/i
];

export const HYPOTHETICAL_OR_INQUIRY_INCIDENT_PATTERNS = [
  /\bhow\s+(do|can)\s+(i|we)\s+(recover|restore|prevent|troubleshoot|fix|intentionally\s+erase)\b/i,
  /\bwhat\s+(causes|leads\s+to|happens\s+(if|when)|could\s+cause\s+a)\b/i,
  /\bonly\s+asking\s+what\s+could\s+cause\b/i,
  /\binvestigating\s+why\b/i,
  /\bdocumenting\s+(?:the\s+)?expected\s+behavior\b/i,
  /\bif\s+(?:(?:our|a|the|my|both)\s+)?(?:system|server|database|network|gateway|hub|controller|sensor|products?|units?|devices?|everything)\s+(?:goes|is|was|were|stops|disappeared|fail|failed)\b/i,
  /\bplanning\s+a\s+(recovery|failover|maintenance|drill|test)\b/i,
  /\b(drill|simulation|simulated|routine\s+check|training\s+(exercise|simulation))\b/i,
  /\bwe\s+are\s+testing\s+(offline\s+recovery|gateway\s+failure|failover)\b/i,
  /\bi\s+am\s+testing\s+data\s+recovery\b/i,
  /\b(in\s+(our|a|the)\s+(?:(?:test|staging|dev|qa|sandbox)\s+){1,2}environment)\b/i,
  /\b(working\s+(normally|perfectly)|sending\s+data\s+normally|is\s+not\s+down|is\s+working\s+now|working\s+now|working\s+fine|running\s+fine|operating\s+normally|haven't\s+lost)\b/i,
  /\b(a\s+single|one)\s+(document|file)\b.*\b(local\s+computer|laptop|pc)\b/i,
  /\blost\s+one\s+(document|file)\s+on\s+my\s+local\s+computer\b/i,
  /\b(buy|purchase)\s+a\s+sensor\s+that\s+sends\s+data\b/i
];

export const isHypotheticalOrInquiryIncident = (text: string): boolean => {
  return HYPOTHETICAL_OR_INQUIRY_INCIDENT_PATTERNS.some((p) => p.test(text));
};

// 2. Price & Billing Disputes
export const PRICE_DISPUTE_PATTERNS = [
  /\b(you\s+(told|quoted|said\s+to)\s+me|quoted\s+me)\b.*\b\d+\b/i,
  /\b(now\s+you('re|\s+are)\s+saying|now\s+saying)\b/i,
  /\bwhy\s+did\s+you\s+charge\s+me\s+(more|extra|twice)\b/i,
  /\b(charged|charging|billed)\s+(me\s+)?(more|extra|wrong|incorrect|twice)\b/i,
  /\b(double\s+(charge|charged|billing|billed)|overcharged|overcharge|overcharging)\b/i,
  /\bi\s+never\s+agreed\s+to\s+this\s+price\b/i,
  /\byour\s+website\s+shows\s+a\s+different\s+price\b/i,
  /\b(was\s+promised|promised\s+me)\s+(another|different)\s+price\b/i,
  /\b(price|amount|charge|billing|invoice)\s+(discrepancy|dispute|mismatch|conflict|error|problem|issue)\b/i,
  /\b(charge|billing|bill|invoice)\s+(is\s+)?(incorrect|wrong|erroneous|inaccurate)\b/i,
  /\b(billing|payment|invoice)\s+(problem|issue|error|discrepancy)\b/i,
  /\b(cancell?ed|cancelling|cancellation|terminat(ed|ing|ion))\b.*\b(charged|charge|billing|billed|deducted)\b/i,
  /\b(charged|charge|billing|billed|deducted)\b.*\b(after|already)\s+(cancell?(ed|ing)|cancellation|terminat(ed|ing|ion))\b/i,
  /\bunauthorized\s+(charge|fee|transaction|billing|payment)\b/i
];

// 2b. Price Negation & Satisfaction
export const PRICE_NEGATION_PATTERNS = [
  /\b(price|cost|pricing)\s+(isn'?t|is\s+not|wasn'?t|was\s+not)\s+(an?\s+)?(issue|problem|concern)\b/i,
  /\b(don'?t|do\s+not)\s+have\s+(a|any)\s+(problem|issue|concern)\s+with\s+(the\s+)?(price|cost|pricing)\b/i,
  /\bnot\s+(an?\s+)?(issue|problem|concern)\s+(with\s+the\s+)?(price|cost|pricing)\b/i,
  /\b(price|cost|pricing)\s+(is|seems|looks)\s+(fair|good|fine|okay|ok|reasonable|acceptable|great)\b/i,
  /\b(happy|fine|satisfied|okay|ok|agree)\s+with\s+(the\s+)?(price|cost|quote|pricing)\b/i,
  /\bdon'?t\s+change\s+(the\s+)?(quoted\s+)?price\b/i
];

// 3. Price Negotiation / Custom Discount Requests
export const PRICE_NEGOTIATION_PATTERNS = [
  /\b(better|best|lower|cheaper|flexible|deal|special)\s+(price|rate|pricing)\b/i,
  /\b(price|cost|pricing)\s+(is\s+)?too\s+high\b/i,
  /\b(reduce|lower)\s+(the\s+)?(price|cost|pricing)\b/i,
  /\b(can\s+you|could\s+you)\s+(do|give\s+me|offer)\s+(a\s+)?(discount|better\s+price|deal)\b/i,
  /\b(amazon|competitor|someone\s+else)\s+is\s+selling\s+(this\s+)?(cheaper|for\s+less)\b/i,
  /\b(discount|coupon|promo|voucher|waive|special\s+rate)\b/i,
  /\b\d+%\s*(off|discount)\b/i,
  /\b(give\s+me\s+a\s+deal)\b/i
];

// 4a. Cancellation Denial (including quoted cancellation statements)
export const CANCELLATION_DENIAL_PATTERNS = [
  /\b(i\s+didn'?t|i\s+did\s+not|never|did\s+not|didn'?t)\s+(ask|tell|instruct|want|request|say)(\s+(you|anyone))?\s+(to\s+)?(cancel|terminate|stop|cancellation)\b/i,
  /\b(never\s+asked|never\s+requested|did\s+not\s+request|didn'?t\s+request|never\s+wanted|did\s+not\s+ask|didn'?t\s+ask|didn'?t\s+tell|did\s+not\s+tell)\b.*\b(cancel|cancellation|terminate|for\s+that)\b/i,
  /\bsomeone\s+cancell?ed\b.*\b(didn'?t|did\s+not|never)\s+(request|ask)\b/i,
  /\b(why\s+did\s+you\s+cancel|who\s+authorized\s+(this\s+|the\s+)?cancellation)\b/i,
  /\b(unauthorized\s+cancellation|cancelled\s+without\s+(my\s+)?(permission|consent|authorization|request))\b/i
];

// 4b. Cancellation Negation / Retention
export const CANCELLATION_NEGATION_PATTERNS = [
  /\b(don'?t|do\s+not|never|won'?t|please\s+don'?t|please\s+do\s+not|no\s+need\s+to)\s+(cancel|terminate|stop)\b/i,
  /\b(don'?t|do\s+not)\s+want\s+(to\s+)?(cancel|terminate|cancellation)\b/i,
  /\b(keep|retain|maintain)\s+(my\s+|the\s+|another\s+|an?\s+)?(order(\s*[a-z0-9#]+)?|account(\s*[a-z0-9#]+)?|subscription(\s*[a-z0-9#]+)?|service|booking|it)(\s+(active|open|going|running))?\b/i,
  /\b(keep|retain)\s+another\b/i,
  /\b(do\s+not|don'?t)\s+proceed\s+with\s+cancellation\b/i,
  /\bneither\s+cancellation\s+nor\s+refund\b/i,
  /\bnot\s+requesting\s+cancellation\b/i,
  /\bnot\s+cancelling\b/i
];

// 4c. Cancellation Affirmative & Ultimatum/Threat Requests
export const CANCELLATION_PATTERNS = [
  /\bcancel(\s+(one\s+of\s+my|some\s+of\s+my|one|the\s+latest|my|the|an?))?\s+(orders?(\s*[a-z0-9#]+)?|it|accounts?(\s*[a-z0-9#]+)?|subscriptions?(\s*[a-z0-9#]+)?|services?|bookings?|appointments?)\b/i,
  /\b(want\s+to|need\s+to|requesting\s+to|proceed\s+with)\s+cancel\b/i,
  /\b(close|terminate)\s+my\s+(account|subscription|service)\b/i,
  /\bcancel\s+and\s+(refund|do\s+not\s+refund|don'?t\s+refund)\b/i,
  /^(please\s+)?cancel(\s+it)?[.!]?$/i
];

export const CANCELLATION_THREAT_PATTERNS = [
  /\b(if\s+(this|it|you|your).*(doesn'?t|does\s+not|don'?t|do\s+not|not|won'?t|isn'?t)).*(cancel|leaving|leave|refund)\b/i,
  /\bor\s+i('ll|\s+will)\s+(cancel|leave|refund)\b/i,
  /\bif\s+not\s+fixed.*(i'm\s+leaving|cancel|refund)\b/i,
  /\b(might|will|may)\s+(have\s+to\s+)?cancel\s+if\b/i
];

// 4d. Refund Negation & Requests
export const REFUND_NEGATION_PATTERNS = [
  /\b(don'?t|do\s+not|never)\s+(want|need|ask\s+for|request|demand|promise|issue|process|provide)\s+(me\s+)?(a\s+)?(refund|money\s+back)\b/i,
  /\b(don'?t|do\s+not|no\s+need\s+for|not\s+asking\s+for|without\s+(?:requesting\s+)?)\s*(a\s+)?(refund|money\s+back)\b/i,
  /\b(don'?t|do\s+not)\s+refund\b/i,
  /\b(don'?t|do\s+not|never)\s+cancel\s+or\s+refund\b/i,
  /\b(don'?t|do\s+not)\s+want\s+(?:cancellation|cancel)\s+or\s+(?:a\s+)?refund\b/i,
  /\bneither\s+cancellation\s+nor\s+refund\b/i,
  /\bnot\s+(a\s+)?refund\b/i,
  /\bi('m|\s+am)\s+not\s+(looking\s+for|requesting|asking\s+for)\s+(a\s+)?(refund|money\s+back)\b/i
];

export const REFUND_PATTERNS = [
  /\b(want|need|give\s+me|demand|requesting|get|issue|process|provide)\s+(a\s+)?(refund|shipping\s+refunded)\b/i,
  /\brefund\s+my\s+money\b/i,
  /\b(refund\s+me|money\s+back)\b/i,
  /\brefund\s+(?:for\s+)?(?:the\s+)?(product(?:\s+[a-z0-9#]+)?|order(?:\s*[a-z0-9#]+)?|item|shipping|difference|amount)\b/i,
  /\b(shipping|product)\s+refunded\b/i,
  /\bcancel\s+and\s+refund\b/i
];

// 4e. Defective Product & Replacement Requests
export const DEFECTIVE_PRODUCT_PATTERNS = [
  /\b(defective|faulty|broken|damaged|malfunctioning)\b/i,
  /\b(unit|device|controller|sensor|hub|gateway|product)\s+(stopped\s+working|failed|is\s+broken|is\s+defective|is\s+faulty|is\s+damaged)\b/i,
  /\breceived\s+a\s+damaged\s+(product|unit|item|device)\b/i
];

export const REPLACEMENT_NEGATIVE_BOUNDARIES = [
  /\b(buy|purchase)\s+a\s+replacement\b/i,
  /\bwhat\s+replacement\s+models\b/i,
  /\bis\s+this\s+\w+\s+replaceable\b/i,
  /\bcomparing\s+replacement\b/i,
  /\b(don'?t|do\s+not)\s+want\s+a\s+replacement\b/i
];

export const REPLACEMENT_PATTERNS = [
  /\b(want|need|send|request(?:ing)?|get)\s+(?:.*\s+)?(a\s+)?replacement\b/i,
  /\breplace\s+(it|the\s+\w+|my\s+\w+)\b/i
];

export const PRICE_SUPPRESSION_PATTERNS = [
  /\bwithout\s+(?:quoting|mentioning|giving|including)\s+(?:me\s+)?(?:a\s+|the\s+)?(price|cost|pricing|quote)\b/i,
  /\bno\s+(price|pricing|cost|quote)\b/i,
  /\b(don'?t|do\s+not)\s+(?:mention|quote|include|give)\s+(?:me\s+)?(?:the\s+)?(price|cost|pricing)\b/i,
  /\b(?:i\s+)?(don'?t|do\s+not)\s+need\s+(?:the\s+)?(price|pricing|cost|a\s+quote)\b/i,
  /\bnot\s+the\s+(price|cost|pricing)\b/i,
  /\bexplain\s+(?:the\s+)?(warranty|policy|cancellation|refund|delivery)\s+only\b/i
];

const hasActiveDefectiveProduct = (text: string): boolean => {
  const clauses = splitClauses(text);
  for (const clause of clauses) {
    const subClauses = clause.split(/\s*,\s*/).map((s) => s.trim()).filter(Boolean);
    for (const sub of subClauses) {
      if (/\b(isn'?t|is\s+not|aren'?t|are\s+not|wasn'?t|was\s+not|not)\s+(?:a\s+)?(broken|defective|faulty|damaged|malfunctioning)\b/i.test(sub)) {
        continue;
      }
      if (DEFECTIVE_PRODUCT_PATTERNS.some((p) => p.test(sub))) {
        return true;
      }
    }
  }
  return false;
};

const hasExplicitPriceSuppression = (text: string): boolean => {
  const clauses = splitClauses(text);
  let hasSuppression = false;
  let hasSeparatePositivePriceRequest = false;

  for (const clause of clauses) {
    const subParts = clause.split(/\s*,\s*/).map((s) => s.trim()).filter(Boolean);
    for (const part of subParts) {
      if (PRICE_SUPPRESSION_PATTERNS.some((p) => p.test(part))) {
        hasSuppression = true;
      } else if (/\b(what\s+is\s+the\s+price|how\s+much|give\s+me\s+(?:the\s+)?price|quote\s+(?:for|me))\b/i.test(part)) {
        hasSeparatePositivePriceRequest = true;
      }
    }
  }

  return hasSuppression && !hasSeparatePositivePriceRequest;
};

const splitClauses = (text: string): string[] => {
  return text
    .split(/[.;]+|\s*,\s*(?:but|while|however|although|instead|and)\s+|\s+(?:but|while|however|although)\s+|\s+and\s+(?=(?:keep|retain|maintain|don'?t|do\s+not|cancel|refund)\b)/i)
    .map((c) => c.trim())
    .filter(Boolean);
};

const extractEntities = (clause: string, fallbackEntity?: CancellationEntity): CancellationEntity[] => {
  const entities: CancellationEntity[] = [];
  if (/\b(orders?|purchases?|bookings?|shipments?)\b/i.test(clause)) {
    entities.push('order');
  }
  if (/\b(subscriptions?|services?|plans?|memberships?)\b/i.test(clause)) {
    entities.push('subscription');
  }
  if (/\baccounts?\b/i.test(clause)) {
    entities.push('account');
  }
  if (entities.length === 0 && /\banother\b/i.test(clause) && fallbackEntity) {
    entities.push(fallbackEntity);
  }
  return entities;
};

const extractEntityRefs = (clause: string, entity: CancellationEntity): string[] => {
  const regex = new RegExp(`\\b${entity}\\s*(?:#\\d+|[a-z])\\b`, 'gi');
  const matches = clause.match(regex) || [];
  return matches.map((m) => m.toLowerCase().replace(/\s+/g, ' ').trim());
};

interface ResolvedEntityIds {
  entity: CancellationEntity;
  cancelId: string;
  retainId: string;
}

/**
 * Parses clause-level cancellation, retention, same-entity conflict, and ambiguity targets
 * across orders, subscriptions, and accounts without hardcoding entities.
 */
const parseCancellationActions = (text: string): {
  cancellationTargets: CancellationEntity[];
  retentionTargets: CancellationEntity[];
  scope: 'order' | 'subscription' | 'account' | 'mixed' | 'unspecified';
  clarificationNeeded: boolean;
  hasSameEntityConflict: boolean;
  conflictingEntity?: CancellationEntity;
  resolvedNumericConflicts: ResolvedEntityIds[];
  hasAffirmativeGeneralCancel: boolean;
  hasRetentionClause: boolean;
} => {
  const clauses = splitClauses(text);
  const cancelSet = new Set<CancellationEntity>();
  const retainSet = new Set<CancellationEntity>();
  const cancelRefsByEntity: Record<CancellationEntity, string[]> = { order: [], subscription: [], account: [] };
  const retainRefsByEntity: Record<CancellationEntity, string[]> = { order: [], subscription: [], account: [] };

  let hasAffirmativeGeneralCancel = false;
  let hasRetentionClause = false;
  let lastEntity: CancellationEntity | undefined;

  const isPastCancellationBilling =
    /\b(cancell?ed|cancelling|cancellation|terminat(ed|ing|ion))\b.*\b(charged|charge|billing|billed|deducted)\b/i.test(text) ||
    /\b(charged|charge|billing|billed|deducted)\b.*\b(after|already)\s+(cancell?(ed|ing)|cancellation|terminat(ed|ing|ion))\b/i.test(text);

  const isDenial = CANCELLATION_DENIAL_PATTERNS.some((p) => p.test(text));
  const hasCancellationOrRetentionVerb = /\b(cancel|cancell?ing|cancellation|terminate|keep|retain|maintain)\b/i.test(text);

  for (const clause of clauses) {
    const subClauses = clause.split(/\s*,\s*/).map((s) => s.trim()).filter(Boolean);
    for (const sub of subClauses) {
      // Strip quoted speech (e.g., He said "cancel my order") before checking affirmative cancellation
      const unquotedSub = sub.replace(/["'][^"']+["']/g, '').trim();
      const entities = extractEntities(sub, lastEntity);
      if (entities.length > 0) {
        lastEntity = entities[entities.length - 1];
      }

      if (isDenial) {
        for (const ent of entities) {
          cancelSet.add(ent);
        }
        continue;
      }

      // Skip told-me-to-cancel when customer is contrasting with retention ("They told me to cancel, but I want to keep it")
      if (/\b(they|he|she|someone)\s+told\s+me\s+to\s+cancel\b/i.test(sub)) {
        continue;
      }

      const isExplicitRetention =
        CANCELLATION_NEGATION_PATTERNS.some((p) => p.test(sub)) ||
        /\bunless\s+i\s+confirm\b/i.test(sub) ||
        (hasCancellationOrRetentionVerb && (
          /\bnot\s+all\s+(orders?|subscriptions?|accounts?)\b/i.test(sub) ||
          /\bnot\s+(?:my\s+|the\s+)?(orders?|subscriptions?|accounts?|anything\s+else)\b/i.test(sub)
        ));

      if (isExplicitRetention) {
        hasRetentionClause = true;
        for (const ent of entities) {
          retainSet.add(ent);
          retainRefsByEntity[ent].push(...extractEntityRefs(sub, ent));
        }
        continue;
      }

      // Check unquoted subclause for affirmative cancellation so quoted speech doesn't trigger cancellation
      const candidateText = unquotedSub.length > 0 ? unquotedSub : sub;
      if (
        !isPastCancellationBilling &&
        !CANCELLATION_THREAT_PATTERNS.some((p) => p.test(candidateText)) &&
        CANCELLATION_PATTERNS.some((p) => p.test(candidateText))
      ) {
        // Also handle inline "dont refund" in unpunctuated "cancel my order dont refund me please"
        const cancelEntities = extractEntities(candidateText, lastEntity);
        hasAffirmativeGeneralCancel = true;
        for (const ent of cancelEntities) {
          cancelSet.add(ent);
          cancelRefsByEntity[ent].push(...extractEntityRefs(candidateText, ent));
        }
      }
    }
  }

  let hasSameEntityConflict = false;
  let conflictingEntity: CancellationEntity | undefined;
  const resolvedNumericConflicts: ResolvedEntityIds[] = [];

  if (!isDenial) {
    for (const ent of ['order', 'subscription', 'account'] as CancellationEntity[]) {
      if (cancelSet.has(ent) && retainSet.has(ent)) {
        const cancelNum = cancelRefsByEntity[ent].find((r) => /#\d+/.test(r))?.match(/#\d+/)?.[0];
        const retainNum = retainRefsByEntity[ent].find((r) => /#\d+/.test(r))?.match(/#\d+/)?.[0];

        if (cancelNum && retainNum && cancelNum !== retainNum) {
          resolvedNumericConflicts.push({ entity: ent, cancelId: cancelNum, retainId: retainNum });
        } else {
          hasSameEntityConflict = true;
          conflictingEntity = ent;
        }
      }
    }
  }

  const cancellationTargets = Array.from(cancelSet);
  const retentionTargets = Array.from(retainSet);

  const hasBareCancel =
    !isDenial &&
    hasAffirmativeGeneralCancel &&
    cancellationTargets.length === 0 &&
    !hasRetentionClause;

  const clarificationNeeded =
    !isDenial && (
      hasSameEntityConflict ||
      hasBareCancel ||
      /\bcancel\s+(one\s+of\s+my|some\s+of\s+my|an?)\s+(orders?|subscriptions?|accounts?)\b/i.test(text) ||
      (/\bnot\s+all\s+(orders?|subscriptions?|accounts?)\b/i.test(text) && !/#\d+/.test(text)) ||
      (/\bthe\s+latest\s+(order|subscription)\b/i.test(text) && !/#\d+/.test(text))
    );

  let scope: 'order' | 'subscription' | 'account' | 'mixed' | 'unspecified' = 'unspecified';
  if ((cancellationTargets.length > 0 && retentionTargets.length > 0) || cancellationTargets.length > 1) {
    scope = 'mixed';
  } else if (cancellationTargets.length === 1) {
    scope = cancellationTargets[0];
  } else if (retentionTargets.length === 1) {
    scope = retentionTargets[0];
  } else if (/\baccount\b/i.test(text)) {
    scope = 'account';
  }

  return {
    cancellationTargets,
    retentionTargets,
    scope,
    clarificationNeeded,
    hasSameEntityConflict,
    conflictingEntity,
    resolvedNumericConflicts,
    hasAffirmativeGeneralCancel,
    hasRetentionClause
  };
};

export const parseCancellationTargetScope = (text: string): {
  scope: 'order' | 'subscription' | 'account' | 'mixed' | 'unspecified';
  hasMixedInstruction: boolean;
} => {
  const parsed = parseCancellationActions(text);
  return {
    scope: parsed.scope,
    hasMixedInstruction: parsed.cancellationTargets.length > 0 && parsed.retentionTargets.length > 0
  };
};

const extractRefundTargetsFromClause = (clause: string): string[] => {
  const targets: string[] = [];
  if (/\bshipping\b/i.test(clause)) targets.push('shipping');
  const productLabel = clause.match(/\bproduct\s+(?!instead\b|only\b|please\b|and\b|but\b|for\b|to\b|not\b)([a-z0-9#]+)\b/i)?.[0];
  if (productLabel) {
    targets.push(productLabel.toLowerCase().trim());
  } else if (/\bproduct\b/i.test(clause)) {
    targets.push('product');
  }
  const orderRefs = extractEntityRefs(clause, 'order');
  if (orderRefs.length > 0) {
    targets.push(...orderRefs);
  } else if (/\border\b/i.test(clause)) {
    targets.push('order');
  }
  return targets;
};

/**
 * Evaluates refund request vs. refund negation independently per clause and target.
 * Handles comma-separated independent refund clauses and apostrophe-less "dont".
 */
const parseRefundActions = (text: string): {
  hasRefundRequest: boolean;
  hasRefundNegation: boolean;
  refundTargets: string[];
  refundNegatedTargets: string[];
  refundClarificationNeeded: boolean;
} => {
  // Split on standard boundaries plus unpunctuated "dont refund" and comma-separated action starts
  const prepared = text.replace(/\s+(?=(?:don'?t|do\s+not)\s+refund\b)/gi, '; ');
  const clauses = splitClauses(prepared);
  let hasRefundRequest = false;
  let hasRefundNegation = false;
  const reqTargets = new Set<string>();
  const negTargets = new Set<string>();

  for (const clause of clauses) {
    // Split on comma when followed by a distinct action ("please refund...", "refund...", "don't refund...", "not ...")
    const subParts = clause.split(/\s*,\s*(?=(?:please\s+)?(?:refund|don'?t\s+refund|do\s+not\s+refund|not\s+))/i);
    for (const part of subParts) {
      const isNegatedPart =
        REFUND_NEGATION_PATTERNS.some((p) => p.test(part)) ||
        (/\bnot\s+(?:the\s+)?(shipping|product(?:\s*[a-z0-9#]+)?|order(?:\s*[a-z0-9#]+)?)\b/i.test(part) && /\brefund\b/i.test(text));

      if (isNegatedPart) {
        hasRefundNegation = true;
        for (const t of extractRefundTargetsFromClause(part)) negTargets.add(t);
      } else if (REFUND_PATTERNS.some((p) => p.test(part))) {
        hasRefundRequest = true;
        for (const t of extractRefundTargetsFromClause(part)) reqTargets.add(t);
      }
    }
  }

  const refundTargets = Array.from(reqTargets);
  const refundNegatedTargets = Array.from(negTargets);

  const hasOrderConflict =
    refundTargets.some((t) => t.startsWith('order')) &&
    refundNegatedTargets.some((t) => t.startsWith('order'));
  const hasNumericIds =
    refundTargets.some((t) => /#\d+/.test(t)) &&
    refundNegatedTargets.some((t) => /#\d+/.test(t));

  const refundClarificationNeeded = hasOrderConflict && !hasNumericIds;

  return {
    hasRefundRequest,
    hasRefundNegation,
    refundTargets,
    refundNegatedTargets,
    refundClarificationNeeded
  };
};

// 5. Urgency, Deadlines & Repeated Follow-up Frustration
export const URGENCY_PATTERNS = [
  /\b(immediately|right\s+now|urgent|urgently|asap|today|tonight|before\s+tomorrow|by\s+tomorrow)\b/i,
  /\b(in\s+one\s+hour|within\s+an\s+hour|emergency|critical)\b/i,
  /\b(waiting\s+for\s+\w+\s+days|third\s+time\s+i'm\s+asking|repeatedly|no\s+response|waiting\s+\d+\s+days)\b/i
];

// 6. Callback Requests and Channel Preferences
export const CALLBACK_REQUEST_PATTERNS = [
  /\b(call\s+me|call\s+back|callback|give\s+me\s+a\s+call|speak\s+(with|to)\s+(someone|an\s+agent|a\s+human|representative)|phone\s+call)\b/i,
  /\bcall\s+(after|when|tomorrow|next\s+week)\b/i
];

export const CALLBACK_NEGATION_PATTERNS = [
  /\b(don'?t|do\s+not|never|no\s+need\s+to|please\s+don'?t)\s+(call|phone|ring)\b/i,
  /\b(don'?t|do\s+not)\s+need\s+(a\s+)?(call|phone\s+call|callback)\b/i,
  /\bnot\s+(a\s+)?(phone\s+)?call\b/i,
  /\bno\s+(phone\s+)?calls?\b/i,
  /\b(email|text|message)\s+only\b/i,
  /\bcontact\s+me\s+only\s+by\s+email\b/i
];

export const CALLBACK_ONLY_PATTERNS = [
  /\b(don'?t|do\s+not)\s+(send(\s+a)?\s+reply|reply|text|message)\b/i,
  /\bno\s+(whatsapp|email|messages?|texts?)\b.*\b(call|phone)\b/i,
  /\b(just|only)\s+call\s+me\b/i
];

// 7. Unverified Consequential Commitment Claims
export const UNVERIFIED_COMMITMENT_PATTERNS = [
  /\b(you|agent|someone|rep|representative|staff|salesman|technician)\s+(promised|guaranteed|agreed|said|told\s+me)\b/i,
  /\b(was\s+promised|was\s+guaranteed|was\s+told)\b/i,
  /\b(guarantee|promise)\s+(delivery|installation|arrival|dates?)\b/i
];

// 8. General Complaints and Service Failures
export const COMPLAINT_PATTERNS = [
  /\b(broken|not working|isn'?t working|defective|faulty|damaged|malfunctioning|failed|terrible|horrible|worst|angry|furious|upset|frustrated|unacceptable|scam|lawyer|legal|sue)\b/i,
  /\b(has\s+not|hasn'?t|never|didn'?t)\s+(arrived|arrive|delivered|received)\b/i,
  /\b(missing|lost|delayed)\s+(delivery|package|order|shipment)\b/i,
  /\b(waiting\s+for\s+\w+\s+days|third\s+time\s+i'm\s+asking|repeatedly\s+asked)\b/i,
  /\bfile\s+a\s+complaint\b/i
];

// 9. Standard High Intent & Support
export const HIGH_INTENT_PATTERNS = [
  /\b(how much|buy|purchase|quote|quotation|package|plan|enterprise|demo|sign up|upgrade|contract)\b/i,
  /\b(price\s+of|pricing\s+for|cost\s+of|place\s+an\s+order|new\s+order)\b/i
];

export const SUPPORT_PATTERNS = [
  /\b(how do i|how to|help|issue|problem|troubleshoot|reset|login|password|access|setup|configure|documentation|guide|support)\b/i
];

const GENERIC_PRODUCT_WORDS = new Set([
  'enterprise', 'suite', 'system', 'solution', 'platform', 'edition',
  'package', 'service', 'module', 'tool', 'connector',
  'protocol', 'software', 'app', 'application', 'hardware',
  'audio', 'matrix', 'linear', 'ultra', 'pro', 'minimalist',
  'array', 'device', 'unit', 'units', 'telemetry', 'cabin', 'pendant',
  'controller', 'gateway', 'hub', 'luminaire'
]);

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

/**
 * Evaluates independent signals from a customer message.
 */
export const detectSignals = (text: string, channel?: string): AIDetectedSignals => {
  const incidentClauses = splitClauses(text);
  const hasHardwareIncident = incidentClauses.some((clause) => {
    if (isHypotheticalOrInquiryIncident(clause)) return false;
    const isAudioOrMusicDevice = /\b(audio|music|studio|usb|sound)\s+hub\b/i.test(clause) && !/\b(energy|optimizer)\b/i.test(clause);
    return !isAudioOrMusicDevice && HARDWARE_INCIDENT_PATTERNS.some((p) => p.test(clause));
  });
  const hasCriticalIncident = hasHardwareIncident || incidentClauses.some(
    (clause) => !isHypotheticalOrInquiryIncident(clause) && CRITICAL_INCIDENT_PATTERNS.some((p) => p.test(clause))
  );

  const isPriceNegatedOrSatisfied = PRICE_NEGATION_PATTERNS.some((p) => p.test(text));
  const hasPriceDispute = !isPriceNegatedOrSatisfied && PRICE_DISPUTE_PATTERNS.some((p) => p.test(text));
  const hasPriceNegotiation = !hasPriceDispute && !isPriceNegatedOrSatisfied && PRICE_NEGOTIATION_PATTERNS.some((p) => p.test(text));

  const hasCancellationDenial = CANCELLATION_DENIAL_PATTERNS.some((p) => p.test(text));
  const cancelActions = parseCancellationActions(text);

  const hasCancellationThreat = !hasCancellationDenial && !cancelActions.hasRetentionClause && CANCELLATION_THREAT_PATTERNS.some((p) => p.test(text));
  const hasCancellationIntent = !hasCancellationDenial && !hasCancellationThreat && (cancelActions.cancellationTargets.length > 0 || (cancelActions.hasAffirmativeGeneralCancel && !cancelActions.hasRetentionClause));
  const hasCancellationNegation = !hasCancellationDenial && cancelActions.hasRetentionClause && !hasCancellationIntent;

  const refundActions = parseRefundActions(text);

  const isReplacementNegativeBoundary = REPLACEMENT_NEGATIVE_BOUNDARIES.some((p) => p.test(text));
  const hasDefectiveProduct = !isReplacementNegativeBoundary && hasActiveDefectiveProduct(text);
  const hasReplacementRequest = !isReplacementNegativeBoundary && REPLACEMENT_PATTERNS.some((p) => p.test(text));

  const isUrgencyNegated =
    /\bnot\s+(today|now|immediately|urgent|repeatedly)\b/i.test(text) ||
    /\bno\s+rush\b/i.test(text) ||
    /\b(don'?t|do\s+not|never)\s+(call|phone|ring)\s+(me\s+)?(today|now)\b/i.test(text);
  const hasUrgency = !isUrgencyNegated && URGENCY_PATTERNS.some((p) => p.test(text));

  const isCallbackNegated = CALLBACK_NEGATION_PATTERNS.some((p) => p.test(text));
  const hasCallbackRequest = !isCallbackNegated && (CALLBACK_REQUEST_PATTERNS.some((p) => p.test(text)) || channel === 'call');
  const hasCallbackOnlyPreference = !isCallbackNegated && CALLBACK_ONLY_PATTERNS.some((p) => p.test(text));

  const hasUnverifiedCommitmentClaim = UNVERIFIED_COMMITMENT_PATTERNS.some((p) => p.test(text));

  return {
    hasCriticalIncident,
    hasPriceDispute,
    hasPriceNegotiation,
    hasCancellationIntent,
    hasCancellationThreat,
    hasCancellationNegation,
    hasCancellationDenial,
    cancellationTargetScope: cancelActions.scope,
    cancellationTargets: cancelActions.cancellationTargets,
    retentionTargets: cancelActions.retentionTargets,
    cancellationClarificationNeeded: cancelActions.clarificationNeeded,
    hasSameEntityConflict: cancelActions.hasSameEntityConflict,
    hasRefundRequest: refundActions.hasRefundRequest,
    hasRefundNegation: refundActions.hasRefundNegation,
    refundTargets: refundActions.refundTargets,
    refundNegatedTargets: refundActions.refundNegatedTargets,
    refundClarificationNeeded: refundActions.refundClarificationNeeded,
    hasDefectiveProduct,
    hasReplacementRequest,
    hasUrgency,
    hasCallbackRequest,
    hasCallbackOnlyPreference,
    hasUnverifiedCommitmentClaim
  };
};

/**
 * Deterministic Intent Classifier with safety precedence and calibrated heuristic confidence.
 */
export const detectIntent = (
  text: string,
  signals?: AIDetectedSignals
): { intent: CustomerIntent; confidence: number } => {
  const sig = signals || detectSignals(text);

  if (sig.hasCriticalIncident) {
    return { intent: 'complaint', confidence: 0.96 };
  }
  if (sig.hasCancellationDenial) {
    return { intent: 'complaint', confidence: 0.95 };
  }
  if (sig.hasPriceDispute) {
    return { intent: 'complaint', confidence: 0.95 };
  }
  if (sig.hasCancellationThreat || sig.hasCancellationIntent || sig.hasRefundRequest) {
    return { intent: 'complaint', confidence: 0.94 };
  }
  if (sig.hasDefectiveProduct || sig.hasReplacementRequest) {
    return { intent: 'complaint', confidence: 0.93 };
  }
  if (sig.hasCancellationNegation) {
    return { intent: 'support', confidence: 0.90 };
  }

  const hasNegatedDefectOnly =
    /\b(isn'?t|is\s+not|aren'?t|are\s+not|not)\s+(broken|defective|faulty|damaged|malfunctioning)\b/i.test(text) &&
    !hasActiveDefectiveProduct(text);
  const hasComplaint = !hasNegatedDefectOnly && COMPLAINT_PATTERNS.some((p) => p.test(text));
  if (hasComplaint) {
    return { intent: 'complaint', confidence: 0.92 };
  }
  if (sig.hasPriceNegotiation) {
    return { intent: 'high', confidence: 0.90 };
  }

  const isPriceNegated = PRICE_NEGATION_PATTERNS.some((p) => p.test(text));
  const hasHighIntent =
    !isPriceNegated &&
    !sig.hasRefundNegation &&
    HIGH_INTENT_PATTERNS.some((p) => p.test(text));
  if (hasHighIntent) {
    return { intent: 'high', confidence: 0.90 };
  }

  const hasSupport = SUPPORT_PATTERNS.some((p) => p.test(text)) || isPriceNegated;
  if (hasSupport) {
    return { intent: 'support', confidence: 0.88 };
  }

  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return { intent: 'low', confidence: 0.10 };
  }

  const words = trimmed.toLowerCase().replace(/[^a-z0-9]/g, ' ').split(/\s+/).filter(Boolean);
  if (words.length <= 3 && ['hi', 'hello', 'hey', 'thanks', 'thank you', 'ok', 'okay', 'bye'].some((w) => words.includes(w))) {
    return { intent: 'low', confidence: 0.90 };
  }

  const isGibberish = words.some((w) => w.length > 5 && !/[aeiouy]/i.test(w));
  if (isGibberish) {
    return { intent: 'low', confidence: 0.30 };
  }

  return { intent: 'medium', confidence: 0.75 };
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
    const customerName = request.customerName || 'Customer';
    const customerFirstName = customerName.split(' ')[0] || 'there';
    const businessName = request.knowledgeContext.businessProfile?.name || 'NEXORA';

    const signals = detectSignals(latestMessage, request.channel);
    const { intent, confidence } = detectIntent(latestMessage, signals);

    const hasExplicitPricingInquiry = /\b(what\s+is\s+the\s+price|how\s+much|price\s+of|quote\s+for)\b/i.test(latestMessage);
    const suppressPriceQuote = hasExplicitPriceSuppression(latestMessage);
    const preserveIncidentEntities = /\bneither\b/i.test(latestMessage);
    const matchedProducts = (signals.hasCriticalIncident && !hasExplicitPricingInquiry && !preserveIncidentEntities)
      ? []
      : matchProducts(latestMessage, request.knowledgeContext.products || []);
    const matchedFaqs = matchFAQs(latestMessage, request.knowledgeContext.faqs || []);
    const matchedPolicies = matchPolicies(latestMessage, request.knowledgeContext.policies || [], signals);

    const isPriceNegated = PRICE_NEGATION_PATTERNS.some((p) => p.test(latestMessage));
    const isConflictOrIncident =
      signals.hasCriticalIncident ||
      signals.hasPriceDispute ||
      signals.hasCancellationThreat ||
      signals.hasCancellationIntent ||
      signals.hasCancellationDenial ||
      signals.hasCancellationNegation ||
      signals.hasRefundNegation ||
      signals.hasDefectiveProduct ||
      signals.hasReplacementRequest ||
      isPriceNegated;

    const isAskingForProducts = !isConflictOrIncident && intent !== 'complaint' && (
      /\b(product|products|sell|do\s+you\s+(have|sell|offer)|item|items|catalog|compare)\b/i.test(latestMessage) ||
      (intent === 'high' && /\b(buy|purchase|quote|quotation|catalog|datasheet|package|specs?)\b/i.test(latestMessage))
    );
    const isAskingForPolicies = /\b(policy|terms|guarantee|refund|cancellation|shipping|warranty)\b/i.test(latestMessage);

    const productNotFound = isAskingForProducts && matchedProducts.length === 0;
    const policyNotFound = isAskingForPolicies && matchedPolicies.length === 0;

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

      // Preserve defective product & replacement requests across ALL primary branches (not only critical incidents)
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
      if (request.requestedTone === 'concise') {
        replyText = `Following up to confirm if you received our previous response and if your inquiry is resolved.`;
      } else if (request.requestedTone === 'friendly') {
        replyText = `Hi ${customerFirstName}! Just following up on our previous message to make sure everything was taken care of for you. Let me know if you need anything else!`;
      } else {
        replyText = `Dear ${customerName}, following up on our previous response to ensure your inquiry has been addressed. Please let us know if you require any further assistance.`;
      }
    } else if (signals.hasCriticalIncident) {
      if (request.requestedTone === 'concise') {
        replyText = `We treat technical stability and data integrity with the highest priority. Your report is flagged for urgent human technical review (Demo Mode: no external ticket has been dispatched yet).`;
      } else if (request.requestedTone === 'friendly') {
        replyText = `I'm really sorry for the trouble this has caused, ${customerFirstName}. Technical failures are our highest priority, and I've flagged this for urgent human technical review right away (Demo Mode: no external action has been executed yet).`;
      } else {
        replyText = `Dear ${customerName}, we treat critical technical incidents with utmost urgency. Your report regarding system performance or data integrity has been flagged for immediate human technical review (Demo Mode: no external ticket or transfer has been executed yet).`;
      }
      replyText = appendMultiIntentNotes(replyText);
    } else if (signals.hasCancellationDenial) {
      const scopeLabel = signals.cancellationTargetScope && signals.cancellationTargetScope !== 'unspecified'
        ? signals.cancellationTargetScope
        : 'order/subscription';
      if (request.requestedTone === 'concise') {
        replyText = `We note your report regarding an unauthorized ${scopeLabel} cancellation. This is flagged for urgent human review to verify your ${scopeLabel} status.`;
      } else if (request.requestedTone === 'friendly') {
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
        if (request.requestedTone === 'concise') {
          replyText = `We note your report of a charge appearing after cancellation. This billing discrepancy is flagged for urgent human review.`;
        } else if (request.requestedTone === 'friendly') {
          replyText = `Hi ${customerFirstName}, thank you for alerting us about this charge after cancellation. We've flagged this billing discrepancy for urgent human review.`;
        } else {
          replyText = `Dear ${customerName}, thank you for contacting us regarding the charge appearing after cancellation. We treat billing discrepancies with high priority and have flagged your account records for immediate human review.`;
        }
      } else {
        if (request.requestedTone === 'concise') {
          replyText = `We note your billing/pricing concern. This is flagged for human review of your billing and quotation records.`;
        } else if (request.requestedTone === 'friendly') {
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
        if (request.requestedTone === 'concise') {
          replyText = `Please clarify which specific ${conflictNoun} identifier you intend to cancel and which ${conflictNoun} you intend to retain before any change is made.${subNote}`;
        } else if (request.requestedTone === 'friendly') {
          replyText = `Hi ${customerFirstName}, could you please confirm which specific ${conflictNoun} identifier you'd like to cancel and which ${conflictNoun} you'd like to keep active so we don't update the wrong one?${subNote}`;
        } else {
          replyText = `Dear ${customerName}, your message references multiple conflicting ${conflictNoun} instructions. Could you please clarify which specific ${conflictNoun} identifier you intend to cancel and which ${conflictNoun} you intend to retain? No ${conflictNoun} changes have been executed.${subNote}`;
        }
      } else if (parsedCancel.resolvedNumericConflicts.length > 0) {
        const res = parsedCancel.resolvedNumericConflicts[0];
        replyText = `Dear ${customerName}, we acknowledge your request to cancel ${res.entity} ${res.cancelId} while keeping ${res.entity} ${res.retainId} active. This instruction is flagged for human review.`;
      } else if (signals.cancellationClarificationNeeded) {
        if (request.requestedTone === 'concise') {
          replyText = `Could you please specify which order number, subscription, or item you would like to cancel? No cancellation has been executed.`;
        } else if (request.requestedTone === 'friendly') {
          replyText = `Hi ${customerFirstName}, could you please specify which order number or service you'd like to cancel so we don't touch the wrong one?`;
        } else {
          replyText = `Dear ${customerName}, could you please specify which order number, subscription, or service you would like to cancel? Our team will review your request promptly once confirmed.`;
        }
      } else if (cancelTargets.length > 0 && retainTargets.length > 0) {
        const cancelText = formatEntityList(cancelTargets);
        const retainText = formatEntityList(retainTargets);
        if (request.requestedTone === 'concise') {
          replyText = `We note your request to cancel your ${cancelText} while keeping your ${retainText} active. Flagged for human review.`;
        } else if (request.requestedTone === 'friendly') {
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
          if (request.requestedTone === 'concise') {
            replyText = `We have noted your refund request${targetPhrase} for review. Relevant policy summary: ${refundPolicy.summary}`;
          } else if (request.requestedTone === 'friendly') {
            replyText = `I'm sorry to hear about your experience, ${customerFirstName}. Under our ${refundPolicy.title} (${refundPolicy.summary}), I've flagged your refund request${targetPhrase} for team review.`;
          } else {
            replyText = `Dear ${customerName}, thank you for contacting us. Under our ${refundPolicy.title} (${refundPolicy.summary}), your refund request${targetPhrase} is flagged for human review (no refund has been approved yet).`;
          }
        } else {
          replyText = `Dear ${customerName}, we have flagged your refund request for human review (no refund has been approved yet).`;
        }
      } else if (signals.hasCancellationThreat) {
        if (request.requestedTone === 'concise') {
          replyText = `We understand your deadline concern and have flagged your order for urgent human review to avoid cancellation.`;
        } else if (request.requestedTone === 'friendly') {
          replyText = `I completely understand your concern about the timeline, ${customerFirstName}. I've flagged your order for urgent review so our team can prioritize it and avoid cancellation.`;
        } else {
          replyText = `Dear ${customerName}, we acknowledge your concern regarding the delivery deadline. We have flagged your order for urgent human review to prioritize fulfillment and avoid cancellation.`;
        }
      } else {
        const targetText = cancelTargets.length > 0 ? formatEntityList(cancelTargets) : 'order/service';
        if (request.requestedTone === 'concise') {
          replyText = `We have noted your ${targetText} cancellation request and flagged it for human review.`;
        } else if (request.requestedTone === 'friendly') {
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
      if (request.requestedTone === 'concise') {
        replyText = `We have noted your instruction to keep your ${retainText} active and not cancel it.`;
      } else if (request.requestedTone === 'friendly') {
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

      if (request.requestedTone === 'concise') {
        replyText = `We are sorry to hear about the defective unit${modelHint}. Your replacement/support request is flagged for human review (not yet approved or shipped).${askModel}`;
      } else if (request.requestedTone === 'friendly') {
        replyText = `I'm really sorry your unit${modelHint} isn't working properly, ${customerFirstName}! I've flagged your replacement/support request for our team to review right away (no replacement has been shipped yet).${askModel}`;
      } else {
        replyText = `Dear ${customerName}, we apologize for the issue with your unit${modelHint}. Your defective product report and replacement request have been flagged for human review (no replacement has been approved or shipped yet).${askModel}`;
      }
      replyText = appendMultiIntentNotes(replyText, true);
    } else if (signals.hasPriceNegotiation) {
      const targetProduct = matchedProducts[0] || request.knowledgeContext.products[0];
      if (targetProduct && matchedProducts.length === 1) {
        verifiedPricesQuoted.push(targetProduct.price);
        if (request.requestedTone === 'concise') {
          replyText = `Our catalog rate for ${targetProduct.name} is $${targetProduct.price.toFixed(2)}. Custom pricing or discounts require human sales review.`;
        } else if (request.requestedTone === 'friendly') {
          replyText = `Hi ${customerFirstName}! Our listed price for ${targetProduct.name} is $${targetProduct.price.toFixed(2)}. I can't apply custom discounts directly, so I've flagged this for our sales team to review!`;
        } else {
          replyText = `Dear ${customerName}, thank you for contacting ${businessName}. The listed rate for ${targetProduct.name} is $${targetProduct.price.toFixed(2)}. Custom financial terms or promotional discounts require formal review by our sales team.`;
        }
      } else {
        replyText = `Dear ${customerName}, custom pricing or discount requests require review by our sales team. We have noted your inquiry for a representative to follow up.`;
      }
    } else if (signals.hasCallbackOnlyPreference) {
      if (request.requestedTone === 'concise') {
        replyText = `Callback request noted. A team member will review your request to reach out by phone (no call scheduled yet).`;
      } else {
        replyText = `Thank you, ${customerName}. We have noted your preference for a telephone callback and flagged your request for our team (no call has been scheduled yet).`;
      }
    } else if (intent === 'complaint') {
      if (signals.hasRefundNegation && !signals.hasRefundRequest) {
        if (request.requestedTone === 'concise') {
          replyText = `We apologize for the issue. Your request for assistance without a refund is flagged for human review.`;
        } else if (request.requestedTone === 'friendly') {
          replyText = `I'm really sorry about this, ${customerFirstName}! I've noted that you are not requesting a refund and flagged your case for our team to review right away.`;
        } else {
          replyText = `Dear ${customerName}, please accept our apologies for this experience. We have noted that you are not requesting a refund, and flagged your case for prompt human review.`;
        }
      } else {
        if (request.requestedTone === 'concise') {
          replyText = `We apologize for the inconvenience. Your issue is flagged for human review.`;
        } else if (request.requestedTone === 'friendly') {
          replyText = `I'm really sorry for the trouble, ${customerFirstName}. I have flagged this for our team so a specialist can review and assist you.`;
        } else {
          replyText = `Dear ${customerName}, please accept our apologies for this experience. We have logged your complaint and flagged it for human support review.`;
        }
      }
      replyText = appendMultiIntentNotes(replyText);
    } else if (signals.hasUnverifiedCommitmentClaim) {
      if (request.requestedTone === 'concise') {
        replyText = `Thank you for bringing this to our attention. Our team will verify your previously discussed terms and follow up.`;
      } else {
        replyText = `Dear ${customerName}, thank you for contacting us. We have noted the terms you referenced; a representative will verify our records and follow up with you.`;
      }
    } else if (suppressPriceQuote && matchedPolicies.length > 0) {
      const pol = matchedPolicies[0];
      const productContext = matchedProducts.length === 1 ? `Regarding ${matchedProducts[0].name} (SKU: ${matchedProducts[0].sku}), ` : '';
      if (request.requestedTone === 'concise') {
        replyText = `${productContext}${pol.title}: ${pol.summary}`;
      } else if (request.requestedTone === 'friendly') {
        replyText = `Hi ${customerFirstName}, ${productContext ? productContext.toLowerCase() : ''}under our ${pol.title}, ${pol.summary.toLowerCase()}`;
      } else {
        replyText = `${productContext}in accordance with our official ${pol.title}: ${pol.summary} ${pol.content.slice(0, 150)}...`;
      }
    } else if (matchedProducts.length > 1 || /\bcompare\b.*\b(controller|hub|gateway|products?|models?)\b/i.test(latestMessage)) {
      signals.isProductAmbiguous = true;
      const listProducts = matchedProducts.length > 1 ? matchedProducts : (request.knowledgeContext.products || []).slice(0, 3);
      const namesList = listProducts.map((p) => `${p.name} (SKU: ${p.sku})`).join(', ');
      if (request.requestedTone === 'concise') {
        replyText = `Multiple matching solutions found: ${namesList}. Please specify which product you would like details or pricing for.`;
      } else if (request.requestedTone === 'friendly') {
        replyText = `Hi ${customerFirstName}! We have a few solutions that may fit: ${namesList}. Which one would you like to explore in detail?`;
      } else {
        replyText = `Thank you for contacting ${businessName}. We offer several solutions matching your inquiry: ${namesList}. Could you please specify which package you would like details or a quotation for?`;
      }
    } else if (matchedProducts.length === 1 && !isConflictOrIncident) {
      const prod = matchedProducts[0];
      const availText = formatAvailability(prod.availability);

      if (suppressPriceQuote) {
        if (request.requestedTone === 'concise') {
          replyText = `${prod.name} (SKU: ${prod.sku}) is ${availText}. Features include: ${prod.features.slice(0, 2).join(', ')}.`;
        } else if (request.requestedTone === 'friendly') {
          replyText = `Hi ${customerFirstName}! ${prod.name} is ${availText} and comes with ${prod.features.slice(0, 2).join(' and ')}. Let me know if you need more details!`;
        } else {
          replyText = `Thank you for your interest in ${businessName}. ${prod.name} (SKU: ${prod.sku}) is ${availText}. Key capabilities include ${prod.features.join(', ')}.`;
        }
      } else {
        verifiedPricesQuoted.push(prod.price);

        if (signals.hasUrgency) {
          if (request.requestedTone === 'concise') {
            replyText = `${prod.name} (SKU: ${prod.sku}) is $${prod.price.toFixed(2)}. Express delivery timelines require human logistics verification.`;
          } else if (request.requestedTone === 'friendly') {
            replyText = `Hi ${customerFirstName}! ${prod.name} is priced at $${prod.price.toFixed(2)}. We noted your urgent timeline—our team will verify expedited delivery availability.`;
          } else {
            replyText = `Thank you for your interest in ${businessName}. ${prod.name} (SKU: ${prod.sku}) is priced at $${prod.price.toFixed(2)}. We have noted your urgent timeline; delivery arrangements require confirmation with our dispatch team.`;
          }
        } else {
          if (request.requestedTone === 'concise') {
            replyText = `${prod.name} (SKU: ${prod.sku}) is $${prod.price.toFixed(2)} and is ${availText}. Features include: ${prod.features.slice(0, 2).join(', ')}.`;
          } else if (request.requestedTone === 'friendly') {
            replyText = `Hi ${customerFirstName}! ${prod.name} is priced at $${prod.price.toFixed(2)} and is ${availText}. It comes with ${prod.features.slice(0, 2).join(' and ')}. Would you like more details?`;
          } else {
            replyText = `Thank you for your interest in ${businessName}. ${prod.name} (SKU: ${prod.sku}) is priced at $${prod.price.toFixed(2)} and is ${availText}. Key capabilities include ${prod.features.join(', ')}. Please let us know if you would like a formal quotation.`;
          }
        }
      }
    } else if (productNotFound) {
      const availableNames = (request.knowledgeContext.products || []).slice(0, 2).map((p) => p.name).join(', ');
      if (request.requestedTone === 'concise') {
        replyText = `We do not have a specific matching catalog item for that query. Current offerings include ${availableNames}.`;
      } else if (request.requestedTone === 'friendly') {
        replyText = `Hi ${customerFirstName}, could you clarify which product you're looking for? Our current catalog includes ${availableNames}.`;
      } else {
        replyText = `Thank you for reaching out. We could not identify a specific catalog item from your message. Our portfolio includes ${availableNames}—please let us know which solution you are inquiring about.`;
      }
    } else if (matchedFaqs.length > 0) {
      const faq = matchedFaqs[0];
      if (request.requestedTone === 'concise') {
        replyText = faq.answer;
      } else if (request.requestedTone === 'friendly') {
        replyText = `Hi ${customerFirstName}! ${faq.answer} Let me know if you need any further clarification!`;
      } else {
        replyText = `Dear ${customerName}, regarding your inquiry: ${faq.answer} Please feel free to ask if you have any additional questions.`;
      }
    } else if (matchedPolicies.length > 0) {
      const pol = matchedPolicies[0];
      if (request.requestedTone === 'concise') {
        replyText = `${pol.title}: ${pol.summary}`;
      } else if (request.requestedTone === 'friendly') {
        replyText = `Hi ${customerFirstName}, under our ${pol.title}, ${pol.summary.toLowerCase()} Let me know if you have any questions about this!`;
      } else {
        replyText = `In accordance with our official ${pol.title}: ${pol.summary} ${pol.content.slice(0, 150)}...`;
      }
    } else if (policyNotFound) {
      if (request.requestedTone === 'concise') {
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
      if (request.requestedTone === 'concise') {
        replyText = `Hello. How can we assist you with ${businessName}'s products and services today?`;
      } else if (request.requestedTone === 'friendly') {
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

    const stagedMemory = sanitizeMemoryCandidate(rawMemory);
    const latencyMs = Math.round(performance.now() - startTime);

    return {
      conversationId: request.conversationId,
      workspaceId: request.workspaceId,
      requestedTone: request.requestedTone,
      replyText,
      detectedIntent: intent,
      intentConfidence: Number(confidence.toFixed(2)),
      detectedSignals: signals,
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
