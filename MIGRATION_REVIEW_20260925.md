# PAXI migration and Flutterwave flow review — 2026-09-25

> Historical status as of 2026-09-25. For the later live function deployments, current production flow checks, and frontend publication status, see [LIVE_FLOW_AUDIT_20260926.md](LIVE_FLOW_AUDIT_20260926.md).

## Live-schema finding (read-only)

The uploaded archive lacked the Flutterwave webhook source, although the target Supabase project has an active `flutterwave-webhook` Edge Function. Its verified charge handler called `paxi_credit_flutterwave_dva_payment` with `p_provider_customer_id`; the live Postgres function signature did not define that parameter. Flutterwave v4's documented charge payload may omit a virtual-account ID, so the provider customer ID is the needed lookup key for the user's static account. The RPC mismatch could make signed, verified incoming-charge events fail before the wallet ledger is credited.

The live virtual-account-events table already has unique indexes for provider event ID, provider transaction code, and provider reference. The credit path can safely use the provider charge ID as the shared idempotency key across webhook and manual requery. Read-only inspection found zero duplicate provider/customer mapping groups in `paxi_virtual_accounts`.

## Changes made

- Added `20260926000300_flutterwave_dva_customer_mapping_and_replay.sql`: adds an index for Flutterwave customer-to-account lookup; replaces the incoming DVA RPC with a customer-ID argument matching the webhook; serializes processing per provider charge; rejects conflicting identifiers; maps provider customer IDs to active NGN accounts; and lets previously ignored, unmapped events be reused on a later verified retry. The function still credits only through `paxi_credit_flutterwave_dva_deposit` and requires provider-verification metadata.
- Updated the manual requery caller to pass the provider customer ID and verified-provider marker, so webhook and requery invoke the same SQL contract.
- Restored `flutterwave-webhook/index.ts` to this archive, preserving signed raw-body verification, provider-side charge/transfer lookups, amount/currency checks, and outbound transfer status RPC handling.
- Added `20260926000400_flutterwave_active_receiving_accounts.sql` so account-list RPCs do not expose pending or suspended receiving accounts as active destinations.
- Updated the Supabase README and release documentation with implementation details, prerequisites, and staging gates.
- Prior earlier review changes remain: null-safe authorization/input checks for recipient upsert, Vault-based project URLs in cron migrations, recovery checks, and the unresolved placeholder-only KYC notification migration.

## Source basis

The deployed webhook source, live RPC definitions, table indexes, constraints, migration ledger, and deployed Edge Function states were inspected through read-only Supabase tools. Flutterwave's official v4 webhook and bank-transfer docs were reviewed:

- https://developer.flutterwave.com/v4/docs/webhooks
- https://developer.flutterwave.com/v4/docs/pay-with-bank-transfer

The v4 docs specify the `flutterwave-signature` HMAC-SHA256/base64 signature over the raw body, a `charge.completed` event, and charge re-verification via `GET /charges/{id}` before delivering value. They describe three retries, 30 minutes apart, when retries are enabled.

## Validation and limits

- All eight migration SQL files passed PostgreSQL grammar parsing; both new PL/pgSQL function bodies passed the PL/pgSQL parser; the restored webhook and edited virtual-account handler passed TypeScript syntax transpilation.
- Read-only duplicate checks found zero duplicate provider/customer mapping groups, zero duplicate Flutterwave account-ID groups, and zero duplicate active provider-customer groups in the inspected live project.
- Both approved migrations applied successfully to project `xbhfducgxdzpertcjdpy`. The migration ledger records `flutterwave_dva_customer_mapping_and_replay_20260926000300` and `flutterwave_active_receiving_accounts_20260926000400`.
- Post-apply checks confirmed the 11-argument service-role-only credit RPC, the account-list/requery RPC signatures and grants, and both uniqueness indexes in the live schema.
- No Edge Function was deployed or modified remotely; the restored local webhook and adjusted manual-requery source still need a separate function deployment. No Flutterwave payment or customer-data operation was performed.
- No Flutterwave API call, test payment, customer-row read, wallet/ledger write, or real-money operation was performed.
- SQL grammar parsing cannot confirm function/table dependency correctness, runtime behavior, grants in the target environment, Edge Function secrets, provider dashboard settings, or migration ordering. Verify these against the destination before applying.
- The uploaded source remains a partial project snapshot. Its foundational migrations are missing, and `20260925140000_kyc_admin_notifications.sql` is comments only; it does not implement the documented notifications.
- All forward migrations should first be applied and integration-tested against a disposable/staging database. Deploy webhook code only after the staging event tests pass.

## Deployment prerequisites

Before applying cron migrations, enable `cron`, `net`, and `vault`, set Vault `project_url` to the correct Supabase HTTPS origin and set `paxi_cron_secret` to the value expected by the invoked handlers. Before deploying the webhook, configure `FLUTTERWAVE_WEBHOOK_SECRET_HASH`, Flutterwave client credentials, and the provider dashboard URL. Keep webhook JWT verification disabled only because the body HMAC check is enforced inside the handler.
