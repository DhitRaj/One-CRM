-- Migration: 20261121000004_seed_data.sql
-- Description: Starter Template Seed Function for New NEXORA Workspaces
-- This function can be called by an authenticated user to populate their workspace with starter knowledge

CREATE OR REPLACE FUNCTION public.seed_workspace_starter_data(target_workspace_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- Check permissions
    IF NOT public.is_workspace_admin_or_owner(target_workspace_id, auth.uid()) THEN
        RAISE EXCEPTION 'Only workspace admins or owners can seed starter knowledge.';
    END IF;

    -- 1. Seed Products (if none exist)
    IF NOT EXISTS (SELECT 1 FROM public.products WHERE workspace_id = target_workspace_id) THEN
        INSERT INTO public.products (workspace_id, name, sku, description, price, category, availability, features)
        VALUES 
        (target_workspace_id, 'Enterprise AI Copilot Suite', 'NX-ENT-01', 'Dedicated neural business assistant for automated customer support and voice operations.', 499.00, 'Software', 'in_stock', ARRAY['Omnichannel routing', 'Custom business brain', 'Real-time phone transcripts']),
        (target_workspace_id, 'Omnichannel WhatsApp Gateway', 'NX-WA-02', 'High-throughput Meta Cloud API integration with automatic template approvals.', 149.00, 'Add-on', 'in_stock', ARRAY['Verified sender ID', 'Automated campaign triggers', '24/7 AI responder']),
        (target_workspace_id, 'Voice AI Agent Protocol', 'NX-VC-03', 'Sub-second latency voice calling agent for inbound order confirmation and bookings.', 299.00, 'Telephony', 'in_stock', ARRAY['Bilingual speech synthesis', 'Live CRM synchronization', 'Sentiment detection']);
    END IF;

    -- 2. Seed FAQs (if none exist)
    IF NOT EXISTS (SELECT 1 FROM public.faqs WHERE workspace_id = target_workspace_id) THEN
        INSERT INTO public.faqs (workspace_id, question, answer, category, tags)
        VALUES
        (target_workspace_id, 'How fast does the AI respond to customer inquiries?', 'NEXORA responds in under 3 seconds across WhatsApp, web chat, and social channels, and in under 650ms on phone calls.', 'Performance', ARRAY['speed', 'latency', 'sla']),
        (target_workspace_id, 'Can human agents take over a conversation from AI?', 'Yes, anytime a human agent sends a message or flags a conversation, the AI automatically pauses and marks status as human_required.', 'Workflow', ARRAY['handover', 'agents', 'support']),
        (target_workspace_id, 'What happens if the AI does not know the answer?', 'The AI is strictly guided by your Business Brain policies. When uncertain, it declines to guess and creates a follow-up task for your team.', 'Accuracy', ARRAY['reliability', 'guardrails', 'tasks']);
    END IF;

    -- 3. Seed Policies (if none exist)
    IF NOT EXISTS (SELECT 1 FROM public.policies WHERE workspace_id = target_workspace_id) THEN
        INSERT INTO public.policies (workspace_id, title, slug, summary, content)
        VALUES
        (target_workspace_id, 'Refund & Guarantee Policy', 'refund', '30-day money-back guarantee for all annual software subscriptions.', 'We offer a complete 30-day money-back satisfaction guarantee on all annual software licenses.'),
        (target_workspace_id, 'Cancellation Policy', 'cancellation', 'Cancel anytime with 7 days notice before next billing cycle.', 'Subscriptions can be cancelled at any time through the workspace settings panel with no cancellation fees.');
    END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.seed_workspace_starter_data(UUID) TO authenticated;
