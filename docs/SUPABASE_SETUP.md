# YADAVA One — Supabase Backend & Database Foundation (Phase 1C)

This document provides complete instructions for provisioning, configuring, and verifying the multi-tenant backend architecture for **YADAVA One** (AI-powered CRM & Business Management Platform).

---

## 1. Architecture Overview

YADAVA One uses a multi-tenant PostgreSQL database hosted on Supabase (Project: `YADAVA One`, ID: `civokzioouninzautmgk`, Region: Mumbai, India), secured with Row Level Security (RLS) policies and dedicated service layers in the React frontend.

```
                    ┌──────────────────────────────┐
                    │      React 19 Frontend       │
                    │   AppContext / AuthContext   │
                    └──────────────┬───────────────┘
                                   │
                     Service Layer (Typed CRUD)
            ┌──────────────────────┴──────────────────────┐
            ▼                                             ▼
   ┌───────────────────┐                         ┌─────────────────┐
   │   Supabase Auth   │                         │  PostgreSQL RLS │
   │  Session / JWT    │                         │  Tenant Guard   │
   └────────┬──────────┘                         └────────┬────────┘
            │                                             │
            ▼                                             ▼
   ┌───────────────────────────────────────────────────────────────┐
   │                 Database Tables (16 Entities)                 │
   │ profiles, workspaces, workspace_members, business_settings    │
   │ customers, customer_notes, conversations, messages, tasks     │
   │ products, faqs, policies, documents, ai_instructions          │
   │ automations, automation_logs                                  │
   └───────────────────────────────────────────────────────────────┘
```

---

## 2. Environment Setup

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```

2. Add your Supabase project credentials in `.env.local` (do not commit secrets):
   ```env
   VITE_SUPABASE_URL=https://civokzioouninzautmgk.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
   ```

> [!CAUTION]
> **Never commit your `.env` file or expose your Supabase `service_role` key.** Only use the public `anon` key in client-side applications.

---

## 3. Database Migration Deployment

All database migration scripts are stored in `supabase/migrations/`:

| File | Description |
| :--- | :--- |
| `20261121000001_initial_schema.sql` | 16 core relational tables, custom PostgreSQL enums, foreign keys with cascade rules, and high-performance btree indexes. |
| `20261121000002_rls_policies.sql` | Row Level Security enabled on all tables, secure `is_workspace_member()` helper function, and strict tenant isolation policies. |
| `20261121000003_triggers_and_functions.sql` | Automated user onboarding (`on_auth_user_created`), workspace auto-provisioning, updated_at timestamps, and conversation sync. |
| `20261121000004_seed_data.sql` | Starter knowledge base template seeding function (`seed_workspace_starter_data`). |
| `20261121000005_security_hardening.sql` | Security audit hardening: privilege escalation fix, viewer write block, role hierarchy (`is_workspace_editor`), and foreign-key tenant validation. |
| `20261121000006_api_permissions.sql` | Supabase Data API (PostgREST) permissions, role grants (`authenticated`), sequence access, and trigger/function RPC lockdown. |

### Applying Migrations via Supabase Web SQL Editor:
1. Open your Supabase Dashboard -> **SQL Editor**.
2. Run `20261121000001_initial_schema.sql`.
3. Run `20261121000002_rls_policies.sql`.
4. Run `20261121000003_triggers_and_functions.sql`.
5. Run `20261121000004_seed_data.sql`.
6. Run `20261121000005_security_hardening.sql`.
7. Run `20261121000006_api_permissions.sql`.

### Applying Migrations via Supabase CLI:
```bash
supabase db push
```

---

## 4. Multi-Tenant Security & Row Level Security (RLS)

YADAVA One guarantees that no user can read, create, modify, or delete records belonging to another business workspace.

### Security Definer Helper Function
```sql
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
```

### Table Policy Example (Customers)
```sql
CREATE POLICY "Members can view customers" 
ON public.customers FOR SELECT 
TO authenticated 
USING (public.is_workspace_member(workspace_id));

CREATE POLICY "Members can insert customers" 
ON public.customers FOR INSERT 
TO authenticated 
WITH CHECK (public.is_workspace_member(workspace_id));
```

### Key Security Invariants:
1. **Frontend Workspace IDs Are Never Trusted**: Even if a malicious client passes an unauthorized `workspace_id` in a payload, the database policy checks if `auth.uid()` belongs to that workspace in `workspace_members`.
2. **Owner / Admin Restrictions**: Critical deletions (e.g. deleting customers, workspaces) require `is_workspace_admin_or_owner()`.
3. **No Service Role Key in Frontend**: All frontend client requests run via the public publishable anon key under strict RLS.

---

## 5. Automatic User & Workspace Provisioning

When a new user signs up via `authService.signUp()`:
1. Supabase Auth creates the user in `auth.users`.
2. The `on_auth_user_created` trigger fires automatically.
3. A profile is created in `public.profiles`.
4. A primary workspace is created in `public.workspaces`.
5. The user is assigned the `owner` role in `public.workspace_members`.
6. Default `business_settings` and `ai_instructions` records are initialized.

---

## 6. Local Storage Migration Strategy

YADAVA One preserves full offline and local demo capabilities:
- If `.env.local` is unconfigured or network is unavailable, YADAVA One seamlessly operates in **Local Demo Mode** using `localStorage`.
- When an operator authenticates into an active Supabase workspace, they can navigate to **Settings -> Database & Cloud Backend** and click **Import Local Records to Workspace**.
- The `syncService` deduplicates records against existing cloud records (matching by customer email, task title, product SKU, and FAQ question) to prevent duplicate insertion.
