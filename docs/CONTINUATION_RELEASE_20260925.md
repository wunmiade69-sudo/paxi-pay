# PAXI Continuation Release — 2026-09-25

## Product rail clarification

- Flutterwave is the **primary PAXI send/receive rail**: personal PAXI account number provisioning and outbound bank transfers.
- Paystack is an **optional extra deposit method** for Add Money. It is not required for receiving money and is not the primary outbound bank-transfer rail.
- The app must never silently create a second receiving account when Flutterwave provisioning is uncertain.

## Production changes in this continuation

- Active bank-recipient listing is now server-filtered to `provider = flutterwave` (legacy/null provider rows are not used by the active outbound transfer picker).
- Provider-role UI now describes Flutterwave as primary send/receive and Paystack as an optional extra deposit method.
- Cron schedules are active and have executed successfully on their natural schedules.
- No customer financial rows were created, deleted, or manually changed for QA.

## Cron evidence observed

- `paxi-bank-reconciliation-sweep`: successful runs at 07:15, 07:30 and 07:45 UTC.
- `paxi-savings-auto-save-sweep`: successful runs at 07:15, 07:30 and 07:45 UTC.
- `paxi-utility-reconciliation-sweep`: successful runs at 07:30, 07:40 and 07:50 UTC.
- `paxi-stale-submission-recovery`: successful runs at 07:40, 07:45 and 07:50 UTC.

## Deliberately not simulated

No provider timeout, real-money transfer, synthetic webhook, fake KYC decision, or artificial ledger mutation was used to make QA appear green. Controlled provider sandbox or dedicated non-production environments are required for those transaction-path tests.
