> **Historical snapshot:** this report is superseded by [the current 2026-09-27 audit](LIVE_FLOW_AUDIT_20260927.md). Use the current report for live routing, CORS, deployment, and validation status.

# PAXI live money-movement and frontend audit — 2026-09-26

## Executive summary

The live Supabase database and Flutterwave Edge Functions have **compatible deposit-credit and bank-transfer contracts**. The PAXI-to-PAXI request backend also has the expected authenticated search/create/accept path. However, the currently served Netlify frontend still contains older Request Money and admin bundles. Corrected web, Android, and iOS bundles are included in this package, but **they have not been published**: the Netlify connector is disabled in this session and no Netlify CLI token is available.

This audit verifies source/schema wiring and safe endpoint behavior; it is **not an end-to-end payment certification**. No payment, payout, wallet write, or customer-row inspection was performed.

## Flutterwave incoming deposits

- Live Edge Functions are active: `flutterwave-webhook` v39 (JWT disabled; the handler authenticates the raw webhook body with its Flutterwave HMAC signature) and `flutterwave-virtual-account` v27 (JWT enabled).
- The live `paxi_credit_flutterwave_dva_payment` RPC has the expected 11 arguments, including `p_provider_customer_id`. It is executable by `service_role` only, requires `verified_from_provider=true`, and requires valid NGN amount and provider identifiers.
- The RPC maps verified provider account/customer IDs to an active user receiving account, serializes concurrent processing by provider charge, and calls the underlying service-only deposit ledger-credit RPC. The credit routine updates wallet balance and balanced ledger entries inside the database transaction; duplicate events are guarded.
- The webhook re-queries a charge from Flutterwave before crediting. Manual requery sends the verified marker and provider customer ID; the live VA function deployment was previously verified with that marker and a successful-requery requirement.
- **Runtime limitation:** live schema and source are aligned, but no signed provider event or genuine incoming payment was generated. Actual provider credentials, webhook dashboard delivery/retry settings, and settlement behavior under a real charge remain untested.

## Flutterwave bank transfers

- Live `flutterwave-bank-transfer-initiate` v40 and `flutterwave-bank-transfer-status` v44 are active with JWT verification enabled. Browser CORS preflight from `https://paxi-pay1.netlify.app` returned 204 for both. Unauthenticated POST probes returned 401; no transfer was initiated.
- The live prepare RPC is provider-specific and requires an owned, active, verified Flutterwave recipient. It applies risk/limits, idempotency, and balance checks. PIN authorization places a hold before provider submission.
- Provider submission uses an idempotency key and claims the transfer once. Ambiguous/timeout responses are marked for reconciliation rather than automatically resubmitted. Status and webhook handling re-query Flutterwave and compare transfer ID, reference, amount, and NGN currency before completing, releasing, or reversing ledger state.
- **Runtime limitation:** no bank account, PIN, wallet mutation, Flutterwave payout, or provider reconciliation was tested. The source/SQL path is internally consistent, but live payout credentials/provider acceptance and settlement are not certified here.

## Request Money between PAXI users

- Live `paxi_search_recipients` returns an `id` field (not `user_id`). The authenticated create RPC takes that UUID as `p_payer_user_id`; acceptance is through `paxi_accept_payment_request(request_id, pin)`, which calls the normal PIN-protected PAXI transfer path.
- Authenticated users can select requests under RLS. The payment-request table has no direct UPDATE grant to authenticated users, so request acceptance cannot bypass the protected acceptance RPC through a table update.
- The production web chunk still passed `o.user_id` even though the recipient search returns `o.id`; that would send an empty payer ID and fail request creation. It also referenced an unselected `reference` display property. The web, Android, and iOS bundles are corrected to submit `o.id` and display the existing request ID.
- These corrected chunks pass JavaScript syntax validation. They are **not yet deployed**, so the current public web bundle still has the mismatch.

## Admin frontend/backend connection

- Live `admin-gateway` v85 is active with JWT verification. It authenticates the user, checks administrative authorization and rate limits, then routes through an operation allowlist.
- All 38 admin operation names in the local frontend match the live allowlist. The original same-origin proxy path depends on `/api/admin-gateway`; direct Supabase requests are also supported for the registered production origin.
- The admin UI previously retried write operations through the proxy after certain direct-request failures, risking a duplicate administrative mutation if a response was lost after the server acted. The revised web/Android/iOS bundles send all 23 mutating operations once to the authenticated backend rather than falling through to a second submission. Read calls retain their existing behavior.
- Modified bundles pass JavaScript syntax validation. The production web admin bundle still differs from this corrected local copy and has not been published.

## Changes in this package

- Updated Request Money web, Android, and iOS bundles to use the actual recipient UUID and a valid request identifier display.
- Updated admin web, Android, and iOS bundles so every mutating operation is routed once without a retry path that could duplicate an action; confirmed frontend operation names against the live gateway allowlist.
- Existing Flutterwave migration, webhook/VA fixes, and Supabase notes remain included.

## Verification limits and next step

- Live checks were read-only except harmless unauthenticated endpoint probes and CORS preflights. No financial operation or customer record was read or changed.
- No end-to-end test against an actual Flutterwave charge/payout or authenticated customer session was performed. Do not describe these flows as payment-certified until tested in staging with provider sandbox credentials and then monitored in production.
- The production Netlify-served Request Money and admin assets differ from the fixed local release. The existing Netlify connector is present but disabled; publishing is blocked until that connector is enabled/authorized. Mobile source projects are partial snapshots; the modified mobile web assets are bundled here, but native binaries were not rebuilt or distributed.
