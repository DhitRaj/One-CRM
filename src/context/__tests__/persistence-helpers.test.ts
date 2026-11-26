import { describe, it, expect } from 'vitest';
import type { Conversation, Message, Task } from '../../types';
import {
  appendOptimisticMessage,
  applyTaskPatch,
  beginTaskFieldMutations,
  reconcileCreatedTask,
  reconcilePersistedMessage,
  restoreDeletedTask,
  rollbackCreatedTask,
  rollbackFailedMessage,
  runWithLivePersistence,
  settleTaskFieldMutations,
  type TaskFieldLedger
} from '../persistence-helpers';

const baseConversation: Conversation = {
  id: 'conv-1',
  customerId: 'cust-1',
  customerName: 'Alex Mercer',
  customerAvatar: '',
  channel: 'web',
  status: 'needs_attention',
  priority: 'high',
  lastMessageText: 'Initial question',
  lastMessageTimestamp: '10:00',
  unread: true,
  intent: 'support',
  messages: [
    {
      id: 'msg-0',
      conversationId: 'conv-1',
      sender: 'customer',
      senderName: 'Alex Mercer',
      text: 'Initial question',
      timestamp: '10:00',
      channel: 'web'
    }
  ]
};

const makeTask = (id: string, title: string, status: Task['status'] = 'pending'): Task => ({
  id,
  title,
  type: 'follow_up',
  priority: 'medium',
  dueDate: '2026-12-01',
  status,
  assignedUser: 'Alex Morgan',
  createdAt: '2026-11-26'
});

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
};

/**
 * Simulates the exact AppContext task-field mutation flow using the production ledger helpers.
 */
function createTaskMutationHarness(initialTasks: Task[]) {
  let state = initialTasks;
  const ledger: TaskFieldLedger = new Map();

  const startMutation = (
    taskId: string,
    updates: Partial<Task>,
    opPromise: Promise<{ error: Error | null }>
  ) => {
    const existing = state.find((t) => t.id === taskId);
    const captured = beginTaskFieldMutations(ledger, taskId, existing, updates);
    state = applyTaskPatch(state, taskId, updates);

    return runWithLivePersistence(true, () => opPromise).then(({ ok }) => {
      const patch = settleTaskFieldMutations(ledger, taskId, updates, captured, ok);
      if (Object.keys(patch).length > 0) {
        state = applyTaskPatch(state, taskId, patch);
      }
      return ok;
    });
  };

  return {
    getTasks: () => state,
    getTask: (id: string) => state.find((t) => t.id === id),
    getLedgerSize: () => ledger.size,
    startMutation
  };
}

describe('persistence-helpers — Phase 1D.11A.1 & 1D.11A.1.4', () => {
  describe('runWithLivePersistence', () => {
    it('succeeds in demo mode without calling live operation', async () => {
      let called = false;
      const res = await runWithLivePersistence(false, async () => {
        called = true;
        return { error: new Error('should not run') };
      });
      expect(called).toBe(false);
      expect(res.ok).toBe(true);
    });

    it('treats resolved { data: null, error } as failure', async () => {
      const res = await runWithLivePersistence(true, async () => ({
        data: null,
        error: new Error('RLS denied')
      }));
      expect(res.ok).toBe(false);
      expect(res.result?.error?.message).toBe('RLS denied');
    });

    it('treats thrown exception as failure', async () => {
      const res = await runWithLivePersistence(true, async () => {
        throw new Error('Network down');
      });
      expect(res.ok).toBe(false);
      expect(res.result).toBeNull();
    });
  });

  describe('Message optimistic update, reconciliation & rollback', () => {
    it('reconciles optimistic message ID with persisted DB message on success', () => {
      const tempMsg: Message = {
        id: 'msg-temp-1',
        conversationId: 'conv-1',
        sender: 'human',
        senderName: 'Alex Morgan',
        text: 'Hello there',
        timestamp: 'Just now',
        channel: 'web'
      };
      const persistedMsg: Message = { ...tempMsg, id: 'db-uuid-101' };

      const afterOpt = appendOptimisticMessage([baseConversation], 'conv-1', tempMsg, 'human');
      expect(afterOpt[0].messages).toHaveLength(2);
      expect(afterOpt[0].status).toBe('open');

      const afterReconcile = reconcilePersistedMessage(afterOpt, 'conv-1', 'msg-temp-1', persistedMsg);
      expect(afterReconcile[0].messages.map((m) => m.id)).toEqual(['msg-0', 'db-uuid-101']);
    });

    it('rolls back only the failed optimistic message while preserving concurrently added messages', () => {
      const failedTemp: Message = {
        id: 'msg-temp-fail',
        conversationId: 'conv-1',
        sender: 'human',
        senderName: 'Alex Morgan',
        text: 'Failed draft',
        timestamp: 'Just now',
        channel: 'web'
      };
      const concurrentMsg: Message = {
        id: 'msg-concurrent-ok',
        conversationId: 'conv-1',
        sender: 'customer',
        senderName: 'Alex Mercer',
        text: 'Concurrent reply',
        timestamp: '10:02',
        channel: 'web'
      };

      const prevMeta = {
        status: baseConversation.status,
        unread: baseConversation.unread,
        lastMessageText: baseConversation.lastMessageText,
        lastMessageTimestamp: baseConversation.lastMessageTimestamp
      };

      const withFail = appendOptimisticMessage([baseConversation], 'conv-1', failedTemp, 'human');
      const withConcurrent = appendOptimisticMessage(withFail, 'conv-1', concurrentMsg, 'customer');

      const afterRollback = rollbackFailedMessage(withConcurrent, 'conv-1', 'msg-temp-fail', prevMeta);
      expect(afterRollback[0].messages.map((m) => m.id)).toEqual(['msg-0', 'msg-concurrent-ok']);
      expect(afterRollback[0].lastMessageText).toBe('Concurrent reply');
      expect(afterRollback[0].unread).toBe(true);
    });

    it('restores conversation metadata when failed optimistic message was the latest message', () => {
      const failedTemp: Message = {
        id: 'msg-temp-fail',
        conversationId: 'conv-1',
        sender: 'human',
        senderName: 'Alex Morgan',
        text: 'Failed draft',
        timestamp: 'Just now',
        channel: 'web'
      };
      const prevMeta = {
        status: baseConversation.status,
        unread: baseConversation.unread,
        lastMessageText: baseConversation.lastMessageText,
        lastMessageTimestamp: baseConversation.lastMessageTimestamp
      };

      const withFail = appendOptimisticMessage([baseConversation], 'conv-1', failedTemp, 'human');
      const afterRollback = rollbackFailedMessage(withFail, 'conv-1', 'msg-temp-fail', prevMeta);

      expect(afterRollback[0].messages.map((m) => m.id)).toEqual(['msg-0']);
      expect(afterRollback[0].lastMessageText).toBe('Initial question');
      expect(afterRollback[0].status).toBe('needs_attention');
      expect(afterRollback[0].unread).toBe(true);
    });
  });

  describe('Task creation & delete restoration', () => {
    it('reconciles created task with persisted DB task and rolls back only failed temp task', () => {
      const tempFail = makeTask('task-temp-fail', 'Failed Task');
      const concurrentOk = makeTask('task-db-2', 'Concurrent Task');
      const persistedOk = makeTask('task-db-1', 'Persisted Task');
      const tempOk = makeTask('task-temp-ok', 'Persisted Task');

      const state = [tempFail, concurrentOk, tempOk];
      const reconciled = reconcileCreatedTask(state, 'task-temp-ok', persistedOk);
      const rolledBack = rollbackCreatedTask(reconciled, 'task-temp-fail');

      expect(rolledBack.map((t) => t.id)).toEqual(['task-db-2', 'task-db-1']);
    });

    it('restores deleted task at original index without duplicating and preserves concurrent updates', () => {
      const t1 = makeTask('task-1', 'Task 1');
      const t2 = makeTask('task-2', 'Task 2', 'pending');
      const t3 = makeTask('task-3', 'Task 3');
      const concurrent = makeTask('task-4', 'Concurrent New');

      const afterDelete = [t1, t3];
      const withConcurrent = [concurrent, ...afterDelete];
      const restored = restoreDeletedTask(withConcurrent, t2, 1, {
        title: 'Task 2 Updated',
        status: 'in_progress'
      });

      expect(restored.map((t) => t.id)).toEqual(['task-4', 'task-2', 'task-1', 'task-3']);
      expect(restored.find((t) => t.id === 'task-2')?.title).toBe('Task 2 Updated');
      expect(restored.find((t) => t.id === 'task-2')?.status).toBe('in_progress');

      const noDuplicate = restoreDeletedTask(restored, t2, 1);
      expect(noDuplicate.filter((t) => t.id === 'task-2')).toHaveLength(1);
    });
  });

  describe('Stacked task-field mutation ledger (Phase 1D.11A.1.4)', () => {
    it('1. A fails then B fails -> converges to confirmed status pending', async () => {
      const harness = createTaskMutationHarness([makeTask('t1', 'T1', 'pending')]);
      const opA = deferred<{ error: Error | null }>();
      const opB = deferred<{ error: Error | null }>();

      const pA = harness.startMutation('t1', { status: 'completed' }, opA.promise);
      const pB = harness.startMutation('t1', { status: 'in_progress' }, opB.promise);
      expect(harness.getTask('t1')?.status).toBe('in_progress');

      opA.resolve({ error: new Error('A failed') });
      await pA;
      expect(harness.getTask('t1')?.status).toBe('in_progress');

      opB.resolve({ error: new Error('B failed') });
      await pB;
      expect(harness.getTask('t1')?.status).toBe('pending');
      expect(harness.getLedgerSize()).toBe(0);
    });

    it('2. B fails then A fails -> converges to confirmed status pending (fixes 1D.11A.1.3 bug)', async () => {
      const harness = createTaskMutationHarness([makeTask('t1', 'T1', 'pending')]);
      const opA = deferred<{ error: Error | null }>();
      const opB = deferred<{ error: Error | null }>();

      const pA = harness.startMutation('t1', { status: 'completed' }, opA.promise);
      const pB = harness.startMutation('t1', { status: 'in_progress' }, opB.promise);

      opB.resolve({ error: new Error('B failed') });
      await pB;
      expect(harness.getTask('t1')?.status).toBe('completed');

      opA.resolve({ error: new Error('A failed') });
      await pA;
      expect(harness.getTask('t1')?.status).toBe('pending');
      expect(harness.getLedgerSize()).toBe(0);
    });

    it('3. A succeeds then B fails -> converges to confirmed status completed', async () => {
      const harness = createTaskMutationHarness([makeTask('t1', 'T1', 'pending')]);
      const opA = deferred<{ error: Error | null }>();
      const opB = deferred<{ error: Error | null }>();

      const pA = harness.startMutation('t1', { status: 'completed' }, opA.promise);
      const pB = harness.startMutation('t1', { status: 'in_progress' }, opB.promise);

      opA.resolve({ error: null });
      await pA;
      expect(harness.getTask('t1')?.status).toBe('in_progress');

      opB.resolve({ error: new Error('B failed') });
      await pB;
      expect(harness.getTask('t1')?.status).toBe('completed');
      expect(harness.getLedgerSize()).toBe(0);
    });

    it('4. B succeeds then A fails -> converges to confirmed status in_progress', async () => {
      const harness = createTaskMutationHarness([makeTask('t1', 'T1', 'pending')]);
      const opA = deferred<{ error: Error | null }>();
      const opB = deferred<{ error: Error | null }>();

      const pA = harness.startMutation('t1', { status: 'completed' }, opA.promise);
      const pB = harness.startMutation('t1', { status: 'in_progress' }, opB.promise);

      opB.resolve({ error: null });
      await pB;
      expect(harness.getTask('t1')?.status).toBe('in_progress');

      opA.resolve({ error: new Error('A failed') });
      await pA;
      expect(harness.getTask('t1')?.status).toBe('in_progress');
      expect(harness.getLedgerSize()).toBe(0);
    });

    it('5. Both succeed (even out of order) -> final UI matches newer intent in_progress', async () => {
      const harness = createTaskMutationHarness([makeTask('t1', 'T1', 'pending')]);
      const opA = deferred<{ error: Error | null }>();
      const opB = deferred<{ error: Error | null }>();

      const pA = harness.startMutation('t1', { status: 'completed' }, opA.promise);
      const pB = harness.startMutation('t1', { status: 'in_progress' }, opB.promise);

      opB.resolve({ error: null });
      await pB;
      opA.resolve({ error: null });
      await pA;

      expect(harness.getTask('t1')?.status).toBe('in_progress');
      expect(harness.getLedgerSize()).toBe(0);
    });

    it('6. Three stacked failures (C fails, A fails, B fails) -> converges to pending', async () => {
      const harness = createTaskMutationHarness([makeTask('t1', 'T1', 'pending')]);
      const opA = deferred<{ error: Error | null }>();
      const opB = deferred<{ error: Error | null }>();
      const opC = deferred<{ error: Error | null }>();

      const pA = harness.startMutation('t1', { status: 'completed' }, opA.promise);
      const pB = harness.startMutation('t1', { status: 'in_progress' }, opB.promise);
      const pC = harness.startMutation('t1', { status: 'completed' }, opC.promise);

      opC.resolve({ error: new Error('C failed') });
      await pC;
      expect(harness.getTask('t1')?.status).toBe('in_progress');

      opA.resolve({ error: new Error('A failed') });
      await pA;
      expect(harness.getTask('t1')?.status).toBe('in_progress');

      opB.resolve({ error: new Error('B failed') });
      await pB;
      expect(harness.getTask('t1')?.status).toBe('pending');
      expect(harness.getLedgerSize()).toBe(0);
    });

    it('7. Different task IDs remain independent', async () => {
      const harness = createTaskMutationHarness([
        makeTask('t1', 'T1', 'pending'),
        makeTask('t2', 'T2', 'pending')
      ]);
      const op1 = deferred<{ error: Error | null }>();
      const op2 = deferred<{ error: Error | null }>();

      const p1 = harness.startMutation('t1', { status: 'completed' }, op1.promise);
      const p2 = harness.startMutation('t2', { status: 'in_progress' }, op2.promise);

      op1.resolve({ error: new Error('T1 failed') });
      await p1;
      op2.resolve({ error: null });
      await p2;

      expect(harness.getTask('t1')?.status).toBe('pending');
      expect(harness.getTask('t2')?.status).toBe('in_progress');
    });

    it('8. Different fields on the same task remain independent', async () => {
      const harness = createTaskMutationHarness([makeTask('t1', 'T1', 'pending')]);
      const opStatus = deferred<{ error: Error | null }>();
      const opPriority = deferred<{ error: Error | null }>();

      const pStatus = harness.startMutation('t1', { status: 'completed' }, opStatus.promise);
      const pPriority = harness.startMutation('t1', { priority: 'high' }, opPriority.promise);

      opStatus.resolve({ error: new Error('status failed') });
      await pStatus;
      opPriority.resolve({ error: null });
      await pPriority;

      expect(harness.getTask('t1')?.status).toBe('pending');
      expect(harness.getTask('t1')?.priority).toBe('high');
    });
  });
});
