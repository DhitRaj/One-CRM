import { describe, expect, it } from 'vitest';
import type { Conversation } from '../../../types';
import { resolveActiveConversation } from '../active-conversation-helpers';

function makeConv(id: string): Conversation {
  return {
    id,
    customerId: `cust-${id}`,
    customerName: `Customer ${id}`,
    customerAvatar: '',
    channel: 'web',
    status: 'open',
    intent: 'medium',
    priority: 'medium',
    unread: false,
    lastMessageText: 'Hello',
    lastMessageTimestamp: 'Just now',
    messages: [],
  };
}

describe('resolveActiveConversation', () => {
  it('1-2. resolves a valid activeConversationId regardless of list ordering', () => {
    const convs = [makeConv('conv-3'), makeConv('conv-1'), makeConv('conv-2')];
    const resolved = resolveActiveConversation(convs, 'conv-2');

    expect(resolved.activeConv?.id).toBe('conv-2');
    expect(resolved.resolvedConversationId).toBe('conv-2');
  });

  it('3. falls back to conversations[0] when activeConversationId is empty', () => {
    const convs = [makeConv('conv-10'), makeConv('conv-20')];
    const resolved = resolveActiveConversation(convs, '');

    expect(resolved.activeConv?.id).toBe('conv-10');
    expect(resolved.resolvedConversationId).toBe('conv-10');
  });

  it('4. falls back to conversations[0] when activeConversationId is invalid or stale', () => {
    const convs = [makeConv('conv-10'), makeConv('conv-20')];
    const resolved = resolveActiveConversation(convs, 'deleted-conv-99');

    expect(resolved.activeConv?.id).toBe('conv-10');
    expect(resolved.resolvedConversationId).toBe('conv-10');
  });

  it('5. returns undefined and empty string when conversations list is empty', () => {
    const resolved = resolveActiveConversation([], 'conv-1');

    expect(resolved.activeConv).toBeUndefined();
    expect(resolved.resolvedConversationId).toBe('');
  });

  it('6. handles null, undefined, and whitespace-only IDs without mutating input', () => {
    const convs = [makeConv('conv-1'), makeConv('conv-2')];
    const snapshot = [...convs];

    for (const badId of [null, undefined, '   ']) {
      const resolved = resolveActiveConversation(convs, badId);
      expect(resolved.activeConv?.id).toBe('conv-1');
      expect(resolved.resolvedConversationId).toBe('conv-1');
    }

    expect(convs).toEqual(snapshot);
  });
});
