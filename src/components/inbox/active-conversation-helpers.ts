import type { Conversation } from '../../types';

export interface ResolvedActiveConversation {
  activeConv: Conversation | undefined;
  resolvedConversationId: string;
}

/**
 * Resolves the active Inbox conversation deterministically using a single
 * source of truth:
 * - Matches a valid activeConversationId regardless of list order.
 * - Preserves the existing conversations[0] fallback when activeConversationId
 *   is empty or unmatched while conversations exist.
 * - Returns { activeConv: undefined, resolvedConversationId: '' } when empty.
 */
export function resolveActiveConversation(
  conversations: ReadonlyArray<Conversation>,
  activeConversationId: string | null | undefined
): ResolvedActiveConversation {
  if (!Array.isArray(conversations) || conversations.length === 0) {
    return {
      activeConv: undefined,
      resolvedConversationId: '',
    };
  }

  const normalizedId =
    typeof activeConversationId === 'string' ? activeConversationId.trim() : '';
  const matched = normalizedId
    ? conversations.find((c) => c.id === normalizedId)
    : undefined;

  const activeConv = matched || conversations[0];
  return {
    activeConv,
    resolvedConversationId: activeConv?.id ?? '',
  };
}
