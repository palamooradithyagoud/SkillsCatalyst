-- ============================================================================
-- Migration: 20261231_streak_system_hardening.sql
-- Purpose:
--   1. Standardize daily login streak & daily +10 XP calculation to canonical
--      IST calendar days ((NOW() AT TIME ZONE 'Asia/Kolkata')::date).
--   2. Fix same-day COALESCE(v_streak, 1) zero-streak edge case with GREATEST(..., 1).
--   3. Track real active_dates (DATE[]), earned Diamonds, and Streak Freezes
--      (1 starting freeze, auto-consumed on 1 missed day, milestone rewards).
--   4. Provide atomic service-role RPC purchase_streak_freeze(UUID) to buy
--      a Streak Freeze with Diamonds.
-- ============================================================================

-- ── 1. Add Diamonds, Streak Freeze & Real Active Dates Columns ──────────────
ALTER TABLE IF EXISTS public.user_progress
    ADD COLUMN IF NOT EXISTS daily_login_xp INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS last_login_xp_date DATE DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS diamonds INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS streak_freezes INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS last_freeze_date DATE DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS active_dates DATE[] NOT NULL DEFAULT '{}'::date[];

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
        NEW.diamonds := 0;
        NEW.streak_freezes := 1;
        NEW.last_freeze_date := NULL;
        NEW.active_dates := '{}'::date[];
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
        IF NEW.diamonds IS DISTINCT FROM OLD.diamonds THEN
            NEW.diamonds := OLD.diamonds;
        END IF;
        IF NEW.streak_freezes IS DISTINCT FROM OLD.streak_freezes THEN
            NEW.streak_freezes := OLD.streak_freezes;
        END IF;
        IF NEW.last_freeze_date IS DISTINCT FROM OLD.last_freeze_date THEN
            NEW.last_freeze_date := OLD.last_freeze_date;
        END IF;
        IF NEW.active_dates IS DISTINCT FROM OLD.active_dates THEN
            NEW.active_dates := OLD.active_dates;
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

-- ── 3. Atomic IST Daily Login Streak, +10 XP, Diamonds & Freeze Guard RPC ───
CREATE OR REPLACE FUNCTION public.record_daily_login(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    c_daily_xp CONSTANT INTEGER := 10;
    c_daily_diamonds CONSTANT INTEGER := 2;
    c_max_freezes CONSTANT INTEGER := 3;
    v_streak INTEGER := 0;
    v_last_date DATE;
    v_daily_xp INTEGER := 0;
    v_last_xp_date DATE;
    v_total_xp INTEGER := 0;
    v_xp_awarded INTEGER := 0;
    v_diamonds INTEGER := 0;
    v_diamonds_awarded INTEGER := 0;
    v_milestone_bonus INTEGER := 0;
    v_freezes INTEGER := 1;
    v_last_freeze_date DATE := NULL;
    v_freeze_used BOOLEAN := FALSE;
    v_active_dates DATE[] := '{}'::date[];
    v_level INTEGER := 0;
    v_today DATE := (NOW() AT TIME ZONE 'Asia/Kolkata')::date;
    v_yesterday DATE := ((NOW() AT TIME ZONE 'Asia/Kolkata')::date) - 1;
    v_two_days_ago DATE := ((NOW() AT TIME ZONE 'Asia/Kolkata')::date) - 2;
BEGIN
    SELECT
        streak_days,
        last_login_date,
        daily_login_xp,
        last_login_xp_date,
        total_xp,
        COALESCE(diamonds, 0),
        COALESCE(streak_freezes, 0),
        last_freeze_date,
        COALESCE(active_dates, '{}'::date[])
    INTO
        v_streak,
        v_last_date,
        v_daily_xp,
        v_last_xp_date,
        v_total_xp,
        v_diamonds,
        v_freezes,
        v_last_freeze_date,
        v_active_dates
    FROM public.user_progress
    WHERE user_id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        v_streak := 1;
        v_xp_awarded := c_daily_xp;
        v_daily_xp := c_daily_xp;
        v_total_xp := c_daily_xp;
        v_diamonds_awarded := c_daily_diamonds;
        v_diamonds := c_daily_diamonds;
        v_freezes := 1;
        v_last_freeze_date := NULL;
        v_freeze_used := FALSE;
        v_active_dates := ARRAY[v_today];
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
            diamonds,
            streak_freezes,
            last_freeze_date,
            active_dates,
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
            v_diamonds,
            v_freezes,
            NULL,
            v_active_dates,
            NOW()
        );
    ELSE
        IF v_last_date = v_today THEN
            v_streak := GREATEST(COALESCE(v_streak, 1), 1);
        ELSIF v_last_date = v_yesterday THEN
            v_streak := GREATEST(COALESCE(v_streak, 0), 0) + 1;
        ELSIF v_last_date = v_two_days_ago
              AND COALESCE(v_freezes, 0) > 0
              AND v_last_freeze_date IS DISTINCT FROM v_yesterday THEN
            -- Auto-consume 1 Streak Freeze to bridge a single missed day
            v_freezes := v_freezes - 1;
            v_last_freeze_date := v_yesterday;
            v_freeze_used := TRUE;
            v_streak := GREATEST(COALESCE(v_streak, 0), 0) + 1;
        ELSE
            v_streak := 1;
        END IF;

        IF v_last_xp_date IS DISTINCT FROM v_today THEN
            v_xp_awarded := c_daily_xp;
            v_daily_xp := COALESCE(v_daily_xp, 0) + c_daily_xp;
            v_total_xp := COALESCE(v_total_xp, 0) + c_daily_xp;
            v_last_xp_date := v_today;

            v_milestone_bonus := CASE v_streak
                WHEN 7 THEN 15
                WHEN 14 THEN 25
                WHEN 30 THEN 50
                WHEN 50 THEN 75
                WHEN 100 THEN 150
                ELSE 0
            END;
            IF v_milestone_bonus > 0 AND v_freezes < c_max_freezes THEN
                v_freezes := LEAST(c_max_freezes, v_freezes + 1);
            END IF;

            v_diamonds_awarded := c_daily_diamonds + v_milestone_bonus;
            v_diamonds := COALESCE(v_diamonds, 0) + v_diamonds_awarded;
        ELSE
            v_xp_awarded := 0;
            v_diamonds_awarded := 0;
            v_daily_xp := COALESCE(v_daily_xp, 0);
            v_total_xp := COALESCE(v_total_xp, 0);
            v_diamonds := COALESCE(v_diamonds, 0);
        END IF;

        SELECT COALESCE(
            ARRAY(
                SELECT d
                FROM (SELECT DISTINCT unnest(COALESCE(v_active_dates, '{}'::date[]) || ARRAY[v_today]) AS d) t
                ORDER BY d DESC
                LIMIT 60
            ),
            ARRAY[v_today]
        ) INTO v_active_dates;

        v_level := FLOOR(GREATEST(v_total_xp, 0) / 100);

        UPDATE public.user_progress
        SET streak_days = v_streak,
            last_login_date = v_today,
            daily_login_xp = v_daily_xp,
            last_login_xp_date = v_last_xp_date,
            total_xp = v_total_xp,
            level = v_level,
            diamonds = v_diamonds,
            streak_freezes = v_freezes,
            last_freeze_date = v_last_freeze_date,
            active_dates = v_active_dates,
            last_active_at = NOW(),
            updated_at = NOW()
        WHERE user_id = p_user_id;
    END IF;

    RETURN jsonb_build_object(
        'user_id', p_user_id,
        'streak_days', v_streak,
        'last_login_date', v_today,
        'server_today', v_today,
        'timezone', 'Asia/Kolkata',
        'xp_awarded', v_xp_awarded,
        'daily_login_xp', v_daily_xp,
        'total_xp', v_total_xp,
        'level', v_level,
        'diamonds', v_diamonds,
        'diamonds_awarded', v_diamonds_awarded,
        'streak_freezes', v_freezes,
        'streak_freeze_used', v_freeze_used,
        'last_freeze_date', v_last_freeze_date,
        'active_dates', to_jsonb(COALESCE(v_active_dates, ARRAY[v_today]))
    );
END;
$$;

-- ── 4. Atomic Purchase Streak Freeze RPC (20 Diamonds -> +1 Freeze, Max 3) ───
CREATE OR REPLACE FUNCTION public.purchase_streak_freeze(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    c_freeze_cost CONSTANT INTEGER := 20;
    c_max_freezes CONSTANT INTEGER := 3;
    v_diamonds INTEGER := 0;
    v_freezes INTEGER := 0;
BEGIN
    SELECT COALESCE(diamonds, 0), COALESCE(streak_freezes, 0)
    INTO v_diamonds, v_freezes
    FROM public.user_progress
    WHERE user_id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'purchased', FALSE,
            'message', 'Complete your first daily check-in before purchasing a freeze.',
            'diamonds', 0,
            'streak_freezes', 0
        );
    END IF;

    IF v_freezes >= c_max_freezes THEN
        RETURN jsonb_build_object(
            'success', TRUE,
            'purchased', FALSE,
            'message', 'You already carry the maximum of 3 Streak Freezes.',
            'diamonds', v_diamonds,
            'streak_freezes', v_freezes
        );
    END IF;

    IF v_diamonds < c_freeze_cost THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'purchased', FALSE,
            'message', format('You need %s Diamonds to equip a Streak Freeze (have %s).', c_freeze_cost, v_diamonds),
            'diamonds', v_diamonds,
            'streak_freezes', v_freezes
        );
    END IF;

    v_diamonds := v_diamonds - c_freeze_cost;
    v_freezes := v_freezes + 1;

    UPDATE public.user_progress
    SET diamonds = v_diamonds,
        streak_freezes = v_freezes,
        updated_at = NOW()
    WHERE user_id = p_user_id;

    RETURN jsonb_build_object(
        'success', TRUE,
        'purchased', TRUE,
        'message', 'Streak Freeze equipped! Your streak is protected if you miss 1 day.',
        'diamonds', v_diamonds,
        'streak_freezes', v_freezes
    );
END;
$$;

-- ── 5. Service-Role Exclusive RPC Execution Guards (P0-03) ──────────────────
REVOKE ALL ON FUNCTION public.record_daily_login(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_daily_login(UUID) TO service_role;

REVOKE ALL ON FUNCTION public.purchase_streak_freeze(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purchase_streak_freeze(UUID) TO service_role;
