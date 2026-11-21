-- Migration: 20261121000003_triggers_and_functions.sql
-- Description: Automations, Triggers, and Auto-Provisioning for NEXORA Multi-Tenant Architecture

-- ============================================================================
-- 1. UPDATED_AT TRIGGER FUNCTION
-- ============================================================================
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$;

-- Apply updated_at triggers
DROP TRIGGER IF EXISTS set_profiles_updated_at ON public.profiles;
CREATE TRIGGER set_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_workspaces_updated_at ON public.workspaces;
CREATE TRIGGER set_workspaces_updated_at
    BEFORE UPDATE ON public.workspaces
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_business_settings_updated_at ON public.business_settings;
CREATE TRIGGER set_business_settings_updated_at
    BEFORE UPDATE ON public.business_settings
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_conversations_updated_at ON public.conversations;
CREATE TRIGGER set_conversations_updated_at
    BEFORE UPDATE ON public.conversations
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_tasks_updated_at ON public.tasks;
CREATE TRIGGER set_tasks_updated_at
    BEFORE UPDATE ON public.tasks
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_products_updated_at ON public.products;
CREATE TRIGGER set_products_updated_at
    BEFORE UPDATE ON public.products
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_faqs_updated_at ON public.faqs;
CREATE TRIGGER set_faqs_updated_at
    BEFORE UPDATE ON public.faqs
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_ai_instructions_updated_at ON public.ai_instructions;
CREATE TRIGGER set_ai_instructions_updated_at
    BEFORE UPDATE ON public.ai_instructions
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ============================================================================
-- 2. AUTOMATIC USER ONBOARDING & WORKSPACE PROVISIONING TRIGGER
-- ============================================================================
-- Automatically runs when a user signs up via Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user_provisioning()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    new_workspace_id UUID;
    workspace_name TEXT;
    user_full_name TEXT;
BEGIN
    -- Extract metadata or set defaults
    user_full_name := COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1));
    workspace_name := COALESCE(NEW.raw_user_meta_data->>'workspace_name', user_full_name || '''s Business');

    -- 1. Create Profile
    INSERT INTO public.profiles (id, email, full_name, avatar_url)
    VALUES (
        NEW.id,
        NEW.email,
        user_full_name,
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80'
    )
    ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name);

    -- 2. Create Default Workspace
    INSERT INTO public.workspaces (name, slug, created_by)
    VALUES (
        workspace_name,
        'workspace-' || substr(NEW.id::text, 1, 8) || '-' || substr(md5(random()::text), 1, 4),
        NEW.id
    )
    RETURNING id INTO new_workspace_id;

    -- 3. Assign User as Workspace Owner
    INSERT INTO public.workspace_members (workspace_id, user_id, role)
    VALUES (new_workspace_id, NEW.id, 'owner');

    -- 4. Initialize Business Settings
    INSERT INTO public.business_settings (
        workspace_id,
        name,
        email
    ) VALUES (
        new_workspace_id,
        workspace_name,
        NEW.email
    );

    -- 5. Initialize AI Instructions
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
        'NEXORA Business Brain for ' || workspace_name,
        'professional',
        ARRAY['Be polite and helpful', 'Provide accurate pricing from product catalog', 'Confirm customer contact info'],
        ARRAY['Product details', 'Pricing & availability', 'Business hours', 'Policies'],
        ARRAY['Unverified discounts', 'Competitor bashing', 'Internal staff personal contacts'],
        ARRAY['Customer angry or complaining', 'Quote requests above $10,000', 'Legal threats'],
        ARRAY['web', 'email', 'whatsapp']
    );

    RETURN NEW;
END;
$$;

-- Trigger on auth.users table
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_provisioning();

-- ============================================================================
-- 3. MESSAGE & CONVERSATION SYNC TRIGGER
-- ============================================================================
-- Automatically update conversation last message and timestamp when a message is added
CREATE OR REPLACE FUNCTION public.handle_message_inserted()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    UPDATE public.conversations
    SET 
        last_message_text = NEW.text,
        last_message_timestamp = NEW.timestamp,
        updated_at = timezone('utc'::text, now())
    WHERE id = NEW.conversation_id;

    -- Also update customer's last interaction if customer exists
    UPDATE public.customers
    SET last_interaction = NEW.timestamp
    WHERE id = (SELECT customer_id FROM public.conversations WHERE id = NEW.conversation_id);

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_message_inserted ON public.messages;
CREATE TRIGGER on_message_inserted
    AFTER INSERT ON public.messages
    FOR EACH ROW EXECUTE FUNCTION public.handle_message_inserted();
