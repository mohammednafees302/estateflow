-- EstateFlow: Centralized Real Estate Agency Management CRM
-- Migration 005: Atomic User Registration Trigger & Multi-Tenant Security Hardening

-- ── 1. Secure Atomic Trigger on Supabase auth.users ──
-- Ensures that when a user registers (even before email verification),
-- their profile, agency, and initial Admin membership are atomically created.
CREATE OR REPLACE FUNCTION public.handle_new_user_registration()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_full_name TEXT;
    v_agency_name TEXT;
    v_phone TEXT;
    v_clean_slug TEXT;
    v_agency_id UUID;
    v_existing_member_count INT;
BEGIN
    -- Extract metadata supplied during supabase.auth.signUp()
    v_full_name := coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1));
    v_agency_name := nullif(trim(new.raw_user_meta_data->>'agency_name'), '');
    v_phone := nullif(trim(new.raw_user_meta_data->>'phone'), '');

    -- 1. Atomically Upsert Profile
    INSERT INTO public.profiles (id, full_name, phone)
    VALUES (new.id, v_full_name, v_phone)
    ON CONFLICT (id) DO UPDATE
    SET full_name = EXCLUDED.full_name,
        phone = coalesce(EXCLUDED.phone, public.profiles.phone),
        updated_at = NOW();

    -- 2. If agency_name is provided, provision new tenant agency workspace
    IF v_agency_name IS NOT NULL THEN
        -- Prevent privilege escalation: check if user already belongs to any agency
        SELECT COUNT(*) INTO v_existing_member_count
        FROM public.agency_members
        WHERE user_id = new.id AND is_active = TRUE;

        IF v_existing_member_count = 0 THEN
            -- Generate URL-safe slug from agency name
            v_clean_slug := lower(regexp_replace(v_agency_name, '[^a-zA-Z0-9]+', '-', 'g'));
            v_clean_slug := trim(both '-' from v_clean_slug);
            
            IF length(v_clean_slug) = 0 THEN
                v_clean_slug := 'agency-' || substr(new.id::text, 1, 8);
            END IF;

            -- Avoid slug collision across agencies
            IF EXISTS (SELECT 1 FROM public.agencies WHERE slug = v_clean_slug) THEN
                v_clean_slug := v_clean_slug || '-' || substr(md5(random()::text || clock_timestamp()::text), 1, 6);
            END IF;

            -- Create the Agency Workspace
            INSERT INTO public.agencies (name, slug, phone, email)
            VALUES (v_agency_name, v_clean_slug, v_phone, new.email)
            RETURNING id INTO v_agency_id;

            -- Make the registering user the Agency Admin
            INSERT INTO public.agency_members (agency_id, user_id, role, is_active)
            VALUES (v_agency_id, new.id, 'admin'::user_role, TRUE);

            -- Record Audit Log
            INSERT INTO public.activity_logs (
                agency_id, actor_id, entity_type, entity_id, action, description, metadata
            ) VALUES (
                v_agency_id,
                new.id,
                'property',
                v_agency_id,
                'created',
                'Agency workspace "' || v_agency_name || '" provisioned via verified registration for ' || v_full_name,
                jsonb_build_object(
                    'agency_name', v_agency_name,
                    'slug', v_clean_slug,
                    'admin_user_id', new.id,
                    'email', new.email
                )
            );
        END IF;
    END IF;

    RETURN new;
END;
$$;

-- Attach trigger to auth.users table
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_registration();

-- ── 2. Verification Helper Functions for RLS ──

-- Check if current authenticated user is an active Admin of their agency
CREATE OR REPLACE FUNCTION public.is_agency_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 
        FROM public.agency_members 
        WHERE user_id = auth.uid() 
          AND role = 'admin' 
          AND is_active = TRUE
    );
$$;

-- Check if current authenticated user belongs to a specific agency
CREATE OR REPLACE FUNCTION public.user_belongs_to_agency(p_agency_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 
        FROM public.agency_members 
        WHERE user_id = auth.uid() 
          AND agency_id = p_agency_id 
          AND is_active = TRUE
    );
$$;

-- ── 3. Additional Constraint & Defense Against Tampering ──
-- Ensure members cannot update their own role or agency_id
CREATE OR REPLACE FUNCTION public.prevent_member_role_tampering()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- If the executing user is modifying their own record in agency_members,
    -- prevent them from changing their role or agency_id directly
    IF auth.uid() = OLD.user_id AND (OLD.role != NEW.role OR OLD.agency_id != NEW.agency_id) THEN
        IF NOT public.is_agency_admin() THEN
            RAISE EXCEPTION 'Privilege escalation rejected: only agency administrators can change member roles';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS check_member_role_update ON public.agency_members;
CREATE TRIGGER check_member_role_update
    BEFORE UPDATE ON public.agency_members
    FOR EACH ROW EXECUTE FUNCTION public.prevent_member_role_tampering();
