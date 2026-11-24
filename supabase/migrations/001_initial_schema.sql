-- EstateFlow: Centralized Real Estate Agency Management CRM
-- Migration 001: Initial Database Schema

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── Enums ──
CREATE TYPE user_role AS ENUM ('admin', 'agent', 'receptionist');
CREATE TYPE property_status AS ENUM ('available', 'under_offer', 'sold', 'rented', 'archived');
CREATE TYPE property_category AS ENUM ('apartment', 'villa', 'plot', 'commercial', 'independent_house', 'farmhouse', 'studio');
CREATE TYPE listing_type AS ENUM ('sale', 'rent', 'lease');
CREATE TYPE furnishing_status AS ENUM ('furnished', 'semi_furnished', 'unfurnished');
CREATE TYPE lead_stage AS ENUM ('new', 'contacted', 'qualified', 'site_visit', 'negotiation', 'converted', 'lost');
CREATE TYPE lead_priority AS ENUM ('low', 'medium', 'high', 'urgent');
CREATE TYPE lead_source AS ENUM ('website', 'referral', 'portal', 'walk_in', 'social_media', 'cold_call', 'campaign', 'other');
CREATE TYPE task_status AS ENUM ('pending', 'in_progress', 'completed', 'cancelled');
CREATE TYPE task_priority AS ENUM ('low', 'medium', 'high', 'urgent');
CREATE TYPE visit_status AS ENUM ('scheduled', 'completed', 'cancelled', 'rescheduled');
CREATE TYPE contact_category AS ENUM ('buyer', 'seller', 'tenant', 'investor', 'owner', 'other');
CREATE TYPE activity_entity_type AS ENUM ('property', 'lead', 'contact', 'task', 'site_visit');
CREATE TYPE activity_action AS ENUM ('created', 'updated', 'deleted', 'stage_changed', 'assigned', 'note_added', 'completed', 'scheduled');

-- ── 1. Agencies Table ──
CREATE TABLE agencies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    logo_url TEXT,
    phone VARCHAR(50),
    email VARCHAR(255),
    address TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    settings JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── 2. User Profiles (mirrors auth.users) ──
CREATE TABLE profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name VARCHAR(255) NOT NULL,
    avatar_url TEXT,
    phone VARCHAR(50),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── 3. Agency Members (Multi-tenant linkage) ──
CREATE TABLE agency_members (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    agency_id UUID NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    role user_role NOT NULL DEFAULT 'agent',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    joined_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(agency_id, user_id)
);

-- ── 4. Properties Table ──
CREATE TABLE properties (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    agency_id UUID NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
    ref_id VARCHAR(50) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    category property_category NOT NULL,
    listing_type listing_type NOT NULL,
    price NUMERIC(15, 2) NOT NULL,
    negotiable BOOLEAN DEFAULT FALSE,
    address TEXT NOT NULL,
    city VARCHAR(100) NOT NULL,
    state VARCHAR(100) NOT NULL,
    postal_code VARCHAR(20),
    bedrooms INTEGER,
    bathrooms INTEGER,
    built_up_area NUMERIC(10, 2), -- in sq ft
    land_area NUMERIC(10, 2), -- in sq ft
    furnishing_status furnishing_status,
    amenities TEXT[] DEFAULT '{}',
    status property_status NOT NULL DEFAULT 'available',
    assigned_agent_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(agency_id, ref_id)
);

-- ── 5. Property Images Table ──
CREATE TABLE property_images (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
    url TEXT NOT NULL,
    is_primary BOOLEAN DEFAULT FALSE,
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── 6. Contacts Table ──
CREATE TABLE contacts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    agency_id UUID NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
    full_name VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    email VARCHAR(255),
    category contact_category NOT NULL DEFAULT 'buyer',
    address TEXT,
    city VARCHAR(100),
    notes TEXT,
    created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── 7. Sales Leads Table ──
CREATE TABLE leads (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    agency_id UUID NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
    contact_id UUID REFERENCES contacts(id) ON DELETE SET NULL,
    property_id UUID REFERENCES properties(id) ON DELETE SET NULL,
    assigned_agent_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    full_name VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    email VARCHAR(255),
    source lead_source NOT NULL DEFAULT 'walk_in',
    budget_min NUMERIC(15, 2),
    budget_max NUMERIC(15, 2),
    preferred_property_type property_category,
    preferred_location VARCHAR(255),
    priority lead_priority NOT NULL DEFAULT 'medium',
    stage lead_stage NOT NULL DEFAULT 'new',
    next_follow_up TIMESTAMPTZ,
    notes TEXT,
    created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── 8. Lead Notes Table ──
CREATE TABLE lead_notes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    lead_id UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
    author_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── 9. Tasks Table ──
CREATE TABLE tasks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    agency_id UUID NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    assigned_to UUID REFERENCES profiles(id) ON DELETE SET NULL,
    lead_id UUID REFERENCES leads(id) ON DELETE SET NULL,
    property_id UUID REFERENCES properties(id) ON DELETE SET NULL,
    priority task_priority NOT NULL DEFAULT 'medium',
    status task_status NOT NULL DEFAULT 'pending',
    due_date DATE,
    created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

-- ── 10. Site Visits Table ──
CREATE TABLE site_visits (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    agency_id UUID NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
    lead_id UUID REFERENCES leads(id) ON DELETE SET NULL,
    property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
    contact_id UUID REFERENCES contacts(id) ON DELETE SET NULL,
    agent_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    visit_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME,
    status visit_status NOT NULL DEFAULT 'scheduled',
    notes TEXT,
    created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── 11. Activity Logs Table ──
CREATE TABLE activity_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    agency_id UUID NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
    actor_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    entity_type activity_entity_type NOT NULL,
    entity_id UUID NOT NULL,
    action activity_action NOT NULL,
    description TEXT NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── 12. Notifications Table ──
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    agency_id UUID NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL,
    title VARCHAR(255) NOT NULL,
    body TEXT,
    link TEXT,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── Performance Indexes ──
CREATE INDEX idx_properties_agency_status ON properties(agency_id, status);
CREATE INDEX idx_properties_city ON properties(city);
CREATE INDEX idx_leads_agency_stage ON leads(agency_id, stage);
CREATE INDEX idx_leads_assigned_agent ON leads(assigned_agent_id);
CREATE INDEX idx_contacts_agency ON contacts(agency_id);
CREATE INDEX idx_tasks_agency_status ON tasks(agency_id, status);
CREATE INDEX idx_tasks_due_date ON tasks(due_date);
CREATE INDEX idx_site_visits_agent_date ON site_visits(agent_id, visit_date);
CREATE INDEX idx_activity_logs_entity ON activity_logs(entity_type, entity_id);
