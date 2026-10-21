# PAXI Release 9.10 — Ninja Identity + Face/Liveness KYC

Date: 2026-09-19

## Purpose

Release 9.10 makes Ninja the active identity-verification provider for PAXI KYC while keeping PAXI as the authoritative customer/KYC state owner.

Architecture:

- **Ninja:** identity registry match + hosted selfie/liveness verification.
- **PAXI:** customer identity record, encrypted BVN/NIN vault, KYC state machine, audit trail and final approval state.
- **Flutterwave:** downstream NGN banking rail; it consumes a verified BVN/NIN only after PAXI KYC approval.

## Research basis

Implementation follows the current Ninja API documentation for:

- Environment-specific API base URLs and Bearer server authentication.
- Hosted KYC flow links at `POST /api/flows/:id/links`.
- `customer_ref` correlation.
- Signed `verification.completed` webhooks using `X-Ninja-Signature`, HMAC-SHA256 over the raw request body.
- Stable `event_id` delivery deduplication.
- Hosted outcomes including `verified`, `review`, `mismatch`, `not_found`, `underage`, `face_mismatch` and `liveness_failed`.
- Direct `POST /api/identity/identify` with `mode=verify` for exact identity reconciliation.

The customer redirect is treated only as UX. A signed webhook is authoritative for the hosted verification outcome.

## Why PAXI performs an exact-ID reconciliation

Ninja's hosted verification webhook intentionally does not contain the customer's ID number or typed values. PAXI therefore cannot safely assume that a successful hosted session verified the exact BVN/NIN originally submitted to PAXI.

After a hosted `verified` (or `review`) webhook:

1. PAXI locates the encrypted BVN/NIN belonging to the locked KYC submission.
2. PAXI decrypts it only inside the service Edge Function.
3. PAXI calls Ninja's direct `mode=verify` endpoint with that exact ID, PAXI legal name and date of birth.
4. Only an accepted/verified result upgrades `identity_check_status` to `verified`.
5. A rejected result rejects the KYC submission.
6. A review result becomes `manual_review` and cannot auto-approve.

This prevents a user from completing a valid Ninja verification against a different identity number from the number submitted to PAXI.

## Database changes

Migration: `20260919040000_release10_ninja_kyc.sql`

Adds provider state to `kyc_submissions` and introduces two service-only tables:

- `paxi_ninja_kyc_links` — encrypted hosted URLs and provider session metadata.
- `paxi_ninja_webhook_events` — signed webhook receipts, deduped by stable `event_id`.

The existing encrypted `paxi_kyc_identity_secrets` table from Release 9.9 remains service-only and is reused for BVN/NIN reconciliation and later Flutterwave account provisioning.

## State and uncertainty controls

- Link creation uses an atomic claim before calling Ninja.
- A timeout/5xx after a provider POST becomes `submission_unknown`.
- PAXI never blindly POSTs a second verification request after an uncertain provider result.
- Completed links are not recreated for the same submission.
- Expired pending links are marked expired before another attempt can be considered.
- Webhooks are authenticated before JSON parsing and deduplicated by `event_id`.
- Sandbox webhook events are recorded but cannot approve a live PAXI KYC state.
- `review` is not treated as failure; it remains a distinct review/manual-review path.

## Hosted flow configuration required in Ninja

Create/configure separate BVN and NIN flows in the Ninja dashboard for each environment.

Each production flow should be configured to match PAXI's policy, including:

- the appropriate `id_types` value;
- customer-entered identity information as required by the flow;
- `selfie_required=true`;
- `liveness_required=true`;
- appropriate age and acceptance/review thresholds;
- business-sourced first/last name fields where configured by PAXI;
- PAXI production redirect URL;
- PAXI `ninja-webhook` URL;
- the flow-specific webhook signing secret.

Sandbox and live flows are separate. Do not put a live signing secret in the sandbox deployment or vice versa.

## Required server-side secrets

Set these only as Supabase Edge Function/server secrets:

- `NINJA_MODE`
- `NINJA_BASE_URL`
- `NINJA_SECRET_KEY`
- `NINJA_BVN_FLOW_ID`
- `NINJA_NIN_FLOW_ID`
- `NINJA_BVN_WEBHOOK_SECRET`
- `NINJA_NIN_WEBHOOK_SECRET`
- `PAXI_KYC_ENCRYPTION_KEY`
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `PAXI_APP_URL`

No `NINJA_*` secret is required by the React client.

## Webhook deployment requirement

The Ninja webhook endpoint must be reachable without Supabase JWT authentication because Ninja authenticates the delivery using the flow signing secret instead.

Endpoint:

`https://<project-ref>.supabase.co/functions/v1/ninja-webhook`

Configure that function as the public webhook endpoint in the Supabase deployment configuration/dashboard while retaining signature verification inside the function. The customer-facing `ninja-kyc` function remains authenticated.

## Sandbox validation path

Use Ninja's sandbox flows and documented sandbox identity numbers. Confirm:

1. PAXI creates a customer-specific Ninja link.
2. The hosted verification completes.
3. Ninja sends `verification.completed`.
4. PAXI accepts the raw-body HMAC and stores the event.
5. A duplicate delivery does not repeat the state transition.
6. PAXI performs the exact-ID reconciliation.
7. A verified reconciliation changes the PAXI profile to `verified`.
8. A mismatch/rejection remains rejected.
9. An uncertain provider request remains `submission_unknown` without an automatic duplicate request.

No real customer ID or real money should be used for sandbox validation.

## Production gate

Code and regression validation pass in this release, but production KYC is **not** considered live-verified until:

- the Ninja production account/flow is approved and configured;
- production signing secrets are installed server-side;
- the public webhook is reachable and returns 2xx after signature validation;
- a controlled production verification is completed successfully;
- exact-ID reconciliation is observed in the PAXI database;
- operator/audit records are confirmed;
- Flutterwave static-account provisioning is tested only after PAXI KYC is verified.
