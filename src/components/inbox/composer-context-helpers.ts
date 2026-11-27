import type { AIDraftResponse } from '../../types/ai-brain';
import { isDraftBoundToContext } from './price-badge-helpers';

export interface BoundComposerState {
  text: string;
  conversationId: string | null;
}

export const EMPTY_COMPOSER_STATE: BoundComposerState = {
  text: '',
  conversationId: null,
};

export type ComposerSendValidationResult =
  | { ok: true; targetConversationId: string; text: string }
  | {
      ok: false;
      reason:
        | 'empty_text'
        | 'invalid_active_conversation'
        | 'unbound_composer'
        | 'conversation_mismatch';
    };

export type InsertDraftResult =
  | { ok: true; nextComposer: BoundComposerState }
  | {
      ok: false;
      nextComposer: BoundComposerState;
      reason: 'invalid_draft' | 'context_mismatch';
    };

export function isValidConversationId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.trim().length > 0 &&
    value.trim() === value
  );
}

/**
 * Binds typed Composer text to a validated conversation ID.
 * Fails closed to EMPTY_COMPOSER_STATE if the conversation ID is missing or invalid.
 */
export function createBoundComposerState(
  text: string,
  conversationId: string | null | undefined
): BoundComposerState {
  if (!isValidConversationId(conversationId) || typeof text !== 'string') {
    return EMPTY_COMPOSER_STATE;
  }
  return {
    text,
    conversationId,
  };
}

/**
 * Clears stale Composer state whenever the active conversation changes or becomes invalid.
 */
export function reconcileComposerOnConversationChange(
  composer: BoundComposerState,
  nextConversationId: string | null | undefined
): BoundComposerState {
  if (!isValidConversationId(nextConversationId)) {
    return EMPTY_COMPOSER_STATE;
  }
  if (composer.conversationId === nextConversationId) {
    return composer;
  }
  return EMPTY_COMPOSER_STATE;
}

/**
 * Validates an AI draft using isDraftBoundToContext and binds its replyText
 * strictly to draft.conversationId.
 */
export function bindInsertedDraftToComposer(params: {
  draft:
    | Pick<AIDraftResponse, 'conversationId' | 'workspaceId' | 'replyText'>
    | null
    | undefined;
  activeConversationId: string | null | undefined;
  activeWorkspaceId: string | null | undefined;
  isDemoMode: boolean;
}): InsertDraftResult {
  const { draft, activeConversationId, activeWorkspaceId, isDemoMode } = params;

  if (!draft || typeof draft.replyText !== 'string') {
    return {
      ok: false,
      nextComposer: EMPTY_COMPOSER_STATE,
      reason: 'invalid_draft',
    };
  }

  const isBound = isDraftBoundToContext({
    draft,
    activeConversationId,
    activeWorkspaceId,
    isDemoMode,
  });

  if (!isBound) {
    return {
      ok: false,
      nextComposer: EMPTY_COMPOSER_STATE,
      reason: 'context_mismatch',
    };
  }

  return {
    ok: true,
    nextComposer: createBoundComposerState(draft.replyText, draft.conversationId),
  };
}

/**
 * Fail-closed send-time validation: refuses dispatch unless activeConversationId
 * is valid, composerState is bound to that exact conversation, and text is non-empty.
 */
export function validateComposerSend(
  composer: BoundComposerState,
  activeConversationId: string | null | undefined
): ComposerSendValidationResult {
  if (!isValidConversationId(activeConversationId)) {
    return { ok: false, reason: 'invalid_active_conversation' };
  }
  if (!isValidConversationId(composer.conversationId)) {
    return { ok: false, reason: 'unbound_composer' };
  }
  if (composer.conversationId !== activeConversationId) {
    return { ok: false, reason: 'conversation_mismatch' };
  }
  if (!composer.text.trim()) {
    return { ok: false, reason: 'empty_text' };
  }
  return {
    ok: true,
    targetConversationId: composer.conversationId,
    text: composer.text,
  };
}

/**
 * Clears Composer state after an async send completes ONLY if the Composer still
 * holds the exact conversation and text that were dispatched.
 */
export function clearComposerAfterSendIfMatching(
  composer: BoundComposerState,
  sentConversationId: string,
  sentText: string
): BoundComposerState {
  if (composer.conversationId === sentConversationId && composer.text === sentText) {
    return EMPTY_COMPOSER_STATE;
  }
  return composer;
}
