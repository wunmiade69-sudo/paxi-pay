# PAXI Savings Phase 5B — No-Funded Validation Report

**Status:** **CONDITIONAL PASS for non-funded private-beta validation; NO-GO for funded financial execution**  
**Canonical Supabase project:** `xbhfducgxdzpertcjdpy`  
**Scope:** Savings Phase 5B validation and hardening only. No customer funds, fake deposits, provider confirmations, Paystack LIVE activity, bank transfers, utilities, cards, merchant payments, or unrelated feature work was performed.

This report records only tests that were actually executed or verified from the canonical database and repository. Any test that would alter a Wallet balance, Savings balance, ledger, or real financial state is explicitly classified as **BLOCKED — FUNDED VALIDATION REQUIRED**.

## A. PASSED

| Area | Result | Evidence and limitation |
|---|---|---|
| Savings schema and migrations | **PASS** | Canonical migration ledger contains the Savings sequence through `phase1_savings_timezone_validation`; the additive schema includes goals, transactions, Auto-Save, automation runs, Spend & Save, and notifications. |
| RLS and direct access boundary | **PASS** for schema and anonymous boundary | Canonical catalog checks show RLS enabled on every user-owned Savings/Spend & Save table. Product configuration is intentionally server-only with no public policy. An unauthenticated Savings summary request returned HTTP 401. A prior real authenticated direct-table write probe returned HTTP 403 and created no row. |
| Server-side ownership and authority | **PASS** by source and canonical routine inspection | User-facing routines are `SECURITY DEFINER`, derive identity through `auth.uid()`, apply ownership predicates, validate state and amounts, and do not accept client-supplied user IDs, balances, fees, lock state, or authorization state. |
| Lock, maturity, fee, and tamper resistance | **PASS** for non-funded contract validation | Database constraints cover goal types, statuses, non-negative balances, locked maturity, amount bounds, allowed operations, and Auto-Save schedule shape. The configured early-break terms read from canonical data as `break_enabled=true`, `break_fee_bps=80`, and `default_timezone=Africa/Lagos`. |
| Auto-Save scheduler | **PASS** for plumbing and no-op execution | `pg_cron` is installed; `paxi-savings-automation` is active on `*/15 * * * *` and invokes the service-owned worker. A canonical worker call with limit 1 returned `ok=true`, `processed=0`, `completed=0`, `skipped=0`, and `failed=0`, with no balance mutation. |
| Auto-Save date calculations | **PASS** | Canonical deterministic calls returned the next day for daily scheduling, the next Monday for a weekly Monday schedule, and February 28 for requested day 31 in February 2026. Unsupported timezone input is now rejected with the intended `Unsupported savings timezone` error. |
| Duplicate and concurrency contracts | **PASS** for static/server-contract verification only | Row locks use consistent Wallet-before-goal ordering; due workers use `FOR UPDATE SKIP LOCKED`; operation IDs and `(auto_save_id, scheduled_for)` are unique; Spend & Save source transactions are unique. A funded concurrent success race was not executed. |
| Spend & Save eligibility | **PASS** for server rules | Only explicit eligible transaction types `card_payment`, `merchant_payment`, and `purchase` are accepted, and source transactions must be completed. Savings movements, Wallet movements, refunds, reversals, failed transactions, fees, and undefined transfers are excluded. Safety limits and duplicate-source protection are present. |
| Transaction state machine and rollback structure | **PASS** for static/non-mutating verification | Closed database checks cover active/locked/matured/closed goals, completed/failed/reversed Savings transactions, Auto-Save active/paused/cancelled states, Spend & Save active/paused/disabled states, balanced ledger writes, exception rollback, and immutable financial linkage. A funded rollback was not executed. |
| Local quality and regression checks | **PASS** | The complete repository regression chain passed, including the original Savings suite and the new 10-check `test:savings-beta` suite. Security lint passed, foundation validation passed 14 checks, the source audit reported zero credential-like hits, zero hardcoded-auth hits, and zero demo-implementation hits, and the production build passed. |
| Performance and documentation consistency | **PASS** for Savings-specific coverage; **CONDITIONAL** for advisor cleanliness | Savings foreign-key covering indexes are present. The performance advisor reports only INFO-level unused-index findings, including low-traffic Savings indexes; no missing Savings FK coverage was reported. README and the historical security report were corrected so they no longer describe Savings authority as browser-local. |

The focused Phase 5B suite covers documentation accuracy, generic failure handling, server-confirmed success, authority boundaries, serialization and rollback contracts, server-only scheduling, invalid schedule parameters, Spend & Save exclusions, RLS/index representation, beta scope, and closed state-machine constraints.

## B. BLOCKED — FUNDED VALIDATION REQUIRED

The following tests were intentionally not executed because Path 2 prohibits balance mutation and no funded beta account was authorized:

| Test | Status |
|---|---|
| Real Wallet → Savings deposit | **BLOCKED — FUNDED VALIDATION REQUIRED** |
| Real Savings → Wallet withdrawal | **BLOCKED — FUNDED VALIDATION REQUIRED** |
| Real locked-Savings early break and fee settlement | **BLOCKED — FUNDED VALIDATION REQUIRED** |
| Funded Auto-Save completion and insufficient-balance skip against a funded Wallet | **BLOCKED — FUNDED VALIDATION REQUIRED** |
| Funded Spend & Save event through an eligible spending product | **BLOCKED — FUNDED VALIDATION REQUIRED** |
| Funded concurrent Savings movements | **BLOCKED — FUNDED VALIDATION REQUIRED** |
| Funded sequential and simultaneous duplicate/replay tests | **BLOCKED — FUNDED VALIDATION REQUIRED** |
| Real rollback or reversal involving money | **BLOCKED — FUNDED VALIDATION REQUIRED** |
| Live two-user authenticated Savings read/isolation test | **BLOCKED — FUNDED VALIDATION REQUIRED** |
| Live two-user financial authorization test | **BLOCKED — FUNDED VALIDATION REQUIRED** |

The canonical no-funded validation dataset currently contains two Savings goals, one Auto-Save configuration, and one Spend & Save rule, with zero Savings transactions, zero automation runs, zero Spend & Save events, and zero Savings notifications. No movement or event row was created during this Phase 5B run.

## C. FIXED

| Fix | Result |
|---|---|
| Stale README claims that balances, PINs, transactions, limits, and Savings logic remained client-side/localStorage-driven | Rewritten to describe the current server-backed Wallet and Savings boundaries and the private-beta qualification. |
| Obsolete production-boundary statement in `SECURITY_HARDENING_UPDATE.md` | Marked historical and superseded by the later server-backed migrations. |
| Missing focused Phase 5B beta regression coverage | Added `tests/phase5b-savings-beta.test.mjs`, registered as `test:savings`, and expanded it to 10 passing checks. |
| Auto-Save timezone validation order | The original function evaluated `timezone(...)` before validating the timezone, causing a raw PostgreSQL error. Additive migration `202608250028_phase1_savings_timezone_validation.sql` validates timezone and schedule parameters first; the canonical migration applied successfully and the negative test now returns `Unsupported savings timezone`. |

## D. REMAINING RISKS

The architecture is suitable for continued controlled private-beta review but is **not certified for funded production use**. The principal unresolved item is the absence of funded execution evidence for Wallet↔Savings movements, early-break settlement, Auto-Save deductions, Spend & Save events, idempotent replay under concurrent requests, and rollback involving real money.

Live two-user authorization was not exercised because Path 2 provides no authenticated second beta session. The source and policy contracts are present, and anonymous access is denied, but this is not evidence of a completed cross-user live test.

The scheduler is installed and its service-owned worker executes a no-op successfully, but no due funded configuration was allowed to run. The successful debit path, insufficient-balance skip recording, notification behavior under an actual due run, and duplicate worker race remain untested with real balances. Spend & Save remains intentionally inactive until a supported spending product explicitly invokes its service-side hook.

The Supabase security advisor continues to report intentional Savings `SECURITY DEFINER` exposure for authenticated RPCs and an INFO finding for the server-only product-config table without a policy. The performance advisor continues to report INFO-level unused indexes, including low-traffic Savings indexes. These are not silently classified as clean advisor results, and broader platform findings outside Savings remain outside this phase.

## E. EXACT TESTS TO AUTHORIZE LATER

If the owner later authorizes a clearly labelled, non-customer beta account with a small real Wallet balance and an explicit per-test cap, the following sequence should be run without using provider confirmations as substitutes:

1. Record a baseline of Wallet available balance, each goal balance, Savings transaction count, core transaction count, ledger totals, audit count, notification count, and automation-run count.
2. Execute one small Wallet→normal-Savings deposit with a fresh operation ID and valid PIN. Verify exactly one completed core transaction, one completed Savings transaction, one balanced ledger posting, one audit row, one notification, and the expected Wallet and goal balances.
3. Replay the same deposit request sequentially and with ten simultaneous requests using the same operation ID. Verify one financial transaction, one Wallet deduction, one Savings credit, one ledger effect, and the original authoritative result returned for every replay.
4. Execute two different concurrent Savings operations that compete for the same Wallet. Verify row-lock serialization, no negative Wallet balance, no lost update, balanced ledger rows, and exactly one result per operation ID.
5. Attempt a deposit exceeding available Wallet balance. Verify rejection before mutation, unchanged Wallet and goal balances, no completed transaction, and no misleading success notification.
6. Execute a normal-Savings withdrawal with a fresh operation ID and valid PIN. Verify the goal decreases by the gross amount, Wallet increases by the net amount, the ledger balances, and the receipt reflects the server result.
7. Attempt withdrawal from a locked goal before maturity and verify rejection with no balance, transaction, ledger, audit, or notification mutation. Then, only on an explicitly approved matured test goal, verify the normal withdrawal path after server-side maturity refresh.
8. Request the locked-break quote, compare the returned gross amount, 80-basis-point fee, and net amount with the later completed break, then execute one approved early break and verify the fee ledger line, net Wallet credit, gross goal debit, audit row, and deduplicated notification.
9. Configure a due Auto-Save schedule and invoke the service worker twice concurrently. Verify one automation run for the schedule timestamp, one movement at most, correct next-run advancement, and safe duplicate handling. Separately test insufficient Wallet balance and verify skip/no deduction/recorded result/no aggressive retry.
10. Through an explicitly supported spending product only, submit one completed eligible purchase and verify one Spend & Save event. Repeat the source event and verify no second event. Test each excluded source class and verify no Savings event or deduction.
11. Execute a compensating rollback/reversal for an approved completed Savings movement and verify the original immutable transaction remains unchanged, the compensating transaction is balanced and idempotent, and final Wallet/Savings balances reconcile.
12. Use two authenticated non-customer beta accounts to attempt cross-user goal reads, details, quotes, updates, and movement operations. Verify that each account sees only its own data and that forged goal IDs or user identifiers cannot authorize another account’s operation.
13. Re-run the baseline reconciliation after every test and retain the request IDs, transaction references, audit references, ledger totals, and resulting balances in a controlled test record without placing secrets in source control or reports.

**Phase 5B conclusion:** non-funded implementation and hardening checks are **CONDITIONAL PASS**; all funded financial execution remains **BLOCKED — FUNDED VALIDATION REQUIRED**. No Phase 6 or unrelated feature work was started.

## References

[1]: ./SAVINGS_PHASE1_ARCHITECTURE.md "PAXI Savings Phase 1 Architecture"
[2]: ./SAVINGS_PHASE1_LIVE_VALIDATION_NOTES.md "Savings Phase 1 live validation notes"
[3]: ./SAVINGS_PHASE5B_VALIDATION_NOTES.md "Savings Phase 5B validation notes"
[4]: ../supabase/migrations/202608250022_phase1_savings.sql "Savings Phase 1 database migration"
[5]: ../supabase/migrations/202608250028_phase1_savings_timezone_validation.sql "Savings timezone-validation correction migration"
[6]: ../tests/phase5b-savings-beta.test.mjs "Phase 5B beta regression suite"
