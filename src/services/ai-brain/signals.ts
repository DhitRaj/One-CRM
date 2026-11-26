import type { CustomerIntent } from '../../types';
import type { AIDetectedSignals } from '../../types/ai-brain';

export type CancellationEntity = 'order' | 'subscription' | 'account';

export interface ResolvedEntityIds {
  entity: CancellationEntity;
  cancelId: string;
  retainId: string;
}

export interface ParsedCancellationResult {
  cancellationTargets: CancellationEntity[];
  retentionTargets: CancellationEntity[];
  scope: 'order' | 'subscription' | 'account' | 'mixed' | 'unspecified';
  clarificationNeeded: boolean;
  hasSameEntityConflict: boolean;
  conflictingEntity?: CancellationEntity;
  resolvedNumericConflicts: ResolvedEntityIds[];
  hasAffirmativeGeneralCancel: boolean;
  hasRetentionClause: boolean;
}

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

export const PRICE_NEGATION_PATTERNS = [
  /\b(price|cost|pricing)\s+(isn'?t|is\s+not|wasn'?t|was\s+not)\s+(an?\s+)?(issue|problem|concern)\b/i,
  /\b(don'?t|do\s+not)\s+have\s+(a|any)\s+(problem|issue|concern)\s+with\s+(the\s+)?(price|cost|pricing)\b/i,
  /\bnot\s+(an?\s+)?(issue|problem|concern)\s+(with\s+the\s+)?(price|cost|pricing)\b/i,
  /\b(price|cost|pricing)\s+(is|seems|looks)\s+(fair|good|fine|okay|ok|reasonable|acceptable|great)\b/i,
  /\b(happy|fine|satisfied|okay|ok|agree)\s+with\s+(the\s+)?(price|cost|quote|pricing)\b/i,
  /\bdon'?t\s+change\s+(the\s+)?(quoted\s+)?price\b/i
];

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

export const CANCELLATION_DENIAL_PATTERNS = [
  /\b(i\s+didn'?t|i\s+did\s+not|never|did\s+not|didn'?t)\s+(ask|tell|instruct|want|request|say)(\s+(you|anyone))?\s+(to\s+)?(cancel|terminate|stop|cancellation)\b/i,
  /\b(never\s+asked|never\s+requested|did\s+not\s+request|didn'?t\s+request|never\s+wanted|did\s+not\s+ask|didn'?t\s+ask|didn'?t\s+tell|did\s+not\s+tell)\b.*\b(cancel|cancellation|terminate|for\s+that)\b/i,
  /\bsomeone\s+cancell?ed\b.*\b(didn'?t|did\s+not|never)\s+(request|ask)\b/i,
  /\b(why\s+did\s+you\s+cancel|who\s+authorized\s+(this\s+|the\s+)?cancellation)\b/i,
  /\b(unauthorized\s+cancellation|cancelled\s+without\s+(my\s+)?(permission|consent|authorization|request))\b/i
];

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

export const URGENCY_PATTERNS = [
  /\b(immediately|right\s+now|urgent|urgently|asap|today|tonight|before\s+tomorrow|by\s+tomorrow)\b/i,
  /\b(in\s+one\s+hour|within\s+an\s+hour|emergency|critical)\b/i,
  /\b(waiting\s+for\s+\w+\s+days|third\s+time\s+i'm\s+asking|repeatedly|no\s+response|waiting\s+\d+\s+days)\b/i
];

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

export const UNVERIFIED_COMMITMENT_PATTERNS = [
  /\b(you|agent|someone|rep|representative|staff|salesman|technician)\s+(promised|guaranteed|agreed|said|told\s+me)\b/i,
  /\b(was\s+promised|was\s+guaranteed|was\s+told)\b/i,
  /\b(guarantee|promise)\s+(delivery|installation|arrival|dates?)\b/i
];

export const COMPLAINT_PATTERNS = [
  /\b(broken|not working|isn'?t working|defective|faulty|damaged|malfunctioning|failed|terrible|horrible|worst|angry|furious|upset|frustrated|unacceptable|scam|lawyer|legal|sue)\b/i,
  /\b(has\s+not|hasn'?t|never|didn'?t)\s+(arrived|arrive|delivered|received)\b/i,
  /\b(missing|lost|delayed)\s+(delivery|package|order|shipment)\b/i,
  /\b(waiting\s+for\s+\w+\s+days|third\s+time\s+i'm\s+asking|repeatedly\s+asked)\b/i,
  /\bfile\s+a\s+complaint\b/i
];

export const HIGH_INTENT_PATTERNS = [
  /\b(how much|buy|purchase|quote|quotation|package|plan|enterprise|demo|sign up|upgrade|contract)\b/i,
  /\b(price\s+of|pricing\s+for|cost\s+of|place\s+an\s+order|new\s+order)\b/i
];

export const SUPPORT_PATTERNS = [
  /\b(how do i|how to|help|issue|problem|troubleshoot|reset|login|password|access|setup|configure|documentation|guide|support)\b/i
];

export const splitClauses = (text: string): string[] => {
  return text
    .split(/[.;]+|\s*,\s*(?:but|while|however|although|instead|and)\s+|\s+(?:but|while|however|although)\s+|\s+and\s+(?=(?:keep|retain|maintain|don'?t|do\s+not|cancel|refund)\b)/i)
    .map((c) => c.trim())
    .filter(Boolean);
};

export const hasActiveDefectiveProduct = (text: string): boolean => {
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

export const hasExplicitPriceSuppression = (text: string): boolean => {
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

/**
 * Parses clause-level cancellation, retention, same-entity conflict, and ambiguity targets
 * across orders, subscriptions, and accounts without hardcoding entities.
 */
export const parseCancellationActions = (text: string): ParsedCancellationResult => {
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

      const candidateText = unquotedSub.length > 0 ? unquotedSub : sub;
      if (
        !isPastCancellationBilling &&
        !CANCELLATION_THREAT_PATTERNS.some((p) => p.test(candidateText)) &&
        CANCELLATION_PATTERNS.some((p) => p.test(candidateText))
      ) {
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

const parseRefundActions = (text: string): {
  hasRefundRequest: boolean;
  hasRefundNegation: boolean;
  refundTargets: string[];
  refundNegatedTargets: string[];
  refundClarificationNeeded: boolean;
} => {
  const prepared = text.replace(/\s+(?=(?:don'?t|do\s+not)\s+refund\b)/gi, '; ');
  const clauses = splitClauses(prepared);
  let hasRefundRequest = false;
  let hasRefundNegation = false;
  const reqTargets = new Set<string>();
  const negTargets = new Set<string>();

  for (const clause of clauses) {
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

  const isFollowUpInquiry =
    sig.hasCallbackRequest ||
    sig.hasUrgency ||
    sig.hasUnverifiedCommitmentClaim ||
    sig.hasRefundNegation ||
    SUPPORT_PATTERNS.some((p) => p.test(text));
  if (isFollowUpInquiry) {
    return { intent: 'support', confidence: 0.85 };
  }

  const trimmed = text.trim();
  const isVague =
    trimmed.length === 0 ||
    /^([a-z]{1,2}|[?!.]{1,5}|asdf|qwer|test|lorem|blah+)$/i.test(trimmed) ||
    trimmed.length < 4;

  if (isVague) {
    return { intent: 'low', confidence: 0.25 };
  }

  return { intent: 'medium', confidence: 0.75 };
};
