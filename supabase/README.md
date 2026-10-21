# PAXI Supabase backend snapshot

This archive is a **partial backend and frontend snapshot**, not a complete Supabase project or a clean-database bootstrap. It omits original schema/base migrations and other deployed Edge Function sources. Apply SQL only after comparing the destination schema and migration ledger with this package.

## Included migrations

- `20260925124500_flutterwave_recipient_contract.sql` — customer-scoped recipient listing and profile contact RPCs.
- `20260925125000_flutterwave_recipient_domain_normalization.sql` — service-role Flutterwave recipient upsert/domain normalization.
- `20260925131500_align_nigerian_phone_normalizer.sql` — Nigerian phone normalization.
- `20260925140000_kyc_admin_notifications.sql` — **placeholder only**; no notification implementation.
- `202609260001_reconciliation_and_stale_submission_hardening.sql` — stale-submission recovery and utility reconciliation scheduling.
- `202609260002_normalize_reconciliation_cron_jobs.sql` — bank reconciliation and savings automation job normalization.
- `20260926000300_flutterwave_dva_customer_mapping_and_replay.sql` — aligns incoming Flutterwave charge webhook arguments, maps verified provider customer IDs to active accounts, and makes ignored-event recovery retryable.
- `20260926000400_flutterwave_active_receiving_accounts.sql` — only returns active NGN receiving accounts to account owners.

The last two migrations were applied to Supabase project `xbhfducgxdzpertcjdpy` and verified in its migration ledger. Cron migrations require `cron`, `net`, and `vault`; configure Vault `project_url` and `paxi_cron_secret` for the correct project before applying, and confirm the scheduled handlers validate `x-paxi-cron-secret`.

## Included Edge Functions

- `functions/flutterwave-virtual-account/index.ts`
- `functions/flutterwave-webhook/index.ts`
- `functions/kyc-submit/index.ts`
- `functions/admin-gateway/index.ts` — live gateway source snapshot with the approved two-origin CORS update.
- Shared modules under `functions/_shared/`

The latest reviewed live inventory lists Flutterwave VA v27 (JWT enabled), webhook v39 (JWT disabled, raw-body HMAC enforced in the handler), bank-transfer initiation v40 (JWT enabled), and status v44 (JWT enabled). The live admin gateway is **v86 (JWT enabled)**. Versions can change independently of this snapshot.

Server-only values—including `SUPABASE_SERVICE_ROLE_KEY`, Flutterwave client credentials, `FLUTTERWAVE_WEBHOOK_SECRET_HASH`, and KYC/bank-account encryption keys—must be configured as Edge Function secrets. This package contains no secrets.

## Frontend and deployment status

The package contains updated web, Android, and iOS static assets: Request Money uses the live recipient `id`, admin operations make one authenticated direct request without the missing Netlify proxy, and repeated menu items/UI copy were cleaned up. JavaScript syntax checks passed across the bundles. The web/admin layout changes remain local and have not been published; Android/iOS binaries have not been rebuilt or distributed.

The admin-gateway v86 CORS allowlist includes only the two default native WebView origins, `capacitor://localhost` (iOS) and `https://localhost` (Android), in addition to its existing production origins. Live preflight succeeded for both native origins and the customer/admin web origins. An unauthenticated POST from a newly allowed origin still returns 401; JWT verification and server-side admin authorization remain enabled. No wildcard origin was added.

Read `../LIVE_FLOW_AUDIT_20260927.md` for the full live contract review, exact checks, and limitations. No live payment/payout, wallet/ledger write, or customer-row inspection was performed. This backend snapshot cannot bootstrap a clean database; stage and integration-test changes before applying them to another project.
