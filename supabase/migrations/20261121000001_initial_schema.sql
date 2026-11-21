-- Migration: 20261121000001_initial_schema.sql
-- Description: Core Multi-Tenant Database Schema for NEXORA — AI Business Brain

-- 1. Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. User Profiles Table (Mirrors auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    full_name TEXT,
    avatar_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 3. Workspaces Table
CREATE TABLE IF NOT EXISTS public.workspaces (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 4. Workspace Membership & Role Table
CREATE TYPE public.workspace_role AS ENUM ('owner', 'admin', 'agent', 'viewer');

CREATE TABLE IF NOT EXISTS public.workspace_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role public.workspace_role NOT NULL DEFAULT 'agent',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_workspace_member UNIQUE (workspace_id, user_id)
);

-- 5. Business Profile & Settings Table
CREATE TABLE IF NOT EXISTS public.business_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID UNIQUE NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    name TEXT NOT NULL DEFAULT 'NEXORA Technologies Inc.',
    tagline TEXT DEFAULT 'Enterprise AI Communication & Intelligence Layer',
    description TEXT DEFAULT 'Omnichannel AI Business Brain managing cross-channel customer conversations, scheduling, quotations, and memory.',
    industry TEXT DEFAULT 'SaaS & Enterprise Automation',
    hours TEXT DEFAULT 'Mon - Fri, 9:00 AM - 6:00 PM EST',
    email TEXT DEFAULT 'contact@nexora.ai',
    phone TEXT DEFAULT '+1 (800) 555-0199',
    address TEXT DEFAULT '100 Innovation Way, Suite 400, San Francisco, CA',
    website TEXT DEFAULT 'https://nexora.ai',
    timezone TEXT DEFAULT 'America/New_York',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 6. Customers Table
CREATE TYPE public.customer_status AS ENUM ('lead', 'active', 'churn_risk', 'vip', 'inactive');
CREATE TYPE public.customer_intent AS ENUM ('high', 'medium', 'low', 'support', 'complaint');
CREATE TYPE public.channel_type AS ENUM ('whatsapp', 'call', 'instagram', 'facebook', 'web', 'email');

CREATE TABLE IF NOT EXISTS public.customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    avatar TEXT,
    company TEXT,
    source_channel public.channel_type NOT NULL DEFAULT 'web',
    status public.customer_status NOT NULL DEFAULT 'lead',
    intent public.customer_intent NOT NULL DEFAULT 'medium',
    assigned_to TEXT DEFAULT 'Alex Morgan',
    tags TEXT[] NOT NULL DEFAULT '{}',
    memory JSONB NOT NULL DEFAULT '{
        "preferences": [],
        "productsInterested": [],
        "previousQuestions": [],
        "commitments": [],
        "lastSummary": "",
        "outstandingIssues": []
    }'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    last_interaction TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 7. Customer Notes Table
CREATE TABLE IF NOT EXISTS public.customer_notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
    author TEXT NOT NULL,
    text TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 8. Conversations Table
CREATE TYPE public.conversation_status AS ENUM ('open', 'needs_attention', 'resolved', 'ai_handled', 'human_required');
CREATE TYPE public.priority_level AS ENUM ('high', 'medium', 'low');

CREATE TABLE IF NOT EXISTS public.conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
    customer_name TEXT NOT NULL,
    customer_avatar TEXT,
    customer_phone TEXT,
    customer_email TEXT,
    channel public.channel_type NOT NULL DEFAULT 'web',
    status public.conversation_status NOT NULL DEFAULT 'open',
    priority public.priority_level NOT NULL DEFAULT 'medium',
    last_message_text TEXT NOT NULL DEFAULT '',
    last_message_timestamp TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    unread BOOLEAN NOT NULL DEFAULT true,
    intent public.customer_intent NOT NULL DEFAULT 'medium',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 9. Messages Table
CREATE TYPE public.sender_type AS ENUM ('customer', 'ai', 'human');

CREATE TABLE IF NOT EXISTS public.messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
    sender public.sender_type NOT NULL,
    sender_name TEXT NOT NULL,
    text TEXT NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    channel public.channel_type NOT NULL,
    tone TEXT,
    is_internal BOOLEAN NOT NULL DEFAULT false,
    is_call_audio BOOLEAN NOT NULL DEFAULT false,
    call_duration TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 10. Tasks Table
CREATE TYPE public.task_type AS ENUM (
    'follow_up', 
    'call_customer', 
    'send_quotation', 
    'resolve_complaint', 
    'confirm_booking', 
    'review_customer', 
    'custom'
);
CREATE TYPE public.task_status AS ENUM ('pending', 'in_progress', 'completed');

CREATE TABLE IF NOT EXISTS public.tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
    customer_name TEXT,
    type public.task_type NOT NULL DEFAULT 'follow_up',
    priority public.priority_level NOT NULL DEFAULT 'medium',
    due_date DATE NOT NULL,
    status public.task_status NOT NULL DEFAULT 'pending',
    assigned_user TEXT NOT NULL DEFAULT 'Alex Morgan',
    conversation_id UUID REFERENCES public.conversations(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 11. Business Brain: Products
CREATE TYPE public.product_availability AS ENUM ('in_stock', 'low_stock', 'out_of_stock', 'preorder');

CREATE TABLE IF NOT EXISTS public.products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    sku TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    price NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    category TEXT NOT NULL DEFAULT 'General',
    availability public.product_availability NOT NULL DEFAULT 'in_stock',
    features TEXT[] NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 12. Business Brain: FAQs
CREATE TABLE IF NOT EXISTS public.faqs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'General',
    tags TEXT[] NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 13. Business Brain: Policies
CREATE TYPE public.policy_slug AS ENUM ('refund', 'cancellation', 'delivery', 'warranty', 'booking');

CREATE TABLE IF NOT EXISTS public.policies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    slug public.policy_slug NOT NULL,
    summary TEXT NOT NULL DEFAULT '',
    content TEXT NOT NULL,
    last_updated TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_workspace_policy UNIQUE (workspace_id, slug)
);

-- 14. Business Brain: Documents
CREATE TYPE public.document_status AS ENUM ('processed', 'processing', 'indexing_pending', 'error');

CREATE TABLE IF NOT EXISTS public.documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    size TEXT NOT NULL,
    type TEXT NOT NULL,
    upload_date TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    status public.document_status NOT NULL DEFAULT 'processed',
    vector_chunks INTEGER NOT NULL DEFAULT 0,
    storage_path TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 15. Business Brain: AI Instructions
CREATE TYPE public.ai_tone AS ENUM ('professional', 'warm_approachable', 'direct_concise', 'technical');

CREATE TABLE IF NOT EXISTS public.ai_instructions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID UNIQUE NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    identity TEXT NOT NULL DEFAULT 'NEXORA Intelligence Assistant',
    tone public.ai_tone NOT NULL DEFAULT 'professional',
    general_rules TEXT[] NOT NULL DEFAULT '{}',
    allowed_topics TEXT[] NOT NULL DEFAULT '{}',
    forbidden_topics TEXT[] NOT NULL DEFAULT '{}',
    escalation_triggers TEXT[] NOT NULL DEFAULT '{}',
    auto_reply_channels TEXT[] NOT NULL DEFAULT '{}',
    response_speed_seconds INTEGER NOT NULL DEFAULT 3,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 16. Automations & Logs
CREATE TYPE public.automation_status AS ENUM ('active', 'paused');

CREATE TABLE IF NOT EXISTS public.automations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    trigger TEXT NOT NULL,
    action TEXT NOT NULL,
    status public.automation_status NOT NULL DEFAULT 'active',
    last_run TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    runs_count INTEGER NOT NULL DEFAULT 0,
    success_rate NUMERIC(5, 2) NOT NULL DEFAULT 100.00,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.automation_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    automation_id UUID NOT NULL REFERENCES public.automations(id) ON DELETE CASCADE,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    status TEXT NOT NULL CHECK (status IN ('success', 'failed')),
    details TEXT NOT NULL
);

-- 17. High Performance Indexes
CREATE INDEX IF NOT EXISTS idx_workspace_members_user ON public.workspace_members(user_id);
CREATE INDEX IF NOT EXISTS idx_workspace_members_ws ON public.workspace_members(workspace_id);
CREATE INDEX IF NOT EXISTS idx_customers_workspace ON public.customers(workspace_id);
CREATE INDEX IF NOT EXISTS idx_customer_notes_customer ON public.customer_notes(customer_id);
CREATE INDEX IF NOT EXISTS idx_conversations_workspace ON public.conversations(workspace_id);
CREATE INDEX IF NOT EXISTS idx_conversations_customer ON public.conversations(customer_id);
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON public.messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_messages_workspace ON public.messages(workspace_id);
CREATE INDEX IF NOT EXISTS idx_tasks_workspace ON public.tasks(workspace_id);
CREATE INDEX IF NOT EXISTS idx_tasks_customer ON public.tasks(customer_id);
CREATE INDEX IF NOT EXISTS idx_products_workspace ON public.products(workspace_id);
CREATE INDEX IF NOT EXISTS idx_faqs_workspace ON public.faqs(workspace_id);
CREATE INDEX IF NOT EXISTS idx_policies_workspace ON public.policies(workspace_id);
CREATE INDEX IF NOT EXISTS idx_documents_workspace ON public.documents(workspace_id);
CREATE INDEX IF NOT EXISTS idx_automations_workspace ON public.automations(workspace_id);
