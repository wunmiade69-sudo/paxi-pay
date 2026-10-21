# PAXI Release 9.9 — Flutterwave NGN Bank Rail

## Scope

This release moves PAXI's Nigerian bank-transfer and personal receiving-account UI from the legacy Paystack bank rail to Flutterwave v4 while retaining existing Paystack card/checkout funding code. PAXI remains authoritative for wallet balances, holds, transaction state, double-entry ledger entries, and reconciliation decisions.

Flutterwave v4 is used only from Supabase Edge Functions. The browser never receives the Flutterwave client secret, webhook secret, BVN/NIN plaintext, or raw beneficiary account number.

## Customer-facing provider roles

- **Flutterwave personal NGN receiving account:** provisioned after approved KYC and user consent.
- **Paystack Add Money:** optional checkout-backed wallet funding; separate from Flutterwave's personal receiving account.
- **Outbound bank transfers:** Flutterwave rail, separate from Paystack checkout.

## Money movement paths

### Personal receiving account and incoming funding

`flutterwave-virtual-account` provisions a static NGN account through server-only Flutterwave v4 APIs, persists it in `paxi_virtual_accounts`, and displays only active accounts to the authenticated owner. Uncertain account-creation results are reconciled using the original provider reference/idempotency key rather than creating duplicate accounts.

`flutterwave-webhook` verifies the raw-body `flutterwave-signature` (HMAC-SHA256/base64) and fetches the charge from Flutterwave before crediting. The handler passes the verified provider customer ID into `paxi_credit_flutterwave_dva_payment`; the SQL maps it to the user's active static receiving account and applies the credit through the existing PAXI ledger RPC. The customer ID is necessary because the Flutterwave v4 charge example does not guarantee a virtual-account ID.

The signed webhook and user-triggered requery share the charge transaction ID as the idempotency key. An event initially ignored because the account mapping is unavailable stays retryable; once the account/customer mapping is present, a later verified retry/requery can reuse that event and create one deposit. A successful credit remains deduplicated.

### Outbound bank transfer

The customer UI uses Flutterwave's bank directory and account-resolution endpoints. A bank transfer is prepared through a Flutterwave-specific Postgres RPC and then authorized by the existing PAXI transaction-PIN and hold controls. `flutterwave-bank-transfer-initiate` submits using the persisted provider reference/idempotency key, while webhook/status reconciliation validates provider evidence before ledger settlement.

Timeout, HTTP 409 ambiguity, throttling, provider 5xx, or unreachable-provider responses must not trigger a second payout submission automatically. Unknown payouts remain in a reconciliation state until the original transfer can be confirmed.

## Database additions in this snapshot

- `20260926000300_flutterwave_dva_customer_mapping_and_replay.sql` adds the provider-customer lookup index, replaces the incoming credit RPC with a customer-ID-aware and retry-safe implementation, and returns the customer ID to the authenticated manual-requery flow.
- `20260926000400_flutterwave_active_receiving_accounts.sql` makes the account-list RPC expose active NGN accounts only.

These are forward migrations against an existing schema, not base-schema creation. The original Release 9 bank-rail migration is absent from this archive; verify all referenced tables/columns and migration versions against the destination before applying.

## Security and provider configuration

- The webhook uses `verify_jwt: false` because the provider cannot send a Supabase user JWT; it enforces the configured raw-body signature itself.
- Service-role keys and provider secrets are server-only.
- Account ownership is resolved on the server from verified provider account/customer identifiers.
- Credits are applied through the PAXI ledger RPC, not by trusting client balances or webhook fields.
- Raw payout beneficiary account numbers and KYC identities remain in encrypted server-side storage.

Configure these as Supabase Edge Function secrets: `FLUTTERWAVE_CLIENT_ID`, `FLUTTERWAVE_CLIENT_SECRET`, `FLUTTERWAVE_BASE_URL`, `FLUTTERWAVE_MODE`, `FLUTTERWAVE_WEBHOOK_SECRET_HASH`, `PAXI_KYC_ENCRYPTION_KEY`, `PAXI_BANK_ACCOUNT_ENCRYPTION_KEY`, `PAXI_BANK_ACCOUNT_HASH_SECRET`, and `PAXI_APP_URL`. `FLUTTERWAVE_VA_BANK_CODE` is optional where a specific issuing bank is required.

Configure Flutterwave's webhook URL as:

`https://<SUPABASE_PROJECT_REF>.supabase.co/functions/v1/flutterwave-webhook`

Official contract references reviewed 2026-09-25:

- https://developer.flutterwave.com/v4/docs/webhooks
- https://developer.flutterwave.com/v4/docs/pay-with-bank-transfer

## Deployment/testing gates

1. Confirm the target migration ledger and existing schema dependencies.
2. Apply the new migrations to staging first.
3. Deploy the restored/fixed webhook source with JWT verification disabled and signature verification enabled.
4. Verify static-account/customer mapping with a Flutterwave sandbox charge event.
5. Test one signed webhook, duplicate webhook, requery-vs-webhook race, and an unmapped event followed by a mapping recovery.
6. Test bank-recipient resolution, PIN/hold authorization, outbound success/failure/reversal, and uncertain submissions.
7. Reconcile provider and PAXI records before production enablement.

The two migrations in this review were applied successfully to Supabase project `xbhfducgxdzpertcjdpy`. The restored/fixed webhook and manual-requery Edge Function source has not been deployed. No real-money provider call or customer-data operation was performed. Deploy the function code and run the staging integration gates above before relying on the complete updated webhook/requery flow.
