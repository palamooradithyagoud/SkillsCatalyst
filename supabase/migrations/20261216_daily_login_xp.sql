-- ============================================================================
-- Migration: 20261216_daily_login_xp.sql
-- Purpose:
--   1. Persist daily login XP awards (10 XP once per UTC calendar day) on
--      public.user_progress via `daily_login_xp` and `last_login_xp_date`.
--   2. Protect `daily_login_xp` and `last_login_xp_date` in the P1-07
--      protect_user_progress_privileged_fields() anti-tamper trigger.
--   3. Modify record_daily_login(UUID) to atomically grant +10 XP once per
--      day and adjust recalculate_user_level(UUID) to include daily_login_xp.
-- ============================================================================

-- ── 1. Add Daily Login XP Tracking Columns ──────────────────────────────────
ALTER TABLE IF EXISTS public.user_progress
    ADD COLUMN IF NOT EXISTS daily_login_xp INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS last_login_xp_date DATE DEFAULT NULL;

-- ── 2. Extend user_progress Anti-Tamper Trigger (P1-07) ─────────────────────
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
        NEW.daily_login_xp := 0;
        NEW.last_login_xp_date := NULL;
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
        IF NEW.daily_login_xp IS DISTINCT FROM OLD.daily_login_xp THEN
            NEW.daily_login_xp := OLD.daily_login_xp;
        END IF;
        IF NEW.last_login_xp_date IS DISTINCT FROM OLD.last_login_xp_date THEN
            NEW.last_login_xp_date := OLD.last_login_xp_date;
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

-- ── 3. Atomic Daily Login Streak + 10 XP Award RPC ───────────────────────────
CREATE OR REPLACE FUNCTION public.record_daily_login(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    c_daily_xp CONSTANT INTEGER := 10;
    v_streak INTEGER := 0;
    v_last_date DATE;
    v_daily_xp INTEGER := 0;
    v_last_xp_date DATE;
    v_total_xp INTEGER := 0;
    v_xp_awarded INTEGER := 0;
    v_level INTEGER := 0;
    v_today DATE := CURRENT_DATE;
    v_yesterday DATE := CURRENT_DATE - 1;
BEGIN
    SELECT streak_days, last_login_date, daily_login_xp, last_login_xp_date, total_xp
    INTO v_streak, v_last_date, v_daily_xp, v_last_xp_date, v_total_xp
    FROM public.user_progress
    WHERE user_id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        v_streak := 1;
        v_xp_awarded := c_daily_xp;
        v_daily_xp := c_daily_xp;
        v_total_xp := c_daily_xp;
        v_level := FLOOR(v_total_xp / 100);

        INSERT INTO public.user_progress (
            user_id,
            streak_days,
            last_login_date,
            daily_login_xp,
            last_login_xp_date,
            last_active_at,
            problems_solved,
            total_xp,
            level,
            updated_at
        ) VALUES (
            p_user_id,
            1,
            v_today,
            v_daily_xp,
            v_today,
            NOW(),
            0,
            v_total_xp,
            v_level,
            NOW()
        );
    ELSE
        IF v_last_date = v_today THEN
            v_streak := COALESCE(v_streak, 1);
        ELSIF v_last_date = v_yesterday THEN
            v_streak := COALESCE(v_streak, 0) + 1;
        ELSE
            v_streak := 1;
        END IF;

        IF v_last_xp_date IS DISTINCT FROM v_today THEN
            v_xp_awarded := c_daily_xp;
            v_daily_xp := COALESCE(v_daily_xp, 0) + c_daily_xp;
            v_total_xp := COALESCE(v_total_xp, 0) + c_daily_xp;
            v_last_xp_date := v_today;
        ELSE
            v_xp_awarded := 0;
            v_daily_xp := COALESCE(v_daily_xp, 0);
            v_total_xp := COALESCE(v_total_xp, 0);
        END IF;

        v_level := FLOOR(GREATEST(v_total_xp, 0) / 100);

        UPDATE public.user_progress
        SET streak_days = v_streak,
            last_login_date = v_today,
            daily_login_xp = v_daily_xp,
            last_login_xp_date = v_last_xp_date,
            total_xp = v_total_xp,
            level = v_level,
            last_active_at = NOW(),
            updated_at = NOW()
        WHERE user_id = p_user_id;
    END IF;

    RETURN jsonb_build_object(
        'user_id', p_user_id,
        'streak_days', v_streak,
        'last_login_date', v_today,
        'xp_awarded', v_xp_awarded,
        'daily_login_xp', v_daily_xp,
        'total_xp', v_total_xp,
        'level', v_level
    );
END;
$$;

-- ── 4. Recalculate User Level Preserving Daily Login XP ──────────────────────
CREATE OR REPLACE FUNCTION public.recalculate_user_level(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_questions INTEGER := 0;
    v_videos INTEGER := 0;
    v_roadmaps INTEGER := 0;
    v_daily_xp INTEGER := 0;
    v_xp INTEGER := 0;
    v_level INTEGER := 0;
BEGIN
    SELECT COUNT(*) INTO v_questions
    FROM public.leetcode_progress
    WHERE user_id = p_user_id AND status = 'solved';

    SELECT COUNT(*) INTO v_videos
    FROM public.video_progress
    WHERE user_id = p_user_id AND watched = TRUE;

    SELECT COUNT(*) INTO v_roadmaps
    FROM public.roadmap_progress
    WHERE user_id = p_user_id AND status = 'completed' AND node_id <> '_roadmap_started';

    SELECT COALESCE(daily_login_xp, 0) INTO v_daily_xp
    FROM public.user_progress
    WHERE user_id = p_user_id;

    v_xp := (v_videos * 25) + (v_questions * 50) + (v_roadmaps * 50) + COALESCE(v_daily_xp, 0);
    v_level := FLOOR(v_xp / 100);

    UPDATE public.user_progress
    SET problems_solved = v_questions,
        total_xp = v_xp,
        level = v_level,
        updated_at = NOW()
    WHERE user_id = p_user_id;

    RETURN jsonb_build_object(
        'user_id', p_user_id,
        'problems_solved', v_questions,
        'completed_videos', v_videos,
        'completed_roadmaps', v_roadmaps,
        'daily_login_xp', COALESCE(v_daily_xp, 0),
        'total_xp', v_xp,
        'level', v_level
    );
END;
$$;

-- ── 5. Service-Role Exclusive RPC Execution Guards (P0-03) ───────────────────
REVOKE ALL ON FUNCTION public.record_daily_login(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_daily_login(UUID) TO service_role;

REVOKE ALL ON FUNCTION public.recalculate_user_level(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.recalculate_user_level(UUID) TO service_role;
