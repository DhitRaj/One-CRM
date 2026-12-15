-- Test Suite: supabase/tests/sidekick_agent_persistence.test.sql
-- Purpose: pgTAP database security & integrity tests for YADAVA Sidekick Phase 2A.
-- Status: AUTHORED ONLY — NOT YET EXECUTED (Supabase CLI / Docker / Postgres runtime unavailable).
-- Run with `supabase test db` once local Supabase CLI + Docker are available.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

SELECT plan(37);

-- ============================================================================
-- FIXTURES (Run as postgres inside rollback transaction)
-- ============================================================================
SET LOCAL ROLE postgres;

INSERT INTO auth.users (id, email)
VALUES
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'creator-a@example.com'),
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2', 'admin-a@example.com'),
    ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', 'user-b@example.com')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.workspaces (id, name, slug, created_by)
VALUES
    ('11111111-1111-4111-8111-111111111111', 'Workspace A', 'ws-a-test', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2'),
    ('22222222-2222-4222-8222-222222222222', 'Workspace B', 'ws-b-test', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.workspace_members (workspace_id, user_id, role)
VALUES
    ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'agent'),
    ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2', 'admin'),
    ('22222222-2222-4222-8222-222222222222', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', 'owner')
ON CONFLICT (workspace_id, user_id) DO NOTHING;

-- Set initial updated_at in the past so trigger update (> now() - 1 minute) is observable inside one txn
INSERT INTO public.agent_conversations (id, workspace_id, user_id, title, created_at, updated_at)
VALUES
    (
        'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
        '11111111-1111-4111-8111-111111111111',
        'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
        'Creator A Private Thread',
        now() - interval '1 hour',
        now() - interval '1 hour'
    ), 
    (
        'cccccccc-cccc-4ccc-8ccc-ccccccccccc2',
        '11111111-1111-4111-8111-111111111111',
        'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
        'Creator A Second Thread',
        now() - interval '1 hour',
        now() - interval '1 hour'
    );

INSERT INTO public.agent_runs (id, workspace_id, agent_conversation_id, created_by, goal, status, idempotency_key)
VALUES (
    'dddddddd-dddd-4ddd-8ddd-ddddddddddd1',
    '11111111-1111-4111-8111-111111111111',
    'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
    'Find high-priority leads',
    'running',
    'run-key-1'
);

INSERT INTO public.agent_messages (id, workspace_id, agent_conversation_id, role, content, run_id)
VALUES
    ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1', '11111111-1111-4111-8111-111111111111', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1', 'user', 'Find high-priority leads', NULL),
    ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee2', '11111111-1111-4111-8111-111111111111', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1', 'assistant', 'Working on it.', 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1');

INSERT INTO public.agent_steps (id, workspace_id, run_id, step_index, kind, status, idempotency_key)
VALUES (
    'ffffffff-ffff-4fff-8fff-fffffffffff1',
    '11111111-1111-4111-8111-111111111111',
    'dddddddd-dddd-4ddd-8ddd-ddddddddddd1',
    0,
    'plan',
    'completed',
    'step-key-0'
);

-- ============================================================================
-- 1. UNAUTHENTICATED (anon) ACCESS DENIED
-- ============================================================================
SET LOCAL ROLE anon;

SELECT throws_ok(
    $$ SELECT count(*) FROM public.agent_conversations $$,
    '42501',
    NULL,
    '1. Unauthenticated anon role is denied SELECT on agent_conversations'
);

SELECT throws_ok(
    $$ SELECT count(*) FROM public.agent_messages $$,
    '42501',
    NULL,
    '1b. Unauthenticated anon role is denied SELECT on agent_messages'
);

-- ============================================================================
-- 2 & 3. CREATOR CAN READ THEIR CONVERSATION, MESSAGES, RUNS, AND STEPS
-- ============================================================================
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"role":"authenticated","sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1"}', true);

SELECT is(
    (SELECT count(*)::int FROM public.agent_conversations WHERE id = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1'),
    1,
    '2. Creator can read their own conversation'
);

SELECT is(
    (SELECT count(*)::int FROM public.agent_messages WHERE agent_conversation_id = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1'),
    2,
    '3. Creator can read their own conversation messages'
);

SELECT is(
    (SELECT count(*)::int FROM public.agent_runs WHERE id = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1'),
    1,
    '3b. Creator can read their own agent_runs'
);

SELECT is(
    (SELECT count(*)::int FROM public.agent_steps WHERE run_id = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1'),
    1,
    '3c. Creator can read their own agent_steps'
);

-- ============================================================================
-- 4 & 5. OTHER WORKSPACE MEMBER (INCLUDING ADMIN) CANNOT READ CREATOR-PRIVATE RECORDS
-- ============================================================================
SELECT set_config('request.jwt.claims', '{"role":"authenticated","sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2"}', true);

SELECT is(
    (SELECT count(*)::int FROM public.agent_conversations WHERE id = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1'),
    0,
    '4/5. Workspace A admin cannot read Creator A private conversation'
);

SELECT is(
    (SELECT count(*)::int FROM public.agent_messages WHERE agent_conversation_id = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1'),
    0,
    '5b. Workspace A admin cannot read Creator A private messages'
);

SELECT is(
    (SELECT count(*)::int FROM public.agent_runs WHERE id = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1'),
    0,
    '5c. Workspace A admin cannot read Creator A private runs'
);

SELECT is(
    (SELECT count(*)::int FROM public.agent_steps WHERE run_id = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1'),
    0,
    '5d. Workspace A admin cannot read Creator A private steps'
);

-- ============================================================================
-- 6. CROSS-WORKSPACE ACCESS DENIED
-- ============================================================================
SELECT set_config('request.jwt.claims', '{"role":"authenticated","sub":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1"}', true);

SELECT is(
    (SELECT count(*)::int FROM public.agent_conversations WHERE workspace_id = '11111111-1111-4111-8111-111111111111'),
    0,
    '6. Workspace B owner cannot read Workspace A conversations'
);

-- ============================================================================
-- 7. CROSS-WORKSPACE, CROSS-CREATOR & CROSS-CONVERSATION FK REJECTION
-- ============================================================================
SET LOCAL ROLE postgres;

SELECT throws_ok(
    $$ INSERT INTO public.agent_messages (workspace_id, agent_conversation_id, role, content)
       VALUES ('22222222-2222-4222-8222-222222222222', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1', 'user', 'Cross-ws message') $$,
    '23503',
    NULL,
    '7. Cross-workspace agent_messages -> agent_conversations FK is rejected'
);

SELECT throws_ok(
    $$ INSERT INTO public.agent_steps (workspace_id, run_id, step_index, kind, status, idempotency_key)
       VALUES ('22222222-2222-4222-8222-222222222222', 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1', 1, 'tool_call', 'pending', 'cross-ws-step') $$,
    '23503',
    NULL,
    '7b. Cross-workspace agent_steps -> agent_runs FK is rejected'
);

SELECT throws_ok(
    $$ INSERT INTO public.agent_runs (workspace_id, agent_conversation_id, created_by, goal, idempotency_key)
       VALUES ('22222222-2222-4222-8222-222222222222', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'Cross-ws run', 'cross-ws-run-1') $$,
    '23503',
    NULL,
    '7c. Cross-workspace run-to-conversation relationship is rejected'
);

SELECT throws_ok(
    $$ INSERT INTO public.agent_runs (workspace_id, agent_conversation_id, created_by, goal, idempotency_key)
       VALUES ('11111111-1111-4111-8111-111111111111', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2', 'Cross-creator run', 'cross-creator-run-1') $$,
    '23503',
    NULL,
    '7d. Cross-creator run-to-conversation relationship is rejected at DB level'
);

SELECT throws_ok(
    $$ INSERT INTO public.agent_messages (workspace_id, agent_conversation_id, role, content, run_id)
       VALUES ('11111111-1111-4111-8111-111111111111', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2', 'assistant', 'Cross-conv run msg', 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1') $$,
    '23503',
    NULL,
    '7e. Cross-conversation message-to-run relationship is rejected'
);

-- ============================================================================
-- 8. COLUMN-LEVEL GRANTS ON agent_conversations (title only; block workspace_id & user_id)
-- ============================================================================
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"role":"authenticated","sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1"}', true);

SELECT throws_ok(
    $$ UPDATE public.agent_conversations SET workspace_id = '22222222-2222-4222-8222-222222222222' WHERE id = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1' $$,
    '42501',
    NULL,
    '8. Client cannot change conversation workspace_id'
);

SELECT throws_ok(
    $$ UPDATE public.agent_conversations SET user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2' WHERE id = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1' $$,
    '42501',
    NULL,
    '8b. Client cannot change conversation user_id'
);

WITH upd AS (
    UPDATE public.agent_conversations
    SET title = 'Updated Thread Title'
    WHERE id = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1'
    RETURNING title
)
SELECT is(
    (SELECT count(*)::int FROM upd WHERE title = 'Updated Thread Title'),
    1,
    '8c. Client can update conversation title and RETURNING confirms new title'
);

SELECT ok(
    (SELECT updated_at > (now() - interval '1 minute')
     FROM public.agent_conversations
     WHERE id = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1'),
    '8d. updated_at is refreshed by handle_sidekick_updated_at trigger after title update'
);

-- ============================================================================
-- 9, 10 & 11. CLIENT MESSAGE INSERTION RULES (DENY assistant/system/run_id, ALLOW user)
-- ============================================================================
SELECT throws_ok(
    $$ INSERT INTO public.agent_messages (workspace_id, agent_conversation_id, role, content)
       VALUES ('11111111-1111-4111-8111-111111111111', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1', 'assistant', 'Forged reply') $$,
    '42501',
    NULL,
    '9. Client cannot insert assistant messages'
);

SELECT throws_ok(
    $$ INSERT INTO public.agent_messages (workspace_id, agent_conversation_id, role, content)
       VALUES ('11111111-1111-4111-8111-111111111111', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1', 'system', 'Forged system prompt') $$,
    '42501',
    NULL,
    '9b. Client cannot insert system messages'
);

SELECT throws_ok(
    $$ INSERT INTO public.agent_messages (workspace_id, agent_conversation_id, role, content, run_id)
       VALUES ('11111111-1111-4111-8111-111111111111', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1', 'user', 'Injected run_id', 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1') $$,
    '42501',
    NULL,
    '9c. Client cannot insert a message with run_id column'
);

WITH ins AS (
    INSERT INTO public.agent_messages (workspace_id, agent_conversation_id, role, content)
    VALUES ('11111111-1111-4111-8111-111111111111', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1', 'user', 'Follow-up prompt')
    RETURNING id, role, content, run_id
)
SELECT is(
    (SELECT count(*)::int FROM ins WHERE role = 'user' AND content = 'Follow-up prompt' AND run_id IS NULL),
    1,
    '10. Creator can insert valid user message and RETURNING confirms persisted row'
);

-- ============================================================================
-- 11 & 12. CLIENT CANNOT CREATE/MODIFY RUNS OR INSERT/UPDATE/DELETE STEPS
-- ============================================================================
SELECT throws_ok(
    $$ INSERT INTO public.agent_runs (workspace_id, agent_conversation_id, created_by, goal, idempotency_key)
       VALUES ('11111111-1111-4111-8111-111111111111', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'Direct run', 'client-run-1') $$,
    '42501',
    NULL,
    '11. Client cannot insert agent_runs directly'
);

SELECT throws_ok(
    $$ UPDATE public.agent_runs SET status = 'completed' WHERE id = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1' $$,
    '42501',
    NULL,
    '11b. Client cannot update agent_runs directly'
);

SELECT throws_ok(
    $$ INSERT INTO public.agent_steps (workspace_id, run_id, step_index, kind, status, idempotency_key)
       VALUES ('11111111-1111-4111-8111-111111111111', 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1', 1, 'tool_call', 'pending', 'client-step-1') $$,
    '42501',
    NULL,
    '12. Client cannot insert agent_steps directly'
);

SELECT throws_ok(
    $$ UPDATE public.agent_steps SET status = 'completed' WHERE id = 'ffffffff-ffff-4fff-8fff-fffffffffff1' $$,
    '42501',
    NULL,
    '12b. Client cannot update agent_steps directly'
);

SELECT throws_ok(
    $$ DELETE FROM public.agent_steps WHERE id = 'ffffffff-ffff-4fff-8fff-fffffffffff1' $$,
    '42501',
    NULL,
    '12c. Client cannot delete agent_steps directly'
);

-- ============================================================================
-- 13, 14, 15, 16. CHECK CONSTRAINTS, IDEMPOTENCY & ON DELETE SET NULL (run_id)
-- ============================================================================
SET LOCAL ROLE postgres;

SELECT throws_ok(
    $$ INSERT INTO public.agent_runs (workspace_id, agent_conversation_id, created_by, goal, status, idempotency_key)
       VALUES ('11111111-1111-4111-8111-111111111111', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'Bad status', 'bogus_status', 'run-key-bad') $$,
    '23514',
    NULL,
    '13. Invalid run status is rejected by CHECK constraint'
);

SELECT throws_ok(
    $$ INSERT INTO public.agent_steps (workspace_id, run_id, step_index, kind, status, idempotency_key)
       VALUES ('11111111-1111-4111-8111-111111111111', 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1', 1, 'bad_kind', 'pending', 'step-key-bad') $$,
    '23514',
    NULL,
    '14. Invalid step kind is rejected by CHECK constraint'
);

SELECT throws_ok(
    $$ INSERT INTO public.agent_steps (workspace_id, run_id, step_index, kind, status, idempotency_key)
       VALUES ('11111111-1111-4111-8111-111111111111', 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1', 1, 'tool_call', 'bad_status', 'step-key-bad-status') $$,
    '23514',
    NULL,
    '14b. Invalid step status is rejected by CHECK constraint'
);

SELECT throws_ok(
    $$ INSERT INTO public.agent_runs (workspace_id, agent_conversation_id, created_by, goal, idempotency_key)
       VALUES ('11111111-1111-4111-8111-111111111111', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'Dup key', 'run-key-1') $$,
    '23505',
    NULL,
    '15. Duplicate run idempotency key for same workspace+creator is rejected'
);

SELECT throws_ok(
    $$ INSERT INTO public.agent_steps (workspace_id, run_id, step_index, kind, status, idempotency_key)
       VALUES ('11111111-1111-4111-8111-111111111111', 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1', 1, 'tool_call', 'pending', 'step-key-0') $$,
    '23505',
    NULL,
    '15b. Duplicate step idempotency key within run is rejected'
);

SELECT throws_ok(
    $$ INSERT INTO public.agent_steps (workspace_id, run_id, step_index, kind, status, idempotency_key)
       VALUES ('11111111-1111-4111-8111-111111111111', 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1', 0, 'tool_call', 'pending', 'step-key-new') $$,
    '23505',
    NULL,
    '16. Duplicate step_index within run is rejected'
);

DELETE FROM public.agent_runs
WHERE id = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1';

SELECT is(
    (SELECT count(*)::int
     FROM public.agent_messages
     WHERE id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee2'
       AND run_id IS NULL
       AND agent_conversation_id = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1'
       AND workspace_id = '11111111-1111-4111-8111-111111111111'),
    1,
    '16b. Deleting a run nulls only message run_id while preserving conversation and workspace'
);

-- ============================================================================
-- 17. WORKSPACE MEMBERSHIP REMOVAL PREVENTS FURTHER ACCESS
-- ============================================================================
DELETE FROM public.workspace_members
WHERE workspace_id = '11111111-1111-4111-8111-111111111111'
  AND user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"role":"authenticated","sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1"}', true);

SELECT is(
    (SELECT count(*)::int FROM public.agent_conversations WHERE id = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1'),
    0,
    '17. Removed workspace member can no longer read their private Sidekick conversation'
);

SELECT * FROM finish();
ROLLBACK;
