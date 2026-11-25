-- EstateFlow: Centralized Real Estate Agency Management CRM
-- Migration 003: Realistic Indian Real Estate Seed Data (LOCAL DEVELOPMENT ONLY)
--
-- ==============================================================================
-- ⚠️ WARNING: DO NOT EXECUTE ON LIVE PRODUCTION SUPABASE DATABASES!
-- ==============================================================================
-- In hosted Supabase, `profiles.id` has a foreign key referencing `auth.users(id)`.
-- Executing this script with static mock UUIDs will fail with a foreign key violation
-- unless matching users already exist in `auth.users`.
--
-- In production, genuine multi-tenant agencies are provisioned dynamically upon
-- registration via `/signup` using Migration 005 (`handle_new_user_registration`).
-- ==============================================================================

-- ── 1. Create Demo Agency ──
INSERT INTO agencies (id, name, slug, phone, email, address, city, state)
VALUES (
    'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    'Nexus Realty Advisors',
    'nexus-realty',
    '+91 422 234 5678',
    'contact@nexusrealty.in',
    '104, Avinashi Road, Race Course',
    'Coimbatore',
    'Tamil Nadu'
) ON CONFLICT (slug) DO NOTHING;

-- ── 2. Create Demo Profiles ──
-- Vikramaditya Roy (Admin)
INSERT INTO profiles (id, full_name, phone)
VALUES ('00000000-0000-0000-0000-000000000001', 'Vikramaditya Roy', '+91 98401 23456')
ON CONFLICT (id) DO UPDATE SET full_name = EXCLUDED.full_name;

-- Priya Sharma (Senior Agent)
INSERT INTO profiles (id, full_name, phone)
VALUES ('00000000-0000-0000-0000-000000000002', 'Priya Sharma', '+91 98402 34567')
ON CONFLICT (id) DO UPDATE SET full_name = EXCLUDED.full_name;

-- Karthik Rajan (Commercial Specialist)
INSERT INTO profiles (id, full_name, phone)
VALUES ('00000000-0000-0000-0000-000000000003', 'Karthik Rajan', '+91 98403 45678')
ON CONFLICT (id) DO UPDATE SET full_name = EXCLUDED.full_name;

-- Ananya Venkat (Receptionist)
INSERT INTO profiles (id, full_name, phone)
VALUES ('00000000-0000-0000-0000-000000000004', 'Ananya Venkat', '+91 98404 56789')
ON CONFLICT (id) DO UPDATE SET full_name = EXCLUDED.full_name;

-- ── 3. Associate Members with Agency ──
INSERT INTO agency_members (agency_id, user_id, role, is_active)
VALUES
    ('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', '00000000-0000-0000-0000-000000000001', 'admin', TRUE),
    ('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', '00000000-0000-0000-0000-000000000002', 'agent', TRUE),
    ('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', '00000000-0000-0000-0000-000000000003', 'agent', TRUE),
    ('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', '00000000-0000-0000-0000-000000000004', 'receptionist', TRUE)
ON CONFLICT (agency_id, user_id) DO NOTHING;

-- ── 4. Seed Properties ──
INSERT INTO properties (
    id, agency_id, ref_id, title, description, category, listing_type, price, negotiable,
    address, city, state, postal_code, bedrooms, bathrooms, built_up_area, land_area,
    furnishing_status, amenities, status, assigned_agent_id
)
VALUES
(
    'p0000000-0000-0000-0000-000000000001',
    'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    'NR-2026-0042',
    'Prestige Green Meadows Villa',
    'Exquisite 4-BHK duplex villa overlooking private garden with contemporary Italian marble and home automation.',
    'villa', 'sale', 38500000.00, TRUE,
    'Plot 18, Race Course Extension', 'Coimbatore', 'Tamil Nadu', '641018',
    4, 4, 3850, 4800, 'furnished',
    ARRAY['Swimming Pool', 'Clubhouse', 'Private Garden', 'Home Automation', 'Solar Backup', '24x7 Security'],
    'available', '00000000-0000-0000-0000-000000000002'
),
(
    'p0000000-0000-0000-0000-000000000002',
    'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    'NR-2026-0078',
    'Sobha Emerald Luxury Apartment',
    'High-rise 3-BHK flat on the 14th floor offering panoramic Nilgiri views and 2 covered stilt parking spots.',
    'apartment', 'sale', 16500000.00, FALSE,
    'Tower B, Flat 1402, Trichy Road', 'Coimbatore', 'Tamil Nadu', '641005',
    3, 3, 2140, 0, 'semi_furnished',
    ARRAY['Gymnasium', 'Tennis Court', 'Piped Gas', 'Children Play Area', 'EV Charging Station'],
    'available', '00000000-0000-0000-0000-000000000002'
),
(
    'p0000000-0000-0000-0000-000000000003',
    'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    'NR-2026-0115',
    'Bhavani Riverfront Commercial Tech Park',
    'Grade-A Warm Shell commercial floorplate suitable for IT / BPO / Regional Corporate Headquarters.',
    'commercial', 'lease', 280000.00, TRUE,
    'Floor 3, Tech Hub, Perundurai Road', 'Erode', 'Tamil Nadu', '638011',
    0, 4, 5200, 0, 'unfurnished',
    ARRAY['100% DG Power Backup', 'High Speed Elevators', 'Basement Parking', 'Fire Safety Sprinklers', 'Cafeteria'],
    'available', '00000000-0000-0000-0000-000000000003'
),
(
    'p0000000-0000-0000-0000-000000000004',
    'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    'NR-2026-0189',
    'Koramangala 4th Block Independent House',
    'Prime residential asset located in heart of Koramangala, suitable for boutique tech firm or luxury residential.',
    'independent_house', 'sale', 72000000.00, FALSE,
    '12, 17th Main Road, 4th Block Koramangala', 'Bengaluru', 'Karnataka', '560034',
    5, 5, 4600, 4000, 'semi_furnished',
    ARRAY['Private Borewell', 'Terrace Garden', 'Covered Garage', 'Servant Quarters'],
    'under_offer', '00000000-0000-0000-0000-000000000003'
)
ON CONFLICT (id) DO NOTHING;

-- ── 5. Seed Property Images ──
INSERT INTO property_images (property_id, url, is_primary, sort_order)
VALUES
    ('p0000000-0000-0000-0000-000000000001', 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1200', TRUE, 0),
    ('p0000000-0000-0000-0000-000000000002', 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=1200', TRUE, 0),
    ('p0000000-0000-0000-0000-000000000003', 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=1200', TRUE, 0),
    ('p0000000-0000-0000-0000-000000000004', 'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=1200', TRUE, 0)
ON CONFLICT (id) DO NOTHING;

-- ── 6. Seed Contacts ──
INSERT INTO contacts (id, agency_id, full_name, phone, email, category, city)
VALUES
    ('c0000000-0000-0000-0000-000000000001', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'Dr. Meenakshi Sundaram', '+91 94431 87654', 'meenakshi@sundaramhealth.com', 'buyer', 'Coimbatore'),
    ('c0000000-0000-0000-0000-000000000002', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'Suresh Balakrishnan', '+91 97890 12345', 'suresh.bala@gmail.com', 'investor', 'Chennai'),
    ('c0000000-0000-0000-0000-000000000003', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'Venkatesh Narayanan', '+91 98410 98765', 'venkat@narayanantextiles.in', 'tenant', 'Erode')
ON CONFLICT (id) DO NOTHING;

-- ── 7. Seed Leads ──
INSERT INTO leads (
    id, agency_id, contact_id, property_id, assigned_agent_id, full_name, phone, email,
    source, budget_min, budget_max, preferred_property_type, priority, stage
)
VALUES
    (
        'l0000000-0000-0000-0000-000000000001',
        'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        'c0000000-0000-0000-0000-000000000001',
        'p0000000-0000-0000-0000-000000000001',
        '00000000-0000-0000-0000-000000000002',
        'Dr. Meenakshi Sundaram',
        '+91 94431 87654',
        'meenakshi@sundaramhealth.com',
        'referral',
        35000000.00, 42000000.00, 'villa', 'high', 'site_visit'
    ),
    (
        'l0000000-0000-0000-0000-000000000002',
        'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        'c0000000-0000-0000-0000-000000000002',
        'p0000000-0000-0000-0000-000000000002',
        '00000000-0000-0000-0000-000000000002',
        'Suresh Balakrishnan',
        '+91 97890 12345',
        'suresh.bala@gmail.com',
        'portal',
        15000000.00, 18000000.00, 'apartment', 'medium', 'negotiation'
    ),
    (
        'l0000000-0000-0000-0000-000000000003',
        'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        'c0000000-0000-0000-0000-000000000003',
        'p0000000-0000-0000-0000-000000000003',
        '00000000-0000-0000-0000-000000000003',
        'Venkatesh Narayanan',
        '+91 98410 98765',
        'venkat@narayanantextiles.in',
        'walk_in',
        250000.00, 320000.00, 'commercial', 'urgent', 'qualified'
    )
ON CONFLICT (id) DO NOTHING;

-- ── 8. Seed Tasks ──
INSERT INTO tasks (agency_id, title, description, assigned_to, lead_id, property_id, priority, status, due_date)
VALUES
    (
        'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        'Send legal title opinion & encumbrance certificate',
        'Client requested lawyer verification papers before price commitment.',
        '00000000-0000-0000-0000-000000000002',
        'l0000000-0000-0000-0000-000000000001',
        'p0000000-0000-0000-0000-000000000001',
        'high', 'pending', CURRENT_DATE + INTERVAL '1 day'
    ),
    (
        'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        'Finalize token advance agreement draft',
        'Prepare 10% token advance clause with registration timeline within 45 days.',
        '00000000-0000-0000-0000-000000000002',
        'l0000000-0000-0000-0000-000000000002',
        'p0000000-0000-0000-0000-000000000002',
        'urgent', 'in_progress', CURRENT_DATE
    );

-- ── 9. Seed Site Visits ──
INSERT INTO site_visits (agency_id, lead_id, property_id, contact_id, agent_id, visit_date, start_time, end_time, status, notes)
VALUES
    (
        'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        'l0000000-0000-0000-0000-000000000001',
        'p0000000-0000-0000-0000-000000000001',
        'c0000000-0000-0000-0000-000000000001',
        '00000000-0000-0000-0000-000000000002',
        CURRENT_DATE, '11:00', '12:00', 'scheduled',
        'Buyer visiting with family architect to assess modular kitchen changes.'
    );
