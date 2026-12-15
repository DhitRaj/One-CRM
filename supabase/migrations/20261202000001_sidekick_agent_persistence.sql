-- Migration: 20261202000001_sidekick_agent_persistence.sql
-- Description: YADAVA Sidekick Phase 2A — Creator-Private Persistence Schema, Composite FKs, Column Grants & RLS
-- Note: Authored directly using the repository's chronological migration sequence (Supabase CLI unavailable).
-- Security: Overrides default authenticated privileges from 20261121000006_api_permissions.sql.

-- ============================================================================
-- 1. TABLES (FOUR-TABLE PERSISTENCE FOUNDATION)
-- ============================================================================

CREATE TABLE public.agent_conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    title TEXT NOT NULL DEFAULT 'New Sidekick Conversation'
        CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_agent_conversations_id_workspace UNIQUE (id, workspace_id),
    CONSTRAINT uq_agent_conversations_id_workspace_user UNIQUE (id, workspace_id, user_id)
);

CREATE TABLE public.agent_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    agent_conversation_id UUID NOT NULL,
    created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    goal TEXT NOT NULL CHECK (char_length(btrim(goal)) > 0),
    status TEXT NOT NULL DEFAULT 'queued'
        CHECK (status IN ('queued', 'running', 'awaiting_approval', 'completed', 'failed', 'cancelled')),
    plan_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    result_summary TEXT,
    token_usage_json JSONB,
    step_count INTEGER NOT NULL DEFAULT 0 CHECK (step_count >= 0),
    cancel_requested BOOLEAN NOT NULL DEFAULT FALSE,
    idempotency_key TEXT NOT NULL CHECK (char_length(btrim(idempotency_key)) > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at TIMESTAMPTZ,
    CONSTRAINT fk_agent_runs_conversation_workspace_creator
        FOREIGN KEY (agent_conversation_id, workspace_id, created_by)
        REFERENCES public.agent_conversations(id, workspace_id, user_id)
        ON DELETE CASCADE,
    CONSTRAINT uq_agent_runs_id_workspace UNIQUE (id, workspace_id),
    CONSTRAINT uq_agent_runs_id_workspace_conv UNIQUE (id, workspace_id, agent_conversation_id),
    CONSTRAINT uq_agent_runs_idempotency UNIQUE (workspace_id, created_by, idempotency_key)
);

CREATE TABLE public.agent_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    agent_conversation_id UUID NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
    content TEXT NOT NULL CHECK (char_length(btrim(content)) > 0),
    run_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT fk_agent_messages_conversation_workspace
        FOREIGN KEY (agent_conversation_id, workspace_id)
        REFERENCES public.agent_conversations(id, workspace_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_agent_messages_run_workspace_conv
        FOREIGN KEY (run_id, workspace_id, agent_conversation_id)
        REFERENCES public.agent_runs(id, workspace_id, agent_conversation_id)
        ON DELETE SET NULL (run_id)
);

CREATE TABLE public.agent_steps (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    run_id UUID NOT NULL,
    step_index INTEGER NOT NULL CHECK (step_index >= 0),
    kind TEXT NOT NULL CHECK (kind IN ('plan', 'tool_call', 'observation', 'approval', 'verify')),
    tool_name TEXT,
    tool_args_json JSONB,
    tool_result_summary_json JSONB,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'running', 'completed', 'failed', 'skipped')),
    error_message TEXT,
    idempotency_key TEXT NOT NULL CHECK (char_length(btrim(idempotency_key)) > 0),
    duration_ms INTEGER CHECK (duration_ms IS NULL OR duration_ms >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT fk_agent_steps_run_workspace
        FOREIGN KEY (run_id, workspace_id)
        REFERENCES public.agent_runs(id, workspace_id)
        ON DELETE CASCADE,
    CONSTRAINT uq_agent_steps_run_step_index UNIQUE (run_id, step_index),
    CONSTRAINT uq_agent_steps_run_idempotency UNIQUE (run_id, idempotency_key)
);

-- ============================================================================
-- 2. UPDATED_AT TRIGGER (DEDICATED LEAST-PRIVILEGE SECURITY INVOKER FUNCTION)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_sidekick_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_sidekick_updated_at() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS set_agent_conversations_updated_at ON public.agent_conversations;
CREATE TRIGGER set_agent_conversations_updated_at
    BEFORE UPDATE ON public.agent_conversations
    FOR EACH ROW EXECUTE FUNCTION public.handle_sidekick_updated_at();

-- ============================================================================
-- 3. INDEXES (RLS PREDICATE & QUERY PATHS; NO REDUNDANT INDEXES)
-- ============================================================================

CREATE INDEX idx_agent_conversations_ws_user_updated
    ON public.agent_conversations (workspace_id, user_id, updated_at DESC);

CREATE INDEX idx_agent_runs_ws_creator_created
    ON public.agent_runs (workspace_id, created_by, created_at DESC);

CREATE INDEX idx_agent_runs_conv_created
    ON public.agent_runs (agent_conversation_id, created_at DESC);

CREATE INDEX idx_agent_messages_conv_created
    ON public.agent_messages (agent_conversation_id, created_at ASC);

CREATE INDEX idx_agent_messages_run_id
    ON public.agent_messages (run_id)
    WHERE run_id IS NOT NULL;

CREATE INDEX idx_agent_steps_ws_run
    ON public.agent_steps (workspace_id, run_id);

-- ============================================================================
-- 4. EXPLICIT COLUMN-SCOPED GRANTS & DEFAULT PRIVILEGE OVERRIDES
-- ============================================================================
-- Migration 20261121000006_api_permissions.sql configured ALTER DEFAULT PRIVILEGES
-- granting SELECT, INSERT, UPDATE, DELETE to authenticated on new tables in public.
-- Revoke all privileges first, then grant back strictly minimal column-scoped permissions.

REVOKE ALL ON TABLE public.agent_conversations FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.agent_messages FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.agent_runs FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.agent_steps FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE public.agent_conversations TO authenticated;
GRANT INSERT (workspace_id, user_id, title) ON TABLE public.agent_conversations TO authenticated;
GRANT UPDATE (title) ON TABLE public.agent_conversations TO authenticated;

GRANT SELECT ON TABLE public.agent_messages TO authenticated;
GRANT INSERT (workspace_id, agent_conversation_id, role, content) ON TABLE public.agent_messages TO authenticated;

GRANT SELECT ON TABLE public.agent_runs TO authenticated;
GRANT SELECT ON TABLE public.agent_steps TO authenticated;

-- ============================================================================
-- 5. ROW LEVEL SECURITY (CREATOR-PRIVATE + ACTIVE WORKSPACE MEMBERSHIP)
-- ============================================================================

ALTER TABLE public.agent_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_steps ENABLE ROW LEVEL SECURITY;

-- agent_conversations: creator-private read, insert, and title update
CREATE POLICY "Creators can view own agent conversations"
ON public.agent_conversations FOR SELECT
TO authenticated
USING (
    user_id = (select auth.uid())
    AND public.is_workspace_member(workspace_id, (select auth.uid()))
);

CREATE POLICY "Creators can create own agent conversations"
ON public.agent_conversations FOR INSERT
TO authenticated
WITH CHECK (
    user_id = (select auth.uid())
    AND public.is_workspace_member(workspace_id, (select auth.uid()))
);

CREATE POLICY "Creators can update own agent conversations"
ON public.agent_conversations FOR UPDATE
TO authenticated
USING (
    user_id = (select auth.uid())
    AND public.is_workspace_member(workspace_id, (select auth.uid()))
)
WITH CHECK (
    user_id = (select auth.uid())
    AND public.is_workspace_member(workspace_id, (select auth.uid()))
);

-- agent_messages: creator-private read, and user-role-only client inserts
CREATE POLICY "Creators can view own agent messages"
ON public.agent_messages FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.agent_conversations c
        WHERE c.id = agent_conversation_id
          AND c.workspace_id = workspace_id
          AND c.user_id = (select auth.uid())
          AND public.is_workspace_member(c.workspace_id, (select auth.uid()))
    )
);

CREATE POLICY "Creators can insert user agent messages"
ON public.agent_messages FOR INSERT
TO authenticated
WITH CHECK (
    role = 'user'
    AND run_id IS NULL
    AND EXISTS (
        SELECT 1
        FROM public.agent_conversations c
        WHERE c.id = agent_conversation_id
          AND c.workspace_id = workspace_id
          AND c.user_id = (select auth.uid())
          AND public.is_workspace_member(c.workspace_id, (select auth.uid()))
    )
);

-- agent_runs: creator-private read-only to clients in Phase 2A
CREATE POLICY "Creators can view own agent runs"
ON public.agent_runs FOR SELECT
TO authenticated
USING (
    created_by = (select auth.uid())
    AND public.is_workspace_member(workspace_id, (select auth.uid()))
    AND EXISTS (
        SELECT 1
        FROM public.agent_conversations c
        WHERE c.id = agent_conversation_id
          AND c.workspace_id = workspace_id
          AND c.user_id = (select auth.uid())
    )
);

-- agent_steps: creator-private read-only to clients in Phase 2A
CREATE POLICY "Creators can view own agent steps"
ON public.agent_steps FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.agent_runs r
        WHERE r.id = run_id
          AND r.workspace_id = workspace_id
          AND r.created_by = (select auth.uid())
          AND public.is_workspace_member(r.workspace_id, (select auth.uid()))
    )
);
