-- ============================================================================
-- Migration: 20261217_reset_xp_fresh_start.sql
-- Purpose:
--   1. Reset legacy retroactive XP and levels to a fresh 0 baseline while
--      preserving streak_days, last_login_date, and problems_solved.
--   2. Remove legacy retroactive XP summation (videos*25 + solved*50 + roadmaps*50)
--      from recalculate_user_level(UUID) so XP accumulates strictly from new
--      awards starting now (e.g. +10 XP daily login).
-- ============================================================================

-- ── 1. Reset Legacy XP Baseline to Zero (Preserve Streaks & Problem Counts) ─
DO $migration$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'user_progress'
          AND column_name = 'daily_login_xp'
    ) THEN
        UPDATE public.user_progress
        SET total_xp = 0,
            level = 0,
            daily_login_xp = 0,
            last_login_xp_date = NULL,
            updated_at = NOW()
        WHERE total_xp <> 0
           OR level <> 0
           OR COALESCE(daily_login_xp, 0) <> 0
           OR last_login_xp_date IS NOT NULL;
    ELSE
        UPDATE public.user_progress
        SET total_xp = 0,
            level = 0,
            updated_at = NOW()
        WHERE total_xp <> 0
           OR level <> 0;
    END IF;
END;
$migration$;

-- ── 2. Recalculate User Level Using Fresh XP Model (No Historical Backfill) ─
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

    v_xp := GREATEST(COALESCE(v_daily_xp, 0), 0);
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
        'daily_login_xp', v_xp,
        'total_xp', v_xp,
        'level', v_level,
        'xp_model', 'fresh_v2'
    );
END;
$$;

REVOKE ALL ON FUNCTION public.recalculate_user_level(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.recalculate_user_level(UUID) TO service_role;
