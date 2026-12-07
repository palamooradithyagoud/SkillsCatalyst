# Supabase Migration Policy & Historical Baseline Notes (`P0-08`)

## Historical Baseline (`20260904` – `20261114`)
- Historical migrations from `20260904` through `20261114` alongside `supabase/production/01_*`–`16_*` were already applied to the live database and recorded in `supabase_migrations.schema_migrations`.
- **Do not rename or rewrite historical `202609*`–`202611*` filenames in place**, as doing so breaks applied-version tracking against live environments.
- When bootstrapping a **brand-new empty Postgres / Staging instance**, apply `supabase/production/01_*.sql`–`16_*.sql` (base DDL) and replay additive migrations from `20261207_*.sql` onward (verified idempotent via `to_regclass` / `IF NOT EXISTS`).

## Forward Migration Guardrails (All Migrations `>= 20261207`, enforced in CI)
1. **Unique Chronological Prefix:** Every new migration filename must use a unique `YYYYMMDD_` or `YYYYMMDDHHMMSS_` prefix so lexical order matches execution order (`no same-day prefix collisions`).
2. **Idempotency:** Use `CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`, `DROP INDEX IF EXISTS`, and guarded `DO $$ ... END $$;` blocks.
3. **No Unfiltered Bulk DML:** Never issue `UPDATE` or `DELETE` without an explicit `WHERE` predicate inside schema migrations.
4. **No Duplicate Index Creation:** Prefer composite indexes covering leading equality columns cleanly rather than redundant single-column indexes (pruned via `20261210_drop_redundant_indexes.sql`).

## Cloud Disaster Recovery Runbook (Owner Ops)
1. Upgrade the production Supabase project to **Pro + Point-in-Time Recovery (PITR)** (`target RPO <= 5m`).
2. Maintain a dedicated **Staging** Supabase project matching production schema (`20261207+` applied first on staging).
3. Perform periodic automated logical backups (`pg_dump --format=custom --no-owner`) and quarterly staging restore drills.
