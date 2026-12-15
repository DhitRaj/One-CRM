import { describe, expect, it, vi } from 'vitest';

const { mockSupabaseInvoke } = vi.hoisted(() => ({
  mockSupabaseInvoke: vi.fn(),
}));
vi.mock('../../../lib/supabase', () => ({
  supabase: {
    functions: {
      invoke: mockSupabaseInvoke,
    },
  },
}));

import {
  INITIAL_AI_GENERATION_STATE,
  finishGeneration,
  invalidateGeneration,
  shouldApplyGenerationResult,
  startGeneration,
} from '../../../components/inbox/ai-generation-lifecycle';
import { LiveAIDraftError, aiBrainService } from '../../ai-brain.service';

const VALID_WS = '11111111-1111-4111-8111-111111111111';
const VALID_CONV = '22222222-2222-4222-8222-222222222222';

const baseCatalog = {
  products: [{ name: 'OmniSensor Matrix', price: 1250 }],
  faqs: [{ question: 'What is the warranty period?' }],
  policies: [{ slug: 'warranty' as const }],
};

describe('Live AI client integration & Demo isolation', () => {
  it('Demo isolation: generateDraft runs offline deterministic engine and never calls supabase.functions.invoke', async () => {
    mockSupabaseInvoke.mockClear();

    const res = await aiBrainService.generateDraft({
      workspaceId: 'demo-workspace-001',
      conversationId: 'conv-1',
      channel: 'web',
      requestedTone: 'professional',
      recentMessages: [
        {
          sender: 'customer',
          text: 'What is the price of OmniSensor Matrix?',
          timestamp: 'Now',
        },
      ],
      knowledgeContext: {
        products: [
          {
            id: 'p1',
            name: 'OmniSensor Matrix',
            sku: 'OSM-1',
            description: 'Sensor',
            price: 1250,
            category: 'Sensors',
            availability: 'in_stock',
            features: ['Accurate'],
          },
        ],
        faqs: [],
        policies: [],
      },
    });

    expect(res.telemetry.mode).toBe('demo_grounded');
    expect(mockSupabaseInvoke).not.toHaveBeenCalled();
  });

  it('Live integration: invokes generate-ai-draft with minimal identifiers/tone and validates response', async () => {
    const mockInvoke = vi.fn().mockResolvedValue({
      data: {
        conversationId: 'spoofed-conv-id',
        workspaceId: 'spoofed-ws-id',
        requestedTone: 'concise',
        replyText: 'OmniSensor Matrix is $1,250.00.',
        detectedIntent: 'high',
        intentConfidence: 0.91,
        groundedSources: {
          matchedProductNames: ['omnisensor matrix', 'Hallucinated Item'],
          matchedFaqQuestions: [],
          matchedPolicySlugs: ['warranty'],
          verifiedPricesQuoted: [1250],
        },
        requiresHumanHandoff: false,
        suggestedTasks: [],
        stagedMemory: {},
        telemetry: { latencyMs: 88, mode: 'live_llm', model: 'gpt-4o-mini' },
      },
      error: null,
    });

    const result = await aiBrainService.generateLiveDraft({
      workspaceId: VALID_WS,
      conversationId: VALID_CONV,
      requestedTone: 'concise',
      latestCustomerMessage: 'How much is OmniSensor Matrix?',
      ...baseCatalog,
      invokeFn: mockInvoke,
    });

    expect(mockInvoke).toHaveBeenCalledTimes(1);
    expect(mockInvoke).toHaveBeenCalledWith('generate-ai-draft', {
      body: {
        workspaceId: VALID_WS,
        conversationId: VALID_CONV,
        requestedTone: 'concise',
      },
    });

    expect(result.workspaceId).toBe(VALID_WS);
    expect(result.conversationId).toBe(VALID_CONV);
    expect(result.telemetry.mode).toBe('live_llm');
    expect(result.groundedSources.matchedProductNames).toEqual(['OmniSensor Matrix']);
    expect(result.groundedSources.verifiedPricesQuoted).toEqual([1250]);
  });

  it('Failure handling: maps 401, 403, 429, 503, 504, network error, malformed output, and unexpected exceptions safely', async () => {
    const httpError = (status: number) => ({
      data: null,
      error: { name: 'FunctionsHttpError', context: { status } },
    });

    const cases: Array<{
      invokeFn: () => Promise<{ data: unknown; error: unknown }>;
      expectedCode: string;
    }> = [
      { invokeFn: async () => httpError(401), expectedCode: 'unauthorized' },
      { invokeFn: async () => httpError(403), expectedCode: 'forbidden' },
      { invokeFn: async () => httpError(429), expectedCode: 'rate_limited' },
      { invokeFn: async () => httpError(503), expectedCode: 'service_unavailable' },
      { invokeFn: async () => httpError(504), expectedCode: 'timeout' },
      {
        invokeFn: async () => ({
          data: null,
          error: { name: 'FunctionsFetchError', message: 'Failed to fetch' },
        }),
        expectedCode: 'network_error',
      },
      {
        invokeFn: async () => ({ data: 'not-an-object', error: null }),
        expectedCode: 'invalid_response',
      },
      {
        invokeFn: async () => {
          throw new Error('Unexpected runtime failure');
        },
        expectedCode: 'service_unavailable',
      },
    ];

    for (const c of cases) {
      await expect(
        aiBrainService.generateLiveDraft({
          workspaceId: VALID_WS,
          conversationId: VALID_CONV,
          requestedTone: 'professional',
          latestCustomerMessage: 'Hello',
          ...baseCatalog,
          invokeFn: c.invokeFn,
        })
      ).rejects.toMatchObject({
        name: 'LiveAIDraftError',
        code: c.expectedCode,
      });
    }
  });

  it('Rejects invalid grounding/price-suppression leaks from Live response without Demo fallback', async () => {
    const mockInvoke = vi.fn().mockResolvedValue({
      data: {
        replyText: 'It costs INR 9999.',
        detectedIntent: 'support',
        intentConfidence: 0.8,
        groundedSources: {
          matchedProductNames: [],
          matchedFaqQuestions: [],
          matchedPolicySlugs: [],
          verifiedPricesQuoted: [],
        },
        requiresHumanHandoff: false,
        suggestedTasks: [],
      },
      error: null,
    });

    await expect(
      aiBrainService.generateLiveDraft({
        workspaceId: VALID_WS,
        conversationId: VALID_CONV,
        requestedTone: 'professional',
        latestCustomerMessage: 'Explain warranty without quoting a price.',
        ...baseCatalog,
        invokeFn: mockInvoke,
      })
    ).rejects.toBeInstanceOf(LiveAIDraftError);
  });

  it('Context safety: rejects stale live_llm draft after conversation or workspace switch and releases lifecycle lock', async () => {
    const { nextState: started, requestId } = startGeneration(INITIAL_AI_GENERATION_STATE);
    const liveDraft = await aiBrainService.generateLiveDraft({
      workspaceId: VALID_WS,
      conversationId: VALID_CONV,
      requestedTone: 'professional',
      latestCustomerMessage: 'What is the price of OmniSensor Matrix?',
      ...baseCatalog,
      invokeFn: async () => ({
        data: {
          replyText: 'OmniSensor Matrix is $1,250.00.',
          detectedIntent: 'high',
          intentConfidence: 0.9,
          groundedSources: {
            matchedProductNames: ['OmniSensor Matrix'],
            matchedFaqQuestions: [],
            matchedPolicySlugs: [],
            verifiedPricesQuoted: [1250],
          },
          requiresHumanHandoff: false,
          suggestedTasks: [],
        },
        error: null,
      }),
    });

    // Switch conversation/workspace while live request was in flight
    const invalidated = invalidateGeneration(started);
    expect(invalidated.activeRequestId).toBeNull();

    expect(
      shouldApplyGenerationResult({
        state: invalidated,
        requestId,
        targetConversationId: VALID_CONV,
        targetWorkspaceId: VALID_WS,
        targetIsDemoMode: false,
        currentConversationId: '33333333-3333-4333-8333-333333333333',
        currentWorkspaceId: VALID_WS,
        currentIsDemoMode: false,
        draft: liveDraft,
      })
    ).toBe(false);

    expect(finishGeneration(invalidated, requestId).activeRequestId).toBeNull();
  });
});
