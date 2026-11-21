-- Migration: 20261121000006_api_permissions.sql
-- Description: Supabase Data API (PostgREST) Permissions, Role Grants & Function Lockdown
-- Ensures strict least-privilege scoping:
-- 1. Grants schema usage to anon and authenticated
-- 2. Revokes all table, sequence, and routine access from anon (guaranteeing 0 unauthenticated data leaks)
-- 3. Grants SELECT, INSERT, UPDATE, DELETE on all 16 public tables to authenticated (preventing 42501 permission denied)
-- 4. Restricts execution of internal trigger functions from public/RPC exposure
-- 5. Configures default privileges for any future public schema objects

-- ============================================================================
-- 1. SCHEMA USAGE PERMISSIONS
-- ============================================================================
-- Both anon and authenticated require USAGE on public schema to resolve relations and OpenAPI specs
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- ============================================================================
-- 2. HARDEN ANON ROLE (ZERO TABLE & ROUTINE ACCESS)
-- ============================================================================
-- Anon must never have direct table or routine access in the NEXORA enterprise brain
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL ROUTINES IN SCHEMA public FROM anon;

-- ============================================================================
-- 3. GRANT AUTHENTICATED TABLE PERMISSIONS
-- ============================================================================
-- In PostgreSQL / Supabase, Row Level Security (RLS) filters rows ONLY if table permissions exist.
-- Without explicit GRANTs, PostgREST aborts queries with SQL state 42501 (permission denied).
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE 
    public.profiles,
    public.workspaces,
    public.workspace_members,
    public.business_settings,
    public.customers,
    public.customer_notes,
    public.conversations,
    public.messages,
    public.tasks,
    public.products,
    public.faqs,
    public.policies,
    public.documents,
    public.ai_instructions,
    public.automations,
    public.automation_logs
TO authenticated;

-- Service role retains full administrative privileges
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;

-- ============================================================================
-- 4. SEQUENCES
-- ============================================================================
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- ============================================================================
-- 5. FUNCTION EXECUTION RESTRICTIONS (RPC LOCKDOWN)
-- ============================================================================
-- Internal trigger functions must NEVER be exposed as callable RPCs via the Data API
REVOKE EXECUTE ON FUNCTION public.handle_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user_provisioning() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_workspace_owner_provisioning() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_message_inserted() FROM PUBLIC, anon, authenticated;

-- RLS Helper functions: Executable by authenticated users for RLS evaluation, revoked from PUBLIC and anon
REVOKE EXECUTE ON FUNCTION public.is_workspace_member(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_workspace_member(UUID, UUID) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.get_user_workspace_role(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_user_workspace_role(UUID, UUID) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.is_workspace_admin_or_owner(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_workspace_admin_or_owner(UUID, UUID) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.is_workspace_editor(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_workspace_editor(UUID, UUID) TO authenticated;

-- Starter Knowledge Seeding Function: Executable only by authenticated users (RLS verifies admin/owner internally)
REVOKE EXECUTE ON FUNCTION public.seed_workspace_starter_data(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.seed_workspace_starter_data(UUID) TO authenticated;

-- ============================================================================
-- 6. DEFAULT PRIVILEGES (FUTURE PROOFING)
-- ============================================================================
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;
