BEGIN;

SELECT plan(12);

DO $$
DECLARE
    v_user_a UUID := 'aaaa1111-1111-4111-8111-111111111111';
    v_user_b UUID := 'bbbb2222-2222-4222-8222-222222222222';
    v_ws_a   UUID := 'aaaa3333-3333-4333-8333-333333333333';
    v_ws_b   UUID := 'bbbb4444-4444-4444-8444-444444444444';
    v_cust_a UUID := 'aaaa5555-5555-4555-8555-555555555555';
    v_conv_a UUID := 'aaaa6666-6666-4666-8666-666666666666';
BEGIN
    INSERT INTO auth.users (id, email, aud, role, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    VALUES
        (v_user_a, 'crm-rls-a@example.com', 'authenticated', 'authenticated', '{"provider":"email","providers":["email"]}', '{}', now(), now()),
        (v_user_b, 'crm-rls-b@example.com', 'authenticated', 'authenticated', '{"provider":"email","providers":["email"]}', '{}', now(), now())
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.workspaces (id, name, slug, created_by)
    VALUES
        (v_ws_a, 'WS A', 'ws-a-rls-test', v_user_a),
        (v_ws_b, 'WS B', 'ws-b-rls-test', v_user_b)
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.workspace_members (workspace_id, user_id, role)
    VALUES
        (v_ws_a, v_user_a, 'owner'),
        (v_ws_b, v_user_b, 'owner')
    ON CONFLICT DO NOTHING;

    INSERT INTO public.business_settings (workspace_id, name, email)
    VALUES (v_ws_a, 'Workspace A Biz', 'biza@example.com')
    ON CONFLICT (workspace_id) DO NOTHING;

    INSERT INTO public.customers (id, workspace_id, name, email, phone, status)
    VALUES (v_cust_a, v_ws_a, 'Customer A', 'custa@example.com', '+15550001111', 'active')
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.customer_notes (workspace_id, customer_id, author, text)
    VALUES (v_ws_a, v_cust_a, 'Owner A', 'Private note A');

    INSERT INTO public.conversations (id, workspace_id, customer_id, customer_name, channel, status)
    VALUES (v_conv_a, v_ws_a, v_cust_a, 'Customer A', 'whatsapp', 'open')
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.messages (workspace_id, conversation_id, sender, sender_name, text, channel, is_internal)
    VALUES (v_ws_a, v_conv_a, 'customer', 'Customer A', 'Hello WS A', 'whatsapp', false);

    INSERT INTO public.tasks (workspace_id, title, customer_id, customer_name, due_date, status)
    VALUES (v_ws_a, 'Follow up Customer A', v_cust_a, 'Customer A', '2026-12-10', 'pending');

    INSERT INTO public.products (workspace_id, name, sku, price, availability)
    VALUES (v_ws_a, 'Product A', 'SKU-A', 49.00, 'in_stock');

    INSERT INTO public.faqs (workspace_id, question, answer, category)
    VALUES (v_ws_a, 'FAQ A?', 'Answer A.', 'General');
END $$;

-- Switch to User A (authenticated)
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"aaaa1111-1111-4111-8111-111111111111","role":"authenticated"}', true);

SELECT is((SELECT count(*)::int FROM public.customers WHERE workspace_id = 'aaaa3333-3333-4333-8333-333333333333'), 1, 'User A can read own workspace customers');
SELECT is((SELECT count(*)::int FROM public.customer_notes WHERE customer_id = 'aaaa5555-5555-4555-8555-555555555555'), 1, 'User A can read own customer_notes');
SELECT is((SELECT count(*)::int FROM public.messages WHERE conversation_id = 'aaaa6666-6666-4666-8666-666666666666'), 1, 'User A can read own conversation messages');
SELECT is((SELECT count(*)::int FROM public.business_settings WHERE workspace_id = 'aaaa3333-3333-4333-8333-333333333333'), 1, 'User A can read own business_settings');

-- Switch to User B (authenticated) — must see 0 rows from Workspace A across all CRM tables
SELECT set_config('request.jwt.claims', '{"sub":"bbbb2222-2222-4222-8222-222222222222","role":"authenticated"}', true);

SELECT is((SELECT count(*)::int FROM public.customers WHERE id = 'aaaa5555-5555-4555-8555-555555555555'), 0, 'User B cannot read User A customer by ID');
SELECT is((SELECT count(*)::int FROM public.customer_notes WHERE customer_id = 'aaaa5555-5555-4555-8555-555555555555'), 0, 'User B cannot read User A customer_notes');
SELECT is((SELECT count(*)::int FROM public.conversations WHERE id = 'aaaa6666-6666-4666-8666-666666666666'), 0, 'User B cannot read User A conversation by ID');
SELECT is((SELECT count(*)::int FROM public.messages WHERE conversation_id = 'aaaa6666-6666-4666-8666-666666666666'), 0, 'User B cannot read User A messages by conversation ID');
SELECT is((SELECT count(*)::int FROM public.tasks WHERE workspace_id = 'aaaa3333-3333-4333-8333-333333333333'), 0, 'User B cannot read User A tasks');
SELECT is((SELECT count(*)::int FROM public.products WHERE workspace_id = 'aaaa3333-3333-4333-8333-333333333333'), 0, 'User B cannot read User A products');
SELECT is((SELECT count(*)::int FROM public.faqs WHERE workspace_id = 'aaaa3333-3333-4333-8333-333333333333'), 0, 'User B cannot read User A faqs');
SELECT is((SELECT count(*)::int FROM public.business_settings WHERE workspace_id = 'aaaa3333-3333-4333-8333-333333333333'), 0, 'User B cannot read User A business_settings');

SELECT * FROM finish();
ROLLBACK;
