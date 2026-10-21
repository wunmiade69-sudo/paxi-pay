# PAXI Production-Only Hardening — 2026-09-25

## Rule
This release introduces no demo financial state, fake provider outcomes, fake deposits, simulated ledger writes, synthetic KYC decisions, or browser-side balance mutation.

## Provider boundaries
- **Flutterwave:** PAXI personal receiving-account / account-number provisioning and the existing Flutterwave bank-transfer rail.
- **Paystack:** PAXI wallet deposits/funding.
- **RizPay:** utility purchases and utility-status reconciliation.
- **Supabase/PAXI:** server-authoritative wallet, holds, ledger and state-machine decisions.

## Live production changes applied
1. Supabase Realtime publication includes `paxi_transactions`, `paxi_wallets`, `paxi_deposits`, `paxi_utility_purchases`, and `paxi_bank_transfer_attempts`.
2. `paxi-receipt-pdf` Edge Function deployed with JWT verification enabled. It obtains the transaction from `paxi_get_server_receipt()` and generates a PDF; it never accepts client-supplied financial facts.
3. `utilities-status` accepts either a normal authenticated customer JWT or the service-only `x-paxi-cron-secret` path used by the scheduled reconciliation worker. Public callers without either credential are rejected.
4. Outbound kill-switch support is deployed in bank-transfer initialization, utility purchase, and card mutation Edge Functions through `PAXI_OUTBOUND_DISABLED`.
5. Stale `submitting` bank/utility states are transitioned through the existing `paxi_mark_*_submission_unknown` RPCs, never through direct table status mutation.
6. Utility reconciliation runs every 10 minutes for due rows; stale submission recovery runs every 5 minutes.
7. Existing bank reconciliation and savings scheduler jobs were preserved and not duplicated.

## Important non-actions
- No customer balance was changed for this hardening release.
- No transfer, deposit, utility purchase, card issuance, KYC approval, webhook event, or provider call was fabricated.
- No real-money transaction was executed merely to produce a QA result.

## Operational kill switch
Set `PAXI_OUTBOUND_DISABLED` as a Supabase Edge Function secret when an operation must be paused. Supported values include `bank`, `utility`, `cards`, `all`, or a comma-separated combination. Leaving the variable unset keeps normal behavior.

## Validation performed
- Realtime publication queried and verified.
- Scheduled jobs queried and verified active.
- New stale-recovery function exists with `service_role` execute only.
- Edge Functions deployed successfully where noted above.
- Frontend enhancement JavaScript syntax checked in web, Android, and iOS copies.
- Final project archive integrity checked.

## Validation not fabricated
Provider timeout, webhook resolution, KYC resubmission, real deposit credit, real utility purchase, and real-money bank-transfer scenarios require actual provider-driven or controlled non-destructive environments. They are not marked as passed solely from static inspection.
