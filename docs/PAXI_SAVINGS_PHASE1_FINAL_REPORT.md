# PAXI Savings Phase 1 — Final Validation Report

**Date:** 25 August 2026  
**Canonical project:** `xbhfducgxdzpertcjdpy`  
**Scope:** Savings Phase 1 only. Paystack LIVE, bank providers, utilities, cards, merchant payments, withdrawals, and unrelated financial work were not started.

## Executive status

Savings Phase 1 is implemented and validated as a **server-authoritative foundation**. The canonical Supabase database contains the Savings schema, protected RPC boundary, RLS, audit rows, idempotency constraints, wallet/goal locking, maturity refresh, break-fee configuration, Auto-Save worker, Spend & Save foundation, history/details, and notifications. The browser never writes authoritative balances.

The release is **not a full-money-movement certification** because the authorized validation account had an authoritative Wallet balance of ₦0.00 and no controlled test funding was approved. No fake deposit, Paystack confirmation, manual adjustment, or external-money simulation was performed.

| Area | Status | Evidence and limitation |
|---|---|---|
| Savings schema and server RPCs | **PASS** | Canonical migrations applied through `phase1_savings_fk_indexes`; tables, functions, constraints, audit links, and RLS-enabled tables verified. |
| Savings summary and authenticated read path | **PASS** | Initial real-session summary failure was diagnosed as an aggregate return-type mismatch and corrected by `202608250025_phase1_savings_summary_type_fix.sql`; `/savings` then loaded the authoritative empty state. |
| Goal creation, normal/locked setup, and truthful zero-movement review | **PASS** | One normal goal and one future-dated locked goal were created in the real canonical project; both remained at ₦0.00 and the review state showed “Money moved now ₦0.00.” |
| Locked maturity and early-break rules | **PASS** for implementation/read behavior; **BLOCKED** for funded break settlement | Server maturity refresh, locked-state enforcement, server-returned break configuration, quote, fee, and net fields are present. A successful funded break was not attempted. |
| Direct authenticated table-write denial | **PASS** | A protected REST probe authenticated successfully; direct insert into `paxi_savings_goals` returned HTTP 403. No probe row was created. |
| Cross-user live isolation | **BLOCKED** | The disposable validation account was the only account used for live Savings access; no second-account cross-user read test was run. Ownership predicates and RLS are present in source/canonical policy state. |
| Successful Wallet↔Savings movement | **BLOCKED** | No authorized test funding was available and no balance mutation was approved. Zero-balance movement execution was not submitted. |
| Concurrency, atomicity, and successful idempotent replay | **BLOCKED** live; **PASS** implementation contracts | Wallet/goal row locks, immutable ledger linkage, operation uniqueness, and transactional RPC structure are covered statically. Live concurrent successful transfers require an explicitly funded, labelled test account. |
| Auto-Save schedule and worker plumbing | **CONDITIONAL PASS** | `pg_cron` is installed; `paxi-savings-automation` is active on `*/15 * * * *`; the worker returned a no-op success with zero due configurations. Successful funded execution and insufficient-balance run recording were not exercised. |
| Spend & Save foundation | **CONDITIONAL PASS** | Configuration, pause/resume, explicit eligible transaction types, limits, and duplicate-source protection validated. Current deployed transaction products do not expose an eligible spending hook, so execution is intentionally inactive until a supported product invokes it. |
| History, details, notifications, and empty states | **PASS** | Server-backed activity/detail/notification paths and truthful empty states validated in the real browser. |
| Local regression, security lint, foundation audit, and build | **PASS** | Security lint passed; full chained test suite passed; foundation validation passed 14 checks; front-door audit reported zero credential, hardcoded-auth, and demo-implementation hits; production build passed. |
| Supabase security advisor | **CONDITIONAL PASS** | Savings user-facing SECURITY DEFINER RPC warnings are expected for authenticated RPC access and retain ownership/authentication checks. Existing project-wide INFO/WARN findings for other modules remain outside Savings scope; this is not a clean zero-finding advisor result. |
| Supabase performance advisor | **CONDITIONAL PASS** | Savings unindexed-FK findings were removed by `202608250027_phase1_savings_fk_indexes.sql`. Remaining Savings INFO findings are unused indexes on empty or lightly used validation tables, not missing covering indexes. |

## Implemented server design

The canonical database now includes `paxi_savings_product_configs`, `paxi_savings_goals`, `paxi_savings_transactions`, `paxi_savings_auto_save`, `paxi_savings_automation_runs`, `paxi_spend_save_rules`, `paxi_spend_save_events`, and `paxi_savings_notifications`. Each Savings goal receives its own Savings ledger account; the existing Wallet model and reconciliation semantics were not replaced with a second Wallet row.

Sensitive movement is routed through the server RPC boundary. The transfer path validates authenticated identity, active account state, goal ownership, goal status, locked maturity, amount bounds, Wallet/Savings balance, product configuration, and PIN where required. Wallet and goal rows are locked in a consistent order. Savings transactions are linked to immutable core financial transactions and ledger entries, and operation identifiers are unique for idempotent retries. Browser roles have no direct table-write access.

Early break terms are returned by the canonical server quote path. The configured default is represented server-side as 80 basis points; the browser displays returned quote values and does not hardcode the final fee calculation. Maturity refresh is server-side and creates a deduplicated maturity notification and audit row.

Auto-Save supports daily, weekly, and monthly configurations. The monthly day rule uses the last valid day when the requested day does not exist in the selected month. Duplicate/concurrent workers are guarded by `FOR UPDATE SKIP LOCKED` and the `(auto_save_id, scheduled_for)` uniqueness constraint. The known invalid MD5-to-UUID operation construction was corrected with `gen_random_uuid()` in `202608250026_phase1_savings_automation_uuid_fix.sql`. The service-owned worker is scheduled through canonical `pg_cron`, not through browser timers, `setInterval`, `setTimeout`, or local storage.

Spend & Save accepts only explicit source transaction types `card_payment`, `merchant_payment`, and `purchase`, and only completed transactions. Savings deposits, Savings withdrawals, Wallet movements, refunds, reversals, failed transactions, fees, and undefined bank transfers are not guessed as eligible. Per-transaction, daily, and monthly limits plus unique source-transaction protection are enforced server-side.

## Implemented customer experience

The placeholder Savings screen was replaced with a real authenticated Savings home, goal creation flow, goal detail view, transaction detail route, activity list, notification list, Auto-Save configuration, and Spend & Save configuration. Normal and locked goals are distinct. Locked goals show maturity information and do not expose normal withdrawal before maturity; early break is shown only when the server says it is available.

The browser validation covered the empty state, creation of a normal goal, creation of a future-dated locked goal, activity-empty state, notification-empty state, Auto-Save setup/pause/resume/pause, Spend & Save setup/pause, and the Wallet entry path. The Savings goal review now shows an increasing projected balance for deposits and a decreasing projected balance for withdrawals. Invalid PIN feedback clears and shakes the keypad so retry remains possible.

## Canonical migrations applied

| Migration | Purpose | Result |
|---|---|---|
| `202608250022_phase1_savings.sql` | Savings schema, RPCs, RLS, ledger boundary, automation, Spend & Save, notifications | **PASS** |
| `202608250023_phase1_savings_config_read.sql` | Server-returned locked-break configuration in goal details | **PASS** |
| `202608250024_phase1_savings_break_quote.sql` | Server-authoritative break fee/net quote | **PASS** |
| `202608250025_phase1_savings_summary_type_fix.sql` | Align summary aggregate types with declared bigint RPC output | **PASS** |
| `202608250026_phase1_savings_automation_uuid_fix.sql` | Replace invalid MD5 text-to-UUID cast in Auto-Save worker | **PASS** |
| `202608250027_phase1_savings_fk_indexes.sql` | Add covering indexes for Savings foreign keys flagged by the advisor | **PASS** |

## Test and audit inventory

The dedicated `test:savings` suite contains eight passing checks covering schema/RLS/auditability, goal-versus-movement separation, PIN and lock authority, maturity/break terms, Auto-Save safety, Spend & Save exclusions, server-backed history/details/notifications/routes, and truthful UI boundaries. The full project chain also passed the existing authentication, financial engine, security hardening, Paystack, bank-transfer, utilities, UI, and auth regression suites without changing their scope.

The repository’s security lint scanned 173 text files. The foundation validator passed 14 checks. The final front-door audit reported zero credential hits, zero hardcoded-auth-value hits, and zero demo-implementation hits. The Vite production build completed successfully.

## Remaining blocked or conditional work

A successful add-money-to-Savings movement, withdrawal, early break, maturity settlement, concurrent transfer, and idempotent successful replay remain **BLOCKED** for live validation until the owner explicitly approves controlled internal development funding or provides a clearly labelled funded test account. This safeguard preserves the instruction not to fabricate deposits or alter real balances.

Auto-Save is **CONDITIONAL PASS** rather than fully certified because only the installed scheduler and a zero-due no-op worker invocation were exercised. Spend & Save is **CONDITIONAL PASS** because the current deployed transaction set intentionally has no eligible spending product hook. These conditions are explicit and are not represented as customer-facing false availability.

The Supabase security advisor continues to report expected warnings for authenticated users executing user-facing SECURITY DEFINER RPCs, plus existing project-wide findings outside Savings. Those warnings should be reviewed as a broader platform hardening task, not silently reclassified as a clean advisor result within this Savings phase.

## Explicit exclusions respected

No Paystack LIVE mode, bank provider operation, utility-provider purchase, card issuance, merchant-payment product, withdrawal-provider work, database reset, existing-data deletion, service-role exposure, fake deposit, fake external confirmation, or new financial phase was started.

## References

[1]: https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys "Supabase database linter: unindexed foreign keys"

[2]: https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable "Supabase database linter: authenticated SECURITY DEFINER function executable"

[3]: ./SAVINGS_PHASE1_ARCHITECTURE.md "PAXI Savings Phase 1 architecture decisions"

[4]: ./SAVINGS_PHASE1_LIVE_VALIDATION_NOTES.md "Sanitized live validation notes"
