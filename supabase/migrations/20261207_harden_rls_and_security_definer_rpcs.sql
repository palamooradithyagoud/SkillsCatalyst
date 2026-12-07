-- ============================================================================
-- Migration: 20261207_harden_rls_and_security_definer_rpcs.sql
-- Purpose:   Remediate P0-02 and P0-03 Supabase RLS, answer-key, and
--            unrevoked SECURITY DEFINER RPC exposures safely on Free/Pro tiers.
--
-- Covered fixes:
--   1. P0-02 (coupons): Revoke public/anon/student SELECT browsing of active
--      promo codes while preserving owner/admin and service_role access.
--   2. P0-02 (certificates): Drop broad public enumeration policy
--      ("Public verification of issued certificates"), preserve owner read of
--      own certificates, and harden verify_certificate_public(TEXT) as
--      service_role-only single-verification_id lookup.
--   3. P0-03 (quiz_options & aptitude_questions): Block direct anon and student
--      SELECT access so answer keys (is_correct, correct_index, answer_text,
--      solution_text) cannot be queried directly via PostgREST.
--   4. P0-03 (SECURITY DEFINER RPCs): Pin search_path and revoke PUBLIC, anon,
--      and authenticated EXECUTE on record_daily_login(UUID),
--      recalculate_user_level(UUID), and sync_past_due_tasks().
--   5. P0-02 (tech_news, scholarships, events): Remove direct PostgREST bulk
--      SELECT access for anon/authenticated callers so reads route strictly
--      through backend FastAPI endpoints (service_role + caching/metering).
-- ============================================================================

-- ── 1. Lock public.coupons (P0-02) ───────────────────────────────────────────
DO $migration$
BEGIN
    IF to_regclass('public.coupons') IS NOT NULL THEN
        EXECUTE 'ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY';
        EXECUTE 'DROP POLICY IF EXISTS "Students can view active coupons" ON public.coupons';
        EXECUTE 'REVOKE ALL ON TABLE public.coupons FROM PUBLIC, anon';
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON TABLE public.coupons FROM authenticated';
        EXECUTE 'GRANT SELECT ON TABLE public.coupons TO authenticated';

        -- Ensure Owners and Admins policy remains intact if authenticated admins inspect rows,
        -- while non-admin students see zero rows via RLS.
        EXECUTE 'DROP POLICY IF EXISTS "Owners and Admins can manage coupons" ON public.coupons';
        EXECUTE $sql$
            CREATE POLICY "Owners and Admins can manage coupons"
                ON public.coupons
                FOR ALL
                TO authenticated
                USING (
                    EXISTS (
                        SELECT 1 FROM public.profiles
                        WHERE profiles.id = auth.uid()
                        AND profiles.role IN ('owner', 'admin')
                    )
                    OR (auth.jwt() -> 'app_metadata' ->> 'role') IN ('owner', 'admin')
                )
                WITH CHECK (
                    EXISTS (
                        SELECT 1 FROM public.profiles
                        WHERE profiles.id = auth.uid()
                        AND profiles.role IN ('owner', 'admin')
                    )
                    OR (auth.jwt() -> 'app_metadata' ->> 'role') IN ('owner', 'admin')
                )
        $sql$;

        EXECUTE 'DROP POLICY IF EXISTS "Service role full access on coupons" ON public.coupons';
        EXECUTE $sql$
            CREATE POLICY "Service role full access on coupons"
                ON public.coupons
                FOR ALL
                TO service_role
                USING (true)
                WITH CHECK (true)
        $sql$;
        EXECUTE 'GRANT ALL ON TABLE public.coupons TO service_role';
    END IF;
END;
$migration$;

-- ── 2. Lock public.certificates & Harden verify_certificate_public (P0-02) ──
DO $migration$
BEGIN
    IF to_regclass('public.certificates') IS NOT NULL THEN
        EXECUTE 'ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY';
        EXECUTE 'DROP POLICY IF EXISTS "Public verification of issued certificates" ON public.certificates';
        EXECUTE 'REVOKE ALL ON TABLE public.certificates FROM PUBLIC, anon';
        EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON TABLE public.certificates FROM authenticated';
        EXECUTE 'GRANT SELECT ON TABLE public.certificates TO authenticated';

        -- Ensure students can still view only their own issued certificates
        EXECUTE 'DROP POLICY IF EXISTS "Users view own certificates" ON public.certificates';
        EXECUTE 'DROP POLICY IF EXISTS "Users can read own certificates" ON public.certificates';
        EXECUTE $sql$
            CREATE POLICY "Users can read own certificates"
                ON public.certificates
                FOR SELECT
                TO authenticated
                USING (auth.uid() = user_id)
        $sql$;

        EXECUTE 'DROP POLICY IF EXISTS "Service role full certificates" ON public.certificates';
        EXECUTE 'DROP POLICY IF EXISTS "Service role full access on certificates" ON public.certificates';
        EXECUTE $sql$
            CREATE POLICY "Service role full access on certificates"
                ON public.certificates
                FOR ALL
                TO service_role
                USING (true)
                WITH CHECK (true)
        $sql$;
        EXECUTE 'GRANT ALL ON TABLE public.certificates TO service_role';

        -- Single-ID verification RPC executed strictly by FastAPI backend (service_role)
        EXECUTE $sql$
            CREATE OR REPLACE FUNCTION public.verify_certificate_public(p_verification_id TEXT)
            RETURNS TABLE (
                is_valid BOOLEAN,
                certificate_number TEXT,
                verification_id TEXT,
                student_name TEXT,
                college_name TEXT,
                course_title TEXT,
                score INTEGER,
                issued_at TIMESTAMPTZ,
                status TEXT,
                certificate_background TEXT,
                design_theme TEXT
            )
            LANGUAGE plpgsql
            SECURITY DEFINER
            SET search_path = public, pg_temp
            AS $fn$
            DECLARE
                v_clean_id TEXT := btrim(COALESCE(p_verification_id, ''));
            BEGIN
                IF v_clean_id = '' THEN
                    RETURN;
                END IF;

                RETURN QUERY
                SELECT
                    (c.status = 'issued') AS is_valid,
                    c.certificate_number,
                    c.verification_id,
                    c.student_name_snapshot AS student_name,
                    c.college_name_snapshot AS college_name,
                    c.course_title_snapshot AS course_title,
                    c.score_snapshot AS score,
                    c.issued_at,
                    c.status,
                    c.certificate_background_snapshot AS certificate_background,
                    c.design_theme_snapshot AS design_theme
                FROM public.certificates c
                WHERE c.verification_id = v_clean_id
                LIMIT 1;
            END;
            $fn$;
        $sql$;

        EXECUTE 'REVOKE ALL ON FUNCTION public.verify_certificate_public(TEXT) FROM PUBLIC, anon, authenticated';
        EXECUTE 'GRANT EXECUTE ON FUNCTION public.verify_certificate_public(TEXT) TO service_role';
    END IF;
END;
$migration$;

-- ── 3. Hide Aptitude & Quiz Answer Keys (P0-03) ───────────────────────────────
DO $migration$
BEGIN
    IF to_regclass('public.aptitude_questions') IS NOT NULL THEN
        EXECUTE 'ALTER TABLE public.aptitude_questions ENABLE ROW LEVEL SECURITY';
        EXECUTE 'DROP POLICY IF EXISTS "Public read aptitude questions" ON public.aptitude_questions';
        EXECUTE 'REVOKE ALL ON TABLE public.aptitude_questions FROM PUBLIC, anon, authenticated';

        EXECUTE 'DROP POLICY IF EXISTS "Service role aptitude_questions" ON public.aptitude_questions';
        EXECUTE $sql$
            CREATE POLICY "Service role aptitude_questions"
                ON public.aptitude_questions
                FOR ALL
                TO service_role
                USING (true)
                WITH CHECK (true)
        $sql$;
        EXECUTE 'GRANT ALL ON TABLE public.aptitude_questions TO service_role';
    END IF;

    IF to_regclass('public.quiz_options') IS NOT NULL THEN
        EXECUTE 'ALTER TABLE public.quiz_options ENABLE ROW LEVEL SECURITY';
        EXECUTE 'DROP POLICY IF EXISTS "Public can view published quiz options" ON public.quiz_options';
        EXECUTE 'DROP POLICY IF EXISTS "Public view quiz options" ON public.quiz_options';
        EXECUTE 'DROP POLICY IF EXISTS "Admins can manage quiz options" ON public.quiz_options';
        EXECUTE 'REVOKE ALL ON TABLE public.quiz_options FROM PUBLIC, anon, authenticated';

        EXECUTE 'DROP POLICY IF EXISTS "Service role full access on quiz_options" ON public.quiz_options';
        EXECUTE 'DROP POLICY IF EXISTS "Service role full access on quiz options" ON public.quiz_options';
        EXECUTE $sql$
            CREATE POLICY "Service role full access on quiz options"
                ON public.quiz_options
                FOR ALL
                TO service_role
                USING (true)
                WITH CHECK (true)
        $sql$;
        EXECUTE 'GRANT ALL ON TABLE public.quiz_options TO service_role';
    END IF;
END;
$migration$;

-- ── 4. Revoke Unbounded SECURITY DEFINER RPCs (P0-03) ───────────────────────
DO $migration$
BEGIN
    IF to_regprocedure('public.record_daily_login(uuid)') IS NOT NULL THEN
        EXECUTE 'ALTER FUNCTION public.record_daily_login(UUID) SET search_path = public, pg_temp';
        EXECUTE 'REVOKE ALL ON FUNCTION public.record_daily_login(UUID) FROM PUBLIC, anon, authenticated';
        EXECUTE 'GRANT EXECUTE ON FUNCTION public.record_daily_login(UUID) TO service_role';
    END IF;

    IF to_regprocedure('public.recalculate_user_level(uuid)') IS NOT NULL THEN
        EXECUTE 'ALTER FUNCTION public.recalculate_user_level(UUID) SET search_path = public, pg_temp';
        EXECUTE 'REVOKE ALL ON FUNCTION public.recalculate_user_level(UUID) FROM PUBLIC, anon, authenticated';
        EXECUTE 'GRANT EXECUTE ON FUNCTION public.recalculate_user_level(UUID) TO service_role';
    END IF;

    IF to_regprocedure('public.sync_past_due_tasks()') IS NOT NULL THEN
        EXECUTE 'ALTER FUNCTION public.sync_past_due_tasks() SET search_path = public, pg_temp';
        EXECUTE 'REVOKE ALL ON FUNCTION public.sync_past_due_tasks() FROM PUBLIC, anon, authenticated';
        EXECUTE 'GRANT EXECUTE ON FUNCTION public.sync_past_due_tasks() TO service_role';
    END IF;
END;
$migration$;

-- ── 5. Lock Discovery Catalogs Against Direct Bulk PostgREST Dumps (P0-02) ──
DO $migration$
BEGIN
    IF to_regclass('public.tech_news') IS NOT NULL THEN
        EXECUTE 'ALTER TABLE public.tech_news ENABLE ROW LEVEL SECURITY';
        EXECUTE 'DROP POLICY IF EXISTS "Public can view published active tech news" ON public.tech_news';
        EXECUTE 'DROP POLICY IF EXISTS "Public read published tech news" ON public.tech_news';
        EXECUTE 'DROP POLICY IF EXISTS "Owners can manage tech news" ON public.tech_news';
        EXECUTE 'REVOKE ALL ON TABLE public.tech_news FROM PUBLIC, anon, authenticated';

        EXECUTE 'DROP POLICY IF EXISTS "Service role full tech_news" ON public.tech_news';
        EXECUTE 'DROP POLICY IF EXISTS "Service role full access on tech_news" ON public.tech_news';
        EXECUTE $sql$
            CREATE POLICY "Service role full access on tech_news"
                ON public.tech_news
                FOR ALL
                TO service_role
                USING (true)
                WITH CHECK (true)
        $sql$;
        EXECUTE 'GRANT ALL ON TABLE public.tech_news TO service_role';
    END IF;

    IF to_regclass('public.scholarships') IS NOT NULL THEN
        EXECUTE 'ALTER TABLE public.scholarships ENABLE ROW LEVEL SECURITY';
        EXECUTE 'DROP POLICY IF EXISTS "Public read published visible scholarships" ON public.scholarships';
        EXECUTE 'DROP POLICY IF EXISTS "Public read published scholarships" ON public.scholarships';
        EXECUTE 'DROP POLICY IF EXISTS "Owner full management on scholarships" ON public.scholarships';
        EXECUTE 'REVOKE ALL ON TABLE public.scholarships FROM PUBLIC, anon, authenticated';

        EXECUTE 'DROP POLICY IF EXISTS "Service role full scholarships" ON public.scholarships';
        EXECUTE 'DROP POLICY IF EXISTS "Service role full access on scholarships" ON public.scholarships';
        EXECUTE $sql$
            CREATE POLICY "Service role full access on scholarships"
                ON public.scholarships
                FOR ALL
                TO service_role
                USING (true)
                WITH CHECK (true)
        $sql$;
        EXECUTE 'GRANT ALL ON TABLE public.scholarships TO service_role';
    END IF;

    IF to_regclass('public.events') IS NOT NULL THEN
        EXECUTE 'ALTER TABLE public.events ENABLE ROW LEVEL SECURITY';
        EXECUTE 'DROP POLICY IF EXISTS "Public read published visible events" ON public.events';
        EXECUTE 'DROP POLICY IF EXISTS "Public read published events" ON public.events';
        EXECUTE 'DROP POLICY IF EXISTS "Owner full management on events" ON public.events';
        EXECUTE 'REVOKE ALL ON TABLE public.events FROM PUBLIC, anon, authenticated';

        EXECUTE 'DROP POLICY IF EXISTS "Service role full events" ON public.events';
        EXECUTE 'DROP POLICY IF EXISTS "Service role full access on events" ON public.events';
        EXECUTE $sql$
            CREATE POLICY "Service role full access on events"
                ON public.events
                FOR ALL
                TO service_role
                USING (true)
                WITH CHECK (true)
        $sql$;
        EXECUTE 'GRANT ALL ON TABLE public.events TO service_role';
    END IF;
END;
$migration$;
