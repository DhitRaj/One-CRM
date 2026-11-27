import { CANONICAL_DEMO_WORKSPACE_ID } from './price-badge-helpers';

export interface CustomerPanelContextInput {
  isDemoMode: boolean;
  workspaceId: string | null | undefined;
  conversationId: string | null | undefined;
  customerId: string | null | undefined;
}

export interface PanelSubmissionLock {
  activeToken: number | null;
  nextToken: number;
}

export interface BoundPanelNoteState {
  text: string;
  contextKey: string | null;
  submittingRequestId: number | null;
}

export interface BoundQuickTaskState {
  isOpen: boolean;
  title: string;
  contextKey: string | null;
  submittingRequestId: number | null;
}

export const EMPTY_PANEL_NOTE_STATE: BoundPanelNoteState = {
  text: '',
  contextKey: null,
  submittingRequestId: null,
};

export const EMPTY_QUICK_TASK_STATE: BoundQuickTaskState = {
  isOpen: false,
  title: '',
  contextKey: null,
  submittingRequestId: null,
};

export function createPanelSubmissionLock(): PanelSubmissionLock {
  return {
    activeToken: null,
    nextToken: 1,
  };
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
 * Builds a deterministic, collision-free context key binding Customer Intelligence
 * Panel drafts to mode, workspace, conversation, and customer.
 * Fails closed (returns null) if any part of the context is missing or inconsistent.
 */
export function buildCustomerPanelContextKey(
  input: CustomerPanelContextInput
): string | null {
  const { isDemoMode, workspaceId, conversationId, customerId } = input;

  if (typeof isDemoMode !== 'boolean') {
    return null;
  }
  if (
    !isValidIdentifier(workspaceId) ||
    !isValidIdentifier(conversationId) ||
    !isValidIdentifier(customerId)
  ) {
    return null;
  }

  if (isDemoMode) {
    if (workspaceId !== CANONICAL_DEMO_WORKSPACE_ID) {
      return null;
    }
  } else if (
    workspaceId === CANONICAL_DEMO_WORKSPACE_ID ||
    workspaceId === 'demo-workspace'
  ) {
    return null;
  }

  return JSON.stringify([
    isDemoMode ? 'demo' : 'auth',
    workspaceId,
    conversationId,
    customerId,
  ]);
}

// ============================================================================
// Customer Note Draft & Async Lifecycle
// ============================================================================

export function setPanelNoteDraft(
  state: BoundPanelNoteState,
  text: string,
  contextKey: string | null
): BoundPanelNoteState {
  if (!contextKey || typeof text !== 'string') {
    return EMPTY_PANEL_NOTE_STATE;
  }
  return {
    text,
    contextKey,
    submittingRequestId: state.contextKey === contextKey ? state.submittingRequestId : null,
  };
}

export function reconcilePanelNoteOnContextChange(
  state: BoundPanelNoteState,
  nextContextKey: string | null
): BoundPanelNoteState {
  if (!nextContextKey || state.contextKey !== nextContextKey) {
    return EMPTY_PANEL_NOTE_STATE;
  }
  return state;
}

export function beginPanelNoteSubmission(
  state: BoundPanelNoteState,
  activeContextKey: string | null,
  lock: PanelSubmissionLock
):
  | {
      ok: true;
      token: number;
      targetContextKey: string;
      text: string;
      nextState: BoundPanelNoteState;
    }
  | { ok: false; reason: 'invalid_context' | 'empty_text' | 'in_flight' } {
  if (!activeContextKey || state.contextKey !== activeContextKey) {
    return { ok: false, reason: 'invalid_context' };
  }
  if (!state.text.trim()) {
    return { ok: false, reason: 'empty_text' };
  }
  if (lock.activeToken !== null) {
    return { ok: false, reason: 'in_flight' };
  }

  const token = lock.nextToken;
  lock.activeToken = token;
  lock.nextToken += 1;

  return {
    ok: true,
    token,
    targetContextKey: activeContextKey,
    text: state.text,
    nextState: {
      ...state,
      submittingRequestId: token,
    },
  };
}

export function completePanelNoteSubmission(
  state: BoundPanelNoteState,
  lock: PanelSubmissionLock,
  token: number,
  targetContextKey: string,
  succeeded: boolean
): BoundPanelNoteState {
  const isLockOwner = lock.activeToken === token;
  if (isLockOwner) {
    lock.activeToken = null;
  }

  if (!isLockOwner || state.contextKey !== targetContextKey) {
    return state;
  }

  if (succeeded) {
    return {
      text: '',
      contextKey: targetContextKey,
      submittingRequestId: null,
    };
  }

  return {
    ...state,
    submittingRequestId: null,
  };
}

// ============================================================================
// Quick-Task Draft & Async Lifecycle
// ============================================================================

export function setQuickTaskFormOpen(
  state: BoundQuickTaskState,
  isOpen: boolean,
  contextKey: string | null
): BoundQuickTaskState {
  if (!contextKey) {
    return EMPTY_QUICK_TASK_STATE;
  }
  if (!isOpen) {
    return EMPTY_QUICK_TASK_STATE;
  }
  return {
    isOpen: true,
    title: state.contextKey === contextKey ? state.title : '',
    contextKey,
    submittingRequestId: state.contextKey === contextKey ? state.submittingRequestId : null,
  };
}

export function setQuickTaskDraftTitle(
  state: BoundQuickTaskState,
  title: string,
  contextKey: string | null
): BoundQuickTaskState {
  if (!contextKey || typeof title !== 'string') {
    return EMPTY_QUICK_TASK_STATE;
  }
  return {
    isOpen: state.contextKey === contextKey ? state.isOpen : true,
    title,
    contextKey,
    submittingRequestId: state.contextKey === contextKey ? state.submittingRequestId : null,
  };
}

export function reconcileQuickTaskOnContextChange(
  state: BoundQuickTaskState,
  nextContextKey: string | null
): BoundQuickTaskState {
  if (!nextContextKey || state.contextKey !== nextContextKey) {
    return EMPTY_QUICK_TASK_STATE;
  }
  return state;
}

export function beginQuickTaskSubmission(
  state: BoundQuickTaskState,
  activeContextKey: string | null,
  lock: PanelSubmissionLock
):
  | {
      ok: true;
      token: number;
      targetContextKey: string;
      title: string;
      nextState: BoundQuickTaskState;
    }
  | { ok: false; reason: 'invalid_context' | 'empty_title' | 'in_flight' } {
  if (!activeContextKey || state.contextKey !== activeContextKey) {
    return { ok: false, reason: 'invalid_context' };
  }
  if (!state.title.trim()) {
    return { ok: false, reason: 'empty_title' };
  }
  if (lock.activeToken !== null) {
    return { ok: false, reason: 'in_flight' };
  }

  const token = lock.nextToken;
  lock.activeToken = token;
  lock.nextToken += 1;

  return {
    ok: true,
    token,
    targetContextKey: activeContextKey,
    title: state.title,
    nextState: {
      ...state,
      submittingRequestId: token,
    },
  };
}

export function completeQuickTaskSubmission(
  state: BoundQuickTaskState,
  lock: PanelSubmissionLock,
  token: number,
  targetContextKey: string,
  succeeded: boolean
): BoundQuickTaskState {
  const isLockOwner = lock.activeToken === token;
  if (isLockOwner) {
    lock.activeToken = null;
  }

  if (!isLockOwner || state.contextKey !== targetContextKey) {
    return state;
  }

  if (succeeded) {
    return EMPTY_QUICK_TASK_STATE;
  }

  return {
    ...state,
    submittingRequestId: null,
  };
}

export function invalidatePanelSubmissionLock(lock: PanelSubmissionLock): void {
  lock.activeToken = null;
}
