-- ====================================================================
-- SKILLSCATALYST: ADD MOBILE HERO BANNER COLUMN TO EVENTS
-- Migration: 20261214_add_events_mobile_banner_url.sql
-- ====================================================================

ALTER TABLE IF EXISTS public.events
    ADD COLUMN IF NOT EXISTS mobile_banner_url TEXT;
