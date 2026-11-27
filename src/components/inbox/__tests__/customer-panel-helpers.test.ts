import { describe, expect, it } from 'vitest';
import { CANONICAL_DEMO_WORKSPACE_ID } from '../price-badge-helpers';
import {
  EMPTY_PANEL_NOTE_STATE,
  EMPTY_QUICK_TASK_STATE,
  beginPanelNoteSubmission,
  beginQuickTaskSubmission,
  buildCustomerPanelContextKey,
  completePanelNoteSubmission,
  completeQuickTaskSubmission,
  createPanelSubmissionLock,
  invalidatePanelSubmissionLock,
  reconcilePanelNoteOnContextChange,
  reconcileQuickTaskOnContextChange,
  setPanelNoteDraft,
  setQuickTaskDraftTitle,
  setQuickTaskFormOpen,
} from '../customer-panel-helpers';

describe('Customer Intelligence Panel context isolation & lifecycle helpers', () => {
  const ctxA = buildCustomerPanelContextKey({
    isDemoMode: false,
    workspaceId: 'ws-1',
    conversationId: 'conv-a',
    customerId: 'cust-a',
  })!;
  const ctxB = buildCustomerPanelContextKey({
    isDemoMode: false,
    workspaceId: 'ws-1',
    conversationId: 'conv-b',
    customerId: 'cust-b',
  })!;
  const ctxSameCustDiffConv = buildCustomerPanelContextKey({
    isDemoMode: false,
    workspaceId: 'ws-1',
    conversationId: 'conv-c',
    customerId: 'cust-a',
  })!;
  const ctxWs2 = buildCustomerPanelContextKey({
    isDemoMode: false,
    workspaceId: 'ws-2',
    conversationId: 'conv-a',
    customerId: 'cust-a',
  })!;
  const ctxDemo = buildCustomerPanelContextKey({
    isDemoMode: true,
    workspaceId: CANONICAL_DEMO_WORKSPACE_ID,
    conversationId: 'conv-a',
    customerId: 'cust-a',
  })!;

  describe('buildCustomerPanelContextKey', () => {
    it('isolates customers, conversations, workspaces, and Demo/Auth modes and fails closed on empty/invalid context', () => {
      expect(ctxA).not.toBeNull();
      expect(new Set([ctxA, ctxB, ctxSameCustDiffConv, ctxWs2, ctxDemo]).size).toBe(5);

      expect(
        buildCustomerPanelContextKey({
          isDemoMode: false,
          workspaceId: undefined,
          conversationId: 'conv-a',
          customerId: 'cust-a',
        })
      ).toBeNull();
      expect(
        buildCustomerPanelContextKey({
          isDemoMode: false,
          workspaceId: CANONICAL_DEMO_WORKSPACE_ID,
          conversationId: 'conv-a',
          customerId: 'cust-a',
        })
      ).toBeNull();
      expect(
        buildCustomerPanelContextKey({
          isDemoMode: true,
          workspaceId: 'demo-workspace',
          conversationId: 'conv-a',
          customerId: 'cust-a',
        })
      ).toBeNull();
      expect(
        buildCustomerPanelContextKey({
          isDemoMode: false,
          workspaceId: 'ws-1',
          conversationId: '',
          customerId: 'cust-a',
        })
      ).toBeNull();
      expect(
        buildCustomerPanelContextKey({
          isDemoMode: false,
          workspaceId: 'ws-1',
          conversationId: 'conv-a',
          customerId: '   ',
        })
      ).toBeNull();
    });
  });

  describe('Customer note draft & async lifecycle', () => {
    it('clears note draft across customer, conversation, workspace, and Demo/Auth switches and empty context', () => {
      const initial = EMPTY_PANEL_NOTE_STATE;
      expect(initial.text).toBe('');
      expect(initial.contextKey).toBeNull();

      const draftA = setPanelNoteDraft(initial, 'Private note for A', ctxA);
      const snapshot = { ...draftA };

      expect(reconcilePanelNoteOnContextChange(draftA, ctxB)).toEqual(EMPTY_PANEL_NOTE_STATE);
      expect(reconcilePanelNoteOnContextChange(draftA, ctxSameCustDiffConv)).toEqual(
        EMPTY_PANEL_NOTE_STATE
      );
      expect(reconcilePanelNoteOnContextChange(draftA, ctxWs2)).toEqual(EMPTY_PANEL_NOTE_STATE);
      expect(reconcilePanelNoteOnContextChange(draftA, ctxDemo)).toEqual(EMPTY_PANEL_NOTE_STATE);
      expect(reconcilePanelNoteOnContextChange(draftA, null)).toEqual(EMPTY_PANEL_NOTE_STATE);
      expect(draftA).toEqual(snapshot); // no input mutation
    });

    it('rejects empty/whitespace notes and mismatched contexts, prevents duplicate in-flight submission, preserves draft on failure, and clears on success', () => {
      const lock = createPanelSubmissionLock();

      // Whitespace rejected
      const emptyDraft = setPanelNoteDraft(EMPTY_PANEL_NOTE_STATE, '   ', ctxA);
      expect(beginPanelNoteSubmission(emptyDraft, ctxA, lock)).toEqual({
        ok: false,
        reason: 'empty_text',
      });

      // Mismatched context rejected
      const draftA = setPanelNoteDraft(EMPTY_PANEL_NOTE_STATE, 'VIP client', ctxA);
      expect(beginPanelNoteSubmission(draftA, ctxB, lock)).toEqual({
        ok: false,
        reason: 'invalid_context',
      });

      // Valid submission acquires lock
      const sub1 = beginPanelNoteSubmission(draftA, ctxA, lock);
      expect(sub1.ok).toBe(true);
      if (!sub1.ok) return;

      // Rapid duplicate submission blocked synchronously
      expect(beginPanelNoteSubmission(sub1.nextState, ctxA, lock)).toEqual({
        ok: false,
        reason: 'in_flight',
      });

      // Failure in same context preserves draft for retry
      const afterFail = completePanelNoteSubmission(sub1.nextState, lock, sub1.token, ctxA, false);
      expect(afterFail.text).toBe('VIP client');
      expect(afterFail.contextKey).toBe(ctxA);
      expect(afterFail.submittingRequestId).toBeNull();

      // Retry succeeds and clears draft
      const sub2 = beginPanelNoteSubmission(afterFail, ctxA, lock);
      expect(sub2.ok).toBe(true);
      if (!sub2.ok) return;
      const afterSuccess = completePanelNoteSubmission(
        sub2.nextState,
        lock,
        sub2.token,
        ctxA,
        true
      );
      expect(afterSuccess).toEqual({
        text: '',
        contextKey: ctxA,
        submittingRequestId: null,
      });
    });

    it('prevents stale note completion/failure from altering a newer context draft or lock', () => {
      const lock = createPanelSubmissionLock();
      const draftA = setPanelNoteDraft(EMPTY_PANEL_NOTE_STATE, 'Note A', ctxA);
      const subA = beginPanelNoteSubmission(draftA, ctxA, lock);
      expect(subA.ok).toBe(true);
      if (!subA.ok) return;

      // Switch to B while A is pending
      invalidatePanelSubmissionLock(lock);
      const draftB = setPanelNoteDraft(
        reconcilePanelNoteOnContextChange(subA.nextState, ctxB),
        'Note B',
        ctxB
      );
      const subB = beginPanelNoteSubmission(draftB, ctxB, lock);
      expect(subB.ok).toBe(true);
      if (!subB.ok) return;

      // Stale A completes -> must not unlock or clear B
      const afterStaleA = completePanelNoteSubmission(subB.nextState, lock, subA.token, ctxA, true);
      expect(afterStaleA).toEqual(subB.nextState);
      expect(lock.activeToken).toBe(subB.token);
    });
  });

  describe('Quick-task draft & async lifecycle', () => {
    it('isolates form visibility and quick-task title across customer, conversation, workspace, and Demo/Auth transitions', () => {
      expect(EMPTY_QUICK_TASK_STATE.isOpen).toBe(false);
      expect(EMPTY_QUICK_TASK_STATE.title).toBe('');

      const openedA = setQuickTaskFormOpen(EMPTY_QUICK_TASK_STATE, true, ctxA);
      const draftA = setQuickTaskDraftTitle(openedA, 'Call Customer A', ctxA);
      expect(draftA.isOpen).toBe(true);
      expect(draftA.title).toBe('Call Customer A');

      expect(reconcileQuickTaskOnContextChange(draftA, ctxB)).toEqual(EMPTY_QUICK_TASK_STATE);
      expect(reconcileQuickTaskOnContextChange(draftA, ctxSameCustDiffConv)).toEqual(
        EMPTY_QUICK_TASK_STATE
      );
      expect(reconcileQuickTaskOnContextChange(draftA, ctxWs2)).toEqual(EMPTY_QUICK_TASK_STATE);
      expect(reconcileQuickTaskOnContextChange(draftA, ctxDemo)).toEqual(EMPTY_QUICK_TASK_STATE);
      expect(reconcileQuickTaskOnContextChange(draftA, null)).toEqual(EMPTY_QUICK_TASK_STATE);
    });

    it('blocks rapid duplicate quick-task submissions, preserves draft on failure for retry, closes on success, and protects newer locks', () => {
      const lock = createPanelSubmissionLock();
      const draftA = setQuickTaskDraftTitle(
        setQuickTaskFormOpen(EMPTY_QUICK_TASK_STATE, true, ctxA),
        'Send follow-up',
        ctxA
      );

      // Empty title rejected
      expect(
        beginQuickTaskSubmission(setQuickTaskDraftTitle(draftA, '   ', ctxA), ctxA, lock)
      ).toEqual({
        ok: false,
        reason: 'empty_title',
      });

      // Valid submission acquires lock
      const sub1 = beginQuickTaskSubmission(draftA, ctxA, lock);
      expect(sub1.ok).toBe(true);
      if (!sub1.ok) return;

      // Rapid second click blocked synchronously before re-render
      expect(beginQuickTaskSubmission(sub1.nextState, ctxA, lock)).toEqual({
        ok: false,
        reason: 'in_flight',
      });

      // Failure preserves draft & open form for retry
      const afterFail = completeQuickTaskSubmission(sub1.nextState, lock, sub1.token, ctxA, false);
      expect(afterFail).toEqual({
        isOpen: true,
        title: 'Send follow-up',
        contextKey: ctxA,
        submittingRequestId: null,
      });

      // Retry -> switch to B before A finishes -> A's stale completion cannot unlock or close B
      const sub2 = beginQuickTaskSubmission(afterFail, ctxA, lock);
      expect(sub2.ok).toBe(true);
      if (!sub2.ok) return;

      invalidatePanelSubmissionLock(lock);
      const draftB = setQuickTaskDraftTitle(
        setQuickTaskFormOpen(reconcileQuickTaskOnContextChange(sub2.nextState, ctxB), true, ctxB),
        'Call Customer B',
        ctxB
      );
      const subB = beginQuickTaskSubmission(draftB, ctxB, lock);
      expect(subB.ok).toBe(true);
      if (!subB.ok) return;

      const afterStaleA = completeQuickTaskSubmission(
        subB.nextState,
        lock,
        sub2.token,
        ctxA,
        true
      );
      expect(afterStaleA).toEqual(subB.nextState);
      expect(lock.activeToken).toBe(subB.token);

      // B completes -> closes form & clears title
      const afterBSuccess = completeQuickTaskSubmission(
        afterStaleA,
        lock,
        subB.token,
        ctxB,
        true
      );
      expect(afterBSuccess).toEqual(EMPTY_QUICK_TASK_STATE);
      expect(lock.activeToken).toBeNull();
    });
  });
});
