# PAXI Savings Phase 1 Architecture

## Scope

Savings is implemented as an additive product module under Finance. Existing authentication, wallet, ledger, provider, and transaction authority remain the source of truth. The browser may request operations and render returned results, but it never writes wallet or savings balances directly.

## Accounting model

Each savings goal receives its own `paxi_ledger_accounts` row with `account_type = 'savings'`. Wallet-to-savings deposits post one negative wallet ledger line and one positive savings-goal ledger line. Savings-to-wallet withdrawals post one negative savings-goal line and one positive wallet line. A locked break posts the gross savings debit, net wallet credit, and positive fee-ledger line. Every completed operation also has one base `paxi_transactions` row of type `savings` and one specialized `paxi_savings_transactions` row.

The specialized row records the savings goal, operation kind, gross amount, server-calculated fee, net amount, status, public reference, idempotency operation identifier, and timestamps. The base transaction remains compatible with existing append-only ledger and history behavior.

## Goal rules

Goals belong to exactly one authenticated user. Normal goals can accept deposits and withdrawals while active. Locked goals can accept deposits while active, cannot be withdrawn before maturity, and become `matured` only from server-side time evaluation. The read RPC refreshes due maturity for the requesting user, and a database scheduler refreshes all due locked goals independently of browser activity. A closed goal cannot receive money and is not hard-deleted.

Early breaking is server-supported but controlled by `paxi_savings_product_configs`. The fee is stored as basis points in the canonical database configuration, with the requested 0.80% represented as 80 basis points. The frontend never calculates or authorizes a break and hides the action when the server reports it is disabled.

## Authorization and atomicity

Manual add-money, withdrawal, and break operations require the existing server-side transaction PIN verifier. Each operation validates the authenticated actor, goal ownership, account status, goal status, amount, balance, lock eligibility, server fee, and idempotency key. The operation locks the wallet before the goal, performs wallet and goal changes plus ledger and transaction inserts in one database transaction, and commits only when all steps succeed.

Repeated operation identifiers return the original authoritative result. Wallet and goal row locks serialize competing operations. Insufficient wallet or savings balances raise before any financial mutation. No client-supplied user ID, balance, fee, lock status, or authorization state is trusted.

## Auto-Save

Auto-Save configurations are server-owned records with active, paused, and cancelled states. Daily, weekly, and monthly schedules store the next run in `Africa/Lagos` by default and are evaluated by a database-native scheduled job rather than browser timers or local storage. Monthly dates that do not exist in a month run on that month’s last day. Each due configuration is claimed with row locking, advances its next run exactly once, records a dedupe-safe run, validates the account/goal/wallet, and either performs an idempotent wallet-to-savings movement or records a skipped/failed run without creating a negative balance.

## Spend & Save

Spend & Save configurations are independent from Auto-Save. The server accepts a percentage and safety limits, but only an explicitly supported spending transaction type may trigger a saving event. Savings deposits, withdrawals, internal transfers, bank transfers, refunds, reversals, failed transactions, fees, and other non-spending movements are excluded. No currently implemented PAXI transaction type is treated as eligible until a supported spending product explicitly calls the service-side hook. This prevents accidental savings on wallet or provider movements.

## Notifications and reads

Successful deposits, withdrawals, breaks, Auto-Save outcomes, Spend & Save outcomes, and maturity transitions create dedupe-safe in-app notifications after authoritative state transitions. User-facing RPCs return only the authenticated user’s goals, activity, configuration, notifications, and transaction details. Activity is paginated with bounded limits.

## Scheduler availability

The canonical project exposes `pg_cron` as an available Supabase extension. The migration installs it and schedules the service-owned Savings automation function every 15 minutes. If scheduling cannot be installed by the project’s extension policy, the function remains available for an approved server-side scheduler and the final report will mark background execution as conditional rather than claiming it is active.
