import { describe, expect, it } from 'vitest';
import type { Conversation } from '../../../types';
import type { AIDraftResponse } from '../../../types/ai-brain';
import { resolveActiveConversation } from '../active-conversation-helpers';
import {
  INITIAL_AI_GENERATION_STATE,
  finishGeneration,
  hasValidCustomerMessage,
  invalidateGeneration,
  shouldApplyGenerationResult,
  startGeneration,
} from '../ai-generation-lifecycle';

function makeDraft(overrides: Partial<AIDraftResponse> = {}): AIDraftResponse {
  return {
    conversationId: 'conv-1',
    workspaceId: 'ws-1',
    requestedTone: 'professional',
    replyText: 'Draft response',
    detectedIntent: 'high',
    intentConfidence: 0.9,
    groundedSources: {
      matchedProductNames: [],
      matchedFaqQuestions: [],
      matchedPolicySlugs: [],
      verifiedPricesQuoted: [],
    },
    requiresHumanHandoff: false,
    suggestedTasks: [],
    stagedMemory: {},
    telemetry: { latencyMs: 5, mode: 'demo_grounded' },
    ...overrides,
  };
}

describe('Inbox AI generation lifecycle helpers', () => {
  it('1. normal successful generation sets and clears loading state cleanly', () => {
    const { nextState: started, requestId } = startGeneration(INITIAL_AI_GENERATION_STATE);
    expect(started.activeRequestId).toBe(requestId);

    const canApply = shouldApplyGenerationResult({
      state: started,
      requestId,
      targetConversationId: 'conv-1',
      targetWorkspaceId: 'ws-1',
      targetIsDemoMode: false,
      currentConversationId: 'conv-1',
      currentWorkspaceId: 'ws-1',
      currentIsDemoMode: false,
      draft: makeDraft(),
    });
    expect(canApply).toBe(true);

    const finished = finishGeneration(started, requestId);
    expect(finished.activeRequestId).toBeNull();
  });

  it('2. failed generation clears loading state when request still owns lifecycle', () => {
    const { nextState: started, requestId } = startGeneration(INITIAL_AI_GENERATION_STATE);
    const finished = finishGeneration(started, requestId);
    expect(finished.activeRequestId).toBeNull();
  });

  it('3. workspace change invalidates the old request and immediately unlocks loading state', () => {
    const { nextState: started, requestId } = startGeneration(INITIAL_AI_GENERATION_STATE);
    expect(started.activeRequestId).toBe(requestId);

    const invalidated = invalidateGeneration(started);
    expect(invalidated.activeRequestId).toBeNull();
    expect(invalidated.nextRequestId).toBeGreaterThan(requestId);

    // Late completion of invalidated request cannot apply or re-lock
    expect(
      shouldApplyGenerationResult({
        state: invalidated,
        requestId,
        targetConversationId: 'conv-1',
        targetWorkspaceId: 'ws-1',
        targetIsDemoMode: false,
        currentConversationId: 'conv-1',
        currentWorkspaceId: 'ws-2',
        currentIsDemoMode: false,
        draft: makeDraft(),
      })
    ).toBe(false);
    expect(finishGeneration(invalidated, requestId)).toEqual(invalidated);
  });

  it('4. Demo/Auth mode change invalidates the old request and rejects stale result', () => {
    const { nextState: started, requestId } = startGeneration(INITIAL_AI_GENERATION_STATE);
    const invalidated = invalidateGeneration(started);
    expect(invalidated.activeRequestId).toBeNull();

    expect(
      shouldApplyGenerationResult({
        state: invalidated,
        requestId,
        targetConversationId: 'conv-1',
        targetWorkspaceId: 'demo-workspace-001',
        targetIsDemoMode: true,
        currentConversationId: 'conv-1',
        currentWorkspaceId: 'ws-1',
        currentIsDemoMode: false,
        draft: makeDraft({ workspaceId: 'demo-workspace-001' }),
      })
    ).toBe(false);
  });

  it('5. stale request completing after invalidation cannot apply its result even if context returns', () => {
    const { nextState: started, requestId } = startGeneration(INITIAL_AI_GENERATION_STATE);
    const invalidated = invalidateGeneration(started);

    expect(
      shouldApplyGenerationResult({
        state: invalidated,
        requestId,
        targetConversationId: 'conv-1',
        targetWorkspaceId: 'ws-1',
        targetIsDemoMode: false,
        currentConversationId: 'conv-1',
        currentWorkspaceId: 'ws-1',
        currentIsDemoMode: false,
        draft: makeDraft(),
      })
    ).toBe(false);
  });

  it('6. older request finishing after a newer request starts cannot unlock the newer request', () => {
    const { nextState: req1State, requestId: req1 } = startGeneration(
      INITIAL_AI_GENERATION_STATE
    );
    // Invalidate or supersede with req2
    const invalidated = invalidateGeneration(req1State);
    const { nextState: req2State, requestId: req2 } = startGeneration(invalidated);

    expect(req2State.activeRequestId).toBe(req2);

    // Older req1 finishes while req2 is still active -> must NOT unlock req2
    const afterReq1Finishes = finishGeneration(req2State, req1);
    expect(afterReq1Finishes.activeRequestId).toBe(req2);

    // req1 result must NOT apply
    expect(
      shouldApplyGenerationResult({
        state: req2State,
        requestId: req1,
        targetConversationId: 'conv-1',
        targetWorkspaceId: 'ws-1',
        targetIsDemoMode: false,
        currentConversationId: 'conv-1',
        currentWorkspaceId: 'ws-1',
        currentIsDemoMode: false,
        draft: makeDraft(),
      })
    ).toBe(false);

    // req2 finishes -> unlocks cleanly
    const afterReq2Finishes = finishGeneration(afterReq1Finishes, req2);
    expect(afterReq2Finishes.activeRequestId).toBeNull();
  });

  it('7. repeated invalidation when idle is a safe no-op and never leaves generation stuck', () => {
    const idleInvalidated = invalidateGeneration(INITIAL_AI_GENERATION_STATE);
    expect(idleInvalidated).toEqual(INITIAL_AI_GENERATION_STATE);
    expect(idleInvalidated.activeRequestId).toBeNull();
  });

  it('8. enforces strict Demo/Auth and conversation context binding before applying draft', () => {
    const { nextState: started, requestId } = startGeneration(INITIAL_AI_GENERATION_STATE);

    // Draft with wrong conversationId is rejected even if requestId is active
    expect(
      shouldApplyGenerationResult({
        state: started,
        requestId,
        targetConversationId: 'conv-1',
        targetWorkspaceId: 'ws-1',
        targetIsDemoMode: false,
        currentConversationId: 'conv-1',
        currentWorkspaceId: 'ws-1',
        currentIsDemoMode: false,
        draft: makeDraft({ conversationId: 'conv-2' }),
      })
    ).toBe(false);

    // Demo draft in Authenticated mode is rejected
    expect(
      shouldApplyGenerationResult({
        state: started,
        requestId,
        targetConversationId: 'conv-1',
        targetWorkspaceId: 'ws-1',
        targetIsDemoMode: false,
        currentConversationId: 'conv-1',
        currentWorkspaceId: 'ws-1',
        currentIsDemoMode: false,
        draft: makeDraft({ workspaceId: 'demo-workspace-001' }),
      })
    ).toBe(false);
  });

  it('9. accepts fallback-resolved conversation draft when resolved identity stays current and rejects on switch', () => {
    const convs: Conversation[] = [
      {
        id: 'conv-fallback',
        customerId: 'cust-1',
        customerName: 'Fallback Client',
        customerAvatar: '',
        channel: 'web',
        status: 'open',
        intent: 'medium',
        priority: 'medium',
        unread: false,
        lastMessageText: 'Hi',
        lastMessageTimestamp: 'Now',
        messages: [],
      },
      {
        id: 'conv-other',
        customerId: 'cust-2',
        customerName: 'Other Client',
        customerAvatar: '',
        channel: 'web',
        status: 'open',
        intent: 'medium',
        priority: 'medium',
        unread: false,
        lastMessageText: 'Hey',
        lastMessageTimestamp: 'Now',
        messages: [],
      },
    ];

    // Raw activeConversationId is empty/stale -> resolves to conv-fallback
    const { resolvedConversationId } = resolveActiveConversation(convs, '');
    expect(resolvedConversationId).toBe('conv-fallback');

    const { nextState: started, requestId } = startGeneration(INITIAL_AI_GENERATION_STATE);
    expect(
      shouldApplyGenerationResult({
        state: started,
        requestId,
        targetConversationId: resolvedConversationId,
        targetWorkspaceId: 'ws-1',
        targetIsDemoMode: false,
        currentConversationId: resolvedConversationId,
        currentWorkspaceId: 'ws-1',
        currentIsDemoMode: false,
        draft: makeDraft({ conversationId: 'conv-fallback' }),
      })
    ).toBe(true);

    // Switching to conv-other invalidates and rejects stale fallback draft
    const invalidated = invalidateGeneration(started);
    expect(
      shouldApplyGenerationResult({
        state: invalidated,
        requestId,
        targetConversationId: resolvedConversationId,
        targetWorkspaceId: 'ws-1',
        targetIsDemoMode: false,
        currentConversationId: 'conv-other',
        currentWorkspaceId: 'ws-1',
        currentIsDemoMode: false,
        draft: makeDraft({ conversationId: 'conv-fallback' }),
      })
    ).toBe(false);
  });

  it('10. empty-thread guard requires at least one non-empty customer message', () => {
    expect(hasValidCustomerMessage(null)).toBe(false);
    expect(hasValidCustomerMessage(undefined)).toBe(false);
    expect(hasValidCustomerMessage([])).toBe(false);
    expect(hasValidCustomerMessage([{ sender: 'agent', text: 'Hello!' }])).toBe(false);
    expect(hasValidCustomerMessage([{ sender: 'customer', text: '   \n\t ' }])).toBe(false);
    expect(
      hasValidCustomerMessage([
        { sender: 'agent', text: 'Welcome!' },
        { sender: 'customer', text: 'What is the price of Audio Pod Pro?' },
      ])
    ).toBe(true);
  });
});
