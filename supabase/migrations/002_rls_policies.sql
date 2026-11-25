-- EstateFlow: Centralized Real Estate Agency Management CRM
-- Migration 002: Row Level Security (RLS) & Multi-Tenant Policies
--
-- Hardened for production:
-- 1. SECURITY DEFINER helper functions pinned with immutable search_path = ''
-- 2. Full schema-qualification for all table, type, and function references
-- 3. Comprehensive CRUD policies across all 12 tables with strict tenant isolation
-- 4. Idempotent execution (safe to re-run via DROP POLICY IF EXISTS)
-- 5. Immutability guarantees on audit logs (activity_logs is append-only)

-- ── 1. Enable RLS on all 12 core tables ──
ALTER TABLE public.agencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agency_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- ── 2. Hardened Helper Functions for Tenant Context ──
-- Setting search_path = '' is the strictest PostgreSQL practice against search_path hijacking.
-- Every referenced object (public.agency_members, auth.uid(), public.user_role) is fully qualified.

-- Retrieve agency_id for current authenticated user
CREATE OR REPLACE FUNCTION public.get_user_agency_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT agency_id 
    FROM public.agency_members 
    WHERE user_id = auth.uid() 
      AND is_active = TRUE 
    LIMIT 1;
$$;

-- Retrieve role for current authenticated user in active agency
CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT role 
    FROM public.agency_members 
    WHERE user_id = auth.uid() 
      AND is_active = TRUE 
    LIMIT 1;
$$;

-- ── 3. Profiles Policies ──
-- Users can view their own profile or profiles of colleagues within their agency
DROP POLICY IF EXISTS "Users can view profiles in their agency" ON public.profiles;
CREATE POLICY "Users can view profiles in their agency" ON public.profiles
    FOR SELECT USING (
        id = auth.uid() OR
        id IN (SELECT user_id FROM public.agency_members WHERE agency_id = public.get_user_agency_id())
    );

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile" ON public.profiles
    FOR UPDATE USING (id = auth.uid())
    WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile" ON public.profiles
    FOR INSERT WITH CHECK (id = auth.uid());

-- ── 4. Agencies Policies ──
-- Members can view their agency; only active administrators can update workspace metadata
DROP POLICY IF EXISTS "Members can view their own agency" ON public.agencies;
CREATE POLICY "Members can view their own agency" ON public.agencies
    FOR SELECT USING (id = public.get_user_agency_id());

DROP POLICY IF EXISTS "Admins can update their own agency" ON public.agencies;
CREATE POLICY "Admins can update their own agency" ON public.agencies
    FOR UPDATE USING (
        id = public.get_user_agency_id() AND public.get_user_role() = 'admin'
    )
    WITH CHECK (
        id = public.get_user_agency_id() AND public.get_user_role() = 'admin'
    );

-- ── 5. Agency Members Policies ──
-- Members can view colleagues; Admins can invite, update roles, and manage staff
DROP POLICY IF EXISTS "Members can view fellow agency members" ON public.agency_members;
CREATE POLICY "Members can view fellow agency members" ON public.agency_members
    FOR SELECT USING (agency_id = public.get_user_agency_id() OR user_id = auth.uid());

DROP POLICY IF EXISTS "Admins can manage agency members" ON public.agency_members;
DROP POLICY IF EXISTS "Admins can insert agency members" ON public.agency_members;
CREATE POLICY "Admins can insert agency members" ON public.agency_members
    FOR INSERT WITH CHECK (
        agency_id = public.get_user_agency_id() AND public.get_user_role() = 'admin'
    );

DROP POLICY IF EXISTS "Admins can update agency members" ON public.agency_members;
CREATE POLICY "Admins can update agency members" ON public.agency_members
    FOR UPDATE USING (
        agency_id = public.get_user_agency_id() AND public.get_user_role() = 'admin'
    )
    WITH CHECK (
        agency_id = public.get_user_agency_id() AND public.get_user_role() = 'admin'
    );

DROP POLICY IF EXISTS "Admins can delete agency members" ON public.agency_members;
CREATE POLICY "Admins can delete agency members" ON public.agency_members
    FOR DELETE USING (
        agency_id = public.get_user_agency_id() AND public.get_user_role() = 'admin'
    );

-- ── 6. Properties Policies ──
-- All agency members can view; Admins/Agents can insert/update; Admins only can delete
DROP POLICY IF EXISTS "Members can view agency properties" ON public.properties;
CREATE POLICY "Members can view agency properties" ON public.properties
    FOR SELECT USING (agency_id = public.get_user_agency_id());

DROP POLICY IF EXISTS "Agents and Admins can insert properties" ON public.properties;
CREATE POLICY "Agents and Admins can insert properties" ON public.properties
    FOR INSERT WITH CHECK (
        agency_id = public.get_user_agency_id() AND public.get_user_role() IN ('admin', 'agent')
    );

DROP POLICY IF EXISTS "Agents and Admins can update properties" ON public.properties;
CREATE POLICY "Agents and Admins can update properties" ON public.properties
    FOR UPDATE USING (
        agency_id = public.get_user_agency_id() AND (
            public.get_user_role() = 'admin' OR 
            (public.get_user_role() = 'agent' AND (assigned_agent_id = auth.uid() OR created_by = auth.uid()))
        )
    )
    WITH CHECK (
        agency_id = public.get_user_agency_id() AND (
            public.get_user_role() = 'admin' OR 
            (public.get_user_role() = 'agent' AND (assigned_agent_id = auth.uid() OR created_by = auth.uid()))
        )
    );

DROP POLICY IF EXISTS "Admins can delete properties" ON public.properties;
CREATE POLICY "Admins can delete properties" ON public.properties
    FOR DELETE USING (
        agency_id = public.get_user_agency_id() AND public.get_user_role() = 'admin'
    );

-- ── 7. Property Images Policies ──
-- Images inherit visibility from properties; Admins & Agents can manage images
DROP POLICY IF EXISTS "View images of agency properties" ON public.property_images;
CREATE POLICY "View images of agency properties" ON public.property_images
    FOR SELECT USING (
        property_id IN (SELECT id FROM public.properties WHERE agency_id = public.get_user_agency_id())
    );

DROP POLICY IF EXISTS "Manage images of agency properties" ON public.property_images;
DROP POLICY IF EXISTS "Insert images for agency properties" ON public.property_images;
CREATE POLICY "Insert images for agency properties" ON public.property_images
    FOR INSERT WITH CHECK (
        property_id IN (
            SELECT id FROM public.properties 
            WHERE agency_id = public.get_user_agency_id() 
              AND public.get_user_role() IN ('admin', 'agent')
        )
    );

DROP POLICY IF EXISTS "Update images of agency properties" ON public.property_images;
CREATE POLICY "Update images of agency properties" ON public.property_images
    FOR UPDATE USING (
        property_id IN (
            SELECT id FROM public.properties 
            WHERE agency_id = public.get_user_agency_id() 
              AND public.get_user_role() IN ('admin', 'agent')
        )
    )
    WITH CHECK (
        property_id IN (
            SELECT id FROM public.properties 
            WHERE agency_id = public.get_user_agency_id() 
              AND public.get_user_role() IN ('admin', 'agent')
        )
    );

DROP POLICY IF EXISTS "Delete images of agency properties" ON public.property_images;
CREATE POLICY "Delete images of agency properties" ON public.property_images
    FOR DELETE USING (
        property_id IN (
            SELECT id FROM public.properties 
            WHERE agency_id = public.get_user_agency_id() 
              AND public.get_user_role() IN ('admin', 'agent')
        )
    );

-- ── 8. Contacts Policies ──
-- Agency contacts shared across team; Admins/Agents update; Admins can delete
DROP POLICY IF EXISTS "Members can view agency contacts" ON public.contacts;
CREATE POLICY "Members can view agency contacts" ON public.contacts
    FOR SELECT USING (agency_id = public.get_user_agency_id());

DROP POLICY IF EXISTS "Members can insert agency contacts" ON public.contacts;
CREATE POLICY "Members can insert agency contacts" ON public.contacts
    FOR INSERT WITH CHECK (agency_id = public.get_user_agency_id());

DROP POLICY IF EXISTS "Agents and Admins can update contacts" ON public.contacts;
CREATE POLICY "Agents and Admins can update contacts" ON public.contacts
    FOR UPDATE USING (
        agency_id = public.get_user_agency_id() AND public.get_user_role() IN ('admin', 'agent')
    )
    WITH CHECK (
        agency_id = public.get_user_agency_id() AND public.get_user_role() IN ('admin', 'agent')
    );

DROP POLICY IF EXISTS "Admins can delete agency contacts" ON public.contacts;
CREATE POLICY "Admins can delete agency contacts" ON public.contacts
    FOR DELETE USING (
        agency_id = public.get_user_agency_id() AND public.get_user_role() = 'admin'
    );

-- ── 9. Leads Policies ──
-- Admins/Receptionists view all leads; Agents view assigned/created; Admins can delete
DROP POLICY IF EXISTS "Members can view agency leads" ON public.leads;
CREATE POLICY "Members can view agency leads" ON public.leads
    FOR SELECT USING (
        agency_id = public.get_user_agency_id() AND (
            public.get_user_role() IN ('admin', 'receptionist') OR
            assigned_agent_id = auth.uid() OR
            created_by = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Members can create leads" ON public.leads;
CREATE POLICY "Members can create leads" ON public.leads
    FOR INSERT WITH CHECK (agency_id = public.get_user_agency_id());

DROP POLICY IF EXISTS "Agents and Admins can update leads" ON public.leads;
CREATE POLICY "Agents and Admins can update leads" ON public.leads
    FOR UPDATE USING (
        agency_id = public.get_user_agency_id() AND (
            public.get_user_role() = 'admin' OR
            assigned_agent_id = auth.uid()
        )
    )
    WITH CHECK (
        agency_id = public.get_user_agency_id() AND (
            public.get_user_role() = 'admin' OR
            assigned_agent_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Admins can delete agency leads" ON public.leads;
CREATE POLICY "Admins can delete agency leads" ON public.leads
    FOR DELETE USING (
        agency_id = public.get_user_agency_id() AND public.get_user_role() = 'admin'
    );

-- ── 10. Lead Notes Policies ──
-- Notes readable if lead is visible; Author inserts; Author/Admin can update/delete
DROP POLICY IF EXISTS "View notes of readable leads" ON public.lead_notes;
CREATE POLICY "View notes of readable leads" ON public.lead_notes
    FOR SELECT USING (
        lead_id IN (SELECT id FROM public.leads WHERE agency_id = public.get_user_agency_id())
    );

DROP POLICY IF EXISTS "Insert notes into leads" ON public.lead_notes;
CREATE POLICY "Insert notes into leads" ON public.lead_notes
    FOR INSERT WITH CHECK (
        lead_id IN (SELECT id FROM public.leads WHERE agency_id = public.get_user_agency_id()) AND
        author_id = auth.uid()
    );

DROP POLICY IF EXISTS "Authors can update own lead notes" ON public.lead_notes;
CREATE POLICY "Authors can update own lead notes" ON public.lead_notes
    FOR UPDATE USING (
        author_id = auth.uid() AND
        lead_id IN (SELECT id FROM public.leads WHERE agency_id = public.get_user_agency_id())
    )
    WITH CHECK (
        author_id = auth.uid() AND
        lead_id IN (SELECT id FROM public.leads WHERE agency_id = public.get_user_agency_id())
    );

DROP POLICY IF EXISTS "Authors and Admins can delete lead notes" ON public.lead_notes;
CREATE POLICY "Authors and Admins can delete lead notes" ON public.lead_notes
    FOR DELETE USING (
        (author_id = auth.uid() OR public.get_user_role() = 'admin') AND
        lead_id IN (SELECT id FROM public.leads WHERE agency_id = public.get_user_agency_id())
    );

-- ── 11. Tasks Policies ──
-- Admins view all; Agents view assigned/created; Assignee/Admin updates; Creator/Admin deletes
DROP POLICY IF EXISTS "View agency tasks" ON public.tasks;
CREATE POLICY "View agency tasks" ON public.tasks
    FOR SELECT USING (
        agency_id = public.get_user_agency_id() AND (
            public.get_user_role() = 'admin' OR
            assigned_to = auth.uid() OR
            created_by = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Create tasks" ON public.tasks;
CREATE POLICY "Create tasks" ON public.tasks
    FOR INSERT WITH CHECK (agency_id = public.get_user_agency_id());

DROP POLICY IF EXISTS "Update tasks" ON public.tasks;
CREATE POLICY "Update tasks" ON public.tasks
    FOR UPDATE USING (
        agency_id = public.get_user_agency_id() AND (
            public.get_user_role() = 'admin' OR
            assigned_to = auth.uid()
        )
    )
    WITH CHECK (
        agency_id = public.get_user_agency_id() AND (
            public.get_user_role() = 'admin' OR
            assigned_to = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Admins and creators can delete tasks" ON public.tasks;
CREATE POLICY "Admins and creators can delete tasks" ON public.tasks
    FOR DELETE USING (
        agency_id = public.get_user_agency_id() AND (
            public.get_user_role() = 'admin' OR
            created_by = auth.uid()
        )
    );

-- ── 12. Site Visits Policies ──
-- All members view visits; Members schedule; Assigned Agent/Admin/Receptionist updates; Admin deletes
DROP POLICY IF EXISTS "View agency site visits" ON public.site_visits;
CREATE POLICY "View agency site visits" ON public.site_visits
    FOR SELECT USING (agency_id = public.get_user_agency_id());

DROP POLICY IF EXISTS "Schedule site visits" ON public.site_visits;
CREATE POLICY "Schedule site visits" ON public.site_visits
    FOR INSERT WITH CHECK (agency_id = public.get_user_agency_id());

DROP POLICY IF EXISTS "Update site visits" ON public.site_visits;
CREATE POLICY "Update site visits" ON public.site_visits
    FOR UPDATE USING (
        agency_id = public.get_user_agency_id() AND (
            public.get_user_role() IN ('admin', 'receptionist') OR
            agent_id = auth.uid()
        )
    )
    WITH CHECK (
        agency_id = public.get_user_agency_id() AND (
            public.get_user_role() IN ('admin', 'receptionist') OR
            agent_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Admins can delete site visits" ON public.site_visits;
CREATE POLICY "Admins can delete site visits" ON public.site_visits
    FOR DELETE USING (
        agency_id = public.get_user_agency_id() AND public.get_user_role() = 'admin'
    );

-- ── 13. Notifications Policies ──
-- Users can view, update, and manage their own notification records
DROP POLICY IF EXISTS "Users can manage their own notifications" ON public.notifications;
CREATE POLICY "Users can manage their own notifications" ON public.notifications
    FOR ALL USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- ── 14. Activity Logs Policies (Append-Only Audit Trail) ──
-- Members can view logs for their agency; members can insert logs for actions they perform.
-- UPDATE and DELETE are intentionally omitted to maintain tamper-evident audit integrity.
DROP POLICY IF EXISTS "Members can view agency activity logs" ON public.activity_logs;
CREATE POLICY "Members can view agency activity logs" ON public.activity_logs
    FOR SELECT USING (agency_id = public.get_user_agency_id());

DROP POLICY IF EXISTS "Members can insert agency activity logs" ON public.activity_logs;
CREATE POLICY "Members can insert agency activity logs" ON public.activity_logs
    FOR INSERT WITH CHECK (
        agency_id = public.get_user_agency_id() AND
        actor_id = auth.uid()
    );
