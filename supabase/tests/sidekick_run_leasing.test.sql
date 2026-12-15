-- Test Suite: supabase/tests/sidekick_run_leasing.test.sql
-- Purpose: pgTAP database tests for Phase 2B atomic run leasing, lease recovery, and safe cancellation.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

SELECT plan(14);

SET LOCAL ROLE postgres;

INSERT INTO auth.users (id, email)
VALUES
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'creator-a@example.com'),
    ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', 'user-b@example.com')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.workspaces (id, name, slug, created_by)
VALUES
    ('11111111-1111-4111-8111-111111111111', 'Workspace A', 'ws-a-lease', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'),
    ('22222222-2222-4222-8222-222222222222', 'Workspace B', 'ws-b-lease', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.workspace_members (workspace_id, user_id, role)
VALUES
    ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'owner'),
    ('22222222-2222-4222-8222-222222222222', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', 'owner')
ON CONFLICT (workspace_id, user_id) DO NOTHING;

INSERT INTO public.agent_conversations (id, workspace_id, user_id, title)
VALUES (
    'cccccccc-cccc-4ccc-8ccc-ccccccccccc9',
    '11111111-1111-4111-8111-111111111111',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
    'Lease Test Conversation'
);

INSERT INTO public.agent_runs (id, workspace_id, agent_conversation_id, created_by, goal, status, idempotency_key)
VALUES
    ('dddddddd-dddd-4ddd-8ddd-ddddddddddd9', '11111111-1111-4111-8111-111111111111', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc9', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'Run queued', 'queued', 'lease-key-1'),
    ('dddddddd-dddd-4ddd-8ddd-ddddddddddda', '11111111-1111-4111-8111-111111111111', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc9', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'Run completed', 'completed', 'lease-key-2'),
    ('dddddddd-dddd-4ddd-8ddd-dddddddddddb', '11111111-1111-4111-8111-111111111111', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc9', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'Run failed', 'failed', 'lease-key-3');

-- 1. authenticated and anon cannot call claim_agent_run or cancel_agent_run
SET LOCAL ROLE authenticated;
SELECT throws_ok(
    $$ SELECT * FROM public.claim_agent_run('dddddddd-dddd-4ddd-8ddd-ddddddddddd9', '11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'worker-1', 30) $$,
    '42501',
    NULL,
    '1. authenticated role cannot execute claim_agent_run'
);

SELECT throws_ok(
    $$ SELECT * FROM public.cancel_agent_run('dddddddd-dddd-4ddd-8ddd-ddddddddddd9', '11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1') $$,
    '42501',
    NULL,
    '2. authenticated role cannot execute cancel_agent_run'
);

-- 2. service_role claims queued run atomically
SET LOCAL ROLE service_role;
SELECT is(
    (SELECT count(*)::int FROM public.claim_agent_run('dddddddd-dddd-4ddd-8ddd-ddddddddddd9', '11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'worker-1', 30) WHERE status = 'running' AND lease_owner = 'worker-1'),
    1,
    '3. service_role claims queued run and sets running + lease_owner'
);

-- 3. Concurrent claim while lease is active returns 0 rows
SELECT is(
    (SELECT count(*)::int FROM public.claim_agent_run('dddddddd-dddd-4ddd-8ddd-ddddddddddd9', '11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'worker-2', 30)),
    0,
    '4. Concurrent claim by worker-2 fails while worker-1 lease is active'
);

-- 4. Expired lease recovery succeeds
SET LOCAL ROLE postgres;
UPDATE public.agent_runs
SET lease_expires_at = now() - interval '5 seconds'
WHERE id = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd9';

SET LOCAL ROLE service_role;
SELECT is(
    (SELECT count(*)::int FROM public.claim_agent_run('dddddddd-dddd-4ddd-8ddd-ddddddddddd9', '11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'worker-2', 30) WHERE lease_owner = 'worker-2'),
    1,
    '5. Expired lease can be safely recovered by worker-2'
);

-- 5. Wrong workspace or wrong user cannot claim
SELECT is(
    (SELECT count(*)::int FROM public.claim_agent_run('dddddddd-dddd-4ddd-8ddd-ddddddddddd9', '22222222-2222-4222-8222-222222222222', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'worker-3', 30)),
    0,
    '6. Cross-workspace claim is rejected'
);

-- 6. Stale worker-1 cannot release worker-2 lease; worker-2 can release it
SELECT is(
    public.release_agent_run_lease('dddddddd-dddd-4ddd-8ddd-ddddddddddd9', '11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'worker-1'),
    FALSE,
    '7. Stale worker cannot release another worker lease'
);

SELECT is(
    public.release_agent_run_lease('dddddddd-dddd-4ddd-8ddd-ddddddddddd9', '11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'worker-2'),
    TRUE,
    '8. Active lease owner can release lease'
);

-- 7. Terminal runs (completed / failed) cannot be claimed or cancelled
SELECT is(
    (SELECT count(*)::int FROM public.claim_agent_run('dddddddd-dddd-4ddd-8ddd-ddddddddddda', '11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'worker-1', 30)),
    0,
    '9. Completed run cannot be claimed'
);

SELECT is(
    (SELECT count(*)::int FROM public.cancel_agent_run('dddddddd-dddd-4ddd-8ddd-ddddddddddda', '11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1')),
    0,
    '10. cancel_agent_run does not overwrite completed run'
);

SELECT is(
    (SELECT count(*)::int FROM public.cancel_agent_run('dddddddd-dddd-4ddd-8ddd-dddddddddddb', '11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1')),
    0,
    '11. cancel_agent_run does not overwrite failed run'
);

-- 8. Unleased running run cancels immediately and cannot be claimed afterward
SELECT is(
    (SELECT count(*)::int FROM public.cancel_agent_run('dddddddd-dddd-4ddd-8ddd-ddddddddddd9', '11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1') WHERE status = 'cancelled' AND cancel_requested = TRUE AND completed_at IS NOT NULL),
    1,
    '12. Unleased run transitions immediately to cancelled on cancel_agent_run'
);

SELECT is(
    (SELECT count(*)::int FROM public.claim_agent_run('dddddddd-dddd-4ddd-8ddd-ddddddddddd9', '11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'worker-1', 30)),
    0,
    '13. Cancelled run cannot be claimed'
);

SELECT is(
    (SELECT status FROM public.agent_runs WHERE id = 'dddddddd-dddd-4ddd-8ddd-ddddddddddda'),
    'completed',
    '14. Terminal completed status remains immutable'
);

SELECT * FROM finish();
ROLLBACK;
