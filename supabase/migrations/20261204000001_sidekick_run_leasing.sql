-- Migration: 20261204000001_sidekick_run_leasing.sql
-- Description: YADAVA Sidekick Phase 2B — Atomic Run Leasing, Concurrency Guards & Safe Cancellation

-- ============================================================================
-- 1. EXTEND agent_runs WITH LEASE & TURN TRACKING COLUMNS
-- ============================================================================

ALTER TABLE public.agent_runs
    ADD COLUMN lease_owner TEXT,
    ADD COLUMN lease_expires_at TIMESTAMPTZ,
    ADD COLUMN turn_count INTEGER NOT NULL DEFAULT 0 CHECK (turn_count >= 0),
    ADD COLUMN last_error TEXT;

CREATE INDEX idx_agent_runs_active_ws_creator
    ON public.agent_runs (workspace_id, created_by, status)
    WHERE status IN ('queued', 'running', 'awaiting_approval');

-- ============================================================================
-- 2. ATOMIC RUN CLAIMING, LEASE RELEASE & CANCELLATION (service_role ONLY)
-- ============================================================================
-- Executed exclusively by the sidekick-agent Edge Function after JWT, workspace
-- membership, and conversation creator ownership have been verified.

CREATE OR REPLACE FUNCTION public.claim_agent_run(
    p_run_id UUID,
    p_workspace_id UUID,
    p_user_id UUID,
    p_lease_owner TEXT,
    p_lease_seconds INTEGER DEFAULT 30
)
RETURNS SETOF public.agent_runs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
    IF p_lease_owner IS NULL OR char_length(btrim(p_lease_owner)) = 0 THEN
        RAISE EXCEPTION 'p_lease_owner must be non-empty';
    END IF;
    IF p_lease_seconds IS NULL OR p_lease_seconds < 5 OR p_lease_seconds > 120 THEN
        RAISE EXCEPTION 'p_lease_seconds must be between 5 and 120';
    END IF;

    RETURN QUERY
    UPDATE public.agent_runs
    SET
        status = 'running',
        lease_owner = p_lease_owner,
        lease_expires_at = now() + make_interval(secs => p_lease_seconds)
    WHERE id = p_run_id
      AND workspace_id = p_workspace_id
      AND created_by = p_user_id
      AND cancel_requested = FALSE
      AND status IN ('queued', 'running')
      AND (lease_expires_at IS NULL OR lease_expires_at < now())
    RETURNING *;
END;
$$;

CREATE OR REPLACE FUNCTION public.release_agent_run_lease(
    p_run_id UUID,
    p_workspace_id UUID,
    p_user_id UUID,
    p_lease_owner TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    updated_count INTEGER;
BEGIN
    UPDATE public.agent_runs
    SET
        lease_owner = NULL,
        lease_expires_at = NULL
    WHERE id = p_run_id
      AND workspace_id = p_workspace_id
      AND created_by = p_user_id
      AND lease_owner = p_lease_owner;

    GET DIAGNOSTICS updated_count = ROW_COUNT;
    RETURN updated_count > 0;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_agent_run(
    p_run_id UUID,
    p_workspace_id UUID,
    p_user_id UUID
)
RETURNS SETOF public.agent_runs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
    RETURN QUERY
    UPDATE public.agent_runs
    SET
        cancel_requested = TRUE,
        status = CASE
            WHEN status IN ('queued', 'awaiting_approval')
              OR lease_expires_at IS NULL
              OR lease_expires_at < now()
            THEN 'cancelled'
            ELSE status
        END,
        completed_at = CASE
            WHEN status IN ('queued', 'awaiting_approval')
              OR lease_expires_at IS NULL
              OR lease_expires_at < now()
            THEN COALESCE(completed_at, now())
            ELSE completed_at
        END,
        lease_owner = CASE
            WHEN status IN ('queued', 'awaiting_approval')
              OR lease_expires_at IS NULL
              OR lease_expires_at < now()
            THEN NULL
            ELSE lease_owner
        END,
        lease_expires_at = CASE
            WHEN status IN ('queued', 'awaiting_approval')
              OR lease_expires_at IS NULL
              OR lease_expires_at < now()
            THEN NULL
            ELSE lease_expires_at
        END
    WHERE id = p_run_id
      AND workspace_id = p_workspace_id
      AND created_by = p_user_id
      AND status NOT IN ('completed', 'failed', 'cancelled')
    RETURNING *;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_agent_run(UUID, UUID, UUID, TEXT, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_agent_run(UUID, UUID, UUID, TEXT, INTEGER) TO service_role;

REVOKE ALL ON FUNCTION public.release_agent_run_lease(UUID, UUID, UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_agent_run_lease(UUID, UUID, UUID, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.cancel_agent_run(UUID, UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_agent_run(UUID, UUID, UUID) TO service_role;
