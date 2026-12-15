import type { AIDraftResponse } from '../../types/ai-brain';
import { isDraftBoundToContext } from './price-badge-helpers';

export interface AIGenerationLifecycleState {
  activeRequestId: number | null;
  nextRequestId: number;
}

export const INITIAL_AI_GENERATION_STATE: AIGenerationLifecycleState = {
  activeRequestId: null,
  nextRequestId: 1,
};

/**
 * Starts a new AI generation request and assigns it a unique monotonic ID.
 */
export function startGeneration(state: AIGenerationLifecycleState): {
  nextState: AIGenerationLifecycleState;
  requestId: number;
} {
  const requestId = state.nextRequestId;
  return {
    requestId,
    nextState: {
      activeRequestId: requestId,
      nextRequestId: requestId + 1,
    },
  };
}

/**
 * Invalidates any in-flight AI generation request (e.g. on workspace, mode,
 * or conversation change) and immediately releases the loading lock.
 */
export function invalidateGeneration(
  state: AIGenerationLifecycleState
): AIGenerationLifecycleState {
  if (state.activeRequestId === null) {
    return state;
  }
  return {
    activeRequestId: null,
    nextRequestId: state.nextRequestId + 1,
  };
}

/**
 * Completes an AI generation request, releasing the loading lock ONLY if
 * requestId is still the active request owner.
 */
export function finishGeneration(
  state: AIGenerationLifecycleState,
  requestId: number
): AIGenerationLifecycleState {
  if (state.activeRequestId !== requestId) {
    return state;
  }
  return {
    ...state,
    activeRequestId: null,
  };
}

/**
 * Verifies both request ownership and strict context binding before applying
 * an async AI generation result to Inbox UI state.
 */
export function shouldApplyGenerationResult(params: {
  state: AIGenerationLifecycleState;
  requestId: number;
  targetConversationId: string;
  targetWorkspaceId: string;
  targetIsDemoMode: boolean;
  currentConversationId: string | null | undefined;
  currentWorkspaceId: string | null | undefined;
  currentIsDemoMode: boolean;
  draft: AIDraftResponse | null | undefined;
}): boolean {
  const {
    state,
    requestId,
    targetConversationId,
    targetWorkspaceId,
    targetIsDemoMode,
    currentConversationId,
    currentWorkspaceId,
    currentIsDemoMode,
    draft,
  } = params;

  if (state.activeRequestId !== requestId) {
    return false;
  }
  if (
    currentConversationId !== targetConversationId ||
    currentWorkspaceId !== targetWorkspaceId ||
    currentIsDemoMode !== targetIsDemoMode
  ) {
    return false;
  }

  return isDraftBoundToContext({
    draft,
    activeConversationId: currentConversationId,
    activeWorkspaceId: currentWorkspaceId,
    isDemoMode: currentIsDemoMode,
  });
}

export function hasValidCustomerMessage(
  messages: ReadonlyArray<{ sender?: string; text?: string }> | null | undefined
): boolean {
  if (!Array.isArray(messages) || messages.length === 0) {
    return false;
  }
  return messages.some(
    (m) => m?.sender === 'customer' && typeof m.text === 'string' && m.text.trim().length > 0
  );
}
