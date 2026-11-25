-- EstateFlow: Centralized Real Estate Agency Management CRM
-- Migration 006: Privacy-Preserving Real-Time Account Lookup RPC (Amazon-Style Recovery)
--
-- Security Design:
-- 1. SECURITY DEFINER with immutable search_path = '' and fully qualified pg_catalog/public/auth refs.
-- 2. Anti-enumeration: requires BOTH registered full name (case-insensitive) AND 10-digit phone match.
-- 3. Privacy: returns ONLY a masked email hint (never raw unmasked email to unauthenticated callers).
-- 4. Execution strictly granted to anon and authenticated roles; revoked from PUBLIC.

CREATE OR REPLACE FUNCTION public.find_account_email_hint(
    p_full_name TEXT,
    p_phone TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_clean_name TEXT;
    v_phone_digits TEXT;
    v_matched_email TEXT;
    v_email_confirmed_at TIMESTAMPTZ;
    v_confirmed_at TIMESTAMPTZ;
    v_agency_name TEXT;
    v_local_part TEXT;
    v_domain_part TEXT;
    v_masked_local TEXT;
    v_masked_email TEXT;
BEGIN
    v_clean_name := pg_catalog.lower(pg_catalog.btrim(COALESCE(p_full_name, '')));
    v_phone_digits := pg_catalog.right(
        pg_catalog.regexp_replace(COALESCE(p_phone, ''), '[^0-9]', '', 'g'),
        10
    );

    IF pg_catalog.length(v_clean_name) < 2 THEN
        RAISE EXCEPTION 'Please enter your full registered name (at least 2 characters)';
    END IF;

    IF pg_catalog.length(v_phone_digits) < 10 THEN
        RAISE EXCEPTION 'Please enter a valid 10-digit registered mobile number';
    END IF;

    SELECT
        u.email,
        u.email_confirmed_at,
        u.confirmed_at,
        a.name
    INTO
        v_matched_email,
        v_email_confirmed_at,
        v_confirmed_at,
        v_agency_name
    FROM public.profiles p
    INNER JOIN auth.users u ON u.id = p.id
    LEFT JOIN public.agency_members am ON am.user_id = p.id AND am.is_active = TRUE
    LEFT JOIN public.agencies a ON a.id = am.agency_id
    WHERE pg_catalog.lower(pg_catalog.btrim(p.full_name)) = v_clean_name
      AND pg_catalog.right(
            pg_catalog.regexp_replace(COALESCE(p.phone, ''), '[^0-9]', '', 'g'),
            10
          ) = v_phone_digits
    ORDER BY u.created_at DESC
    LIMIT 1;

    IF v_matched_email IS NULL THEN
        RETURN pg_catalog.jsonb_build_object(
            'found', FALSE,
            'message', 'No account matched that name and mobile number.'
        );
    END IF;

    -- Mask email local part while preserving domain so the owner recognizes their mailbox
    v_local_part := pg_catalog.split_part(v_matched_email, '@', 1);
    v_domain_part := pg_catalog.split_part(v_matched_email, '@', 2);

    IF pg_catalog.length(v_local_part) <= 4 THEN
        v_masked_local := pg_catalog.substr(v_local_part, 1, 1) || '***';
    ELSE
        v_masked_local := pg_catalog.substr(v_local_part, 1, 2)
            || '***'
            || pg_catalog.right(v_local_part, 2);
    END IF;

    v_masked_email := v_masked_local || '@' || v_domain_part;

    RETURN pg_catalog.jsonb_build_object(
        'found', TRUE,
        'masked_email', v_masked_email,
        'agency_name', COALESCE(v_agency_name, 'Pending Workspace'),
        'email_confirmed', (v_email_confirmed_at IS NOT NULL OR v_confirmed_at IS NOT NULL)
    );
END;
$$;

REVOKE ALL ON FUNCTION public.find_account_email_hint(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.find_account_email_hint(TEXT, TEXT) TO anon, authenticated;
