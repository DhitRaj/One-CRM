import type { Conversation, Message, Task } from '../types';
import type { WorkspaceRecord } from '../services/workspace.service';

export interface SendMessageServiceResult {
  data: Message | null;
  error: Error | null;
}

export interface CreateTaskServiceResult {
  data: Task | null;
  error: Error | null;
}

export interface MutationServiceResult {
  error: Error | null;
}

export function appendOptimisticMessage(
  conversations: Conversation[],
  conversationId: string,
  optimisticMessage: Message,
  sender: 'human' | 'customer'
): Conversation[] {
  return conversations.map((conv) => {
    if (conv.id !== conversationId) return conv;
    const msgWithChannel: Message = { ...optimisticMessage, channel: conv.channel };
    return {
      ...conv,
      messages: [...conv.messages, msgWithChannel],
      lastMessageText: msgWithChannel.text,
      lastMessageTimestamp: msgWithChannel.timestamp,
      status: sender === 'human' ? 'open' : conv.status,
      unread: sender === 'customer'
    };
  });
}

export function reconcilePersistedMessage(
  conversations: Conversation[],
  conversationId: string,
  tempId: string,
  persisted: Message
): Conversation[] {
  return conversations.map((conv) => {
    if (conv.id !== conversationId) return conv;
    return {
      ...conv,
      messages: conv.messages.map((m) => (m.id === tempId ? persisted : m))
    };
  });
}

export function rollbackFailedMessage(
  conversations: Conversation[],
  conversationId: string,
  tempId: string,
  previousConvMeta?: Pick<Conversation, 'status' | 'unread' | 'lastMessageText' | 'lastMessageTimestamp'>
): Conversation[] {
  return conversations.map((conv) => {
    if (conv.id !== conversationId) return conv;
    const hadTemp = conv.messages.some((m) => m.id === tempId);
    if (!hadTemp) return conv;

    const remaining = conv.messages.filter((m) => m.id !== tempId);
    const lastRemaining = remaining[remaining.length - 1];
    const lastBeforeRollback = conv.messages[conv.messages.length - 1];
    const tempWasLatest = lastBeforeRollback?.id === tempId;

    return {
      ...conv,
      messages: remaining,
      lastMessageText: tempWasLatest
        ? (lastRemaining?.text ?? previousConvMeta?.lastMessageText ?? '')
        : conv.lastMessageText,
      lastMessageTimestamp: tempWasLatest
        ? (lastRemaining?.timestamp ?? previousConvMeta?.lastMessageTimestamp ?? '')
        : conv.lastMessageTimestamp,
      status: tempWasLatest && previousConvMeta ? previousConvMeta.status : conv.status,
      unread: tempWasLatest && previousConvMeta ? previousConvMeta.unread : conv.unread
    };
  });
}

export function reconcileCreatedTask(
  tasks: Task[],
  tempId: string,
  persisted: Task
): Task[] {
  return tasks.map((t) => (t.id === tempId ? persisted : t));
}

export function rollbackCreatedTask(tasks: Task[], tempId: string): Task[] {
  return tasks.filter((t) => t.id !== tempId);
}

export interface TaskFieldLedgerEntry {
  confirmedValue: unknown;
  confirmedVersion: number;
  nextVersion: number;
  pending: Array<{ version: number; value: unknown }>;
}

export type TaskFieldLedger = Map<string, TaskFieldLedgerEntry>;

export function beginTaskFieldMutations(
  ledger: TaskFieldLedger,
  taskId: string,
  existingTask: Task | undefined,
  updates: Partial<Task>
): Record<string, number> {
  const captured: Record<string, number> = {};
  for (const key of Object.keys(updates) as Array<keyof Task>) {
    if (updates[key] === undefined) continue;
    const mapKey = `${taskId}:${key}`;
    let entry = ledger.get(mapKey);
    if (!entry) {
      entry = {
        confirmedValue: existingTask ? existingTask[key] : undefined,
        confirmedVersion: 0,
        nextVersion: 0,
        pending: []
      };
      ledger.set(mapKey, entry);
    }
    const version = ++entry.nextVersion;
    entry.pending.push({ version, value: updates[key] });
    captured[key] = version;
  }
  return captured;
}

export function settleTaskFieldMutations(
  ledger: TaskFieldLedger,
  taskId: string,
  updates: Partial<Task>,
  capturedVersions: Record<string, number>,
  ok: boolean
): Partial<Task> {
  const reconcilePatch: Partial<Task> = {};

  for (const key of Object.keys(capturedVersions) as Array<keyof Task>) {
    const mapKey = `${taskId}:${key}`;
    const entry = ledger.get(mapKey);
    if (!entry) continue;

    const version = capturedVersions[key];
    entry.pending = entry.pending.filter((p) => p.version !== version);

    if (ok && version > entry.confirmedVersion) {
      entry.confirmedVersion = version;
      entry.confirmedValue = updates[key];
    }

    const newerPending = entry.pending.filter((p) => p.version > entry.confirmedVersion);
    if (newerPending.length > 0) {
      (reconcilePatch as Record<string, unknown>)[key] = newerPending[newerPending.length - 1].value;
    } else {
      (reconcilePatch as Record<string, unknown>)[key] = entry.confirmedValue;
    }

    if (entry.pending.length === 0) {
      ledger.delete(mapKey);
    }
  }

  return reconcilePatch;
}

export function applyTaskPatch(
  tasks: Task[],
  taskId: string,
  updates: Partial<Task>
): Task[] {
  if (Object.keys(updates).length === 0) return tasks;
  return tasks.map((t) => (t.id === taskId ? { ...t, ...updates } : t));
}

export function restoreDeletedTask(
  tasks: Task[],
  deletedTask: Task,
  originalIndex: number,
  concurrentSucceededPatch?: Partial<Task>
): Task[] {
  if (tasks.some((t) => t.id === deletedTask.id)) {
    return tasks;
  }
  const restored = concurrentSucceededPatch
    ? { ...deletedTask, ...concurrentSucceededPatch }
    : deletedTask;
  const idx = Math.max(0, Math.min(originalIndex, tasks.length));
  return [...tasks.slice(0, idx), restored, ...tasks.slice(idx)];
}

export async function runWithLivePersistence<T extends { error: Error | null }>(
  isLiveMode: boolean,
  operation: () => Promise<T>
): Promise<{ ok: boolean; result: T | null }> {
  if (!isLiveMode) {
    return { ok: true, result: null };
  }
  try {
    const result = await operation();
    if (result.error) {
      return { ok: false, result };
    }
    return { ok: true, result };
  } catch {
    return { ok: false, result: null };
  }
}

export type DataOriginMode = 'demo' | 'authenticated';

export interface DemoPersistencePolicyInput {
  isDemoMode: boolean;
  previousIsDemoMode: boolean;
  isTransitioningToDemo: boolean;
  dataOriginMode: DataOriginMode;
}

/**
 * Ensures localStorage `nexora_*` demo keys are written ONLY in steady-state Demo Mode
 * when the current React state originated from Demo Mode (blocking Auth -> Demo transition leaks).
 */
export function shouldPersistDemoStorage(input: DemoPersistencePolicyInput): boolean {
  return (
    input.isDemoMode &&
    input.previousIsDemoMode &&
    !input.isTransitioningToDemo &&
    input.dataOriginMode === 'demo'
  );
}

export function persistDemoEntries(
  policy: DemoPersistencePolicyInput,
  entries: ReadonlyArray<readonly [string, unknown]>,
  saveFn: (key: string, value: unknown) => void
): boolean {
  if (!shouldPersistDemoStorage(policy)) {
    return false;
  }
  for (const [key, value] of entries) {
    saveFn(key, value);
  }
  return true;
}

export interface RemoteServiceResult<T> {
  data: T;
  error: Error | null;
}

export interface ResolvedCollection<T> {
  ok: boolean;
  data: T[] | null;
}

export interface ResolvedSingleton<T> {
  ok: boolean;
  data: T | null;
}

/**
 * Distinguishes a valid empty array (`{ data: [], error: null }`) from a failed or malformed response.
 */
export function resolveRemoteCollection<T>(
  res: RemoteServiceResult<T[] | null | undefined> | null | undefined
): ResolvedCollection<T> {
  if (!res || res.error || !Array.isArray(res.data)) {
    return { ok: false, data: null };
  }
  return { ok: true, data: res.data };
}

export function resolveRemoteSingleton<T>(
  res: RemoteServiceResult<T | null | undefined> | null | undefined
): ResolvedSingleton<T> {
  if (!res || res.error) {
    return { ok: false, data: null };
  }
  return { ok: true, data: res.data ?? null };
}

export function unwrapSettledResult<T>(
  settled: PromiseSettledResult<RemoteServiceResult<T>>
): RemoteServiceResult<T | null> {
  if (settled.status === 'fulfilled') {
    return settled.value;
  }
  return {
    data: null,
    error: settled.reason instanceof Error ? settled.reason : new Error('Remote fetch failed')
  };
}

export interface WorkspaceHydrationState {
  activeRequestId: number;
  activeWorkspaceId: string | null;
  isAuthenticatedActive: boolean;
}

export interface HydrationAuthorizationCheck {
  requestId: number;
  workspaceId: string;
}

export function createWorkspaceHydrationState(
  workspaceId: string | null = null,
  isAuthenticatedActive = false
): WorkspaceHydrationState {
  return {
    activeRequestId: 0,
    activeWorkspaceId: workspaceId,
    isAuthenticatedActive
  };
}

export function beginWorkspaceHydrationRequest(
  state: WorkspaceHydrationState,
  workspaceId: string,
  isAuthenticatedActive: boolean
): number | null {
  if (!isAuthenticatedActive || !workspaceId) {
    return null;
  }
  state.activeRequestId += 1;
  state.activeWorkspaceId = workspaceId;
  state.isAuthenticatedActive = true;
  return state.activeRequestId;
}

export function invalidateWorkspaceHydration(
  state: WorkspaceHydrationState,
  nextWorkspaceId: string | null,
  isAuthenticatedActive: boolean
): void {
  state.activeRequestId += 1;
  state.activeWorkspaceId = nextWorkspaceId;
  state.isAuthenticatedActive = isAuthenticatedActive;
}

export function isWorkspaceHydrationAuthorized(
  state: WorkspaceHydrationState,
  check: HydrationAuthorizationCheck
): boolean {
  return (
    state.isAuthenticatedActive &&
    state.activeRequestId === check.requestId &&
    state.activeWorkspaceId === check.workspaceId
  );
}

export type AuthenticatedWorkspaceStatus = 'loading' | 'ready' | 'empty' | 'error' | 'demo';

export interface ResolvedWorkspaceSelection {
  status: 'ready' | 'empty' | 'error';
  workspaces: WorkspaceRecord[];
  currentWorkspace: WorkspaceRecord | null;
  errorMessage: string | null;
}

const VALID_WORKSPACE_ROLES = new Set(['owner', 'admin', 'agent', 'viewer']);

function isValidWorkspaceRecord(item: unknown): item is WorkspaceRecord {
  if (!item || typeof item !== 'object') return false;
  const rec = item as Record<string, unknown>;
  return (
    typeof rec.id === 'string' &&
    rec.id.trim().length > 0 &&
    typeof rec.name === 'string' &&
    typeof rec.slug === 'string' &&
    typeof rec.role === 'string' &&
    VALID_WORKSPACE_ROLES.has(rec.role) &&
    typeof rec.created_at === 'string'
  );
}

/**
 * Fail-closed workspace resolution for authenticated sessions.
 * Never falls back to DEMO_WORKSPACE or activates Demo Mode on empty, failed, or malformed responses.
 */
export function resolveAuthenticatedWorkspaces(
  response: { data: unknown; error: Error | null } | null | undefined,
  previousWorkspaceId?: string | null
): ResolvedWorkspaceSelection {
  if (!response || response.error) {
    return {
      status: 'error',
      workspaces: [],
      currentWorkspace: null,
      errorMessage: 'Unable to load your workspaces. Please try again.'
    };
  }

  if (!Array.isArray(response.data)) {
    return {
      status: 'error',
      workspaces: [],
      currentWorkspace: null,
      errorMessage: 'Received an unexpected workspace response. Please try again.'
    };
  }

  const validWorkspaces = response.data.filter(isValidWorkspaceRecord);
  if (response.data.length > 0 && validWorkspaces.length !== response.data.length) {
    return {
      status: 'error',
      workspaces: [],
      currentWorkspace: null,
      errorMessage: 'Received an unexpected workspace response. Please try again.'
    };
  }

  if (validWorkspaces.length === 0) {
    return {
      status: 'empty',
      workspaces: [],
      currentWorkspace: null,
      errorMessage: null
    };
  }

  const preserved = previousWorkspaceId
    ? validWorkspaces.find((w) => w.id === previousWorkspaceId)
    : undefined;

  return {
    status: 'ready',
    workspaces: validWorkspaces,
    currentWorkspace: preserved ?? validWorkspaces[0],
    errorMessage: null
  };
}
