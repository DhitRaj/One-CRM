import type { Conversation, Message, Task } from '../types';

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
