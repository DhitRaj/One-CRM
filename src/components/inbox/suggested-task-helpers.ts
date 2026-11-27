import type { Task } from '../../types';
import type { AISuggestedTask } from '../../types/ai-brain';
import { CANONICAL_DEMO_WORKSPACE_ID } from './price-badge-helpers';

export interface SuggestedTaskIdentityParams {
  isDemoMode: boolean;
  workspaceId: string | null | undefined;
  conversationId: string | null | undefined;
  task: Pick<AISuggestedTask, 'title' | 'type'> | null | undefined;
}

function isValidIdentifier(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.trim().length > 0 &&
    value.trim() === value
  );
}

/**
 * Normalizes a task title consistently for both composite lifecycle keys
 * and persisted task deduplication.
 */
export function normalizeTaskTitle(title: unknown): string {
  if (typeof title !== 'string') {
    return '';
  }
  return title.trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Builds a collision-free composite identity key for an AI-suggested task
 * scoped by mode, workspace, conversation, task type, and normalized title.
 * Returns null (fail-closed) if context or task fields are invalid.
 */
export function buildSuggestedTaskIdentity(
  params: SuggestedTaskIdentityParams
): string | null {
  const { isDemoMode, workspaceId, conversationId, task } = params;

  if (typeof isDemoMode !== 'boolean') {
    return null;
  }
  if (!isValidIdentifier(workspaceId) || !isValidIdentifier(conversationId)) {
    return null;
  }
  if (isDemoMode) {
    if (workspaceId !== CANONICAL_DEMO_WORKSPACE_ID) {
      return null;
    }
  } else {
    if (
      workspaceId === CANONICAL_DEMO_WORKSPACE_ID ||
      workspaceId === 'demo-workspace'
    ) {
      return null;
    }
  }

  if (!task || typeof task !== 'object' || !isValidIdentifier(task.type)) {
    return null;
  }

  const normalizedTitle = normalizeTaskTitle(task.title);
  if (!normalizedTitle) {
    return null;
  }

  return JSON.stringify([
    isDemoMode ? 'demo' : 'auth',
    workspaceId,
    conversationId,
    task.type,
    normalizedTitle,
  ]);
}

/**
 * Checks whether a suggested task has already been created in the exact
 * scoped lifecycle set or in the active conversation's workspace task list.
 */
export function isSuggestedTaskAlreadyCreated(params: {
  identityKey: string | null;
  conversationId: string | null | undefined;
  task: Pick<AISuggestedTask, 'title' | 'type'> | null | undefined;
  createdTaskKeys: ReadonlySet<string>;
  tasks: ReadonlyArray<Pick<Task, 'conversationId' | 'title' | 'type'>>;
}): boolean {
  const { identityKey, conversationId, task, createdTaskKeys, tasks } = params;

  if (!identityKey || !isValidIdentifier(conversationId) || !task) {
    return false;
  }
  if (createdTaskKeys.has(identityKey)) {
    return true;
  }

  const normalizedTitle = normalizeTaskTitle(task.title);
  if (!normalizedTitle) {
    return false;
  }

  return tasks.some(
    (t) =>
      t.conversationId === conversationId &&
      t.type === task.type &&
      normalizeTaskTitle(t.title) === normalizedTitle
  );
}

/**
 * Synchronous ref-backed lock acquisition to prevent rapid duplicate clicks
 * before React state commits.
 */
export function acquireSuggestedTaskLock(
  locks: Map<string, number>,
  identityKey: string | null,
  token: number
): boolean {
  if (!identityKey || locks.has(identityKey)) {
    return false;
  }
  locks.set(identityKey, token);
  return true;
}

/**
 * Ownership-checked lock release so stale async cleanup cannot remove
 * a newer lock for the same identity key.
 */
export function releaseSuggestedTaskLock(
  locks: Map<string, number>,
  identityKey: string | null,
  token: number
): boolean {
  if (!identityKey || locks.get(identityKey) !== token) {
    return false;
  }
  locks.delete(identityKey);
  return true;
}
