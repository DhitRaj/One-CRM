import { describe, it, expect } from 'vitest';
import type { Conversation, Message, Task } from '../../types';
import {
  appendOptimisticMessage,
  applyTaskPatch,
  beginTaskFieldMutations,
  beginWorkspaceHydrationRequest,
  createWorkspaceHydrationState,
  invalidateWorkspaceHydration,
  isWorkspaceHydrationAuthorized,
  persistDemoEntries,
  reconcileCreatedTask,
  reconcilePersistedMessage,
  resolveAuthenticatedWorkspaces,
  resolveRemoteCollection,
  resolveRemoteSingleton,
  restoreDeletedTask,
  rollbackCreatedTask,
  rollbackFailedMessage,
  runWithLivePersistence,
  settleTaskFieldMutations,
  shouldPersistDemoStorage,
  unwrapSettledResult,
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

  describe('Demo vs Authenticated localStorage isolation (Phase 1D.11A.2.1)', () => {
    it('allows local persistence in steady-state Demo Mode with demo-origin state', () => {
      const storage = new Map<string, unknown>();
      const persisted = persistDemoEntries(
        {
          isDemoMode: true,
          previousIsDemoMode: true,
          isTransitioningToDemo: false,
          dataOriginMode: 'demo'
        },
        [
          ['nexora_customers', [{ id: 'demo-cust-1' }]],
          ['nexora_tasks', [{ id: 'demo-task-1' }]]
        ],
        (k, v) => storage.set(k, v)
      );

      expect(persisted).toBe(true);
      expect(storage.get('nexora_customers')).toEqual([{ id: 'demo-cust-1' }]);
      expect(storage.get('nexora_tasks')).toEqual([{ id: 'demo-task-1' }]);
    });

    it('blocks local persistence in Authenticated Mode', () => {
      const storage = new Map<string, unknown>();
      const persisted = persistDemoEntries(
        {
          isDemoMode: false,
          previousIsDemoMode: false,
          isTransitioningToDemo: false,
          dataOriginMode: 'authenticated'
        },
        [['nexora_customers', [{ id: 'live-cust-1' }]]],
        (k, v) => storage.set(k, v)
      );

      expect(persisted).toBe(false);
      expect(storage.size).toBe(0);
    });

    it('blocks writing authenticated state during Auth -> Demo transition render', () => {
      expect(
        shouldPersistDemoStorage({
          isDemoMode: true,
          previousIsDemoMode: false,
          isTransitioningToDemo: true,
          dataOriginMode: 'authenticated'
        })
      ).toBe(false);

      expect(
        shouldPersistDemoStorage({
          isDemoMode: true,
          previousIsDemoMode: true,
          isTransitioningToDemo: false,
          dataOriginMode: 'authenticated'
        })
      ).toBe(false);
    });

    it('blocks writing demo keys during Demo -> Auth transition', () => {
      expect(
        shouldPersistDemoStorage({
          isDemoMode: false,
          previousIsDemoMode: true,
          isTransitioningToDemo: false,
          dataOriginMode: 'demo'
        })
      ).toBe(false);
    });
  });

  describe('Remote workspace hydration & empty-state isolation (Phase 1D.11A.2.2)', () => {
    it('treats successful empty array { data: [], error: null } as valid empty state (not retained stale data)', () => {
      const res = resolveRemoteCollection<Task>({ data: [], error: null });
      expect(res.ok).toBe(true);
      expect(res.data).toEqual([]);
    });

    it('hydrates populated responses accurately', () => {
      const tasks = [makeTask('wsB-1', 'Workspace B Task')];
      const res = resolveRemoteCollection<Task>({ data: tasks, error: null });
      expect(res.ok).toBe(true);
      expect(res.data).toEqual(tasks);
    });

    it('treats failed or malformed responses as errors rather than empty datasets', () => {
      const errRes = resolveRemoteCollection<Task>({
        data: [],
        error: new Error('RLS 42501')
      });
      expect(errRes.ok).toBe(false);
      expect(errRes.data).toBeNull();

      const malformedRes = resolveRemoteCollection<Task>({
        data: null,
        error: null
      });
      expect(malformedRes.ok).toBe(false);
      expect(malformedRes.data).toBeNull();
    });

    it('handles partial dataset failures independently via Promise.allSettled unwrapping', async () => {
      const settled = await Promise.allSettled([
        Promise.resolve({ data: [], error: null }),
        Promise.resolve({ data: [], error: new Error('Tasks fetch failed') }),
        Promise.reject(new Error('Network timeout'))
      ]);

      const cust = resolveRemoteCollection(unwrapSettledResult<Task[]>(settled[0] as PromiseSettledResult<{ data: Task[]; error: Error | null }>));
      const tasks = resolveRemoteCollection(unwrapSettledResult<Task[]>(settled[1] as PromiseSettledResult<{ data: Task[]; error: Error | null }>));
      const prods = resolveRemoteCollection(unwrapSettledResult<Task[]>(settled[2] as PromiseSettledResult<{ data: Task[]; error: Error | null }>));

      expect(cust).toEqual({ ok: true, data: [] });
      expect(tasks).toEqual({ ok: false, data: null });
      expect(prods).toEqual({ ok: false, data: null });
    });

    it('resolves singleton responses cleanly for null vs error vs populated', () => {
      expect(resolveRemoteSingleton({ data: null, error: null })).toEqual({ ok: true, data: null });
      expect(resolveRemoteSingleton({ data: { name: 'WS B' }, error: null })).toEqual({
        ok: true,
        data: { name: 'WS B' }
      });
      expect(resolveRemoteSingleton({ data: null, error: new Error('DB error') })).toEqual({
        ok: false,
        data: null
      });
    });
  });

  describe('Async workspace request race protection (Phase 1D.11A.2.3)', () => {
    it('rejects stale Workspace A response after Workspace B request starts and resolves first', async () => {
      const guard = createWorkspaceHydrationState('ws-A', true);
      let appliedTasks: Task[] = [];
      let isSyncing = false;
      let toastCount = 0;

      const fetchA = deferred<{ data: Task[]; error: null }>();
      const fetchB = deferred<{ data: Task[]; error: null }>();

      const runHydration = async (wsId: string, p: Promise<{ data: Task[]; error: null }>) => {
        const requestId = beginWorkspaceHydrationRequest(guard, wsId, true);
        if (requestId === null) return;
        const isAuth = () => isWorkspaceHydrationAuthorized(guard, { requestId, workspaceId: wsId });
        isSyncing = true;
        try {
          const res = resolveRemoteCollection(await p);
          if (!isAuth()) return;
          if (res.ok && res.data !== null) appliedTasks = res.data;
          if (!res.ok && isAuth()) toastCount++;
        } finally {
          if (isAuth()) isSyncing = false;
        }
      };

      const pA = runHydration('ws-A', fetchA.promise);
      const pB = runHydration('ws-B', fetchB.promise);

      fetchB.resolve({ data: [makeTask('b1', 'Workspace B Task')], error: null });
      await pB;
      expect(appliedTasks.map((t) => t.id)).toEqual(['b1']);
      expect(isSyncing).toBe(false);

      fetchA.resolve({ data: [makeTask('a1', 'Stale Workspace A Task')], error: null });
      await pA;
      expect(appliedTasks.map((t) => t.id)).toEqual(['b1']);
      expect(toastCount).toBe(0);
    });

    it('rejects older same-workspace request when a newer request for the same workspace resolves first', async () => {
      const guard = createWorkspaceHydrationState('ws-X', true);
      let appliedTasks: Task[] = [];

      const fetch1 = deferred<{ data: Task[]; error: null }>();
      const fetch2 = deferred<{ data: Task[]; error: null }>();

      const req1 = beginWorkspaceHydrationRequest(guard, 'ws-X', true)!;
      const req2 = beginWorkspaceHydrationRequest(guard, 'ws-X', true)!;

      fetch2.resolve({ data: [makeTask('x2', 'Newer X')], error: null });
      const res2 = await fetch2.promise;
      if (isWorkspaceHydrationAuthorized(guard, { requestId: req2, workspaceId: 'ws-X' })) {
        appliedTasks = res2.data;
      }

      fetch1.resolve({ data: [makeTask('x1', 'Older X')], error: null });
      await fetch1.promise;
      if (isWorkspaceHydrationAuthorized(guard, { requestId: req1, workspaceId: 'ws-X' })) {
        appliedTasks = [makeTask('x1', 'Older X')];
      }

      expect(appliedTasks.map((t) => t.id)).toEqual(['x2']);
    });

    it('prevents older failed request from clearing loading state or triggering error toast after newer request starts', async () => {
      const guard = createWorkspaceHydrationState('ws-A', true);
      let isSyncing = false;
      let toastCount = 0;

      const fetchA = deferred<{ data: Task[]; error: Error | null }>();
      const fetchB = deferred<{ data: Task[]; error: Error | null }>();

      const reqA = beginWorkspaceHydrationRequest(guard, 'ws-A', true)!;
      isSyncing = true;

      const reqB = beginWorkspaceHydrationRequest(guard, 'ws-B', true)!;
      isSyncing = true;

      // Older request A fails while B is still loading
      fetchA.resolve({ data: [], error: new Error('A failed') });
      const resA = resolveRemoteCollection(await fetchA.promise);
      if (isWorkspaceHydrationAuthorized(guard, { requestId: reqA, workspaceId: 'ws-A' })) {
        if (!resA.ok) toastCount++;
        isSyncing = false;
      }
      // Request B must still be syncing and no toast emitted
      expect(isSyncing).toBe(true);
      expect(toastCount).toBe(0);

      // Newer request B succeeds
      fetchB.resolve({ data: [], error: null });
      const resB = resolveRemoteCollection(await fetchB.promise);
      if (isWorkspaceHydrationAuthorized(guard, { requestId: reqB, workspaceId: 'ws-B' })) {
        if (resB.ok) isSyncing = false;
      }
      expect(isSyncing).toBe(false);
      expect(toastCount).toBe(0);
    });

    it('invalidates outstanding authenticated requests on workspace change, logout, and Demo transition', () => {
      const guard = createWorkspaceHydrationState('ws-A', true);
      const reqA = beginWorkspaceHydrationRequest(guard, 'ws-A', true)!;
      expect(isWorkspaceHydrationAuthorized(guard, { requestId: reqA, workspaceId: 'ws-A' })).toBe(true);

      // Workspace switch invalidates reqA
      invalidateWorkspaceHydration(guard, 'ws-B', true);
      expect(isWorkspaceHydrationAuthorized(guard, { requestId: reqA, workspaceId: 'ws-A' })).toBe(false);

      const reqB = beginWorkspaceHydrationRequest(guard, 'ws-B', true)!;
      expect(isWorkspaceHydrationAuthorized(guard, { requestId: reqB, workspaceId: 'ws-B' })).toBe(true);

      // Logout / Demo transition invalidates reqB
      invalidateWorkspaceHydration(guard, null, false);
      expect(isWorkspaceHydrationAuthorized(guard, { requestId: reqB, workspaceId: 'ws-B' })).toBe(false);
      expect(beginWorkspaceHydrationRequest(guard, 'ws-B', false)).toBeNull();
    });
  });

  describe('Authenticated workspace fallback hardening (Phase 1D.11A.2.4)', () => {
    const ws1 = {
      id: 'ws-1',
      name: 'Acme Primary',
      slug: 'acme-primary',
      role: 'owner' as const,
      created_at: '2026-11-01T00:00:00Z'
    };
    const ws2 = {
      id: 'ws-2',
      name: 'Acme EU',
      slug: 'acme-eu',
      role: 'admin' as const,
      created_at: '2026-11-02T00:00:00Z'
    };

    it('resolves valid single workspace list without Demo fallback', () => {
      const res = resolveAuthenticatedWorkspaces({ data: [ws1], error: null });
      expect(res.status).toBe('ready');
      expect(res.workspaces).toEqual([ws1]);
      expect(res.currentWorkspace).toEqual(ws1);
      expect(res.errorMessage).toBeNull();
    });

    it('preserves previously selected workspace across refresh when still valid, else selects first', () => {
      const kept = resolveAuthenticatedWorkspaces({ data: [ws1, ws2], error: null }, 'ws-2');
      expect(kept.status).toBe('ready');
      expect(kept.currentWorkspace?.id).toBe('ws-2');

      const fallbackFirst = resolveAuthenticatedWorkspaces(
        { data: [ws1, ws2], error: null },
        'ws-removed'
      );
      expect(fallbackFirst.currentWorkspace?.id).toBe('ws-1');
    });

    it('returns explicit empty state (never DEMO_WORKSPACE) when authenticated user has zero workspaces', () => {
      const res = resolveAuthenticatedWorkspaces({ data: [], error: null }, 'ws-1');
      expect(res.status).toBe('empty');
      expect(res.workspaces).toEqual([]);
      expect(res.currentWorkspace).toBeNull();
      expect(res.errorMessage).toBeNull();
    });

    it('fails closed on workspace fetch error (never DEMO_WORKSPACE and never leaks raw DB error)', () => {
      const res = resolveAuthenticatedWorkspaces(
        { data: [], error: new Error('JWT expired at postgres internal') },
        'ws-1'
      );
      expect(res.status).toBe('error');
      expect(res.workspaces).toEqual([]);
      expect(res.currentWorkspace).toBeNull();
      expect(res.errorMessage).toBe('Unable to load your workspaces. Please try again.');
      expect(res.errorMessage).not.toContain('postgres');
    });

    it('fails closed on malformed workspace response shapes', () => {
      const nullData = resolveAuthenticatedWorkspaces({ data: null, error: null });
      expect(nullData.status).toBe('error');
      expect(nullData.currentWorkspace).toBeNull();

      const badItem = resolveAuthenticatedWorkspaces({
        data: [{ id: '', name: 'Broken', slug: 'x', role: 'invalid', created_at: '2026-01-01' }],
        error: null
      });
      expect(badItem.status).toBe('error');
      expect(badItem.workspaces).toEqual([]);
      expect(badItem.currentWorkspace).toBeNull();
    });

    it('recovers cleanly on retry after an earlier workspace fetch failure', () => {
      const failed = resolveAuthenticatedWorkspaces({
        data: [],
        error: new Error('Temporary network error')
      });
      expect(failed.status).toBe('error');
      expect(failed.currentWorkspace).toBeNull();

      const retried = resolveAuthenticatedWorkspaces({ data: [ws1, ws2], error: null });
      expect(retried.status).toBe('ready');
      expect(retried.currentWorkspace).toEqual(ws1);
      expect(retried.errorMessage).toBeNull();
    });
  });
});
