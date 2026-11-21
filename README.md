# NEXORA — AI Business Brain
> **One intelligence. Every channel. Every customer remembered. Every important action tracked.**

NEXORA is a SaaS business operating system designed to unify customer communication across **WhatsApp, Phone Calls, Instagram, Facebook, Website Chat, and Email** into a centralized, persistent intelligence layer.

This repository contains **Phase 1: Business Brain**.

---

## 🚀 Phase 1 Architecture Overview

- **Core Framework**: React 19 + TypeScript + Vite 8
- **Styling & Design Tokens**: Tailwind CSS v4 with bespoke linear/Stripe inspired tokens (`#F8FAFC` background, `#172033` primary text, `#635BFF` accent indigo)
- **Icons**: Lucide React + custom SVG social channel primitives
- **State Management**: Centralized reactive context (`src/context/AppContext.tsx`) with automatic `localStorage` persistence
- **Architecture**: Modular domain structure ready for Supabase persistence and n8n webhooks without rewriting presentation layers

```
src/
├── types/                # Strict TypeScript contracts (Customer, Conversation, Task, Product, FAQ, Policy, etc.)
├── data/                 # Rich omnichannel sample data (WhatsApp, Calls, IG, FB, Web, Email)
├── context/              # Centralized AppContext with localStorage sync & full CRUD operations
├── components/
│   ├── layout/           # AppLayout, Collapsible Sidebar, Minimal Header, Ctrl+K Search Modal
│   ├── common/           # Badge, Button, Modal, ToastContainer, EmptyState, SocialIcons
│   ├── overview/         # Executive Dashboard: 4 KPIs, AI Business Brief, Today's Priorities, 7-Day Chart, Live Feed
│   ├── inbox/            # Unified 3-Column Communication Center: Thread, AI Reply Assistant, Customer Intel panel
│   ├── customers/        # Directory Table, Filter/Search, Customer Detail Drawer with AI Memory Core
│   ├── brain/            # Business Brain Knowledge Center: AI Instructions, Products, FAQs, Policies, Documents, Profile
│   ├── tasks/            # Action Queue: Views (Today/Upcoming/Overdue), priority filters, quick task generator
│   ├── automations/      # Event-driven workflow center (future n8n triggers, execution audit logs)
│   ├── analytics/        # Omnichannel performance, AI autonomy rate, channel breakdown, intent classification
│   └── settings/         # Channel integrations (6 channels clearly labeled demo), Team roles, AI preferences, Security
```

---

## ✨ Implemented Phase 1 Features

### 1. Executive Overview Dashboard
- **Greeting & Time Horizon**: Personalized banner with real-time date and time filter (`Today`, `7 Days`, `30 Days`).
- **4 Key Business Metrics**: Total Conversations, New Customers Acquired, Pending Follow-ups, and High-Intent Leads with trends and tooltips.
- **AI Executive Business Brief**: Synthesizes recent operational events, displays status timestamps, supports on-demand refresh, and suggests prioritized action links.
- **Today's Priorities Queue**: Direct response triggers for high-intent leads, phone callbacks, and critical firmware complaints.
- **7-Day Omnichannel Activity Chart**: Stacked visualization comparing autonomous AI resolution vs human team intervention.
- **Real-Time Activity Stream**: Live feed tracking incoming inquiries, AI replies, and completed commitments.

### 2. Unified Communication Center (Inbox)
- **3-Column Architecture**:
  - **Left**: Multi-channel filter tabs (`All`, `Unread`, `Urgent`, `AI Handled`, `Human Required`), channel search, and conversation cards with unread dots and priority indicators.
  - **Center**: Chronological thread supporting Customer, AI Brain, and Human Operator messages, plus voice call audio transcript simulation. Interactive composer with tone selection (`Professional`, `Friendly`, `Concise`) and live simulated sending.
  - **Right**: Collapsible Customer Intelligence sidebar displaying contact details, AI memory summary, internal notes with quick-add, and related follow-up tasks.
- **AI Reply Assistant**: Generates contextual replies based on business knowledge, allows editing, tone switching, and one-click insertion into the composer.

### 3. Customer Directory & AI Memory Core
- Filterable and searchable table tracking lifecycle statuses (`VIP`, `Active`, `Prospect Lead`, `Attention Risk`) and intent levels (`High`, `Medium`, `Support`, `Complaint`).
- **Deep Profile Drawer**: Full contact details, company information, linked active conversations, and internal notes.
- **AI Customer Memory Panel**: Synthesizes customer preferences, discussed products, past questions, company commitments, and open issues.

### 4. Business Brain — Knowledge Core
- **AI Instructions & Guardrails**: Define AI persona, communication tone, core guidelines, permitted knowledge scope, strict forbidden topics, and human escalation triggers. Includes a **Live System Prompt Compilation Preview**.
- **Product & Services Catalog**: Full CRUD for hardware and service offerings with SKU, pricing, category, and real-time availability toggle.
- **Knowledge FAQs**: Categorized and searchable question-and-answer library.
- **Commercial Policies**: Structured editors for Refund, Cancellation, Delivery, Warranty, and Booking guidelines.
- **Documents Area**: Upload interface and vector chunk indexing status tracking.
- **Business Profile**: Core operating hours, industry, and contact details.

### 5. Tasks & Operational Follow-ups
- Filterable action views: `All Tasks`, `Due Today`, `Upcoming`, `Overdue`, and `Completed`.
- Task creation and editing with customer association, priority badges, due date calendar, and assignee tracking.

### 6. Automations Center (n8n Ready)
- Visual cards for 5 business automations (New Lead Onboarding, High-Intent Escalation, Idle Conversation Alert, Customer Complaint Routing, Morning Follow-up Digest).
- Instant active/paused toggle, execution counts, success rates, and audit logs.

### 7. Intelligence Analytics
- Conversion rates, average response velocity, channel volume distribution, and AI autonomy percentage.

### 8. Settings & Omnichannel Integrations
- Integration cards for **WhatsApp, Phone Calls, Web Chat, Email, Instagram, and Facebook**.
- Strict compliance: All integrations are honestly labeled as Demo / Future Target with webhook placeholder dialogs (no fake connections).

---

## 🛠️ How to Run

### Development Server
```bash
pnpm install
pnpm dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

### Production Build & Verification
```bash
pnpm exec vite build
pnpm exec tsc --noEmit
```

---

## 🗺️ Roadmap to Future Phases

- **Phase 2**: Supabase database connection, user authentication, and persistent customer/conversation tables.
- **Phase 3**: Real LLM API integration (Gemini / Claude / OpenAI) using the compiled System Prompt from Business Brain.
- **Phase 4**: Official WhatsApp Cloud API webhooks and live n8n workflow execution.
- **Phase 5**: Twilio/SIP voice agent integration with live speech-to-text audio streaming.
- **Phase 6**: Instagram Graph API and Facebook Messenger multi-channel identity unification.
