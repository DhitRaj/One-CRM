import type { 
  CustomerIntent, 
  PriorityLevel, 
  TaskType, 
  Channel, 
  Product, 
  FAQ, 
  Policy, 
  CustomerMemory,
  BusinessProfile,
  AIInstructionConfig
} from './index';

// ============================================================================
// 1. KNOWLEDGE CONTEXT BOUND TO AUTHORITATIVE DATA
// ============================================================================
export interface GroundedKnowledgeContext {
  products: Product[];
  faqs: FAQ[];
  policies: Policy[];
  businessProfile?: Partial<BusinessProfile>;
  aiInstructions?: Partial<AIInstructionConfig>;
}

// ============================================================================
// 2. STAGED CUSTOMER MEMORY CANDIDATES
// ============================================================================
export interface StagedMemoryCandidate {
  // Safe auto-merge categories (validated, bounded, deduplicated)
  addPreferences?: string[];
  addProductsInterested?: string[];
  addPreviousQuestions?: string[];
  addOutstandingIssues?: string[];
  
  // Rolling conversation summary update (max 300 chars)
  suggestedSummary?: string;

  // QUARANTINED CATEGORY: Never auto-written to customer.memory.commitments.
  // Requires human review before becoming an authoritative company commitment.
  quarantinedCommitments?: Array<{
    claim: string;
    sourceText: string;
    reason: 'customer_claim' | 'unverified_discount' | 'custom_deadline' | 'financial_promise';
  }>;
}

// ============================================================================
// 3. AI-SUGGESTED TASK (Gated Action Proposal)
// ============================================================================
export interface AISuggestedTask {
  title: string;
  type: TaskType;
  priority: PriorityLevel;
  dueDate?: string | null; // Optional/null if unknown
  rationale: string;
}

// ============================================================================
// 4. AI DRAFT REQUEST CONTRACT
// ============================================================================
export interface AIDraftRequest {
  workspaceId: string;
  conversationId: string;
  customerId?: string;
  customerName?: string;
  triggerMessageId?: string; // ID of the customer message being answered
  channel: Channel;
  requestedTone: 'professional' | 'friendly' | 'concise';
  
  // Ephemeral conversation window (last 10 messages)
  recentMessages: Array<{
    sender: 'customer' | 'ai' | 'human';
    senderName?: string;
    text: string;
    timestamp: string;
  }>;
  
  // Active customer state
  customerMemory?: CustomerMemory;
  
  // Authoritative knowledge context
  knowledgeContext: GroundedKnowledgeContext;

  // Optional client-provided idempotency key (for automated triggers)
  idempotencyKey?: string;

  // Contextual flag: true if an agent has already responded to the latest customer message
  isFollowUpToAgentReply?: boolean;
}

// ============================================================================
// 4.5. DETECTED MULTI-INTENT SIGNALS
// ============================================================================
export interface AIDetectedSignals {
  hasCriticalIncident?: boolean;
  hasPriceDispute?: boolean;
  hasPriceNegotiation?: boolean;
  hasCancellationIntent?: boolean;
  hasCancellationThreat?: boolean;
  hasCancellationNegation?: boolean;
  hasCancellationDenial?: boolean;
  cancellationTargetScope?: 'order' | 'subscription' | 'account' | 'mixed' | 'unspecified';
  cancellationTargets?: Array<'order' | 'subscription' | 'account'>;
  retentionTargets?: Array<'order' | 'subscription' | 'account'>;
  cancellationClarificationNeeded?: boolean;
  hasSameEntityConflict?: boolean;
  hasRefundRequest?: boolean;
  hasRefundNegation?: boolean;
  refundTargets?: string[];
  refundNegatedTargets?: string[];
  refundClarificationNeeded?: boolean;
  hasDefectiveProduct?: boolean;
  hasReplacementRequest?: boolean;
  hasUrgency?: boolean;
  hasCallbackRequest?: boolean;
  hasCallbackOnlyPreference?: boolean;
  hasUnverifiedCommitmentClaim?: boolean;
  isProductAmbiguous?: boolean;
}

// ============================================================================
// 5. AI DRAFT RESPONSE CONTRACT (Unified across Live & Demo Mode)
// ============================================================================
export interface AIDraftResponse {
  // Explicit Workspace & Conversation Binding (Safety Guards)
  conversationId: string;
  workspaceId: string;
  requestedTone: 'professional' | 'friendly' | 'concise';

  replyText: string;
  detectedIntent: CustomerIntent;
  intentConfidence: number; // 0.00 to 1.00
  detectedSignals?: AIDetectedSignals;
  
  // Grounding & Verification Metadata
  groundedSources: {
    matchedProductNames: string[];
    matchedFaqQuestions: string[];
    matchedPolicySlugs: string[];
    verifiedPricesQuoted: number[]; // Exact numeric prices verified against catalog
  };

  // Human Review & Escalation Flags
  requiresHumanHandoff: boolean;
  handoffReason?: string;
  
  // Proposed Side-Effects (Gated)
  suggestedTasks: AISuggestedTask[];
  stagedMemory: StagedMemoryCandidate;

  // Execution Telemetry
  telemetry: {
    latencyMs: number;
    mode: 'live_llm' | 'demo_grounded';
    model?: string;
  };
}

// ============================================================================
// 6. AI ERROR & FALLBACK STATE
// ============================================================================
export interface AIFallbackResponse extends AIDraftResponse {
  isFallback: true;
  errorCode: 'TIMEOUT' | 'PROVIDER_ERROR' | 'VALIDATION_FAILED' | 'CIRCUIT_OPEN';
  errorMessage: string;
}
