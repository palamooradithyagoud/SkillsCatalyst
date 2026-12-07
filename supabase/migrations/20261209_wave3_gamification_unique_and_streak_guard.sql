-- ============================================================================
-- Migration: 20261209_wave3_gamification_unique_and_streak_guard.sql
-- Purpose:
--   1. P1-06: Add missing UNIQUE constraints on leetcode_progress, roadmap_progress,
--      and learning_progress so ON CONFLICT upserts never fail with 42P10.
--   2. P1-07: Protect user_progress streak_days, total_xp, level, and last_login_date
--      from client-side PostgREST spoofing; only service_role backend/RPCs mutate them.
-- ============================================================================

-- ── 1. Deduplicate & Add UNIQUE Constraint on leetcode_progress ──────────────
DO $migration$
BEGIN
    IF to_regclass('public.leetcode_progress') IS NOT NULL THEN
        DELETE FROM public.leetcode_progress a
        USING (
            SELECT id,
                   ROW_NUMBER() OVER (
                       PARTITION BY user_id, company_slug, question_id
                       ORDER BY solved_at DESC NULLS LAST, id DESC
                   ) AS rn
            FROM public.leetcode_progress
        ) b
        WHERE a.id = b.id AND b.rn > 1;

        IF NOT EXISTS (
            SELECT 1 FROM pg_constraint
            WHERE conrelid = 'public.leetcode_progress'::regclass
              AND conname = 'uq_leetcode_progress_user_company_question'
        ) THEN
            ALTER TABLE public.leetcode_progress
                ADD CONSTRAINT uq_leetcode_progress_user_company_question
                UNIQUE (user_id, company_slug, question_id);
        END IF;
    END IF;
END;
$migration$;

-- ── 2. Deduplicate & Add UNIQUE Constraint on roadmap_progress ───────────────
DO $migration$
BEGIN
    IF to_regclass('public.roadmap_progress') IS NOT NULL THEN
        DELETE FROM public.roadmap_progress a
        USING (
            SELECT id,
                   ROW_NUMBER() OVER (
                       PARTITION BY user_id, roadmap_id, node_id
                       ORDER BY completed_at DESC NULLS LAST, id DESC
                   ) AS rn
            FROM public.roadmap_progress
        ) b
        WHERE a.id = b.id AND b.rn > 1;

        IF NOT EXISTS (
            SELECT 1 FROM pg_constraint
            WHERE conrelid = 'public.roadmap_progress'::regclass
              AND conname = 'uq_roadmap_progress_user_roadmap_node'
        ) THEN
            ALTER TABLE public.roadmap_progress
                ADD CONSTRAINT uq_roadmap_progress_user_roadmap_node
                UNIQUE (user_id, roadmap_id, node_id);
        END IF;
    END IF;
END;
$migration$;

-- ── 3. Deduplicate & Add UNIQUE Constraint on learning_progress ──────────────
DO $migration$
BEGIN
    IF to_regclass('public.learning_progress') IS NOT NULL THEN
        DELETE FROM public.learning_progress a
        USING (
            SELECT id,
                   ROW_NUMBER() OVER (
                       PARTITION BY session_id, skill_name
                       ORDER BY updated_at DESC NULLS LAST, started_at DESC NULLS LAST, id DESC
                   ) AS rn
            FROM public.learning_progress
            WHERE session_id IS NOT NULL AND skill_name IS NOT NULL
        ) b
        WHERE a.id = b.id AND b.rn > 1;

        IF NOT EXISTS (
            SELECT 1 FROM pg_constraint
            WHERE conrelid = 'public.learning_progress'::regclass
              AND conname = 'uq_learning_progress_session_skill'
        ) THEN
            ALTER TABLE public.learning_progress
                ADD CONSTRAINT uq_learning_progress_session_skill
                UNIQUE (session_id, skill_name);
        END IF;
    END IF;
END;
$migration$;

-- ── 4. Harden user_progress Anti-Tamper Trigger (P1-07) ──────────────────────
CREATE OR REPLACE FUNCTION public.protect_user_progress_privileged_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF current_user IN ('service_role', 'postgres', 'supabase_admin') THEN
        RETURN NEW;
    END IF;

    IF COALESCE((auth.jwt() -> 'app_metadata' ->> 'role'), '') = 'owner' THEN
        RETURN NEW;
    END IF;

    IF TG_OP = 'INSERT' THEN
        NEW.streak_days := 0;
        NEW.total_xp := 0;
        NEW.level := 0;
        NEW.last_login_date := NULL;
        NEW.resume_readiness_score := 0.00;
        NEW.ai_career_health_score := 0.00;
    ELSIF TG_OP = 'UPDATE' THEN
        IF NEW.streak_days IS DISTINCT FROM OLD.streak_days THEN
            NEW.streak_days := OLD.streak_days;
        END IF;
        IF NEW.total_xp IS DISTINCT FROM OLD.total_xp THEN
            NEW.total_xp := OLD.total_xp;
        END IF;
        IF NEW.level IS DISTINCT FROM OLD.level THEN
            NEW.level := OLD.level;
        END IF;
        IF NEW.last_login_date IS DISTINCT FROM OLD.last_login_date THEN
            NEW.last_login_date := OLD.last_login_date;
        END IF;
        IF NEW.resume_readiness_score IS DISTINCT FROM OLD.resume_readiness_score THEN
            NEW.resume_readiness_score := OLD.resume_readiness_score;
        END IF;
        IF NEW.ai_career_health_score IS DISTINCT FROM OLD.ai_career_health_score THEN
            NEW.ai_career_health_score := OLD.ai_career_health_score;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;
