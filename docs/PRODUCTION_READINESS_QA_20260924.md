# PAXI Production Readiness QA — 2026-09-25

## Completed and live
- [x] Server-authoritative wallet presentation retained.
- [x] `submission_unknown` presented as provider verification/reconciliation, not failure.
- [x] Retry is not introduced by the enhancement layer.
- [x] KYC 1 → 2 → 3 status presentation added.
- [x] Raw BVN/NIN is not read or displayed by the enhancement layer.
- [x] Friendly backend error map added for common PostgreSQL/RPC codes.
- [x] Cooling-off countdown support added for elements exposing `data-cooling-off-until`.
- [x] Supabase Realtime publication enabled for `paxi_transactions`, `paxi_wallets`, `paxi_deposits`, `paxi_utility_purchases`, and `paxi_bank_transfer_attempts`.
- [x] Realtime client refresh path added with polling/focus/online fallback.
- [x] Pay security rail added without duplicating financial writes.
- [x] Server receipt PDF Edge Function deployed as `paxi-receipt-pdf` with JWT protection.
- [x] Outbound kill switch deployed to the Paystack bank-transfer, Flutterwave bank-transfer, utility-purchase, and card mutation paths.
- [x] Utility reconciliation cron deployed (`paxi-utility-reconciliation-sweep`, every 10 minutes).
- [x] Stale-submission recovery cron deployed (`paxi-stale-submission-recovery`, every 5 minutes).
- [x] Bank reconciliation worker normalized to `paxi-bank-reconciliation-sweep`, every 15 minutes.
- [x] Savings auto-save worker normalized to `paxi-savings-auto-save-sweep`, every 15 minutes.
- [x] Live admin dispute provider attribution now prefers the actual `paxi_bank_transfer_attempts.provider` field.
- [x] Active bank-recipient listing now server-filters to the Flutterwave outbound rail.
- [x] Provider UX updated: Flutterwave is the primary send/receive rail; Paystack is an optional extra wallet-deposit method.

## Live database/provider separation checks
The connected production Supabase project returned zero rows for:
- users with both active Flutterwave and Paystack receiving accounts
- Paystack outbound bank transfers created in the previous seven days
- non-Paystack funding attempts created in the previous seven days
- stale Flutterwave VA provisioning records older than 30 minutes

## Cron evidence
Before normalization, the legacy bank reconciliation and savings jobs were executing successfully. Their latest recorded runs were successful at 07:00 UTC on 2026-09-25. The production job names have now been normalized without duplicating workers. `paxi-stale-submission-recovery` has also executed successfully at 07:05 UTC.

The normalized bank and savings jobs have now executed successfully on their natural schedules. Latest observed successful runs: bank reconciliation 07:45 UTC, savings auto-save 07:45 UTC, utility reconciliation 07:50 UTC, stale-submission recovery 07:50 UTC on 2026-09-25. No manual force-trigger was used.

## Not fabricated / not force-executed
The following have not been marked as passed because performing them directly against production would require a real customer transaction or provider-side sandbox/funded test environment:
- provider timeout → `submission_unknown` → final reconciliation state
- utility timeout → reconciliation → electricity token receipt
- Flutterwave sandbox virtual-account provisioning
- actual bank-recipient cooling-off enforcement with a controlled account
- actual RizPay electricity/cable customer verification immediately before PIN authorization
- KYC admin resubmission → user re-upload → approval
- PDF receipt download from a newly completed real transaction

These are deployment/QA gates, not reasons to fabricate customer data or mutate production records.
