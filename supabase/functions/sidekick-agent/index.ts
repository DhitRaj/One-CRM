// Supabase Edge Function: sidekick-agent
// Deno runtime — Phase 2B authenticated, creator-private, lease-locked Sidekick orchestrator.

// @ts-expect-error Deno URL import resolved at Supabase Edge runtime
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  FixedWindowRateLimiter,
  buildCorsHeadersForOrigin,
  extractOpenAIUsage,
  fetchWithBoundedRetry,
  isJsonContentType,
} from '../_shared/edge-safety.ts';
import {
  SIDEKICK_MAX_ACTIVE_RUNS_PER_USER,
  SIDEKICK_MAX_REQUEST_BYTES,
  SIDEKICK_PROVIDER_TIMEOUT_MS,
  buildSidekickPlannerMessages,
  buildSidekickSynthesisMessages,
  checkExecutionGuard,
  classifyProviderError,
  executeBoundedToolSteps,
  extractSafeProviderErrorDiagnostics,
  validateSidekickPlan,
  validateSidekickRequest,
  type AgentRunStatus,
  type SidekickPlannedStep,
} from './orchestrator.ts';
import type { SupabaseUserClient, WorkspaceRole } from './tools.ts';

declare const Deno: {
  env: { get(key: string): string | undefined };
  serve(handler: (req: Request) => Promise<Response> | Response): void;
};

const MAX_OUTPUT_TOKENS = 900;
const LEASE_DURATION_SECONDS = 30;
const rateLimiter = new FixedWindowRateLimiter(20, 60_000, 1000);

function buildCorsHeaders(req: Request): Record<string, string> {
  return buildCorsHeadersForOrigin(req.headers.get('Origin'), Deno.env.get('ALLOWED_ORIGINS'));
}

function jsonResponse(
  req: Request,
  status: number,
  body: Record<string, unknown>
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...buildCorsHeaders(req), 'Content-Type': 'application/json' },
  });
}

async function runPlannerTurn(params: {
  openAiKey: string;
  openAiModel: string;
  goal: string;
  recentMessages: Array<{ role: string; content: string }>;
}) {
  const messages = buildSidekickPlannerMessages({
    goal: params.goal,
    recentMessages: params.recentMessages,
  });

  const response = await fetchWithBoundedRetry({
    totalTimeoutMs: SIDEKICK_PROVIDER_TIMEOUT_MS,
    retryDelayMs: 300,
    execute: (signal) =>
      fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${params.openAiKey}`,
          'Content-Type': 'application/json',
        },
        signal,
        body: JSON.stringify({
          model: params.openAiModel,
          temperature: 0.2,
          max_tokens: MAX_OUTPUT_TOKENS,
          response_format: { type: 'json_object' },
          messages,
        }),
      }),
  });

  if (!response.ok) {
    const errJson = await response.json().catch(() => null);
    console.error(
      'sidekick-agent planner provider error:',
      JSON.stringify(
        extractSafeProviderErrorDiagnostics(
          response.status,
          response.headers.get('x-request-id'),
          errJson
        )
      )
    );
    return { ok: false as const, ...classifyProviderError(response.status) };
  }

  const providerJson = await response.json();
  const usage = extractOpenAIUsage(providerJson?.usage);
  const rawContent = providerJson?.choices?.[0]?.message?.content;
  if (typeof rawContent !== 'string' || !rawContent.trim()) {
    return {
      ok: false as const,
      httpStatus: 502,
      message: 'AI provider returned an empty response.',
    };
  }

  let parsedPlanJson: unknown;
  try {
    parsedPlanJson = JSON.parse(rawContent);
  } catch {
    return {
      ok: false as const,
      httpStatus: 502,
      message: 'AI provider returned malformed JSON.',
    };
  }

  const validatedPlan = validateSidekickPlan(parsedPlanJson);
  if (!validatedPlan.ok) {
    return {
      ok: false as const,
      httpStatus: 502,
      message: validatedPlan.error,
    };
  }

  return {
    ok: true as const,
    plan: validatedPlan.data,
    usage,
  };
}

async function runSynthesisTurn(params: {
  openAiKey: string;
  openAiModel: string;
  goal: string;
  toolObservations: Array<{ toolName: string; serializedContext: string }>;
}) {
  const messages = buildSidekickSynthesisMessages({
    goal: params.goal,
    toolObservations: params.toolObservations,
  });

  const response = await fetchWithBoundedRetry({
    totalTimeoutMs: SIDEKICK_PROVIDER_TIMEOUT_MS,
    retryDelayMs: 300,
    execute: (signal) =>
      fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${params.openAiKey}`,
          'Content-Type': 'application/json',
        },
        signal,
        body: JSON.stringify({
          model: params.openAiModel,
          temperature: 0.2,
          max_tokens: MAX_OUTPUT_TOKENS,
          messages,
        }),
      }),
  });

  if (!response.ok) {
    const errJson = await response.json().catch(() => null);
    console.error(
      'sidekick-agent synthesis provider error:',
      JSON.stringify(
        extractSafeProviderErrorDiagnostics(
          response.status,
          response.headers.get('x-request-id'),
          errJson
        )
      )
    );
    return { ok: false as const, ...classifyProviderError(response.status) };
  }

  const providerJson = await response.json();
  const usage = extractOpenAIUsage(providerJson?.usage);
  const rawContent = providerJson?.choices?.[0]?.message?.content;
  if (typeof rawContent !== 'string' || !rawContent.trim()) {
    return { ok: false as const, httpStatus: 502, message: 'AI provider returned an empty synthesis.' };
  }

  return { ok: true as const, reply: rawContent.trim().slice(0, 3000), usage };
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: buildCorsHeaders(req) });
  }
  if (req.method !== 'POST') {
    return jsonResponse(req, 405, { error: 'Method not allowed.' });
  }
  if (!isJsonContentType(req.headers.get('Content-Type'))) {
    return jsonResponse(req, 415, {
      error: 'Unsupported Media Type. Expected application/json.',
    });
  }

  const openAiKey = Deno.env.get('OPENAI_API_KEY');
  const openAiModel = Deno.env.get('OPENAI_MODEL') || 'gpt-4o-mini';

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return jsonResponse(req, 503, { error: 'Supabase configuration is unavailable.' });
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return jsonResponse(req, 401, { error: 'Missing or invalid authorization header.' });
  }

  let rawText = '';
  try {
    rawText = await req.text();
  } catch {
    return jsonResponse(req, 400, { error: 'Unable to read request body.' });
  }
  if (new TextEncoder().encode(rawText).length > SIDEKICK_MAX_REQUEST_BYTES) {
    return jsonResponse(req, 400, { error: 'Request payload exceeds maximum allowed size.' });
  }

  let rawBody: unknown;
  try {
    rawBody = JSON.parse(rawText);
  } catch {
    return jsonResponse(req, 400, { error: 'Malformed JSON request body.' });
  }

  const reqValidation = validateSidekickRequest(rawBody);
  if (!reqValidation.ok) {
    return jsonResponse(req, 400, { error: reqValidation.error });
  }
  const parsed = reqValidation.data;

  // 1. Authenticate caller via user-scoped client (RLS enforced)
  const supabaseUser = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });

  const {
    data: { user },
    error: userError,
  } = await supabaseUser.auth.getUser();
  if (userError || !user) {
    return jsonResponse(req, 401, { error: 'Invalid or expired authentication token.' });
  }

  // 2. Verify active workspace membership
  const { data: membership, error: memberError } = await supabaseUser
    .from('workspace_members')
    .select('role')
    .eq('workspace_id', parsed.workspaceId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (memberError || !membership) {
    return jsonResponse(req, 403, { error: 'Unauthorized workspace access.' });
  }

  // 3. Per-user/workspace rate limiting
  const rateCheck = rateLimiter.check(parsed.workspaceId, user.id);
  if (!rateCheck.allowed) {
    return jsonResponse(req, 429, {
      error: 'Too many Sidekick requests. Please wait before trying again.',
      retryAfterSeconds: rateCheck.retryAfterSeconds,
    });
  }

  // 4. Server-only privileged client (used ONLY after auth + membership verification)
  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // --------------------------------------------------------------------------
  // ACTION: CANCEL
  // --------------------------------------------------------------------------
  if (parsed.action === 'cancel') {
    const { data: cancelledRows, error: cancelErr } = await supabaseAdmin.rpc('cancel_agent_run', {
      p_run_id: parsed.runId,
      p_workspace_id: parsed.workspaceId,
      p_user_id: user.id,
    });

    if (cancelErr) {
      return jsonResponse(req, 503, { error: 'Unable to cancel Sidekick run.' });
    }

    if (Array.isArray(cancelledRows) && cancelledRows.length > 0) {
      return jsonResponse(req, 200, { run: cancelledRows[0] });
    }

    // Check if run exists and is already in a terminal state (idempotent return)
    const { data: existingRun, error: fetchErr } = await supabaseUser
      .from('agent_runs')
      .select('*')
      .eq('id', parsed.runId)
      .eq('workspace_id', parsed.workspaceId)
      .eq('created_by', user.id)
      .maybeSingle();

    if (fetchErr) {
      return jsonResponse(req, 503, { error: 'Unable to inspect Sidekick run.' });
    }
    if (!existingRun) {
      return jsonResponse(req, 404, { error: 'Sidekick run not found.' });
    }

    return jsonResponse(req, 200, { run: existingRun });
  }

  // --------------------------------------------------------------------------
  // ACTION: START
  // --------------------------------------------------------------------------
  if (parsed.action === 'start') {
    if (!openAiKey) {
      return jsonResponse(req, 503, { error: 'AI provider configuration is unavailable.' });
    }
    let conversationId = parsed.agentConversationId;

    if (conversationId) {
      const { data: conv, error: convErr } = await supabaseUser
        .from('agent_conversations')
        .select('id')
        .eq('id', conversationId)
        .eq('workspace_id', parsed.workspaceId)
        .eq('user_id', user.id)
        .maybeSingle();

      if (convErr) {
        return jsonResponse(req, 503, { error: 'Unable to verify Sidekick conversation.' });
      }
      if (!conv) {
        return jsonResponse(req, 404, { error: 'Sidekick conversation not found.' });
      }
    } else {
      const title = parsed.prompt.slice(0, 80);
      const { data: createdConv, error: createConvErr } = await supabaseUser
        .from('agent_conversations')
        .insert({
          workspace_id: parsed.workspaceId,
          user_id: user.id,
          title,
        })
        .select('id')
        .single();

      if (createConvErr || !createdConv) {
        return jsonResponse(req, 503, { error: 'Unable to create Sidekick conversation.' });
      }
      conversationId = createdConv.id;
    }

    // Idempotency check for start
    const { data: existingRun, error: idempErr } = await supabaseAdmin
      .from('agent_runs')
      .select('*')
      .eq('workspace_id', parsed.workspaceId)
      .eq('created_by', user.id)
      .eq('idempotency_key', parsed.idempotencyKey)
      .maybeSingle();

    if (idempErr) {
      return jsonResponse(req, 503, { error: 'Unable to check run idempotency.' });
    }
    if (existingRun) {
      const { data: existingSteps } = await supabaseAdmin
        .from('agent_steps')
        .select('*')
        .eq('run_id', existingRun.id)
        .eq('workspace_id', parsed.workspaceId)
        .order('step_index', { ascending: true });

      return jsonResponse(req, 200, {
        idempotentReplay: true,
        agentConversationId: existingRun.agent_conversation_id,
        run: existingRun,
        steps: existingSteps || [],
      });
    }

    // Persistent concurrency limit per user/workspace
    const { count: activeCount, error: countErr } = await supabaseAdmin
      .from('agent_runs')
      .select('id', { count: 'exact', head: true })
      .eq('workspace_id', parsed.workspaceId)
      .eq('created_by', user.id)
      .in('status', ['queued', 'running', 'awaiting_approval']);

    if (countErr) {
      return jsonResponse(req, 503, { error: 'Unable to check active Sidekick runs.' });
    }
    if ((activeCount ?? 0) >= SIDEKICK_MAX_ACTIVE_RUNS_PER_USER) {
      return jsonResponse(req, 429, {
        error: 'Maximum concurrent Sidekick runs reached. Wait for or cancel an active run.',
      });
    }

    // Insert caller's user message via user-scoped RLS client
    const { error: userMsgErr } = await supabaseUser.from('agent_messages').insert({
      workspace_id: parsed.workspaceId,
      agent_conversation_id: conversationId,
      role: 'user',
      content: parsed.prompt,
    });
    if (userMsgErr) {
      return jsonResponse(req, 503, { error: 'Unable to persist user prompt.' });
    }

    // Create queued run via server-only admin client
    const { data: createdRun, error: createRunErr } = await supabaseAdmin
      .from('agent_runs')
      .insert({
        workspace_id: parsed.workspaceId,
        agent_conversation_id: conversationId,
        created_by: user.id,
        goal: parsed.prompt,
        status: 'queued',
        idempotency_key: parsed.idempotencyKey,
      })
      .select('*')
      .single();

    if (createRunErr || !createdRun) {
      return jsonResponse(req, 503, { error: 'Unable to initialize Sidekick run.' });
    }

    const leaseOwner = crypto.randomUUID();
    const { data: claimedRows, error: claimErr } = await supabaseAdmin.rpc('claim_agent_run', {
      p_run_id: createdRun.id,
      p_workspace_id: parsed.workspaceId,
      p_user_id: user.id,
      p_lease_owner: leaseOwner,
      p_lease_seconds: LEASE_DURATION_SECONDS,
    });

    if (claimErr || !Array.isArray(claimedRows) || claimedRows.length === 0) {
      return jsonResponse(req, 409, { error: 'Unable to claim Sidekick run.' });
    }

    try {
      const { data: recentMsgs } = await supabaseUser
        .from('agent_messages')
        .select('role, content')
        .eq('agent_conversation_id', conversationId)
        .eq('workspace_id', parsed.workspaceId)
        .order('created_at', { ascending: true })
        .limit(10);

      let planResult;
      try {
        planResult = await runPlannerTurn({
          openAiKey,
          openAiModel,
          goal: parsed.prompt,
          recentMessages: (recentMsgs || []) as Array<{ role: string; content: string }>,
        });
      } catch (err) {
        planResult = { ok: false as const, ...classifyProviderError(err) };
      }

      if (!planResult.ok) {
        const { data: failedRun } = await supabaseAdmin
          .from('agent_runs')
          .update({
            status: 'failed',
            last_error: planResult.message,
            completed_at: new Date().toISOString(),
          })
          .eq('id', createdRun.id)
          .eq('workspace_id', parsed.workspaceId)
          .eq('created_by', user.id)
          .select('*')
          .single();

        return jsonResponse(req, planResult.httpStatus, {
          error: planResult.message,
          agentConversationId: conversationId,
          run: failedRun || createdRun,
        });
      }

      // Check if user requested cancellation while provider call was in flight
      const { data: freshRun } = await supabaseAdmin
        .from('agent_runs')
        .select('cancel_requested')
        .eq('id', createdRun.id)
        .eq('workspace_id', parsed.workspaceId)
        .eq('created_by', user.id)
        .single();

      if (freshRun?.cancel_requested) {
        const { data: cancelledRun } = await supabaseAdmin
          .from('agent_runs')
          .update({
            status: 'cancelled',
            completed_at: new Date().toISOString(),
          })
          .eq('id', createdRun.id)
          .eq('workspace_id', parsed.workspaceId)
          .eq('created_by', user.id)
          .select('*')
          .single();

        return jsonResponse(req, 200, {
          agentConversationId: conversationId,
          run: cancelledRun,
          steps: [],
        });
      }

      const verifiedRole = (membership.role || 'viewer') as WorkspaceRole;
      const toolRecordsByIdx = new Map<
        number,
        Awaited<ReturnType<typeof executeBoundedToolSteps>>['records'][number]
      >();
      let turnCount = 1;
      let totalTokens = Number(planResult.usage?.totalTokens ?? 0);
      let finalReply = planResult.plan.assistantReply;

      const hasToolSteps = planResult.plan.steps.some((s) => s.kind === 'tool_call');
      if (hasToolSteps) {
        const toolExec = await executeBoundedToolSteps({
          ctx: {
            supabaseUser: supabaseUser as unknown as SupabaseUserClient,
            workspaceId: parsed.workspaceId,
            userId: user.id,
            role: verifiedRole,
          },
          steps: planResult.plan.steps,
          startStepIndex: 0,
          initialToolCallCount: 0,
          isCancelled: async () => {
            const { data: checkRun } = await supabaseAdmin
              .from('agent_runs')
              .select('cancel_requested')
              .eq('id', createdRun.id)
              .eq('workspace_id', parsed.workspaceId)
              .eq('created_by', user.id)
              .single();
            return Boolean(checkRun?.cancel_requested);
          },
        });

        for (const rec of toolExec.records) {
          toolRecordsByIdx.set(rec.stepIndex, rec);
        }

        if (toolExec.haltedReason === 'cancelled') {
          const { data: cancelledRun } = await supabaseAdmin
            .from('agent_runs')
            .update({ status: 'cancelled', completed_at: new Date().toISOString() })
            .eq('id', createdRun.id)
            .eq('workspace_id', parsed.workspaceId)
            .eq('created_by', user.id)
            .select('*')
            .single();

          return jsonResponse(req, 200, {
            agentConversationId: conversationId,
            run: cancelledRun,
            steps: [],
          });
        }

        if (toolExec.haltedReason === 'budget_exceeded') {
          const { data: failedRun } = await supabaseAdmin
            .from('agent_runs')
            .update({
              status: 'failed',
              last_error: 'Tool call budget exceeded.',
              completed_at: new Date().toISOString(),
            })
            .eq('id', createdRun.id)
            .eq('workspace_id', parsed.workspaceId)
            .eq('created_by', user.id)
            .select('*')
            .single();

          return jsonResponse(req, 429, {
            error: 'Tool call budget exceeded.',
            agentConversationId: conversationId,
            run: failedRun,
          });
        }

        const toolObservations = toolExec.records
          .filter((r) => r.serializedForModel !== null)
          .map((r) => ({
            toolName: r.toolName,
            serializedContext: r.serializedForModel as string,
          }));

        if (toolObservations.length > 0) {
          const synthGuard = checkExecutionGuard({
            status: 'running',
            cancelRequested: false,
            turnCount,
            totalTokens,
            toolCallCount: toolExec.toolCallCount,
          });
          if (synthGuard.allowed) {
            const synthResult = await runSynthesisTurn({
              openAiKey,
              openAiModel,
              goal: parsed.prompt,
              toolObservations,
            });
            turnCount += 1;
            if (synthResult.ok) {
              finalReply = synthResult.reply;
              totalTokens += Number(synthResult.usage?.totalTokens ?? 0);
            }
          }
        }
      }

      const stepRows = planResult.plan.steps.map((s, idx) => {
        const toolRec = toolRecordsByIdx.get(idx);
        if (toolRec) {
          return {
            workspace_id: parsed.workspaceId,
            run_id: createdRun.id,
            step_index: idx,
            kind: 'tool_call',
            tool_name: toolRec.toolName,
            tool_args_json: toolRec.sanitizedArgs,
            tool_result_summary_json: toolRec.logSummary,
            status: toolRec.status,
            error_message: toolRec.errorMessage,
            duration_ms: toolRec.durationMs,
            idempotency_key: `tool-step-${idx}`,
          };
        }
        return {
          workspace_id: parsed.workspaceId,
          run_id: createdRun.id,
          step_index: idx,
          kind: s.kind,
          tool_name: null,
          tool_args_json: { title: s.title, rationale: s.rationale },
          tool_result_summary_json: null,
          status: 'completed',
          error_message: null,
          duration_ms: null,
          idempotency_key: `plan-step-${idx}`,
        };
      });

      const { data: insertedSteps, error: stepsErr } = await supabaseAdmin
        .from('agent_steps')
        .insert(stepRows)
        .select('*');

      if (stepsErr) {
        await supabaseAdmin
          .from('agent_runs')
          .update({
            status: 'failed',
            last_error: 'Unable to persist Sidekick plan steps.',
            completed_at: new Date().toISOString(),
          })
          .eq('id', createdRun.id)
          .eq('workspace_id', parsed.workspaceId)
          .eq('created_by', user.id);

        return jsonResponse(req, 503, { error: 'Unable to persist Sidekick plan steps.' });
      }

      const { data: assistantMsg } = await supabaseAdmin
        .from('agent_messages')
        .insert({
          workspace_id: parsed.workspaceId,
          agent_conversation_id: conversationId,
          role: 'assistant',
          content: finalReply,
          run_id: createdRun.id,
        })
        .select('*')
        .single();

      const { data: completedRun } = await supabaseAdmin
        .from('agent_runs')
        .update({
          status: 'completed',
          plan_json: planResult.plan.steps,
          result_summary: planResult.plan.goalSummary,
          token_usage_json: planResult.usage
            ? { ...planResult.usage, totalTokens }
            : totalTokens > 0
              ? { totalTokens }
              : null,
          step_count: planResult.plan.steps.length,
          turn_count: turnCount,
          completed_at: new Date().toISOString(),
        })
        .eq('id', createdRun.id)
        .eq('workspace_id', parsed.workspaceId)
        .eq('created_by', user.id)
        .select('*')
        .single();

      return jsonResponse(req, 200, {
        agentConversationId: conversationId,
        run: completedRun,
        steps: insertedSteps || [],
        assistantMessage: assistantMsg || null,
      });
    } finally {
      await supabaseAdmin.rpc('release_agent_run_lease', {
        p_run_id: createdRun.id,
        p_workspace_id: parsed.workspaceId,
        p_user_id: user.id,
        p_lease_owner: leaseOwner,
      });
    }
  }

  // --------------------------------------------------------------------------
  // ACTION: STEP (Resumable bounded execution for queued/running runs)
  // --------------------------------------------------------------------------
  const leaseOwner = crypto.randomUUID();
  const { data: claimedRows, error: claimErr } = await supabaseAdmin.rpc('claim_agent_run', {
    p_run_id: parsed.runId,
    p_workspace_id: parsed.workspaceId,
    p_user_id: user.id,
    p_lease_owner: leaseOwner,
    p_lease_seconds: LEASE_DURATION_SECONDS,
  });

  if (claimErr) {
    return jsonResponse(req, 503, { error: 'Unable to claim Sidekick run.' });
  }
  if (!Array.isArray(claimedRows) || claimedRows.length === 0) {
    return jsonResponse(req, 409, {
      error: 'Sidekick run is already leased, cancelled, completed, or not found.',
    });
  }

  const run = claimedRows[0] as Record<string, any>;
  try {
    const currentTokens = Number(run.token_usage_json?.totalTokens ?? 0);
    const { data: existingSteps } = await supabaseAdmin
      .from('agent_steps')
      .select('step_index, kind')
      .eq('run_id', run.id)
      .eq('workspace_id', parsed.workspaceId);

    const allSteps = Array.isArray(existingSteps) ? existingSteps : [];
    const existingToolSteps = allSteps.filter(
      (s) => (s as Record<string, unknown>).kind === 'tool_call'
    );
    const maxStepIndex = allSteps.reduce(
      (max, s) => Math.max(max, Number((s as Record<string, unknown>).step_index ?? -1)),
      -1
    );

    const executedToolCount = existingToolSteps.length;
    const guard = checkExecutionGuard({
      status: run.status as AgentRunStatus,
      cancelRequested: Boolean(run.cancel_requested),
      turnCount: Number(run.turn_count ?? 0),
      totalTokens: Number.isFinite(currentTokens) ? currentTokens : 0,
      toolCallCount: executedToolCount,
    });

    if (!guard.allowed) {
      const { data: haltedRun } = await supabaseAdmin
        .from('agent_runs')
        .update({
          status: guard.terminalStatus,
          last_error: guard.terminalStatus === 'failed' ? guard.reason : null,
          completed_at: new Date().toISOString(),
        })
        .eq('id', run.id)
        .eq('workspace_id', parsed.workspaceId)
        .eq('created_by', user.id)
        .select('*')
        .single();

      return jsonResponse(req, guard.terminalStatus === 'cancelled' ? 200 : 429, {
        error: guard.terminalStatus === 'failed' ? guard.reason : undefined,
        run: haltedRun || run,
      });
    }

    const plannedSteps = Array.isArray(run.plan_json)
      ? (run.plan_json as SidekickPlannedStep[])
      : [];
    const executedIndices = new Set(
      existingToolSteps.map((s) => Number((s as Record<string, unknown>).step_index))
    );
    const pendingToolSteps = plannedSteps.filter(
      (s, idx) => s?.kind === 'tool_call' && !executedIndices.has(idx)
    );

    if (pendingToolSteps.length > 0) {
      const toolExec = await executeBoundedToolSteps({
        ctx: {
          supabaseUser: supabaseUser as unknown as SupabaseUserClient,
          workspaceId: parsed.workspaceId,
          userId: user.id,
          role: (membership.role || 'viewer') as WorkspaceRole,
        },
        steps: pendingToolSteps,
        startStepIndex: maxStepIndex + 1,
        initialToolCallCount: executedToolCount,
        isCancelled: async () => {
          const { data: checkRun } = await supabaseAdmin
            .from('agent_runs')
            .select('cancel_requested')
            .eq('id', run.id)
            .eq('workspace_id', parsed.workspaceId)
            .eq('created_by', user.id)
            .single();
          return Boolean(checkRun?.cancel_requested);
        },
      });

      if (toolExec.records.length > 0) {
        await supabaseAdmin.from('agent_steps').insert(
          toolExec.records.map((rec) => ({
            workspace_id: parsed.workspaceId,
            run_id: run.id,
            step_index: rec.stepIndex,
            kind: 'tool_call',
            tool_name: rec.toolName,
            tool_args_json: rec.sanitizedArgs,
            tool_result_summary_json: rec.logSummary,
            status: rec.status,
            error_message: rec.errorMessage,
            duration_ms: rec.durationMs,
            idempotency_key: `resumed-tool-step-${rec.stepIndex}`,
          }))
        );
      }

      if (toolExec.haltedReason === 'cancelled') {
        const { data: cancelledRun } = await supabaseAdmin
          .from('agent_runs')
          .update({ status: 'cancelled', completed_at: new Date().toISOString() })
          .eq('id', run.id)
          .eq('workspace_id', parsed.workspaceId)
          .eq('created_by', user.id)
          .select('*')
          .single();
        return jsonResponse(req, 200, { agentConversationId: run.agent_conversation_id, run: cancelledRun || run });
      }

      if (toolExec.haltedReason === 'budget_exceeded') {
        const { data: failedRun } = await supabaseAdmin
          .from('agent_runs')
          .update({
            status: 'failed',
            last_error: 'Tool call budget exceeded.',
            completed_at: new Date().toISOString(),
          })
          .eq('id', run.id)
          .eq('workspace_id', parsed.workspaceId)
          .eq('created_by', user.id)
          .select('*')
          .single();
        return jsonResponse(req, 429, {
          error: 'Tool call budget exceeded.',
          agentConversationId: run.agent_conversation_id,
          run: failedRun || run,
        });
      }
    }

    const { data: completedRun } = await supabaseAdmin
      .from('agent_runs')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
      })
      .eq('id', run.id)
      .eq('workspace_id', parsed.workspaceId)
      .eq('created_by', user.id)
      .select('*')
      .single();

    return jsonResponse(req, 200, {
      agentConversationId: run.agent_conversation_id,
      run: completedRun || run,
    });
  } finally {
    await supabaseAdmin.rpc('release_agent_run_lease', {
      p_run_id: run.id,
      p_workspace_id: parsed.workspaceId,
      p_user_id: user.id,
      p_lease_owner: leaseOwner,
    });
  }
});
