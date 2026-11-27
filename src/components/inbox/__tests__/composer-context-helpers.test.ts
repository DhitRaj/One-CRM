import { describe, expect, it } from 'vitest';
import {
  EMPTY_COMPOSER_STATE,
  bindInsertedDraftToComposer,
  clearComposerAfterSendIfMatching,
  createBoundComposerState,
  reconcileComposerOnConversationChange,
  validateComposerSend,
} from '../composer-context-helpers';

describe('Inbox Composer context binding helpers', () => {
  it('1. binds an AI draft for Conversation A to Conversation A on Insert into Composer', () => {
    const result = bindInsertedDraftToComposer({
      draft: {
        conversationId: 'conv-a',
        workspaceId: 'ws-1',
        replyText: 'Hello Customer A, your quote is ready.',
      },
      activeConversationId: 'conv-a',
      activeWorkspaceId: 'ws-1',
      isDemoMode: false,
    });

    expect(result).toEqual({
      ok: true,
      nextComposer: {
        text: 'Hello Customer A, your quote is ready.',
        conversationId: 'conv-a',
      },
    });
  });

  it('2. clears Conversation A Composer text when switching from A to B (and does not resurrect on return)', () => {
    const composerA = createBoundComposerState('Draft for Customer A', 'conv-a');
    const afterSwitchToB = reconcileComposerOnConversationChange(composerA, 'conv-b');

    expect(afterSwitchToB).toEqual(EMPTY_COMPOSER_STATE);
    expect(validateComposerSend(afterSwitchToB, 'conv-b').ok).toBe(false);

    // Switching back to A must not resurrect stale text
    const afterSwitchBackToA = reconcileComposerOnConversationChange(afterSwitchToB, 'conv-a');
    expect(afterSwitchBackToA).toEqual(EMPTY_COMPOSER_STATE);
  });

  it('3. binds newly typed text in Conversation B strictly to B after switching', () => {
    const afterSwitchToB = reconcileComposerOnConversationChange(
      createBoundComposerState('Draft for A', 'conv-a'),
      'conv-b'
    );
    expect(afterSwitchToB).toEqual(EMPTY_COMPOSER_STATE);

    const typedInB = createBoundComposerState('Reply for Customer B', 'conv-b');
    expect(typedInB).toEqual({
      text: 'Reply for Customer B',
      conversationId: 'conv-b',
    });
  });

  it('4. send validation rejects Composer text bound to A while B is active', () => {
    const staleComposerA = createBoundComposerState('Secret quote for Customer A', 'conv-a');
    const validation = validateComposerSend(staleComposerA, 'conv-b');

    expect(validation).toEqual({
      ok: false,
      reason: 'conversation_mismatch',
    });
  });

  it('5. allows valid Conversation B Composer text to be sent to B', () => {
    const composerB = createBoundComposerState('Hello Customer B', 'conv-b');
    const validation = validateComposerSend(composerB, 'conv-b');

    expect(validation).toEqual({
      ok: true,
      targetConversationId: 'conv-b',
      text: 'Hello Customer B',
    });
  });

  it('6. async send completion for A does not clear newly typed Composer text for B', () => {
    // User sent "Msg for A" in conv-a, then switched to conv-b and typed "Draft for B"
    const currentComposerB = createBoundComposerState('Draft for B', 'conv-b');
    const afterAsyncACompletes = clearComposerAfterSendIfMatching(
      currentComposerB,
      'conv-a',
      'Msg for A'
    );

    expect(afterAsyncACompletes).toEqual(currentComposerB);

    // Matching completion in the same conversation clears cleanly
    const sameConv = createBoundComposerState('Msg for A', 'conv-a');
    expect(clearComposerAfterSendIfMatching(sameConv, 'conv-a', 'Msg for A')).toEqual(
      EMPTY_COMPOSER_STATE
    );
  });

  it('7. external active-conversation changes invalidate stale Composer context', () => {
    const composerA = createBoundComposerState('Inserted draft A', 'conv-a');

    // External change to conv-c
    expect(reconcileComposerOnConversationChange(composerA, 'conv-c')).toEqual(
      EMPTY_COMPOSER_STATE
    );

    // External clear to '' or undefined
    expect(reconcileComposerOnConversationChange(composerA, '')).toEqual(EMPTY_COMPOSER_STATE);
    expect(reconcileComposerOnConversationChange(composerA, undefined)).toEqual(
      EMPTY_COMPOSER_STATE
    );
  });

  it('8. missing, empty, or invalid conversation IDs fail closed across create/insert/send', () => {
    for (const badId of [undefined, null, '', '   ', ' conv-a ']) {
      expect(createBoundComposerState('Some text', badId)).toEqual(EMPTY_COMPOSER_STATE);

      const sendRes = validateComposerSend(
        createBoundComposerState('Some text', 'conv-a'),
        badId
      );
      expect(sendRes).toEqual({
        ok: false,
        reason: 'invalid_active_conversation',
      });
    }

    // Unbound composer cannot send
    expect(validateComposerSend({ text: 'Unbound text', conversationId: null }, 'conv-a')).toEqual({
      ok: false,
      reason: 'unbound_composer',
    });

    // Whitespace-only text cannot send
    expect(validateComposerSend(createBoundComposerState('   ', 'conv-a'), 'conv-a')).toEqual({
      ok: false,
      reason: 'empty_text',
    });
  });

  it('9. rejects stale/mismatched AI draft insertion and preserves valid Demo/Auth insert+send', () => {
    // Mismatched draft rejected without binding into Composer
    const mismatched = bindInsertedDraftToComposer({
      draft: {
        conversationId: 'conv-a',
        workspaceId: 'ws-1',
        replyText: 'Wrong conv draft',
      },
      activeConversationId: 'conv-b',
      activeWorkspaceId: 'ws-1',
      isDemoMode: false,
    });
    expect(mismatched).toEqual({
      ok: false,
      nextComposer: EMPTY_COMPOSER_STATE,
      reason: 'context_mismatch',
    });

    // Valid Demo Mode insert -> send
    const demoInserted = bindInsertedDraftToComposer({
      draft: {
        conversationId: 'conv-1',
        workspaceId: 'demo-workspace-001',
        replyText: 'Demo reply',
      },
      activeConversationId: 'conv-1',
      activeWorkspaceId: 'demo-workspace-001',
      isDemoMode: true,
    });
    expect(demoInserted.ok).toBe(true);
    if (demoInserted.ok) {
      expect(validateComposerSend(demoInserted.nextComposer, 'conv-1')).toEqual({
        ok: true,
        targetConversationId: 'conv-1',
        text: 'Demo reply',
      });
    }
  });
});
