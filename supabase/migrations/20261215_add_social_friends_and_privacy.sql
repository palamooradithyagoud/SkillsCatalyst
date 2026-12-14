-- ============================================================================
-- Migration: Social Friends Graph, Profile Privacy Controls & Streak Nudges
-- Safe, idempotent, and RLS-hardened for peer learning on SkillsCatalyst.
-- ============================================================================

-- 1. Granular visibility toggles on public.profiles
ALTER TABLE IF EXISTS public.profiles
    ADD COLUMN IF NOT EXISTS is_public BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS show_saved_playlists BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS show_coding_stats BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS show_practice_stats BOOLEAN NOT NULL DEFAULT true;

-- 2. Directional follower graph (mutual follows automatically signify mutual friends)
CREATE TABLE IF NOT EXISTS public.user_follows (
    follower_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    following_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (follower_id, following_id),
    CONSTRAINT chk_user_follows_no_self CHECK (follower_id <> following_id)
);

CREATE INDEX IF NOT EXISTS idx_user_follows_follower
    ON public.user_follows (follower_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_follows_following
    ON public.user_follows (following_id, created_at DESC);

ALTER TABLE public.user_follows ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role full access on user_follows" ON public.user_follows;
CREATE POLICY "Service role full access on user_follows"
    ON public.user_follows FOR ALL TO service_role
    USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Users read own follow relationships" ON public.user_follows;
CREATE POLICY "Users read own follow relationships"
    ON public.user_follows FOR SELECT TO authenticated
    USING (auth.uid() = follower_id OR auth.uid() = following_id);

DROP POLICY IF EXISTS "Users create own follows" ON public.user_follows;
CREATE POLICY "Users create own follows"
    ON public.user_follows FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = follower_id AND follower_id <> following_id);

DROP POLICY IF EXISTS "Users delete own follows" ON public.user_follows;
CREATE POLICY "Users delete own follows"
    ON public.user_follows FOR DELETE TO authenticated
    USING (auth.uid() = follower_id);

GRANT SELECT, INSERT, DELETE ON public.user_follows TO authenticated, service_role;

-- 3. Daily rate-limited streak nudges (max 1 nudge per sender -> recipient per UTC day)
CREATE TABLE IF NOT EXISTS public.user_nudges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    recipient_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    nudge_date DATE NOT NULL DEFAULT ((now() AT TIME ZONE 'UTC')::date),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_user_nudges_no_self CHECK (sender_id <> recipient_id),
    CONSTRAINT uq_user_nudges_daily UNIQUE (sender_id, recipient_id, nudge_date)
);

CREATE INDEX IF NOT EXISTS idx_user_nudges_recipient_date
    ON public.user_nudges (recipient_id, nudge_date DESC);

ALTER TABLE public.user_nudges ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role full access on user_nudges" ON public.user_nudges;
CREATE POLICY "Service role full access on user_nudges"
    ON public.user_nudges FOR ALL TO service_role
    USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Users read own nudges" ON public.user_nudges;
CREATE POLICY "Users read own nudges"
    ON public.user_nudges FOR SELECT TO authenticated
    USING (auth.uid() = sender_id OR auth.uid() = recipient_id);

DROP POLICY IF EXISTS "Users send nudges as self" ON public.user_nudges;
CREATE POLICY "Users send nudges as self"
    ON public.user_nudges FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = sender_id AND sender_id <> recipient_id);

GRANT SELECT, INSERT ON public.user_nudges TO authenticated, service_role;
