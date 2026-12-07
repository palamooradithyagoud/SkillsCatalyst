-- ============================================================================
-- Migration: 20261208_harden_entitlements_and_payments.sql
-- Purpose:   1. Replace NULL free-tier AI Mentor / Roadmaps limits in
--               public.plan_entitlements (P0-04).
--            2. Deduplicate any pre-existing duplicate active rows on
--               public.user_subscriptions and enforce a partial UNIQUE index
--               allowing at most one active subscription per user (P0-05).
--            3. Harden public.claim_and_provision_payment RPC with per-user
--               advisory locking and fail-closed pre-provisioning coupon
--               checks (is_active, expires_at, max_uses, max_uses_per_user)
--               so exhausted/invalid coupons cannot silently grant Pro (P0-05).
-- ============================================================================

-- ── 1. Cap Free Plan AI Mentor & Roadmaps in DB Seed (P0-04) ─────────────────
DO $migration$
BEGIN
    IF to_regclass('public.plan_entitlements') IS NOT NULL
       AND to_regclass('public.subscription_plans') IS NOT NULL THEN
        EXECUTE $sql$
            UPDATE public.plan_entitlements pe
            SET limit_value = 10,
                updated_at = now()
            FROM public.subscription_plans sp
            WHERE pe.plan_id = sp.id
              AND sp.code = 'free'
              AND pe.feature_key = 'ai_mentor'
              AND pe.limit_value IS NULL
        $sql$;

        EXECUTE $sql$
            UPDATE public.plan_entitlements pe
            SET limit_value = 2,
                updated_at = now()
            FROM public.subscription_plans sp
            WHERE pe.plan_id = sp.id
              AND sp.code = 'free'
              AND pe.feature_key = 'roadmaps'
              AND pe.limit_value IS NULL
        $sql$;
    END IF;
END;
$migration$;

-- ── 2. Enforce At Most One Active Subscription Per User (P0-05) ──────────────
DO $migration$
BEGIN
    IF to_regclass('public.user_subscriptions') IS NOT NULL THEN
        -- Clean up any historical duplicate active rows before creating partial unique index
        EXECUTE $sql$
            WITH ranked_active AS (
                SELECT
                    id,
                    ROW_NUMBER() OVER (
                        PARTITION BY user_id
                        ORDER BY expires_at DESC NULLS LAST, updated_at DESC NULLS LAST, created_at DESC NULLS LAST, id DESC
                    ) AS rn
                FROM public.user_subscriptions
                WHERE status = 'active'
            )
            UPDATE public.user_subscriptions us
            SET status = 'expired',
                updated_at = now()
            FROM ranked_active ra
            WHERE us.id = ra.id
              AND ra.rn > 1
        $sql$;

        EXECUTE $sql$
            CREATE UNIQUE INDEX IF NOT EXISTS uq_user_subscriptions_one_active_per_user
                ON public.user_subscriptions (user_id)
                WHERE status = 'active'
        $sql$;
    END IF;
END;
$migration$;

-- ── 3. Harden claim_and_provision_payment RPC (P0-05) ────────────────────────
DO $migration$
BEGIN
    IF to_regclass('public.payment_transactions') IS NOT NULL
       AND to_regclass('public.user_subscriptions') IS NOT NULL
       AND to_regclass('public.subscription_plans') IS NOT NULL THEN
        EXECUTE $sql$
            CREATE OR REPLACE FUNCTION public.claim_and_provision_payment(
                p_merchant_order_id TEXT,
                p_provider_order_id TEXT,
                p_provider_response JSONB DEFAULT '{}'::jsonb
            )
            RETURNS JSONB
            LANGUAGE plpgsql
            SECURITY DEFINER
            SET search_path = public, pg_temp
            AS $fn$
            DECLARE
                v_tx RECORD;
                v_plan RECORD;
                v_sub RECORD;
                v_coupon RECORD;
                v_existing_event RECORD;
                v_user_coupon_uses INT := 0;
                v_already_redeemed BOOLEAN := false;
                v_now TIMESTAMPTZ := clock_timestamp();
                v_started_at TIMESTAMPTZ;
                v_expires_at TIMESTAMPTZ;
                v_duration_days INT;
                v_sub_id UUID;
                v_is_extension BOOLEAN := false;
            BEGIN
                -- 1. Lock the payment_transaction row exclusively
                SELECT * INTO v_tx
                FROM public.payment_transactions
                WHERE merchant_order_id = p_merchant_order_id
                FOR UPDATE;

                IF NOT FOUND THEN
                    RETURN jsonb_build_object(
                        'success', false,
                        'error', 'TRANSACTION_NOT_FOUND',
                        'message', 'Transaction does not exist'
                    );
                END IF;

                -- 2. Idempotency Check: Already fully processed AND provisioned
                IF v_tx.status = 'success' AND v_tx.subscription_id IS NOT NULL THEN
                    RETURN jsonb_build_object(
                        'success', true,
                        'claimed', false,
                        'already_provisioned', true,
                        'status', 'success',
                        'subscription_id', v_tx.subscription_id,
                        'message', 'Payment already processed and provisioned.'
                    );
                END IF;

                -- 3. Reject terminal failure states
                IF v_tx.status IN ('failed', 'cancelled') THEN
                    RETURN jsonb_build_object(
                        'success', false,
                        'claimed', false,
                        'status', v_tx.status,
                        'error', 'TERMINAL_STATE',
                        'message', 'Payment is in a terminal failure state.'
                    );
                END IF;

                -- 4. Serialize per-user provisioning (prevents concurrent inserts when user has 0 rows)
                PERFORM pg_advisory_xact_lock(hashtext(v_tx.user_id::text));

                -- 5. Lookup plan details
                SELECT * INTO v_plan
                FROM public.subscription_plans
                WHERE id = v_tx.plan_id;

                IF NOT FOUND THEN
                    RETURN jsonb_build_object(
                        'success', false,
                        'error', 'PLAN_NOT_FOUND',
                        'message', 'Associated plan not found.'
                    );
                END IF;

                v_duration_days := COALESCE(v_plan.duration_days, 30);

                -- 6. Deduplication against provider_event_id
                IF p_provider_order_id IS NOT NULL AND p_provider_order_id <> '' THEN
                    SELECT * INTO v_existing_event
                    FROM public.subscription_events
                    WHERE provider_event_id = p_provider_order_id
                    LIMIT 1;

                    IF FOUND THEN
                        v_sub_id := v_existing_event.subscription_id;

                        UPDATE public.payment_transactions
                        SET
                            status = 'success',
                            subscription_id = v_sub_id,
                            provider_order_id = COALESCE(p_provider_order_id, provider_order_id),
                            provider_response = COALESCE(p_provider_response, provider_response),
                            updated_at = v_now
                        WHERE id = v_tx.id;

                        RETURN jsonb_build_object(
                            'success', true,
                            'claimed', true,
                            'already_provisioned', true,
                            'status', 'success',
                            'subscription_id', v_sub_id,
                            'message', 'Re-linked subscription from existing provider event without duplicate extension.'
                        );
                    END IF;
                END IF;

                -- 7. Validate and claim coupon BEFORE modifying user_subscriptions (fail-closed)
                IF v_tx.coupon_id IS NOT NULL THEN
                    SELECT EXISTS (
                        SELECT 1 FROM public.coupon_redemptions
                        WHERE coupon_id = v_tx.coupon_id
                          AND payment_transaction_id = v_tx.id
                    ) INTO v_already_redeemed;

                    IF NOT v_already_redeemed THEN
                        SELECT * INTO v_coupon
                        FROM public.coupons
                        WHERE id = v_tx.coupon_id
                        FOR UPDATE;

                        IF NOT FOUND OR v_coupon.is_active IS DISTINCT FROM true THEN
                            UPDATE public.payment_transactions
                            SET status = 'failed',
                                failure_code = 'COUPON_INVALID_OR_INACTIVE',
                                failure_message = 'Applied coupon is missing or inactive during provisioning.',
                                provider_response = COALESCE(p_provider_response, provider_response),
                                updated_at = v_now
                            WHERE id = v_tx.id;

                            RETURN jsonb_build_object(
                                'success', false,
                                'claimed', false,
                                'error', 'COUPON_EXHAUSTED_OR_INVALID',
                                'message', 'Coupon is inactive or no longer valid.'
                            );
                        END IF;

                        IF v_coupon.expires_at IS NOT NULL AND v_now > v_coupon.expires_at THEN
                            UPDATE public.payment_transactions
                            SET status = 'failed',
                                failure_code = 'COUPON_EXPIRED',
                                failure_message = 'Applied coupon expired prior to payment provisioning.',
                                provider_response = COALESCE(p_provider_response, provider_response),
                                updated_at = v_now
                            WHERE id = v_tx.id;

                            RETURN jsonb_build_object(
                                'success', false,
                                'claimed', false,
                                'error', 'COUPON_EXHAUSTED_OR_INVALID',
                                'message', 'Coupon has expired.'
                            );
                        END IF;

                        IF v_coupon.max_uses IS NOT NULL AND v_coupon.used_count >= v_coupon.max_uses THEN
                            UPDATE public.payment_transactions
                            SET status = 'failed',
                                failure_code = 'COUPON_EXHAUSTED',
                                failure_message = 'Coupon global usage limit exhausted before provisioning.',
                                provider_response = COALESCE(p_provider_response, provider_response),
                                updated_at = v_now
                            WHERE id = v_tx.id;

                            RETURN jsonb_build_object(
                                'success', false,
                                'claimed', false,
                                'error', 'COUPON_EXHAUSTED_OR_INVALID',
                                'message', 'Coupon global redemption limit reached.'
                            );
                        END IF;

                        SELECT COUNT(*) INTO v_user_coupon_uses
                        FROM public.coupon_redemptions
                        WHERE coupon_id = v_tx.coupon_id
                          AND user_id = v_tx.user_id;

                        IF v_user_coupon_uses >= COALESCE(v_coupon.max_uses_per_user, 1) THEN
                            UPDATE public.payment_transactions
                            SET status = 'failed',
                                failure_code = 'COUPON_USER_LIMIT_REACHED',
                                failure_message = 'User exceeded per-user coupon redemption limit.',
                                provider_response = COALESCE(p_provider_response, provider_response),
                                updated_at = v_now
                            WHERE id = v_tx.id;

                            RETURN jsonb_build_object(
                                'success', false,
                                'claimed', false,
                                'error', 'COUPON_EXHAUSTED_OR_INVALID',
                                'message', 'Per-user coupon limit reached.'
                            );
                        END IF;

                        INSERT INTO public.coupon_redemptions (
                            coupon_id,
                            user_id,
                            payment_transaction_id,
                            discount_in_paise,
                            original_amount_in_paise,
                            final_amount_in_paise,
                            redeemed_at
                        ) VALUES (
                            v_tx.coupon_id,
                            v_tx.user_id,
                            v_tx.id,
                            COALESCE(v_tx.discount_in_paise, 0),
                            COALESCE(v_tx.original_amount_in_paise, v_tx.amount_in_paise),
                            v_tx.amount_in_paise,
                            v_now
                        );

                        UPDATE public.coupons
                        SET used_count = used_count + 1,
                            updated_at = v_now
                        WHERE id = v_tx.coupon_id;
                    END IF;
                END IF;

                -- 8. Lock and resolve user's subscription record
                SELECT * INTO v_sub
                FROM public.user_subscriptions
                WHERE user_id = v_tx.user_id
                ORDER BY (status = 'active') DESC, created_at DESC
                LIMIT 1
                FOR UPDATE;

                IF FOUND AND v_sub.status = 'active' AND v_sub.expires_at IS NOT NULL AND v_sub.expires_at > v_now THEN
                    v_started_at := v_sub.started_at;
                    v_expires_at := v_sub.expires_at + (v_duration_days || ' days')::INTERVAL;
                    v_is_extension := true;
                    v_sub_id := v_sub.id;

                    UPDATE public.user_subscriptions
                    SET
                        plan_id = v_tx.plan_id,
                        status = 'active',
                        started_at = v_started_at,
                        expires_at = v_expires_at,
                        cancelled_at = NULL,
                        updated_at = v_now
                    WHERE id = v_sub_id;
                ELSE
                    v_started_at := v_now;
                    v_expires_at := v_now + (v_duration_days || ' days')::INTERVAL;
                    v_is_extension := false;

                    IF FOUND THEN
                        v_sub_id := v_sub.id;
                        UPDATE public.user_subscriptions
                        SET
                            plan_id = v_tx.plan_id,
                            status = 'active',
                            started_at = v_started_at,
                            expires_at = v_expires_at,
                            cancelled_at = NULL,
                            updated_at = v_now
                        WHERE id = v_sub_id;
                    ELSE
                        INSERT INTO public.user_subscriptions (
                            user_id, plan_id, status, started_at, expires_at, cancelled_at, created_at, updated_at
                        ) VALUES (
                            v_tx.user_id, v_tx.plan_id, 'active', v_started_at, v_expires_at, NULL, v_now, v_now
                        ) RETURNING id INTO v_sub_id;
                    END IF;
                END IF;

                -- 9. Record immutable audit event
                INSERT INTO public.subscription_events (
                    user_id,
                    subscription_id,
                    event_type,
                    provider,
                    provider_event_id,
                    metadata,
                    created_at
                ) VALUES (
                    v_tx.user_id,
                    v_sub_id,
                    CASE WHEN v_is_extension THEN 'subscription_updated' ELSE 'subscription_activated' END,
                    COALESCE(v_tx.provider, 'phonepe'),
                    p_provider_order_id,
                    jsonb_build_object(
                        'plan_id', v_tx.plan_id,
                        'duration_days', v_duration_days,
                        'is_extension', v_is_extension,
                        'merchant_order_id', p_merchant_order_id,
                        'expires_at', v_expires_at
                    ),
                    v_now
                );

                -- 10. Finalize payment_transactions row
                UPDATE public.payment_transactions
                SET
                    status = 'success',
                    subscription_id = v_sub_id,
                    provider_order_id = COALESCE(p_provider_order_id, provider_order_id),
                    provider_response = COALESCE(p_provider_response, provider_response),
                    updated_at = v_now
                WHERE id = v_tx.id;

                RETURN jsonb_build_object(
                    'success', true,
                    'claimed', true,
                    'already_provisioned', false,
                    'status', 'success',
                    'subscription_id', v_sub_id,
                    'is_extension', v_is_extension,
                    'expires_at', v_expires_at,
                    'message', 'Payment claimed and subscription provisioned atomically.'
                );
            END;
            $fn$;
        $sql$;

        EXECUTE 'REVOKE ALL ON FUNCTION public.claim_and_provision_payment(TEXT, TEXT, JSONB) FROM PUBLIC, anon, authenticated';
        EXECUTE 'GRANT EXECUTE ON FUNCTION public.claim_and_provision_payment(TEXT, TEXT, JSONB) TO service_role';
    END IF;
END;
$migration$;

-- ── 4. Disable SVG Uploads on Tech News Logos Bucket (P0-06 Stored XSS) ─────
DO $migration$
BEGIN
    IF to_regclass('storage.buckets') IS NOT NULL THEN
        EXECUTE $sql$
            UPDATE storage.buckets
            SET allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp']
            WHERE id = 'tech-news-logos'
        $sql$;
    END IF;
END;
$migration$;
