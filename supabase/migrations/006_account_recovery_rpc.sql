-- EstateFlow: Centralized Real Estate Agency Management CRM
-- Migration 006: Hardened Account Recovery & Rate-Limiting Schema / RPCs
--
-- Security Design:
-- 1. Account lookup RPC is strictly locked down to service_role (zero anon/authenticated direct access).
-- 2. Persistent PostgreSQL rate-limiting table tracks hashed client IPs and normalized target phones across cold starts.
-- 3. Strict validation & normalization of full name and E.164 phone numbers at both DB and Edge Function layers.
-- 4. Minimal data exposure: returns ONLY a masked email hint on match, never agency_name or email verification status.
-- 5. Generic response on unsuccessful lookups (anti-enumeration).
-- 6. SECURITY DEFINER functions pinned with SET search_path = '' and fully qualified references.

-- ── 1. Persistent Rate-Limiting Table (Locked to service_role) ──
CREATE TABLE IF NOT EXISTS public.account_recovery_rate_limits (
    bucket_key TEXT PRIMARY KEY,
    attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
    window_started_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now(),
    blocked_until TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now()
);

CREATE INDEX IF NOT EXISTS idx_account_recovery_rate_limits_updated_at
    ON public.account_recovery_rate_limits(updated_at);

ALTER TABLE public.account_recovery_rate_limits ENABLE ROW LEVEL SECURITY;

-- Zero client access: no RLS policies for anon/authenticated and explicit privilege revocation
REVOKE ALL ON TABLE public.account_recovery_rate_limits FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.account_recovery_rate_limits TO service_role;


-- ── 2. Strict Name Normalization & Validation Helper ──
CREATE OR REPLACE FUNCTION public.normalize_recovery_name(p_full_name TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_collapsed TEXT;
    v_alpha_count INTEGER;
BEGIN
    IF p_full_name IS NULL THEN
        RETURN NULL;
    END IF;

    -- Reject control characters
    IF p_full_name ~ '[[:cntrl:]]' THEN
        RETURN NULL;
    END IF;

    -- Normalize curly apostrophes, collapse internal whitespace, and trim
    v_collapsed := pg_catalog.replace(p_full_name, chr(8217), '''');
    v_collapsed := pg_catalog.btrim(
        pg_catalog.regexp_replace(v_collapsed, '[[:space:]]+', ' ', 'g')
    );

    IF pg_catalog.char_length(v_collapsed) < 2 OR pg_catalog.char_length(v_collapsed) > 120 THEN
        RETURN NULL;
    END IF;

    -- Strict character whitelist: letters, spaces, dots, apostrophes, hyphens
    IF v_collapsed !~ '^[[:alpha:][:space:].''-]+$' THEN
        RETURN NULL;
    END IF;

    -- Require at least 2 alphabetic letters (reject punctuation-only strings like "..." or "--")
    v_alpha_count := pg_catalog.char_length(
        pg_catalog.regexp_replace(v_collapsed, '[^[:alpha:]]', '', 'g')
    );

    IF v_alpha_count < 2 THEN
        RETURN NULL;
    END IF;

    RETURN pg_catalog.lower(v_collapsed);
END;
$$;

REVOKE ALL ON FUNCTION public.normalize_recovery_name(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.normalize_recovery_name(TEXT) TO service_role;


-- ── 3. Strict E.164 Phone Normalization & Validation Helper ──
CREATE OR REPLACE FUNCTION public.normalize_recovery_phone(p_phone TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_trimmed TEXT;
    v_digits TEXT;
    v_last_eight TEXT;
BEGIN
    IF p_phone IS NULL THEN
        RETURN NULL;
    END IF;

    IF p_phone ~ '[[:cntrl:]]' THEN
        RETURN NULL;
    END IF;

    v_trimmed := pg_catalog.btrim(p_phone);

    IF pg_catalog.char_length(v_trimmed) < 11 OR pg_catalog.char_length(v_trimmed) > 25 THEN
        RETURN NULL;
    END IF;

    -- Require explicit international E.164 format starting with '+' and valid phone formatting characters
    IF v_trimmed !~ '^\+[0-9][0-9()[:space:].-]+$' THEN
        RETURN NULL;
    END IF;

    v_digits := pg_catalog.regexp_replace(v_trimmed, '[^0-9]', '', 'g');

    -- E.164 numbers contain 10..15 digits and cannot begin with '0'
    IF pg_catalog.char_length(v_digits) < 10
       OR pg_catalog.char_length(v_digits) > 15
       OR pg_catalog.substr(v_digits, 1, 1) = '0' THEN
        RETURN NULL;
    END IF;

    -- Reject placeholder/dummy numbers where the trailing 8 subscriber digits are identical
    v_last_eight := pg_catalog.right(v_digits, 8);
    IF pg_catalog.char_length(pg_catalog.btrim(v_last_eight, pg_catalog.substr(v_last_eight, 1, 1))) = 0 THEN
        RETURN NULL;
    END IF;

    RETURN '+' || v_digits;
END;
$$;

REVOKE ALL ON FUNCTION public.normalize_recovery_phone(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.normalize_recovery_phone(TEXT) TO service_role;


-- Supporting index on pure pg_catalog expression (avoids custom function ACL side effects on user profile writes)
CREATE INDEX IF NOT EXISTS idx_profiles_recovery_phone_digits
    ON public.profiles (
        pg_catalog.regexp_replace(phone, '[^0-9]', '', 'g')
    )
    WHERE phone IS NOT NULL;


-- ── 4. Atomic Server-Side Rate-Limiting RPC (service_role only) ──
CREATE OR REPLACE FUNCTION public.check_and_increment_recovery_rate_limit(
    p_ip_hash TEXT,
    p_target_hash TEXT DEFAULT NULL,
    p_ip_max_attempts INTEGER DEFAULT 8,
    p_target_max_attempts INTEGER DEFAULT 5,
    p_window_seconds INTEGER DEFAULT 900,
    p_block_seconds INTEGER DEFAULT 900
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_now TIMESTAMPTZ := pg_catalog.clock_timestamp();
    v_ip_key TEXT;
    v_target_key TEXT;
    v_ip_count INTEGER;
    v_ip_blocked_until TIMESTAMPTZ;
    v_target_count INTEGER;
    v_target_blocked_until TIMESTAMPTZ;
    v_retry_after INTEGER;
BEGIN
    IF p_ip_hash IS NULL OR p_ip_hash !~ '^[0-9a-f]{64}$' THEN
        RAISE EXCEPTION 'Invalid IP rate-limit bucket hash';
    END IF;

    IF p_target_hash IS NOT NULL AND p_target_hash !~ '^[0-9a-f]{64}$' THEN
        RAISE EXCEPTION 'Invalid target rate-limit bucket hash';
    END IF;

    IF p_ip_max_attempts IS NULL OR p_ip_max_attempts < 1 OR p_ip_max_attempts > 100 THEN
        RAISE EXCEPTION 'Invalid IP max attempts bound';
    END IF;

    IF p_target_max_attempts IS NULL OR p_target_max_attempts < 1 OR p_target_max_attempts > 50 THEN
        RAISE EXCEPTION 'Invalid target max attempts bound';
    END IF;

    IF p_window_seconds IS NULL OR p_window_seconds < 60 OR p_window_seconds > 86400 THEN
        RAISE EXCEPTION 'Invalid rate-limit window bound';
    END IF;

    IF p_block_seconds IS NULL OR p_block_seconds < 60 OR p_block_seconds > 86400 THEN
        RAISE EXCEPTION 'Invalid rate-limit block duration bound';
    END IF;

    -- Opportunistic bounded purge of expired buckets (>24h idle)
    IF pg_catalog.random() < 0.05 THEN
        DELETE FROM public.account_recovery_rate_limits
        WHERE bucket_key IN (
            SELECT bucket_key
            FROM public.account_recovery_rate_limits
            WHERE updated_at < v_now - INTERVAL '24 hours'
              AND (blocked_until IS NULL OR blocked_until <= v_now)
            LIMIT 50
        );
    END IF;

    -- Check IP bucket FIRST so an already-blocked attacker IP cannot bump an innocent user's target bucket
    v_ip_key := 'ip:' || p_ip_hash;

    INSERT INTO public.account_recovery_rate_limits (
        bucket_key, attempt_count, window_started_at, blocked_until, updated_at
    ) VALUES (
        v_ip_key, 1, v_now, NULL, v_now
    )
    ON CONFLICT (bucket_key) DO UPDATE SET
        attempt_count = CASE
            WHEN public.account_recovery_rate_limits.blocked_until IS NOT NULL
                 AND public.account_recovery_rate_limits.blocked_until > v_now
                THEN public.account_recovery_rate_limits.attempt_count
            WHEN (public.account_recovery_rate_limits.blocked_until IS NOT NULL
                  AND public.account_recovery_rate_limits.blocked_until <= v_now)
                 OR public.account_recovery_rate_limits.window_started_at + pg_catalog.make_interval(secs => p_window_seconds) <= v_now
                THEN 1
            ELSE public.account_recovery_rate_limits.attempt_count + 1
        END,
        window_started_at = CASE
            WHEN public.account_recovery_rate_limits.blocked_until IS NOT NULL
                 AND public.account_recovery_rate_limits.blocked_until > v_now
                THEN public.account_recovery_rate_limits.window_started_at
            WHEN (public.account_recovery_rate_limits.blocked_until IS NOT NULL
                  AND public.account_recovery_rate_limits.blocked_until <= v_now)
                 OR public.account_recovery_rate_limits.window_started_at + pg_catalog.make_interval(secs => p_window_seconds) <= v_now
                THEN v_now
            ELSE public.account_recovery_rate_limits.window_started_at
        END,
        blocked_until = CASE
            WHEN public.account_recovery_rate_limits.blocked_until IS NOT NULL
                 AND public.account_recovery_rate_limits.blocked_until > v_now
                THEN public.account_recovery_rate_limits.blocked_until
            WHEN (public.account_recovery_rate_limits.blocked_until IS NOT NULL
                  AND public.account_recovery_rate_limits.blocked_until <= v_now)
                 OR public.account_recovery_rate_limits.window_started_at + pg_catalog.make_interval(secs => p_window_seconds) <= v_now
                THEN NULL
            WHEN public.account_recovery_rate_limits.attempt_count + 1 > p_ip_max_attempts
                THEN v_now + pg_catalog.make_interval(secs => p_block_seconds)
            ELSE NULL
        END,
        updated_at = v_now
    RETURNING attempt_count, blocked_until
    INTO v_ip_count, v_ip_blocked_until;

    IF v_ip_blocked_until IS NOT NULL AND v_ip_blocked_until > v_now THEN
        v_retry_after := GREATEST(1, pg_catalog.ceil(EXTRACT(EPOCH FROM (v_ip_blocked_until - v_now)))::INTEGER);
        RETURN pg_catalog.jsonb_build_object(
            'allowed', FALSE,
            'retry_after_seconds', v_retry_after
        );
    END IF;

    -- Check target normalized-phone bucket if provided (blocks distributed brute-force across proxies)
    IF p_target_hash IS NOT NULL THEN
        v_target_key := 'target:' || p_target_hash;

        INSERT INTO public.account_recovery_rate_limits (
            bucket_key, attempt_count, window_started_at, blocked_until, updated_at
        ) VALUES (
            v_target_key, 1, v_now, NULL, v_now
        )
        ON CONFLICT (bucket_key) DO UPDATE SET
            attempt_count = CASE
                WHEN public.account_recovery_rate_limits.blocked_until IS NOT NULL
                     AND public.account_recovery_rate_limits.blocked_until > v_now
                    THEN public.account_recovery_rate_limits.attempt_count
                WHEN (public.account_recovery_rate_limits.blocked_until IS NOT NULL
                      AND public.account_recovery_rate_limits.blocked_until <= v_now)
                     OR public.account_recovery_rate_limits.window_started_at + pg_catalog.make_interval(secs => p_window_seconds) <= v_now
                    THEN 1
                ELSE public.account_recovery_rate_limits.attempt_count + 1
            END,
            window_started_at = CASE
                WHEN public.account_recovery_rate_limits.blocked_until IS NOT NULL
                     AND public.account_recovery_rate_limits.blocked_until > v_now
                    THEN public.account_recovery_rate_limits.window_started_at
                WHEN (public.account_recovery_rate_limits.blocked_until IS NOT NULL
                      AND public.account_recovery_rate_limits.blocked_until <= v_now)
                     OR public.account_recovery_rate_limits.window_started_at + pg_catalog.make_interval(secs => p_window_seconds) <= v_now
                    THEN v_now
                ELSE public.account_recovery_rate_limits.window_started_at
            END,
            blocked_until = CASE
                WHEN public.account_recovery_rate_limits.blocked_until IS NOT NULL
                     AND public.account_recovery_rate_limits.blocked_until > v_now
                    THEN public.account_recovery_rate_limits.blocked_until
                WHEN (public.account_recovery_rate_limits.blocked_until IS NOT NULL
                      AND public.account_recovery_rate_limits.blocked_until <= v_now)
                     OR public.account_recovery_rate_limits.window_started_at + pg_catalog.make_interval(secs => p_window_seconds) <= v_now
                    THEN NULL
                WHEN public.account_recovery_rate_limits.attempt_count + 1 > p_target_max_attempts
                    THEN v_now + pg_catalog.make_interval(secs => p_block_seconds)
                ELSE NULL
            END,
            updated_at = v_now
        RETURNING attempt_count, blocked_until
        INTO v_target_count, v_target_blocked_until;

        IF v_target_blocked_until IS NOT NULL AND v_target_blocked_until > v_now THEN
            v_retry_after := GREATEST(1, pg_catalog.ceil(EXTRACT(EPOCH FROM (v_target_blocked_until - v_now)))::INTEGER);
            RETURN pg_catalog.jsonb_build_object(
                'allowed', FALSE,
                'retry_after_seconds', v_retry_after
            );
        END IF;
    END IF;

    RETURN pg_catalog.jsonb_build_object(
        'allowed', TRUE,
        'retry_after_seconds', 0
    );
END;
$$;

REVOKE ALL ON FUNCTION public.check_and_increment_recovery_rate_limit(TEXT, TEXT, INTEGER, INTEGER, INTEGER, INTEGER)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_and_increment_recovery_rate_limit(TEXT, TEXT, INTEGER, INTEGER, INTEGER, INTEGER)
    TO service_role;


-- ── 5. Hardened Masked Email Lookup RPC (Strictly service_role Only) ──
-- Note: Returns ONLY { found, masked_email } or generic { found: false, message }.
-- Never exposes agency_name, email confirmation state, or raw email addresses.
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
    v_normalized_phone TEXT;
    v_matched_email TEXT;
    v_at_pos INTEGER;
    v_local_part TEXT;
    v_domain_part TEXT;
    v_masked_local TEXT;
    v_masked_email TEXT;
    v_generic_miss CONSTANT JSONB := pg_catalog.jsonb_build_object(
        'found', FALSE,
        'message', 'Unable to verify an account with the details provided. Please check your full name and mobile number.'
    );
BEGIN
    v_clean_name := public.normalize_recovery_name(p_full_name);
    v_normalized_phone := public.normalize_recovery_phone(p_phone);

    IF v_clean_name IS NULL OR v_normalized_phone IS NULL THEN
        RAISE EXCEPTION 'Invalid account recovery input: valid full name and international E.164 phone number are required';
    END IF;

    SELECT u.email
    INTO v_matched_email
    FROM public.profiles p
    INNER JOIN auth.users u ON u.id = p.id
    WHERE p.phone IS NOT NULL
      AND pg_catalog.regexp_replace(p.phone, '[^0-9]', '', 'g') = pg_catalog.substr(v_normalized_phone, 2)
      AND public.normalize_recovery_phone(p.phone) = v_normalized_phone
      AND public.normalize_recovery_name(p.full_name) = v_clean_name
      AND u.email IS NOT NULL
      AND u.deleted_at IS NULL
    ORDER BY u.created_at DESC
    LIMIT 1;

    IF v_matched_email IS NULL THEN
        RETURN v_generic_miss;
    END IF;

    v_at_pos := pg_catalog.strpos(v_matched_email, '@');
    IF v_at_pos <= 1 THEN
        RETURN v_generic_miss;
    END IF;

    v_local_part := pg_catalog.split_part(v_matched_email, '@', 1);
    v_domain_part := pg_catalog.split_part(v_matched_email, '@', 2);

    IF pg_catalog.char_length(v_local_part) = 0 OR pg_catalog.char_length(v_domain_part) = 0 THEN
        RETURN v_generic_miss;
    END IF;

    -- Always mask local part thoroughly without leaking raw email
    IF pg_catalog.char_length(v_local_part) <= 1 THEN
        v_masked_local := '*';
    ELSIF pg_catalog.char_length(v_local_part) <= 4 THEN
        v_masked_local := pg_catalog.substr(v_local_part, 1, 1) || '***';
    ELSE
        v_masked_local := pg_catalog.substr(v_local_part, 1, 2)
            || '***'
            || pg_catalog.right(v_local_part, 2);
    END IF;

    v_masked_email := v_masked_local || '@' || v_domain_part;

    RETURN pg_catalog.jsonb_build_object(
        'found', TRUE,
        'masked_email', v_masked_email
    );
END;
$$;

REVOKE ALL ON FUNCTION public.find_account_email_hint(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.find_account_email_hint(TEXT, TEXT) TO service_role;
