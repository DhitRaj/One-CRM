import { describe, expect, it } from 'vitest';
import type { Task } from '../../../types';
import { CANONICAL_DEMO_WORKSPACE_ID } from '../price-badge-helpers';
import {
  acquireSuggestedTaskLock,
  buildSuggestedTaskIdentity,
  isSuggestedTaskAlreadyCreated,
  normalizeTaskTitle,
  releaseSuggestedTaskLock,
} from '../suggested-task-helpers';

describe('Inbox Suggested-Task identity & lifecycle helpers', () => {
  it('1-3. isolates lifecycle identities across conversations, workspaces, and Demo/Auth modes', () => {
    const convAKey = buildSuggestedTaskIdentity({
      isDemoMode: false,
      workspaceId: 'ws-1',
      conversationId: 'conv-a',
      task: { title: 'Send quotation', type: 'send_quotation' },
    });
    const convBKey = buildSuggestedTaskIdentity({
      isDemoMode: false,
      workspaceId: 'ws-1',
      conversationId: 'conv-b',
      task: { title: 'Send quotation', type: 'send_quotation' },
    });
    const ws2Key = buildSuggestedTaskIdentity({
      isDemoMode: false,
      workspaceId: 'ws-2',
      conversationId: 'conv-a',
      task: { title: 'Send quotation', type: 'send_quotation' },
    });
    const demoKey = buildSuggestedTaskIdentity({
      isDemoMode: true,
      workspaceId: CANONICAL_DEMO_WORKSPACE_ID,
      conversationId: 'conv-a',
      task: { title: 'Send quotation', type: 'send_quotation' },
    });

    expect(convAKey).not.toBeNull();
    expect(convAKey).not.toBe(convBKey);
    expect(convAKey).not.toBe(ws2Key);
    expect(convAKey).not.toBe(demoKey);
    expect(demoKey).not.toBe(ws2Key);
  });

  it('4-5. normalizes title casing and surrounding/internal whitespace consistently', () => {
    expect(normalizeTaskTitle('  Send   Quotation  ')).toBe('send quotation');

    const key1 = buildSuggestedTaskIdentity({
      isDemoMode: false,
      workspaceId: 'ws-1',
      conversationId: 'conv-a',
      task: { title: 'Send Quotation', type: 'send_quotation' },
    });
    const key2 = buildSuggestedTaskIdentity({
      isDemoMode: false,
      workspaceId: 'ws-1',
      conversationId: 'conv-a',
      task: { title: '  send   quotation ', type: 'send_quotation' },
    });

    expect(key1).toBe(key2);

    const created = new Set<string>([key1!]);
    expect(
      isSuggestedTaskAlreadyCreated({
        identityKey: key2,
        conversationId: 'conv-a',
        task: { title: '  SEND quotation  ', type: 'send_quotation' },
        createdTaskKeys: created,
        tasks: [],
      })
    ).toBe(true);
  });

  it('6. prevents different task types with identical titles from colliding', () => {
    const quoteKey = buildSuggestedTaskIdentity({
      isDemoMode: false,
      workspaceId: 'ws-1',
      conversationId: 'conv-a',
      task: { title: 'Follow up with client', type: 'send_quotation' },
    });
    const callKey = buildSuggestedTaskIdentity({
      isDemoMode: false,
      workspaceId: 'ws-1',
      conversationId: 'conv-a',
      task: { title: 'Follow up with client', type: 'call_customer' },
    });

    expect(quoteKey).not.toBe(callKey);
  });

  it('7-9. isolates pending, created, and async completion state between Conversation A and B', () => {
    const locks = new Map<string, number>();
    const createdKeys = new Set<string>();

    const keyA = buildSuggestedTaskIdentity({
      isDemoMode: false,
      workspaceId: 'ws-1',
      conversationId: 'conv-a',
      task: { title: 'Schedule callback', type: 'call_customer' },
    })!;
    const keyB = buildSuggestedTaskIdentity({
      isDemoMode: false,
      workspaceId: 'ws-1',
      conversationId: 'conv-b',
      task: { title: 'Schedule callback', type: 'call_customer' },
    })!;

    // Pending in A does not block B
    expect(acquireSuggestedTaskLock(locks, keyA, 1)).toBe(true);
    expect(locks.has(keyB)).toBe(false);
    expect(acquireSuggestedTaskLock(locks, keyB, 2)).toBe(true);

    // Async completion in A marks only keyA; B remains uncreated
    createdKeys.add(keyA);
    expect(
      isSuggestedTaskAlreadyCreated({
        identityKey: keyA,
        conversationId: 'conv-a',
        task: { title: 'Schedule callback', type: 'call_customer' },
        createdTaskKeys: createdKeys,
        tasks: [],
      })
    ).toBe(true);
    expect(
      isSuggestedTaskAlreadyCreated({
        identityKey: keyB,
        conversationId: 'conv-b',
        task: { title: 'Schedule callback', type: 'call_customer' },
        createdTaskKeys: createdKeys,
        tasks: [],
      })
    ).toBe(false);
  });

  it('10-11. blocks rapid duplicate creation synchronously while allowing concurrent different identities', () => {
    const locks = new Map<string, number>();
    const key1 = buildSuggestedTaskIdentity({
      isDemoMode: false,
      workspaceId: 'ws-1',
      conversationId: 'conv-a',
      task: { title: 'Send datasheet', type: 'follow_up' },
    })!;
    const key2 = buildSuggestedTaskIdentity({
      isDemoMode: false,
      workspaceId: 'ws-1',
      conversationId: 'conv-a',
      task: { title: 'Call customer', type: 'call_customer' },
    })!;

    // Rapid duplicate for same identity is blocked synchronously
    expect(acquireSuggestedTaskLock(locks, key1, 10)).toBe(true);
    expect(acquireSuggestedTaskLock(locks, key1, 11)).toBe(false);

    // Different identity in same conversation can run concurrently
    expect(acquireSuggestedTaskLock(locks, key2, 12)).toBe(true);
  });

  it('12-14 & 16. releases lock on failure for retry and prevents stale cleanup from removing a newer lock', () => {
    const locks = new Map<string, number>();
    const key = buildSuggestedTaskIdentity({
      isDemoMode: false,
      workspaceId: 'ws-1',
      conversationId: 'conv-a',
      task: { title: 'Resolve complaint', type: 'resolve_complaint' },
    })!;

    // Acquire token 1 -> simulate failure -> release token 1 -> retry with token 2
    expect(acquireSuggestedTaskLock(locks, key, 1)).toBe(true);
    expect(releaseSuggestedTaskLock(locks, key, 1)).toBe(true);
    expect(locks.has(key)).toBe(false);

    // Retry succeeds with token 2
    expect(acquireSuggestedTaskLock(locks, key, 2)).toBe(true);

    // Stale cleanup for token 1 must NOT remove token 2's lock
    expect(releaseSuggestedTaskLock(locks, key, 1)).toBe(false);
    expect(locks.get(key)).toBe(2);

    // Token 2 releases cleanly
    expect(releaseSuggestedTaskLock(locks, key, 2)).toBe(true);
    expect(locks.has(key)).toBe(false);
  });

  it('15. preserves existing task deduplication within the same conversation via tasks list', () => {
    const keyA = buildSuggestedTaskIdentity({
      isDemoMode: false,
      workspaceId: 'ws-1',
      conversationId: 'conv-a',
      task: { title: 'Send quotation', type: 'send_quotation' },
    });
    const keyB = buildSuggestedTaskIdentity({
      isDemoMode: false,
      workspaceId: 'ws-1',
      conversationId: 'conv-b',
      task: { title: 'Send quotation', type: 'send_quotation' },
    });

    const tasks: Array<Pick<Task, 'conversationId' | 'title' | 'type'>> = [
      {
        conversationId: 'conv-a',
        title: '  SEND   QUOTATION ',
        type: 'send_quotation',
      },
    ];

    expect(
      isSuggestedTaskAlreadyCreated({
        identityKey: keyA,
        conversationId: 'conv-a',
        task: { title: 'Send quotation', type: 'send_quotation' },
        createdTaskKeys: new Set(),
        tasks,
      })
    ).toBe(true);

    expect(
      isSuggestedTaskAlreadyCreated({
        identityKey: keyB,
        conversationId: 'conv-b',
        task: { title: 'Send quotation', type: 'send_quotation' },
        createdTaskKeys: new Set(),
        tasks,
      })
    ).toBe(false);
  });

  it('17. fails closed on invalid workspace, conversation, mode, or task inputs', () => {
    expect(
      buildSuggestedTaskIdentity({
        isDemoMode: false,
        workspaceId: undefined,
        conversationId: 'conv-a',
        task: { title: 'Send quotation', type: 'send_quotation' },
      })
    ).toBeNull();

    expect(
      buildSuggestedTaskIdentity({
        isDemoMode: false,
        workspaceId: CANONICAL_DEMO_WORKSPACE_ID,
        conversationId: 'conv-a',
        task: { title: 'Send quotation', type: 'send_quotation' },
      })
    ).toBeNull();

    expect(
      buildSuggestedTaskIdentity({
        isDemoMode: true,
        workspaceId: 'demo-workspace',
        conversationId: 'conv-a',
        task: { title: 'Send quotation', type: 'send_quotation' },
      })
    ).toBeNull();

    expect(
      buildSuggestedTaskIdentity({
        isDemoMode: false,
        workspaceId: 'ws-1',
        conversationId: '   ',
        task: { title: 'Send quotation', type: 'send_quotation' },
      })
    ).toBeNull();

    expect(
      buildSuggestedTaskIdentity({
        isDemoMode: false,
        workspaceId: 'ws-1',
        conversationId: 'conv-a',
        task: { title: '   ', type: 'send_quotation' },
      })
    ).toBeNull();

    expect(acquireSuggestedTaskLock(new Map(), null, 1)).toBe(false);
  });
});
