-- EstateFlow: Centralized Real Estate Agency Management CRM
-- Migration 002: Row Level Security (RLS) & Multi-Tenant Policies

-- ── 1. Enable RLS on all tables ──
ALTER TABLE agencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE agency_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE property_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE lead_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE site_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- ── 2. Helper Functions for Tenant Context ──

-- Retrieve agency_id for current user
CREATE OR REPLACE FUNCTION get_user_agency_id()
RETURNS UUID AS $$
    SELECT agency_id 
    FROM agency_members 
    WHERE user_id = auth.uid() 
      AND is_active = TRUE 
    LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Retrieve role for current user in current agency
CREATE OR REPLACE FUNCTION get_user_role()
RETURNS user_role AS $$
    SELECT role 
    FROM agency_members 
    WHERE user_id = auth.uid() 
      AND is_active = TRUE 
    LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- ── 3. Profiles Policies ──
CREATE POLICY "Users can view profiles in their agency" ON profiles
    FOR SELECT USING (
        id IN (SELECT user_id FROM agency_members WHERE agency_id = get_user_agency_id())
    );

CREATE POLICY "Users can update their own profile" ON profiles
    FOR UPDATE USING (id = auth.uid());

CREATE POLICY "Users can insert their own profile" ON profiles
    FOR INSERT WITH CHECK (id = auth.uid());

-- ── 4. Agencies Policies ──
CREATE POLICY "Members can view their own agency" ON agencies
    FOR SELECT USING (id = get_user_agency_id());

CREATE POLICY "Admins can update their own agency" ON agencies
    FOR UPDATE USING (
        id = get_user_agency_id() AND get_user_role() = 'admin'
    );

-- ── 5. Agency Members Policies ──
CREATE POLICY "Members can view fellow agency members" ON agency_members
    FOR SELECT USING (agency_id = get_user_agency_id());

CREATE POLICY "Admins can manage agency members" ON agency_members
    FOR ALL USING (
        agency_id = get_user_agency_id() AND get_user_role() = 'admin'
    );

-- ── 6. Properties Policies ──
CREATE POLICY "Members can view agency properties" ON properties
    FOR SELECT USING (agency_id = get_user_agency_id());

CREATE POLICY "Agents and Admins can insert properties" ON properties
    FOR INSERT WITH CHECK (
        agency_id = get_user_agency_id() AND get_user_role() IN ('admin', 'agent')
    );

CREATE POLICY "Agents and Admins can update properties" ON properties
    FOR UPDATE USING (
        agency_id = get_user_agency_id() AND (
            get_user_role() = 'admin' OR 
            (get_user_role() = 'agent' AND (assigned_agent_id = auth.uid() OR created_by = auth.uid()))
        )
    );

CREATE POLICY "Admins can delete properties" ON properties
    FOR DELETE USING (
        agency_id = get_user_agency_id() AND get_user_role() = 'admin'
    );

-- ── 7. Property Images Policies ──
CREATE POLICY "View images of agency properties" ON property_images
    FOR SELECT USING (
        property_id IN (SELECT id FROM properties WHERE agency_id = get_user_agency_id())
    );

CREATE POLICY "Manage images of agency properties" ON property_images
    FOR ALL USING (
        property_id IN (
            SELECT id FROM properties 
            WHERE agency_id = get_user_agency_id() 
              AND get_user_role() IN ('admin', 'agent')
        )
    );

-- ── 8. Contacts Policies ──
CREATE POLICY "Members can view agency contacts" ON contacts
    FOR SELECT USING (agency_id = get_user_agency_id());

CREATE POLICY "Members can insert agency contacts" ON contacts
    FOR INSERT WITH CHECK (agency_id = get_user_agency_id());

CREATE POLICY "Agents and Admins can update contacts" ON contacts
    FOR UPDATE USING (agency_id = get_user_agency_id());

-- ── 9. Leads Policies ──
CREATE POLICY "Members can view agency leads" ON leads
    FOR SELECT USING (
        agency_id = get_user_agency_id() AND (
            get_user_role() IN ('admin', 'receptionist') OR
            assigned_agent_id = auth.uid() OR
            created_by = auth.uid()
        )
    );

CREATE POLICY "Members can create leads" ON leads
    FOR INSERT WITH CHECK (agency_id = get_user_agency_id());

CREATE POLICY "Agents and Admins can update leads" ON leads
    FOR UPDATE USING (
        agency_id = get_user_agency_id() AND (
            get_user_role() = 'admin' OR
            assigned_agent_id = auth.uid()
        )
    );

-- ── 10. Lead Notes Policies ──
CREATE POLICY "View notes of readable leads" ON lead_notes
    FOR SELECT USING (
        lead_id IN (SELECT id FROM leads WHERE agency_id = get_user_agency_id())
    );

CREATE POLICY "Insert notes into leads" ON lead_notes
    FOR INSERT WITH CHECK (
        lead_id IN (SELECT id FROM leads WHERE agency_id = get_user_agency_id()) AND
        author_id = auth.uid()
    );

-- ── 11. Tasks Policies ──
CREATE POLICY "View agency tasks" ON tasks
    FOR SELECT USING (
        agency_id = get_user_agency_id() AND (
            get_user_role() = 'admin' OR
            assigned_to = auth.uid() OR
            created_by = auth.uid()
        )
    );

CREATE POLICY "Create tasks" ON tasks
    FOR INSERT WITH CHECK (agency_id = get_user_agency_id());

CREATE POLICY "Update tasks" ON tasks
    FOR UPDATE USING (
        agency_id = get_user_agency_id() AND (
            get_user_role() = 'admin' OR
            assigned_to = auth.uid()
        )
    );

-- ── 12. Site Visits Policies ──
CREATE POLICY "View agency site visits" ON site_visits
    FOR SELECT USING (agency_id = get_user_agency_id());

CREATE POLICY "Schedule site visits" ON site_visits
    FOR INSERT WITH CHECK (agency_id = get_user_agency_id());

CREATE POLICY "Update site visits" ON site_visits
    FOR UPDATE USING (
        agency_id = get_user_agency_id() AND (
            get_user_role() IN ('admin', 'receptionist') OR
            agent_id = auth.uid()
        )
    );

-- ── 13. Notifications Policies ──
CREATE POLICY "Users can manage their own notifications" ON notifications
    FOR ALL USING (user_id = auth.uid());
