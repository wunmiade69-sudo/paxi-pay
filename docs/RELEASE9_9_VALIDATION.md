# PAXI Release 9.9 — Flutterwave NGN Bank Rail Validation

Date: 2026-09-19

## Scope

Release 9.9 adds a Flutterwave v4 NGN banking rail for:

- Static/reusable PAXI receiving accounts
- Incoming bank-transfer deposits with signed webhooks and exactly-once ledger credit
- Nigerian bank directory synchronization
- Server-side account-number/name resolution
- Outbound NGN bank transfers
- Transfer webhooks, status polling and conservative reconciliation
- KYC-gated account provisioning with server-only encrypted BVN/NIN storage

PAXI remains the authoritative wallet and ledger. Paystack code remains present for existing, separate funding/card paths.

## Initial codebase audit

The uploaded Release 9.8 package already contained a Paystack DVA and Nigerian bank-transfer implementation. The browser bank flow, receiving-account flow, server RPCs, holds and double-entry ledger were inspected before changes.

The uploaded source package contains no Ninja API integration. Existing KYC uses the PAXI KYC + FaceIO path. Release 9.9 does not invent a Ninja integration or silently replace the existing KYC provider. It adds a secure server-only encrypted BVN/NIN copy for approved KYC records so the Flutterwave provisioning flow can supply an identity value without exposing it to the browser.

## Flutterwave research basis

Implementation follows current Flutterwave v4 documentation for OAuth authentication, static virtual accounts, account resolution, direct transfers, idempotency/trace headers and webhook verification.

The v4 transfer examples use NGN major units in the provider request. PAXI therefore converts its integer minor-unit ledger amount (kobo) to provider NGN major units for outbound calls and converts provider amounts back to minor units before any ledger mutation.

Webhook processing is signature-gated and idempotent. An authenticated but unprocessable webhook returns 5xx so it can be retried; unauthenticated/invalid signatures cannot mutate financial state.

## Key safety behavior

1. Static account creation requires approved KYC, verified identity status, verified face authenticity status, and explicit receiving-account consent.
2. BVN/NIN ciphertext is stored in a service-only table and never returned to the browser.
3. Raw beneficiary account numbers are encrypted server-side; browser-visible recipient records expose only last four digits and verified name.
4. Provider transfer IDs are stored as strings so Flutterwave `trf_...` IDs do not depend on the legacy numeric Paystack field.
5. A network timeout or ambiguous Flutterwave submission becomes `submission_unknown`; PAXI does not automatically POST a second transfer.
6. A status check can query an existing provider transfer ID, but an unknown transfer with no provider transfer ID is not resubmitted and is returned for reconciliation/manual review.
7. Amount, currency, reference and provider transfer ID are validated before financial completion.
8. Incoming deposit credits are exact-once protected by provider event/transaction/reference state and the ledger transaction ID.

## Regression evidence

- `npm test`: 165/165 passed.
- `npm run lint`: passed; 331 text files scanned.
- `npm run validate:foundation`: passed; 19/19 checks.
- Edge Function TypeScript syntax parse: 32/32 files passed.
- `node --check tests/release99-flutterwave-bank-rail.test.mjs`: passed.

## Environment limitation

The uploaded package did not contain `node_modules`. A dependency-install attempt could not complete because registry/network access was unavailable in the build environment. Therefore `npm run build` could not execute because the local `vite` binary was unavailable.

Supabase CLI/psql were also not available in the environment, so the new migration could not be applied to a disposable PostgreSQL/Supabase database here. This means migration execution, live Edge Function deployment, Flutterwave sandbox calls, webhook delivery, external-bank deposit, and real-money transfer settlement remain deployment/test-environment gates.

## Release 9.8 preservation check

Compared with the uploaded Release 9.8 package:

- Deleted files: 0
- Added files: 11
- Modified files: 9

The changes are additive around the bank rail and KYC provisioning boundary; existing utility/card/rewards/savings code remains in place.
