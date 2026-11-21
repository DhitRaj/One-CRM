-- Migration: 20261121000005_security_hardening.sql
-- Description: Security Audit Hardening: Privilege Escalation Prevention, Role Enforcement & Foreign-Key Boundary Validation

-- ============================================================================
-- 1. HARDEN SECURITY DEFINER FUNCTIONS & ADD ROLE HIERARCHY
-- ============================================================================

-- Function to check if user has write/edit permissions ('owner', 'admin', 'agent')
-- Explicitly blocks 'viewer' from mutating business records
CREATE OR REPLACE FUNCTION public.is_workspace_editor(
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
      AND role IN ('owner', 'admin', 'agent')
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_workspace_editor(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_workspace_editor(UUID, UUID) TO authenticated;

-- Fix search_path on handle_updated_at function to prevent search-path hijacking
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$;

-- ============================================================================
-- 2. FIX PRIVILEGE ESCALATION VULNERABILITY IN WORKSPACE_MEMBERS
-- ============================================================================
-- Drop the insecure policy that allowed user_id = auth.uid() insertion into arbitrary workspaces
DROP POLICY IF EXISTS "Admins and Owners can manage workspace members" ON public.workspace_members;
DROP POLICY IF EXISTS "Admins and Owners can add workspace members" ON public.workspace_members;

-- Secure Policy: Only existing verified Admins or Owners of the workspace can add new members
CREATE POLICY "Admins and Owners can add workspace members" 
ON public.workspace_members FOR INSERT 
TO authenticated 
WITH CHECK (
    public.is_workspace_admin_or_owner(workspace_id)
);

-- Automated Trigger to safely assign workspace creator as 'owner' upon workspace creation
-- Runs via SECURITY DEFINER, removing any need for insecure client-side member insertion
CREATE OR REPLACE FUNCTION public.handle_workspace_owner_provisioning()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO public.workspace_members (workspace_id, user_id, role)
    VALUES (NEW.id, NEW.created_by, 'owner')
    ON CONFLICT (workspace_id, user_id) DO NOTHING;

    INSERT INTO public.business_settings (workspace_id, name)
    VALUES (NEW.id, NEW.name)
    ON CONFLICT (workspace_id) DO NOTHING;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_workspace_created ON public.workspaces;
CREATE TRIGGER on_workspace_created
    AFTER INSERT ON public.workspaces
    FOR EACH ROW EXECUTE FUNCTION public.handle_workspace_owner_provisioning();

-- ============================================================================
-- 3. HARDEN CUSTOMERS & NOTES: BLOCK VIEWERS & VALIDATE FOREIGN-KEY WORKSPACE
-- ============================================================================
DROP POLICY IF EXISTS "Members can insert customers" ON public.customers;
DROP POLICY IF EXISTS "Members can update customers" ON public.customers;

CREATE POLICY "Editors can insert customers" 
ON public.customers FOR INSERT 
TO authenticated 
WITH CHECK (public.is_workspace_editor(workspace_id));

CREATE POLICY "Editors can update customers" 
ON public.customers FOR UPDATE 
TO authenticated 
USING (public.is_workspace_editor(workspace_id))
WITH CHECK (public.is_workspace_editor(workspace_id));

-- Customer Notes: Block viewers AND enforce that customer_id belongs to the target workspace
DROP POLICY IF EXISTS "Members can insert customer notes" ON public.customer_notes;
CREATE POLICY "Editors can insert customer notes" 
ON public.customer_notes FOR INSERT 
TO authenticated 
WITH CHECK (
    public.is_workspace_editor(workspace_id)
    AND EXISTS (
        SELECT 1 FROM public.customers 
        WHERE id = customer_id AND workspace_id = customer_notes.workspace_id
    )
);

CREATE POLICY "Admins and Owners can delete customer notes" 
ON public.customer_notes FOR DELETE 
TO authenticated 
USING (public.is_workspace_admin_or_owner(workspace_id));

-- ============================================================================
-- 4. HARDEN CONVERSATIONS & MESSAGES: CROSS-TENANT INTEGRITY CHECK
-- ============================================================================
DROP POLICY IF EXISTS "Members can insert conversations" ON public.conversations;
DROP POLICY IF EXISTS "Members can update conversations" ON public.conversations;
DROP POLICY IF EXISTS "Members can send/insert messages" ON public.messages;

-- Conversations: Editors only, and verify customer_id belongs to the same workspace if provided
CREATE POLICY "Editors can insert conversations" 
ON public.conversations FOR INSERT 
TO authenticated 
WITH CHECK (
    public.is_workspace_editor(workspace_id)
    AND (
        customer_id IS NULL 
        OR EXISTS (
            SELECT 1 FROM public.customers 
            WHERE id = customer_id AND workspace_id = conversations.workspace_id
        )
    )
);

CREATE POLICY "Editors can update conversations" 
ON public.conversations FOR UPDATE 
TO authenticated 
USING (public.is_workspace_editor(workspace_id))
WITH CHECK (public.is_workspace_editor(workspace_id));

CREATE POLICY "Admins and Owners can delete conversations" 
ON public.conversations FOR DELETE 
TO authenticated 
USING (public.is_workspace_admin_or_owner(workspace_id));

-- Messages: Editors only, and verify conversation_id belongs to the target workspace
CREATE POLICY "Editors can send/insert messages" 
ON public.messages FOR INSERT 
TO authenticated 
WITH CHECK (
    public.is_workspace_editor(workspace_id)
    AND EXISTS (
        SELECT 1 FROM public.conversations 
        WHERE id = conversation_id AND workspace_id = messages.workspace_id
    )
);

CREATE POLICY "Admins and Owners can delete messages" 
ON public.messages FOR DELETE 
TO authenticated 
USING (public.is_workspace_admin_or_owner(workspace_id));

-- ============================================================================
-- 5. HARDEN TASKS: PREVENT VIEWER/AGENT BOARD PURGING
-- ============================================================================
DROP POLICY IF EXISTS "Members can create tasks" ON public.tasks;
DROP POLICY IF EXISTS "Members can update tasks" ON public.tasks;
DROP POLICY IF EXISTS "Members can delete tasks" ON public.tasks;

CREATE POLICY "Editors can create tasks" 
ON public.tasks FOR INSERT 
TO authenticated 
WITH CHECK (
    public.is_workspace_editor(workspace_id)
    AND (
        customer_id IS NULL 
        OR EXISTS (
            SELECT 1 FROM public.customers 
            WHERE id = customer_id AND workspace_id = tasks.workspace_id
        )
    )
);

CREATE POLICY "Editors can update tasks" 
ON public.tasks FOR UPDATE 
TO authenticated 
USING (public.is_workspace_editor(workspace_id))
WITH CHECK (public.is_workspace_editor(workspace_id));

-- Deletion restricted to Admins and Owners (prevent unauthorized board purging)
CREATE POLICY "Admins and Owners can delete tasks" 
ON public.tasks FOR DELETE 
TO authenticated 
USING (public.is_workspace_admin_or_owner(workspace_id));

-- ============================================================================
-- 6. HARDEN BUSINESS BRAIN: CATALOG, FAQS, POLICIES, AI INSTRUCTIONS, AUTOMATIONS
-- ============================================================================
-- Products: Read for all members, Write/Delete strictly for Admins and Owners
DROP POLICY IF EXISTS "Members can manage products" ON public.products;
CREATE POLICY "Admins and Owners can insert products" 
ON public.products FOR INSERT 
TO authenticated 
WITH CHECK (public.is_workspace_admin_or_owner(workspace_id));

CREATE POLICY "Admins and Owners can update products" 
ON public.products FOR UPDATE 
TO authenticated 
USING (public.is_workspace_admin_or_owner(workspace_id))
WITH CHECK (public.is_workspace_admin_or_owner(workspace_id));

CREATE POLICY "Admins and Owners can delete products" 
ON public.products FOR DELETE 
TO authenticated 
USING (public.is_workspace_admin_or_owner(workspace_id));

-- FAQs: Read for all members, Write/Delete strictly for Admins and Owners
DROP POLICY IF EXISTS "Members can manage faqs" ON public.faqs;
CREATE POLICY "Admins and Owners can insert faqs" 
ON public.faqs FOR INSERT 
TO authenticated 
WITH CHECK (public.is_workspace_admin_or_owner(workspace_id));

CREATE POLICY "Admins and Owners can update faqs" 
ON public.faqs FOR UPDATE 
TO authenticated 
USING (public.is_workspace_admin_or_owner(workspace_id))
WITH CHECK (public.is_workspace_admin_or_owner(workspace_id));

CREATE POLICY "Admins and Owners can delete faqs" 
ON public.faqs FOR DELETE 
TO authenticated 
USING (public.is_workspace_admin_or_owner(workspace_id));

-- Policies: Read for all members, Write strictly for Admins and Owners
DROP POLICY IF EXISTS "Members can update policies" ON public.policies;
DROP POLICY IF EXISTS "Members can insert policies" ON public.policies;

CREATE POLICY "Admins and Owners can insert policies" 
ON public.policies FOR INSERT 
TO authenticated 
WITH CHECK (public.is_workspace_admin_or_owner(workspace_id));

CREATE POLICY "Admins and Owners can update policies" 
ON public.policies FOR UPDATE 
TO authenticated 
USING (public.is_workspace_admin_or_owner(workspace_id))
WITH CHECK (public.is_workspace_admin_or_owner(workspace_id));

-- Documents: Read for all members, Write/Delete strictly for Admins and Owners
DROP POLICY IF EXISTS "Members can manage documents" ON public.documents;
CREATE POLICY "Admins and Owners can insert documents" 
ON public.documents FOR INSERT 
TO authenticated 
WITH CHECK (public.is_workspace_admin_or_owner(workspace_id));

CREATE POLICY "Admins and Owners can update documents" 
ON public.documents FOR UPDATE 
TO authenticated 
USING (public.is_workspace_admin_or_owner(workspace_id))
WITH CHECK (public.is_workspace_admin_or_owner(workspace_id));

CREATE POLICY "Admins and Owners can delete documents" 
ON public.documents FOR DELETE 
TO authenticated 
USING (public.is_workspace_admin_or_owner(workspace_id));

-- AI Instructions: Read for all members, Write strictly for Admins and Owners
DROP POLICY IF EXISTS "Members can update ai instructions" ON public.ai_instructions;
DROP POLICY IF EXISTS "Members can insert ai instructions" ON public.ai_instructions;

CREATE POLICY "Admins and Owners can insert ai instructions" 
ON public.ai_instructions FOR INSERT 
TO authenticated 
WITH CHECK (public.is_workspace_admin_or_owner(workspace_id));

CREATE POLICY "Admins and Owners can update ai instructions" 
ON public.ai_instructions FOR UPDATE 
TO authenticated 
USING (public.is_workspace_admin_or_owner(workspace_id))
WITH CHECK (public.is_workspace_admin_or_owner(workspace_id));

-- Automations: Read for all members, Write/Delete strictly for Admins and Owners
DROP POLICY IF EXISTS "Members can manage automations" ON public.automations;
CREATE POLICY "Admins and Owners can insert automations" 
ON public.automations FOR INSERT 
TO authenticated 
WITH CHECK (public.is_workspace_admin_or_owner(workspace_id));

CREATE POLICY "Admins and Owners can update automations" 
ON public.automations FOR UPDATE 
TO authenticated 
USING (public.is_workspace_admin_or_owner(workspace_id))
WITH CHECK (public.is_workspace_admin_or_owner(workspace_id));

CREATE POLICY "Admins and Owners can delete automations" 
ON public.automations FOR DELETE 
TO authenticated 
USING (public.is_workspace_admin_or_owner(workspace_id));

-- ============================================================================
-- 7. HARDEN USER SIGNUP TRIGGER
-- ============================================================================
-- Guaranteed unique slug using full UUID and robust sanitization
CREATE OR REPLACE FUNCTION public.handle_new_user_provisioning()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    new_workspace_id UUID;
    sanitized_workspace_name TEXT;
    sanitized_full_name TEXT;
BEGIN
    -- 1. Sanitize user inputs to prevent buffer or injection anomalies
    sanitized_full_name := substring(trim(COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1))), 1, 80);
    IF length(sanitized_full_name) = 0 THEN
        sanitized_full_name := 'Alex Morgan';
    END IF;

    sanitized_workspace_name := substring(trim(COALESCE(NEW.raw_user_meta_data->>'workspace_name', sanitized_full_name || '''s Business')), 1, 100);
    IF length(sanitized_workspace_name) = 0 THEN
        sanitized_workspace_name := 'NEXORA Primary Workspace';
    END IF;

    -- 2. Upsert Profile
    INSERT INTO public.profiles (id, email, full_name, avatar_url)
    VALUES (
        NEW.id,
        NEW.email,
        sanitized_full_name,
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80'
    )
    ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name);

    -- 3. Create Default Workspace (Slug mathematically guaranteed unique via user UUID)
    INSERT INTO public.workspaces (name, slug, created_by)
    VALUES (
        sanitized_workspace_name,
        'ws-' || replace(NEW.id::text, '-', ''),
        NEW.id
    )
    RETURNING id INTO new_workspace_id;

    -- Note: on_workspace_created trigger automatically inserts user into workspace_members as 'owner'
    -- and initializes business_settings safely.

    -- 4. Initialize AI Instructions
    INSERT INTO public.ai_instructions (
        workspace_id,
        identity,
        tone,
        general_rules,
        allowed_topics,
        forbidden_topics,
        escalation_triggers,
        auto_reply_channels
    ) VALUES (
        new_workspace_id,
        'NEXORA Business Brain for ' || sanitized_workspace_name,
        'professional',
        ARRAY['Be polite and helpful', 'Provide accurate pricing from product catalog', 'Confirm customer contact info'],
        ARRAY['Product details', 'Pricing & availability', 'Business hours', 'Policies'],
        ARRAY['Unverified discounts', 'Competitor bashing', 'Internal staff personal contacts'],
        ARRAY['Customer angry or complaining', 'Quote requests above $10,000', 'Legal threats'],
        ARRAY['web', 'email', 'whatsapp']
    )
    ON CONFLICT (workspace_id) DO NOTHING;

    RETURN NEW;
EXCEPTION
    WHEN OTHERS THEN
        -- Prevent registration failure if workspace provisioning encounters transient issue
        RAISE WARNING 'NEXORA User Provisioning Exception: %', SQLERRM;
        RETURN NEW;
END;
$$;
