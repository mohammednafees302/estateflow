-- EstateFlow: Centralized Real Estate Agency Management CRM
-- Migration 004: Multi-tenant Agency Onboarding & Membership Validation (Hardened)

-- ── 1. Agency Invitations Table & Constraints ──
CREATE TABLE IF NOT EXISTS public.agency_invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agency_id UUID NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    role public.user_role NOT NULL DEFAULT 'agent'::public.user_role,
    invited_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    token TEXT NOT NULL UNIQUE DEFAULT pg_catalog.substr(pg_catalog.md5(pg_catalog.random()::text || pg_catalog.clock_timestamp()::text), 1, 32),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'revoked', 'expired')),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (pg_catalog.now() + INTERVAL '7 days'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    accepted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_agency_invitations_agency_id 
    ON public.agency_invitations(agency_id);

CREATE INDEX IF NOT EXISTS idx_agency_invitations_email 
    ON public.agency_invitations(pg_catalog.lower(pg_catalog.btrim(email)));

CREATE UNIQUE INDEX IF NOT EXISTS idx_agency_invitations_pending_unique 
    ON public.agency_invitations(agency_id, pg_catalog.lower(pg_catalog.btrim(email))) 
    WHERE status = 'pending';

-- Enforce at storage engine level that a user can never hold more than one active workspace
CREATE UNIQUE INDEX IF NOT EXISTS idx_agency_members_single_active_workspace 
    ON public.agency_members(user_id) 
    WHERE is_active = TRUE;

-- ── 2. Table Privileges & Row Level Security on Agency Invitations ──
ALTER TABLE public.agency_invitations ENABLE ROW LEVEL SECURITY;

-- Explicitly revoke all table-level access from PUBLIC, anon, and authenticated
REVOKE ALL ON TABLE public.agency_invitations FROM PUBLIC, anon, authenticated;

-- Grant strictly SELECT to authenticated users (governed by admin RLS policy below)
GRANT SELECT ON TABLE public.agency_invitations TO authenticated;

DROP POLICY IF EXISTS "Admins can view agency invitations" ON public.agency_invitations;
CREATE POLICY "Admins can view agency invitations"
    ON public.agency_invitations
    FOR SELECT
    USING (
        agency_id = public.get_user_agency_id() 
        AND public.get_user_role() = 'admin'::public.user_role
    );


-- ── 3. Secure Agency Creation & Admin Onboarding Function ──
CREATE OR REPLACE FUNCTION public.create_agency_with_admin(
    p_agency_name TEXT,
    p_agency_slug TEXT,
    p_full_name TEXT,
    p_phone TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_user_id UUID;
    v_agency_id UUID;
    v_clean_slug TEXT;
    v_member_id UUID;
    v_constraint_name TEXT;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required to initialize an agency workspace';
    END IF;

    -- Ensure clean URL-friendly slug using standard btrim
    v_clean_slug := pg_catalog.lower(pg_catalog.regexp_replace(COALESCE(p_agency_slug, p_agency_name), '[^a-zA-Z0-9]+', '-', 'g'));
    v_clean_slug := pg_catalog.btrim(v_clean_slug, '-');
    
    IF pg_catalog.length(v_clean_slug) = 0 THEN
        v_clean_slug := 'agency-' || pg_catalog.substr(v_user_id::text, 1, 8);
    END IF;

    -- Check if slug already exists; if so, append random hex suffix
    IF EXISTS (SELECT 1 FROM public.agencies WHERE slug = v_clean_slug) THEN
        v_clean_slug := v_clean_slug || '-' || pg_catalog.substr(pg_catalog.md5(pg_catalog.random()::text), 1, 6);
    END IF;

    -- Prevent duplicate memberships: procedural check
    IF EXISTS (SELECT 1 FROM public.agency_members WHERE user_id = v_user_id AND is_active = TRUE) THEN
        RAISE EXCEPTION 'User is already an active member of an agency workspace';
    END IF;

    -- 1. Create/Update Profile for user
    INSERT INTO public.profiles (id, full_name, phone)
    VALUES (v_user_id, p_full_name, p_phone)
    ON CONFLICT (id) DO UPDATE
    SET full_name = EXCLUDED.full_name,
        phone = COALESCE(EXCLUDED.phone, public.profiles.phone),
        updated_at = pg_catalog.now();

    -- 2. Create the Agency
    INSERT INTO public.agencies (name, slug, phone, email)
    VALUES (p_agency_name, v_clean_slug, p_phone, (SELECT email FROM auth.users WHERE id = v_user_id))
    RETURNING id INTO v_agency_id;

    -- 3. Create the Agency Member with 'admin' role (protected by unique index)
    BEGIN
        INSERT INTO public.agency_members (agency_id, user_id, role, is_active)
        VALUES (v_agency_id, v_user_id, 'admin'::public.user_role, TRUE)
        RETURNING id INTO v_member_id;
    EXCEPTION
        WHEN unique_violation THEN
            GET STACKED DIAGNOSTICS v_constraint_name = CONSTRAINT_NAME;
            IF v_constraint_name IN ('idx_agency_members_single_active_workspace', 'agency_members_agency_id_user_id_key') THEN
                RAISE EXCEPTION 'User is already an active member of an agency workspace';
            ELSE
                RAISE;
            END IF;
    END;

    RETURN pg_catalog.jsonb_build_object(
        'success', TRUE,
        'agency_id', v_agency_id,
        'agency_name', p_agency_name,
        'agency_slug', v_clean_slug,
        'user_id', v_user_id,
        'role', 'admin'
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_agency_with_admin(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_agency_with_admin(TEXT, TEXT, TEXT, TEXT) TO authenticated;


-- ── 4. Team Member Invitation Function ──
CREATE OR REPLACE FUNCTION public.invite_agency_member(
    p_email TEXT,
    p_full_name TEXT,
    p_role public.user_role,
    p_phone TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_caller_id UUID;
    v_agency_id UUID;
    v_caller_role public.user_role;
    v_target_user_id UUID;
    v_email_confirmed_at TIMESTAMPTZ;
    v_confirmed_at TIMESTAMPTZ;
    v_member_id UUID;
    v_clean_email TEXT;
    v_constraint_name TEXT;
BEGIN
    v_caller_id := auth.uid();
    
    IF v_caller_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    -- Verify caller is an active admin (safe against SQL 3-valued NULL logic)
    SELECT agency_id, role INTO v_agency_id, v_caller_role
    FROM public.agency_members
    WHERE user_id = v_caller_id AND is_active = TRUE
    LIMIT 1;

    IF v_caller_role IS DISTINCT FROM 'admin'::public.user_role THEN
        RAISE EXCEPTION 'Only agency administrators can invite team members';
    END IF;

    -- Consistent lowercase and trimmed normalization
    v_clean_email := pg_catalog.lower(pg_catalog.btrim(p_email));
    IF v_clean_email IS NULL OR pg_catalog.length(v_clean_email) = 0 THEN
        RAISE EXCEPTION 'A valid email address is required';
    END IF;

    -- Look up target user in auth.users
    SELECT id, email_confirmed_at, confirmed_at 
    INTO v_target_user_id, v_email_confirmed_at, v_confirmed_at
    FROM auth.users
    WHERE pg_catalog.lower(pg_catalog.btrim(email)) = v_clean_email;

    -- Scenario A: Target user already registered AND email confirmed
    IF v_target_user_id IS NOT NULL AND (v_email_confirmed_at IS NOT NULL OR v_confirmed_at IS NOT NULL) THEN
        -- Prevent multiple active agency memberships
        IF EXISTS (SELECT 1 FROM public.agency_members WHERE user_id = v_target_user_id AND is_active = TRUE) THEN
            RAISE EXCEPTION 'User is already an active member of an agency workspace';
        END IF;

        -- Create or update profile
        INSERT INTO public.profiles (id, full_name, phone)
        VALUES (v_target_user_id, p_full_name, p_phone)
        ON CONFLICT (id) DO UPDATE
        SET full_name = EXCLUDED.full_name,
            phone = COALESCE(EXCLUDED.phone, public.profiles.phone);

        -- Insert active membership (protected by unique index)
        BEGIN
            INSERT INTO public.agency_members (agency_id, user_id, role, is_active)
            VALUES (v_agency_id, v_target_user_id, p_role, TRUE)
            RETURNING id INTO v_member_id;
        EXCEPTION
            WHEN unique_violation THEN
                GET STACKED DIAGNOSTICS v_constraint_name = CONSTRAINT_NAME;
                IF v_constraint_name IN ('idx_agency_members_single_active_workspace', 'agency_members_agency_id_user_id_key') THEN
                    RAISE EXCEPTION 'User is already an active member of an agency workspace';
                ELSE
                    RAISE;
                END IF;
        END;

        RETURN pg_catalog.jsonb_build_object('success', TRUE, 'member_id', v_member_id, 'status', 'added');
    ELSE
        -- Scenario B: Target user not registered yet or email unconfirmed -> Record pending invitation
        INSERT INTO public.agency_invitations (
            agency_id, email, role, invited_by, status, expires_at
        ) VALUES (
            v_agency_id,
            v_clean_email,
            p_role,
            v_caller_id,
            'pending',
            pg_catalog.now() + INTERVAL '7 days'
        )
        ON CONFLICT (agency_id, pg_catalog.lower(pg_catalog.btrim(email))) WHERE status = 'pending'
        DO UPDATE SET
            role = EXCLUDED.role,
            expires_at = pg_catalog.now() + INTERVAL '7 days',
            invited_by = EXCLUDED.invited_by;

        RETURN pg_catalog.jsonb_build_object(
            'success', TRUE, 
            'status', 'pending_invitation_created', 
            'email', v_clean_email,
            'role', p_role::text,
            'message', 'Invitation registered. Member will be linked once email is confirmed.'
        );
    END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.invite_agency_member(TEXT, TEXT, public.user_role, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.invite_agency_member(TEXT, TEXT, public.user_role, TEXT) TO authenticated;


-- ── 5. Claim Pending Invitation Function (Zero-Argument Signature) ──
CREATE OR REPLACE FUNCTION public.claim_pending_invitation()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_user_id UUID;
    v_user_email TEXT;
    v_email_confirmed_at TIMESTAMPTZ;
    v_confirmed_at TIMESTAMPTZ;
    v_invitation_id UUID;
    v_agency_id UUID;
    v_invited_role public.user_role;
    v_member_id UUID;
    v_constraint_name TEXT;
BEGIN
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required to claim an invitation';
    END IF;

    -- Extract user email and email confirmation state from auth.users
    SELECT email, email_confirmed_at, confirmed_at
    INTO v_user_email, v_email_confirmed_at, v_confirmed_at
    FROM auth.users
    WHERE id = v_user_id;

    IF v_user_email IS NULL THEN
        RAISE EXCEPTION 'User email not found in authentication record';
    END IF;

    -- Consistently normalize email
    v_user_email := pg_catalog.lower(pg_catalog.btrim(v_user_email));

    -- Requirement: Pending invitations are linked ONLY after the invited email is verified
    IF v_email_confirmed_at IS NULL AND v_confirmed_at IS NULL THEN
        RAISE EXCEPTION 'Email verification required before claiming an agency workspace invitation';
    END IF;

    -- Prevent multiple active agency memberships (procedural check)
    IF EXISTS (SELECT 1 FROM public.agency_members WHERE user_id = v_user_id AND is_active = TRUE) THEN
        RETURN pg_catalog.jsonb_build_object(
            'success', FALSE,
            'code', 'ALREADY_ACTIVE_MEMBER',
            'message', 'User is already an active member of an agency workspace'
        );
    END IF;

    -- Locate active pending invitation with row lock to serialize concurrent attempts
    SELECT id, agency_id, role INTO v_invitation_id, v_agency_id, v_invited_role
    FROM public.agency_invitations
    WHERE pg_catalog.lower(pg_catalog.btrim(email)) = v_user_email
      AND status = 'pending'
      AND expires_at > pg_catalog.now()
    ORDER BY created_at DESC
    LIMIT 1
    FOR UPDATE;

    IF v_invitation_id IS NULL THEN
        RETURN pg_catalog.jsonb_build_object(
            'success', FALSE,
            'code', 'NO_PENDING_INVITATION',
            'message', 'No active pending invitation found for this verified email address'
        );
    END IF;

    -- Upsert profile if missing
    INSERT INTO public.profiles (id, full_name)
    VALUES (
        v_user_id,
        COALESCE(
            (SELECT raw_user_meta_data->>'full_name' FROM auth.users WHERE id = v_user_id),
            pg_catalog.split_part(v_user_email, '@', 1)
        )
    )
    ON CONFLICT (id) DO NOTHING;

    -- Assign member to agency with administrator-specified role
    -- Protected against concurrent claims by unique partial index
    BEGIN
        INSERT INTO public.agency_members (agency_id, user_id, role, is_active)
        VALUES (v_agency_id, v_user_id, v_invited_role, TRUE)
        RETURNING id INTO v_member_id;
    EXCEPTION
        WHEN unique_violation THEN
            GET STACKED DIAGNOSTICS v_constraint_name = CONSTRAINT_NAME;
            IF v_constraint_name IN ('idx_agency_members_single_active_workspace', 'agency_members_agency_id_user_id_key') THEN
                RETURN pg_catalog.jsonb_build_object(
                    'success', FALSE,
                    'code', 'ALREADY_ACTIVE_MEMBER',
                    'message', 'User is already an active member of an agency workspace'
                );
            ELSE
                RAISE;
            END IF;
    END;

    -- Mark current invitation as accepted
    UPDATE public.agency_invitations
    SET status = 'accepted', accepted_at = pg_catalog.now()
    WHERE id = v_invitation_id;

    -- Invalidate any other pending invitations for this email to prevent multi-tenant confusion
    UPDATE public.agency_invitations
    SET status = 'expired'
    WHERE pg_catalog.lower(pg_catalog.btrim(email)) = v_user_email
      AND status = 'pending'
      AND id != v_invitation_id;

    RETURN pg_catalog.jsonb_build_object(
        'success', TRUE,
        'agency_id', v_agency_id,
        'role', v_invited_role::text,
        'member_id', v_member_id,
        'status', 'accepted'
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.claim_pending_invitation() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_pending_invitation() TO authenticated;


-- ── 6. Revoke Invitation Function (Admins Only) ──
CREATE OR REPLACE FUNCTION public.revoke_agency_invitation(p_invitation_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_caller_id UUID;
    v_agency_id UUID;
    v_caller_role public.user_role;
    v_invitation_agency_id UUID;
BEGIN
    v_caller_id := auth.uid();
    
    IF v_caller_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    -- Verify caller is an active admin
    SELECT agency_id, role INTO v_agency_id, v_caller_role
    FROM public.agency_members
    WHERE user_id = v_caller_id AND is_active = TRUE
    LIMIT 1;

    IF v_caller_role IS DISTINCT FROM 'admin'::public.user_role THEN
        RAISE EXCEPTION 'Only agency administrators can revoke team invitations';
    END IF;

    -- Verify invitation belongs to caller's agency
    SELECT agency_id INTO v_invitation_agency_id
    FROM public.agency_invitations
    WHERE id = p_invitation_id;

    IF v_invitation_agency_id IS DISTINCT FROM v_agency_id THEN
        RAISE EXCEPTION 'Invitation not found or belongs to a different agency';
    END IF;

    UPDATE public.agency_invitations
    SET status = 'revoked'
    WHERE id = p_invitation_id;

    RETURN pg_catalog.jsonb_build_object('success', TRUE, 'status', 'revoked');
END;
$$;

REVOKE EXECUTE ON FUNCTION public.revoke_agency_invitation(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.revoke_agency_invitation(UUID) TO authenticated;
