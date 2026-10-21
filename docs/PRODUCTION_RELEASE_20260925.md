# PAXI Production Release — 2026-09-25

## Provider boundaries
- Flutterwave: personal PAXI receiving account numbers and outbound bank-transfer rail.
- Paystack: wallet funding/deposit rail.
- RizPay: utility purchases.
- Supabase/Postgres: authoritative wallet, holds, ledger, state machines, reconciliation and audit.

## Operational hardening
- Realtime is enabled for the core financial tables.
- Server receipt PDF generation is live behind authenticated Edge Function access.
- Outbound kill switch is live for bank, utility and card mutations.
- Stale submissions are promoted through existing server RPCs rather than direct customer-balance writes.
- Bank reconciliation runs every 15 minutes.
- Utility reconciliation runs every 10 minutes.
- Savings auto-save runs every 15 minutes.

## Safety
No fake balances, demo transactions, fabricated provider events, test KYC approvals, or artificial ledger entries were introduced into the production project.

## Remaining QA gate
Provider-failure and KYC-loop tests must be performed in a controlled sandbox/funded test environment before being marked as production-tested.
