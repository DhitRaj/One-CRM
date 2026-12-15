import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type {
  SidekickConversationSummary,
  SidekickMessage,
  SidekickRunPresentation,
  SidekickStep,
  SidekickStepStatus,
} from '../components/sidekick/sidekick-types';

export interface SidekickStartParams {
  workspaceId: string;
  agentConversationId?: string;
  prompt: string;
  idempotencyKey: string;
}

export interface SidekickStepParams {
  workspaceId: string;
  runId: string;
  idempotencyKey?: string;
}

export interface SidekickCancelParams {
  workspaceId: string;
  runId: string;
}

export interface SidekickEdgeStepRow {
  id?: string;
  step_index: number;
  kind: 'plan' | 'tool_call' | 'observation' | 'approval' | 'verify';
  tool_name?: string | null;
  tool_args_json?: Record<string, unknown> | null;
  tool_result_summary_json?: Record<string, unknown> | null;
  status: string;
  error_message?: string | null;
  duration_ms?: number | null;
}

export interface SidekickEdgeRunRow {
  id: string;
  workspace_id?: string;
  agent_conversation_id: string;
  goal: string;
  status: 'queued' | 'running' | 'awaiting_approval' | 'completed' | 'failed' | 'cancelled';
  result_summary?: string | null;
  last_error?: string | null;
  created_at?: string;
  completed_at?: string | null;
}

export interface SidekickEdgeMessageRow {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  run_id?: string | null;
  created_at: string;
}

export interface SidekickInvokeResult {
  data: unknown;
  error: unknown;
}

export type SidekickInvokeFn = (
  fnName: string,
  options: { body: Record<string, unknown> }
) => Promise<SidekickInvokeResult>;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidSidekickUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value);
}

function mapStepStatus(raw: unknown): SidekickStepStatus {
  if (raw === 'completed' || raw === 'running' || raw === 'failed' || raw === 'skipped') {
    return raw;
  }
  return 'pending';
}

function buildSafeStepDetail(row: SidekickEdgeStepRow): string | undefined {
  if (row.status === 'failed' && row.error_message) {
    return row.error_message.slice(0, 160);
  }
  if (row.kind === 'tool_call') {
    const summary = row.tool_result_summary_json;
    if (summary && typeof summary === 'object') {
      const count = summary.rowCount;
      const truncated = summary.truncated === true ? ' (truncated)' : '';
      if (typeof count === 'number') {
        return `Returned ${count} record${count === 1 ? '' : 's'}${truncated}`;
      }
    }
    return row.status === 'completed' ? 'Read-only query completed' : undefined;
  }
  const rationale = row.tool_args_json?.rationale;
  if (typeof rationale === 'string' && rationale.trim()) {
    return rationale.trim().slice(0, 180);
  }
  return undefined;
}

function buildStepTitle(row: SidekickEdgeStepRow): string {
  if (row.kind === 'tool_call' && row.tool_name) {
    return `Tool: ${row.tool_name}`;
  }
  const title = row.tool_args_json?.title;
  if (typeof title === 'string' && title.trim()) {
    return title.trim().slice(0, 140);
  }
  return `Step ${row.step_index + 1}`;
}

export function mapEdgeStepsToPresentation(rows: SidekickEdgeStepRow[]): SidekickStep[] {
  return [...rows]
    .sort((a, b) => a.step_index - b.step_index)
    .map((row) => ({
      id: row.id || `step-${row.step_index}`,
      title: buildStepTitle(row),
      detail: buildSafeStepDetail(row),
      status: mapStepStatus(row.status),
      kind: row.kind,
      toolName: row.tool_name ?? null,
      durationMs: row.duration_ms ?? null,
    }));
}

export function mapRunToPresentation(
  run: SidekickEdgeRunRow,
  steps: SidekickEdgeStepRow[]
): SidekickRunPresentation {
  return {
    id: run.id,
    goal: run.goal,
    planSummary: run.result_summary || undefined,
    steps: mapEdgeStepsToPresentation(steps),
    executionSummary:
      run.status === 'cancelled'
        ? 'Run cancelled.'
        : run.status === 'failed'
          ? run.last_error || 'Run failed.'
          : undefined,
  };
}

export async function extractSafeEdgeError(error: unknown, data: unknown): Promise<string> {
  if (data && typeof data === 'object' && 'error' in data) {
    const msg = (data as Record<string, unknown>).error;
    if (typeof msg === 'string' && msg.trim()) return msg.trim();
  }
  if (error && typeof error === 'object') {
    const errObj = error as { status?: number; message?: string; context?: Response };
    if (errObj.context && typeof errObj.context.json === 'function') {
      try {
        const body = (await errObj.context.clone().json()) as Record<string, unknown>;
        if (typeof body?.error === 'string' && body.error.trim()) {
          return body.error.trim();
        }
      } catch {
        // ignore JSON parse failure on error context
      }
    }
    const status = errObj.status ?? errObj.context?.status;
    if (status === 401) return 'Your session has expired. Please sign in again.';
    if (status === 403) return 'You are not authorized to access Sidekick in this workspace.';
    if (status === 429) return 'Sidekick rate or execution budget limit reached. Please wait a moment.';
    if (typeof errObj.message === 'string' && errObj.message.trim()) {
      return errObj.message.trim();
    }
  }
  return 'Unable to reach YADAVA Sidekick. Please try again.';
}

export const sidekickService = {
  async startRun(
    params: SidekickStartParams,
    invokeFn?: SidekickInvokeFn
  ): Promise<
    | {
        ok: true;
        agentConversationId: string;
        run: SidekickEdgeRunRow;
        steps: SidekickEdgeStepRow[];
        assistantMessage: SidekickEdgeMessageRow | null;
      }
    | { ok: false; error: string }
  > {
    if (!isSupabaseConfigured() && !invokeFn) {
      return { ok: false, error: 'Supabase is not configured.' };
    }
    if (!isValidSidekickUuid(params.workspaceId)) {
      return { ok: false, error: 'Invalid workspace context.' };
    }
    const prompt = params.prompt.trim();
    if (!prompt) {
      return { ok: false, error: 'Please enter an instruction before sending.' };
    }

    const body: Record<string, unknown> = {
      action: 'start',
      workspaceId: params.workspaceId,
      prompt,
      idempotencyKey: params.idempotencyKey,
    };
    if (params.agentConversationId && isValidSidekickUuid(params.agentConversationId)) {
      body.agentConversationId = params.agentConversationId;
    }

    const invoke =
      invokeFn ??
      ((fnName: string, options: { body: Record<string, unknown> }) =>
        supabase.functions.invoke(fnName, options));

    try {
      const { data, error } = await invoke('sidekick-agent', { body });
      if (error || !data || typeof data !== 'object') {
        return { ok: false, error: await extractSafeEdgeError(error, data) };
      }
      const payload = data as Record<string, unknown>;
      if (typeof payload.error === 'string' && payload.error.trim()) {
        return { ok: false, error: payload.error.trim() };
      }
      const run = payload.run as SidekickEdgeRunRow | undefined;
      if (!run || !run.id) {
        return { ok: false, error: 'Sidekick returned an incomplete run response.' };
      }
      return {
        ok: true,
        agentConversationId: String(payload.agentConversationId || run.agent_conversation_id),
        run,
        steps: Array.isArray(payload.steps) ? (payload.steps as SidekickEdgeStepRow[]) : [],
        assistantMessage: (payload.assistantMessage as SidekickEdgeMessageRow | null) ?? null,
      };
    } catch (err) {
      return { ok: false, error: await extractSafeEdgeError(err, null) };
    }
  },

  async stepRun(
    params: SidekickStepParams,
    invokeFn?: SidekickInvokeFn
  ): Promise<{ ok: true; run: SidekickEdgeRunRow } | { ok: false; error: string }> {
    if (!isSupabaseConfigured() && !invokeFn) {
      return { ok: false, error: 'Supabase is not configured.' };
    }
    if (!isValidSidekickUuid(params.workspaceId) || !isValidSidekickUuid(params.runId)) {
      return { ok: false, error: 'Invalid workspace or run context.' };
    }
    const invoke =
      invokeFn ??
      ((fnName: string, options: { body: Record<string, unknown> }) =>
        supabase.functions.invoke(fnName, options));

    try {
      const { data, error } = await invoke('sidekick-agent', {
        body: {
          action: 'step',
          workspaceId: params.workspaceId,
          runId: params.runId,
          ...(params.idempotencyKey ? { idempotencyKey: params.idempotencyKey } : {}),
        },
      });
      if (error || !data || typeof data !== 'object') {
        return { ok: false, error: await extractSafeEdgeError(error, data) };
      }
      const payload = data as Record<string, unknown>;
      const run = payload.run as SidekickEdgeRunRow | undefined;
      if (!run?.id) {
        return { ok: false, error: 'Unable to advance Sidekick run.' };
      }
      return { ok: true, run };
    } catch (err) {
      return { ok: false, error: await extractSafeEdgeError(err, null) };
    }
  },

  async cancelRun(
    params: SidekickCancelParams,
    invokeFn?: SidekickInvokeFn
  ): Promise<{ ok: true; run: SidekickEdgeRunRow } | { ok: false; error: string }> {
    if (!isSupabaseConfigured() && !invokeFn) {
      return { ok: false, error: 'Supabase is not configured.' };
    }
    if (!isValidSidekickUuid(params.workspaceId) || !isValidSidekickUuid(params.runId)) {
      return { ok: false, error: 'Invalid workspace or run context.' };
    }
    const invoke =
      invokeFn ??
      ((fnName: string, options: { body: Record<string, unknown> }) =>
        supabase.functions.invoke(fnName, options));

    try {
      const { data, error } = await invoke('sidekick-agent', {
        body: {
          action: 'cancel',
          workspaceId: params.workspaceId,
          runId: params.runId,
        },
      });
      if (error || !data || typeof data !== 'object') {
        return { ok: false, error: await extractSafeEdgeError(error, data) };
      }
      const payload = data as Record<string, unknown>;
      const run = payload.run as SidekickEdgeRunRow | undefined;
      if (!run?.id) {
        return { ok: false, error: 'Unable to cancel Sidekick run.' };
      }
      return { ok: true, run };
    } catch (err) {
      return { ok: false, error: await extractSafeEdgeError(err, null) };
    }
  },

  async listConversations(
    workspaceId: string,
    userId: string
  ): Promise<{ data: SidekickConversationSummary[]; error: string | null }> {
    if (!isSupabaseConfigured()) return { data: [], error: null };
    if (!isValidSidekickUuid(workspaceId) || !isValidSidekickUuid(userId)) {
      return { data: [], error: 'Invalid workspace or user context.' };
    }

    const { data, error } = await supabase
      .from('agent_conversations')
      .select('id, title, updated_at')
      .eq('workspace_id', workspaceId)
      .eq('user_id', userId)
      .order('updated_at', { ascending: false })
      .limit(20);

    if (error) {
      return { data: [], error: 'Unable to load Sidekick conversation history.' };
    }

    return {
      data: (data || []).map((row) => ({
        id: String(row.id),
        title: String(row.title || 'Sidekick conversation'),
        updatedAt: String(row.updated_at || new Date().toISOString()),
      })),
      error: null,
    };
  },

  async loadConversationThread(
    workspaceId: string,
    agentConversationId: string
  ): Promise<{ messages: SidekickMessage[]; error: string | null }> {
    if (!isSupabaseConfigured()) return { messages: [], error: null };
    if (!isValidSidekickUuid(workspaceId) || !isValidSidekickUuid(agentConversationId)) {
      return { messages: [], error: 'Invalid conversation context.' };
    }

    const [{ data: msgRows, error: msgErr }, { data: runRows, error: runErr }] = await Promise.all([
      supabase
        .from('agent_messages')
        .select('id, role, content, run_id, created_at')
        .eq('workspace_id', workspaceId)
        .eq('agent_conversation_id', agentConversationId)
        .order('created_at', { ascending: true }),
      supabase
        .from('agent_runs')
        .select('id, agent_conversation_id, goal, status, result_summary, last_error, created_at, completed_at')
        .eq('workspace_id', workspaceId)
        .eq('agent_conversation_id', agentConversationId)
        .order('created_at', { ascending: true }),
    ]);

    if (msgErr || runErr) {
      return { messages: [], error: 'Unable to load conversation messages.' };
    }

    const runMap = new Map<string, SidekickEdgeRunRow>();
    const runIds: string[] = [];
    for (const r of (runRows || []) as SidekickEdgeRunRow[]) {
      runMap.set(r.id, r);
      runIds.push(r.id);
    }

    const stepsByRun = new Map<string, SidekickEdgeStepRow[]>();
    if (runIds.length > 0) {
      const { data: stepRows } = await supabase
        .from('agent_steps')
        .select('id, run_id, step_index, kind, tool_name, tool_args_json, tool_result_summary_json, status, error_message, duration_ms')
        .eq('workspace_id', workspaceId)
        .in('run_id', runIds)
        .order('step_index', { ascending: true });

      for (const s of (stepRows || []) as Array<SidekickEdgeStepRow & { run_id: string }>) {
        const list = stepsByRun.get(s.run_id) || [];
        list.push(s);
        stepsByRun.set(s.run_id, list);
      }
    }

    const messages: SidekickMessage[] = ((msgRows || []) as SidekickEdgeMessageRow[]).map((m) => {
      const run = m.run_id ? runMap.get(m.run_id) : undefined;
      return {
        id: m.id,
        role: m.role,
        content: m.content,
        timestamp: m.created_at,
        isError: run?.status === 'failed',
        run: run ? mapRunToPresentation(run, stepsByRun.get(run.id) || []) : undefined,
      };
    });

    return { messages, error: null };
  },
};
