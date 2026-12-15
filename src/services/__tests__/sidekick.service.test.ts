import { describe, expect, it, vi } from 'vitest';
import {
  extractSafeEdgeError,
  mapEdgeStepsToPresentation,
  mapRunToPresentation,
  sidekickService,
  type SidekickInvokeFn,
} from '../sidekick.service';

const WS_1 = '11111111-1111-4111-8111-111111111111';
const CONV_1 = '22222222-2222-4222-8222-222222222222';
const RUN_1 = '33333333-3333-4333-8333-333333333333';

describe('YADAVA Sidekick Phase 2E Frontend Service & Presentation', () => {
  it('constructs authenticated start, step, and cancel requests strictly matching backend contract', async () => {
    const calls: Array<{ fnName: string; body: Record<string, unknown> }> = [];
    const invokeMock: SidekickInvokeFn = vi.fn(async (fnName, { body }) => {
      calls.push({ fnName, body });
      if (body.action === 'start') {
        return {
          data: {
            agentConversationId: CONV_1,
            run: {
              id: RUN_1,
              agent_conversation_id: CONV_1,
              goal: 'Find VIP leads',
              status: 'completed',
              result_summary: 'Found 2 VIP leads',
            },
            steps: [
              {
                id: 's1',
                step_index: 0,
                kind: 'tool_call',
                tool_name: 'list_customers',
                tool_result_summary_json: { ok: true, rowCount: 2, truncated: false },
                status: 'completed',
                duration_ms: 42,
              },
            ],
            assistantMessage: {
              id: 'm1',
              role: 'assistant',
              content: 'You have 2 VIP customers.',
              created_at: '2026-12-04T10:00:00Z',
            },
          },
          error: null,
        };
      }
      return {
        data: {
          agentConversationId: CONV_1,
          run: {
            id: RUN_1,
            agent_conversation_id: CONV_1,
            goal: 'Find VIP leads',
            status: body.action === 'cancel' ? 'cancelled' : 'completed',
          },
        },
        error: null,
      };
    });

    const startRes = await sidekickService.startRun(
      {
        workspaceId: WS_1,
        agentConversationId: CONV_1,
        prompt: '  Find VIP leads  ',
        idempotencyKey: 'idem-1',
      },
      invokeMock
    );
    expect(startRes.ok).toBe(true);
    expect(calls[0]).toEqual({
      fnName: 'sidekick-agent',
      body: {
        action: 'start',
        workspaceId: WS_1,
        agentConversationId: CONV_1,
        prompt: 'Find VIP leads',
        idempotencyKey: 'idem-1',
      },
    });

    const stepRes = await sidekickService.stepRun(
      { workspaceId: WS_1, runId: RUN_1, idempotencyKey: 'step-1' },
      invokeMock
    );
    expect(stepRes.ok).toBe(true);
    expect(calls[1].body).toEqual({
      action: 'step',
      workspaceId: WS_1,
      runId: RUN_1,
      idempotencyKey: 'step-1',
    });

    const cancelRes = await sidekickService.cancelRun(
      { workspaceId: WS_1, runId: RUN_1 },
      invokeMock
    );
    expect(cancelRes.ok).toBe(true);
    if (cancelRes.ok) expect(cancelRes.run.status).toBe('cancelled');
    expect(calls[2].body).toEqual({
      action: 'cancel',
      workspaceId: WS_1,
      runId: RUN_1,
    });
  });

  it('rejects invalid workspaceId, runId, or empty prompt before calling backend', async () => {
    const invokeMock: SidekickInvokeFn = vi.fn();

    const badWs = await sidekickService.startRun(
      { workspaceId: 'bad', prompt: 'Hello', idempotencyKey: 'k1' },
      invokeMock
    );
    expect(badWs.ok).toBe(false);

    const emptyPrompt = await sidekickService.startRun(
      { workspaceId: WS_1, prompt: '   ', idempotencyKey: 'k1' },
      invokeMock
    );
    expect(emptyPrompt.ok).toBe(false);

    const badRun = await sidekickService.cancelRun(
      { workspaceId: WS_1, runId: 'not-a-uuid' },
      invokeMock
    );
    expect(badRun.ok).toBe(false);

    expect(invokeMock).not.toHaveBeenCalled();
  });

  it('maps 401, 403, and 429 Edge Function errors to safe user-facing messages', async () => {
    expect(await extractSafeEdgeError({ status: 401 }, null)).toContain('session has expired');
    expect(await extractSafeEdgeError({ status: 403 }, null)).toContain('not authorized');
    expect(await extractSafeEdgeError({ status: 429 }, null)).toContain('limit reached');
    expect(
      await extractSafeEdgeError(null, { error: 'Maximum concurrent Sidekick runs reached.' })
    ).toBe('Maximum concurrent Sidekick runs reached.');
  });

  it('orders steps by step_index, formats safe tool summaries without PII, and maps failed/cancelled runs', () => {
    const steps = mapEdgeStepsToPresentation([
      {
        id: 's2',
        step_index: 1,
        kind: 'tool_call',
        tool_name: 'get_messages',
        status: 'failed',
        error_message: 'Viewer role is not authorized to read internal messages.',
        duration_ms: 12,
      },
      {
        id: 's1',
        step_index: 0,
        kind: 'tool_call',
        tool_name: 'list_customers',
        tool_result_summary_json: { ok: true, rowCount: 3, truncated: true },
        status: 'completed',
        duration_ms: 25,
      },
    ]);

    expect(steps[0].id).toBe('s1');
    expect(steps[0].title).toBe('Tool: list_customers');
    expect(steps[0].detail).toBe('Returned 3 records (truncated)');
    expect(steps[1].id).toBe('s2');
    expect(steps[1].status).toBe('failed');
    expect(steps[1].detail).toContain('Viewer role is not authorized');

    const cancelledRun = mapRunToPresentation(
      {
        id: RUN_1,
        agent_conversation_id: CONV_1,
        goal: 'Test',
        status: 'cancelled',
      },
      []
    );
    expect(cancelledRun.executionSummary).toBe('Run cancelled.');

    const failedRun = mapRunToPresentation(
      {
        id: RUN_1,
        agent_conversation_id: CONV_1,
        goal: 'Test',
        status: 'failed',
        last_error: 'Tool call budget exceeded.',
      },
      []
    );
    expect(failedRun.executionSummary).toBe('Tool call budget exceeded.');
  });

  it('extracts safe error messages from Response context and handles network exceptions safely', async () => {
    const fakeErrResponse = new Response(
      JSON.stringify({ error: 'Unauthorized workspace access.' }),
      { status: 403, headers: { 'Content-Type': 'application/json' } }
    );
    expect(await extractSafeEdgeError({ context: fakeErrResponse }, null)).toBe(
      'Unauthorized workspace access.'
    );

    const throwingInvoke: SidekickInvokeFn = vi.fn(async () => {
      throw new Error('Network connection reset');
    });
    const res = await sidekickService.startRun(
      { workspaceId: WS_1, prompt: 'Check tasks', idempotencyKey: 'idem-retry-1' },
      throwingInvoke
    );
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toBe('Network connection reset');
    }
  });
});
