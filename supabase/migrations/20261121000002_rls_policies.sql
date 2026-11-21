-- Migration: 20261121000002_rls_policies.sql
-- Description: Comprehensive Row Level Security (RLS) & Multi-Tenant Isolation for NEXORA

-- ============================================================================
-- 1. SECURITY DEFINER HELPER FUNCTIONS (Optimized & Protected)
-- ============================================================================

-- Check if the current user is a valid member of a specific workspace
CREATE OR REPLACE FUNCTION public.is_workspace_member(
    lookup_workspace_id UUID, 
    lookup_user_id UUID DEFAULT auth.uid()
)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 
    FROM public.workspace_members 
    WHERE workspace_id = lookup_workspace_id 
      AND user_id = lookup_user_id
  );
$$;

-- Get the current user's role in a specific workspace
CREATE OR REPLACE FUNCTION public.get_user_workspace_role(
    lookup_workspace_id UUID, 
    lookup_user_id UUID DEFAULT auth.uid()
)
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT role::text 
  FROM public.workspace_members 
  WHERE workspace_id = lookup_workspace_id 
    AND user_id = lookup_user_id
  LIMIT 1;
$$;

-- Check if current user is owner or admin in workspace
CREATE OR REPLACE FUNCTION public.is_workspace_admin_or_owner(
    lookup_workspace_id UUID, 
    lookup_user_id UUID DEFAULT auth.uid()
)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 
    FROM public.workspace_members 
    WHERE workspace_id = lookup_workspace_id 
      AND user_id = lookup_user_id
      AND role IN ('owner', 'admin')
  );
$$;

-- Revoke public execution and grant to authenticated users only
REVOKE EXECUTE ON FUNCTION public.is_workspace_member(UUID, UUID) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_user_workspace_role(UUID, UUID) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_workspace_admin_or_owner(UUID, UUID) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.is_workspace_member(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_workspace_role(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_workspace_admin_or_owner(UUID, UUID) TO authenticated;

-- ============================================================================
-- 2. ENABLE ROW LEVEL SECURITY ACROSS ALL TABLES
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_instructions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.automations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.automation_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 3. PROFILES POLICIES
-- ============================================================================
CREATE POLICY "Users can view own profile" 
ON public.profiles FOR SELECT 
TO authenticated 
USING (id = auth.uid());

CREATE POLICY "Users can update own profile" 
ON public.profiles FOR UPDATE 
TO authenticated 
USING (id = auth.uid())
WITH CHECK (id = auth.uid());

-- ============================================================================
-- 4. WORKSPACES POLICIES
-- ============================================================================
CREATE POLICY "Members can view their workspaces" 
ON public.workspaces FOR SELECT 
TO authenticated 
USING (public.is_workspace_member(id));

CREATE POLICY "Authenticated users can create workspaces" 
ON public.workspaces FOR INSERT 
TO authenticated 
WITH CHECK (created_by = auth.uid());

CREATE POLICY "Admins and Owners can update workspaces" 
ON public.workspaces FOR UPDATE 
TO authenticated 
USING (public.is_workspace_admin_or_owner(id))
WITH CHECK (public.is_workspace_admin_or_owner(id));

CREATE POLICY "Only Owners can delete workspaces" 
ON public.workspaces FOR DELETE 
TO authenticated 
USING (created_by = auth.uid() OR public.get_user_workspace_role(id) = 'owner');

-- ============================================================================
-- 5. WORKSPACE MEMBERS POLICIES
-- ============================================================================
CREATE POLICY "Members can view workspace member roster" 
ON public.workspace_members FOR SELECT 
TO authenticated 
USING (public.is_workspace_member(workspace_id));

CREATE POLICY "Admins and Owners can manage workspace members" 
ON public.workspace_members FOR INSERT 
TO authenticated 
WITH CHECK (
    public.is_workspace_admin_or_owner(workspace_id) 
    OR user_id = auth.uid() -- Allows initial creator insertion via trigger
);

CREATE POLICY "Admins and Owners can update member roles" 
ON public.workspace_members FOR UPDATE 
TO authenticated 
USING (public.is_workspace_admin_or_owner(workspace_id))
WITH CHECK (public.is_workspace_admin_or_owner(workspace_id));

CREATE POLICY "Admins and Owners can remove members" 
ON public.workspace_members FOR DELETE 
TO authenticated 
USING (public.is_workspace_admin_or_owner(workspace_id) OR user_id = auth.uid());

-- ============================================================================
-- 6. BUSINESS SETTINGS POLICIES
-- ============================================================================
CREATE POLICY "Workspace members can view business settings" 
ON public.business_settings FOR SELECT 
TO authenticated 
USING (public.is_workspace_member(workspace_id));

CREATE POLICY "Admins and Owners can update business settings" 
ON public.business_settings FOR UPDATE 
TO authenticated 
USING (public.is_workspace_admin_or_owner(workspace_id))
WITH CHECK (public.is_workspace_admin_or_owner(workspace_id));

CREATE POLICY "Admins and Owners can insert business settings" 
ON public.business_settings FOR INSERT 
TO authenticated 
WITH CHECK (public.is_workspace_admin_or_owner(workspace_id));

-- ============================================================================
-- 7. CUSTOMERS & NOTES POLICIES
-- ============================================================================
CREATE POLICY "Members can view customers" 
ON public.customers FOR SELECT 
TO authenticated 
USING (public.is_workspace_member(workspace_id));

CREATE POLICY "Members can insert customers" 
ON public.customers FOR INSERT 
TO authenticated 
WITH CHECK (public.is_workspace_member(workspace_id));

CREATE POLICY "Members can update customers" 
ON public.customers FOR UPDATE 
TO authenticated 
USING (public.is_workspace_member(workspace_id))
WITH CHECK (public.is_workspace_member(workspace_id));

CREATE POLICY "Admins and Owners can delete customers" 
ON public.customers FOR DELETE 
TO authenticated 
USING (public.is_workspace_admin_or_owner(workspace_id));

-- Customer Notes
CREATE POLICY "Members can view customer notes" 
ON public.customer_notes FOR SELECT 
TO authenticated 
USING (public.is_workspace_member(workspace_id));

CREATE POLICY "Members can insert customer notes" 
ON public.customer_notes FOR INSERT 
TO authenticated 
WITH CHECK (public.is_workspace_member(workspace_id));

-- ============================================================================
-- 8. CONVERSATIONS & MESSAGES POLICIES
-- ============================================================================
CREATE POLICY "Members can view conversations" 
ON public.conversations FOR SELECT 
TO authenticated 
USING (public.is_workspace_member(workspace_id));

CREATE POLICY "Members can insert conversations" 
ON public.conversations FOR INSERT 
TO authenticated 
WITH CHECK (public.is_workspace_member(workspace_id));

CREATE POLICY "Members can update conversations" 
ON public.conversations FOR UPDATE 
TO authenticated 
USING (public.is_workspace_member(workspace_id))
WITH CHECK (public.is_workspace_member(workspace_id));

-- Messages
CREATE POLICY "Members can view messages" 
ON public.messages FOR SELECT 
TO authenticated 
USING (public.is_workspace_member(workspace_id));

CREATE POLICY "Members can send/insert messages" 
ON public.messages FOR INSERT 
TO authenticated 
WITH CHECK (public.is_workspace_member(workspace_id));

-- ============================================================================
-- 9. TASKS POLICIES
-- ============================================================================
CREATE POLICY "Members can view tasks" 
ON public.tasks FOR SELECT 
TO authenticated 
USING (public.is_workspace_member(workspace_id));

CREATE POLICY "Members can create tasks" 
ON public.tasks FOR INSERT 
TO authenticated 
WITH CHECK (public.is_workspace_member(workspace_id));

CREATE POLICY "Members can update tasks" 
ON public.tasks FOR UPDATE 
TO authenticated 
USING (public.is_workspace_member(workspace_id))
WITH CHECK (public.is_workspace_member(workspace_id));

CREATE POLICY "Members can delete tasks" 
ON public.tasks FOR DELETE 
TO authenticated 
USING (public.is_workspace_member(workspace_id));

-- ============================================================================
-- 10. BUSINESS BRAIN: PRODUCTS, FAQS, POLICIES, DOCUMENTS, AI INSTRUCTIONS
-- ============================================================================
-- Products
CREATE POLICY "Members can view products" 
ON public.products FOR SELECT 
TO authenticated 
USING (public.is_workspace_member(workspace_id));

CREATE POLICY "Members can manage products" 
ON public.products FOR ALL 
TO authenticated 
USING (public.is_workspace_member(workspace_id))
WITH CHECK (public.is_workspace_member(workspace_id));

-- FAQs
CREATE POLICY "Members can view faqs" 
ON public.faqs FOR SELECT 
TO authenticated 
USING (public.is_workspace_member(workspace_id));

CREATE POLICY "Members can manage faqs" 
ON public.faqs FOR ALL 
TO authenticated 
USING (public.is_workspace_member(workspace_id))
WITH CHECK (public.is_workspace_member(workspace_id));

-- Policies
CREATE POLICY "Members can view policies" 
ON public.policies FOR SELECT 
TO authenticated 
USING (public.is_workspace_member(workspace_id));

CREATE POLICY "Members can update policies" 
ON public.policies FOR UPDATE 
TO authenticated 
USING (public.is_workspace_member(workspace_id))
WITH CHECK (public.is_workspace_member(workspace_id));

CREATE POLICY "Members can insert policies" 
ON public.policies FOR INSERT 
TO authenticated 
WITH CHECK (public.is_workspace_member(workspace_id));

-- Documents
CREATE POLICY "Members can view documents" 
ON public.documents FOR SELECT 
TO authenticated 
USING (public.is_workspace_member(workspace_id));

CREATE POLICY "Members can manage documents" 
ON public.documents FOR ALL 
TO authenticated 
USING (public.is_workspace_member(workspace_id))
WITH CHECK (public.is_workspace_member(workspace_id));

-- AI Instructions
CREATE POLICY "Members can view ai instructions" 
ON public.ai_instructions FOR SELECT 
TO authenticated 
USING (public.is_workspace_member(workspace_id));

CREATE POLICY "Members can update ai instructions" 
ON public.ai_instructions FOR UPDATE 
TO authenticated 
USING (public.is_workspace_member(workspace_id))
WITH CHECK (public.is_workspace_member(workspace_id));

CREATE POLICY "Members can insert ai instructions" 
ON public.ai_instructions FOR INSERT 
TO authenticated 
WITH CHECK (public.is_workspace_member(workspace_id));

-- ============================================================================
-- 11. AUTOMATIONS & LOGS POLICIES
-- ============================================================================
CREATE POLICY "Members can view automations" 
ON public.automations FOR SELECT 
TO authenticated 
USING (public.is_workspace_member(workspace_id));

CREATE POLICY "Members can manage automations" 
ON public.automations FOR ALL 
TO authenticated 
USING (public.is_workspace_member(workspace_id))
WITH CHECK (public.is_workspace_member(workspace_id));

CREATE POLICY "Members can view automation logs" 
ON public.automation_logs FOR SELECT 
TO authenticated 
USING (public.is_workspace_member(workspace_id));

CREATE POLICY "Members can create automation logs" 
ON public.automation_logs FOR INSERT 
TO authenticated 
WITH CHECK (public.is_workspace_member(workspace_id));
