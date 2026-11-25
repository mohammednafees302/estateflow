# EstateFlow — Premium Real Estate Management CRM

[![React](https://img.shields.io/badge/React-19.3-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/TailwindCSS-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E?logo=supabase&logoColor=white)](https://supabase.com)
[![License](https://img.shields.io/badge/License-Proprietary-176B52)](LICENSE)

**EstateFlow** is an enterprise-grade SaaS CRM designed specifically for commercial and residential real estate agencies in India. It centralizes property inventory, buyer/tenant enquiries, sales pipelines, site visit scheduling, operational task follow-ups, and business intelligence into a high-performance single-page application.

---

## Architecture & Technology Stack

- **Frontend Core**: React 19, TypeScript, Vite 8, Tailwind CSS v4
- **Routing & State**: React Router v7, TanStack Query v5
- **Forms & Validation**: React Hook Form, Zod
- **Data Visualization**: Recharts (Revenue velocity, acquisition funnels, conversion rates)
- **Backend & Persistence**: Supabase (PostgreSQL 15+, Supabase Auth, Row Level Security)
- **Design Identity**: Luxury editorial enterprise aesthetic (`#F7F7F4` Warm Ivory, `#176B52` Forest Emerald, `#17201D` Deep Charcoal)

---

## Primary Navigation Modules

1. **Dashboard (`/dashboard`)**: Executive KPI counters, monthly revenue curves, pipeline stage breakdowns, upcoming site visits, and urgent follow-up tasks.
2. **Properties (`/properties`)**: Inventory management with multi-criteria filtering (city, category, status, listing type), detailed gallery view (`/properties/:id`), and property creation (`/properties/new`).
3. **Leads (`/leads`)**: Kanban drag-and-drop sales pipeline & tabular directory, customer qualification notes, and detail page (`/leads/:id`).
4. **Contacts (`/contacts`)**: Directory categorized by Buyer, Seller, Tenant, Investor, and Owner with associated leads and visit history.
5. **Tasks (`/tasks`)**: Operational action items with due dates, priority tiers (Low, Medium, High, Urgent), overdue detection, and completion toggles.
6. **Site Visits (`/site-visits`)**: Customer property tour scheduling featuring **intelligent agent conflict prevention** (prevents double-booking agents for overlapping tour slots).
7. **Reports & Analytics (`/reports`)**: Gross transacted deal value vs realized agency commissions, agent productivity leaderboards, and CSV export.
8. **Team & Permissions (`/team`)**: Multi-tenant RBAC directory supporting `Admin`, `Agent`, and `Receptionist` roles with granular permission matrix.
9. **Settings (`/settings`)**: Agency profile customization, notification preferences, and Supabase connection parameters.

---

## Getting Started

### 1. Installation
Clone or open the workspace and install dependencies:

```bash
npm install
```

### 2. Running in Demo Mode (Zero Setup Required)
EstateFlow includes an embedded **Demo Mode** out of the box. If no Supabase credentials are provided, the application automatically loads realistic Indian real estate records (Coimbatore, Erode, Chennai, Bengaluru) with full CRUD interactivity:

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

### 3. Connecting Real Supabase Backend
To connect a production Supabase instance:

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Populate your Supabase project keys:
   ```env
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key-here
   ```
3. Apply all SQL migrations in order via the Supabase SQL Editor or Supabase CLI:
   - `supabase/migrations/001_initial_schema.sql` (12 tables, enums, indexes)
   - `supabase/migrations/002_rls_policies.sql` (Multi-tenant Row Level Security policies across all 12 tables)
   - `supabase/migrations/003_seed_demo.sql` (Initial demo reference dataset)
   - `supabase/migrations/004_agency_onboarding.sql` (Multi-tenant onboarding, invitations table, and hardened RPCs)
   - `supabase/migrations/005_auth_trigger_and_tenant_security.sql` (Atomic registration trigger & role tampering protection)
   - `supabase/migrations/006_account_recovery_rpc.sql` (Privacy-preserving real-time account lookup hint RPC)

---

## Production Build & Quality Verification

Run type-checking and production build:

```bash
# Typecheck
npx tsc -b

# Run automated unit & RLS simulation tests
npm test

# Lint codebase
npm run lint

# Production bundle build
npm run build

# Preview production build locally
npm run preview
```

---

## Database Architecture

```
agencies (id, name, slug, phone, email, address, city, state, settings)
  └── agency_members (id, agency_id, user_id, role, is_active, joined_at)
  └── properties (id, agency_id, ref_id, title, category, listing_type, price, ...)
      └── property_images (id, property_id, url, is_primary, sort_order)
  └── contacts (id, agency_id, full_name, phone, email, category, city)
  └── leads (id, agency_id, contact_id, property_id, assigned_agent_id, stage, ...)
      └── lead_notes (id, lead_id, author_id, content, created_at)
  └── tasks (id, agency_id, title, assigned_to, lead_id, property_id, priority, status, ...)
  └── site_visits (id, agency_id, lead_id, property_id, contact_id, agent_id, visit_date, ...)
  └── activity_logs (id, agency_id, actor_id, entity_type, entity_id, action, metadata)
  └── notifications (id, user_id, agency_id, type, title, body, is_read)

profiles (id=auth.users.id, full_name, avatar_url, phone, created_at)
```

---

## Security & Access Control

- **Tenant Isolation**: Row-Level Security (RLS) ensures agents and receptionists only view data within their licensed agency.
- **Role Enforcement**:
  - `Admin`: Full agency read/write privileges, user invitation, settings, and business analytics.
  - `Agent`: Manages assigned leads, properties, site visits, and operational tasks.
  - `Receptionist`: Intake for enquiries, visitor registration, and tour booking.
