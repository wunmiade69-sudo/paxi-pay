# PAXI Enhancement Layer Technical Debt

## Current bridge
The 2026-09-24 frontend upgrade is applied as a small enhancement layer over the compiled production web assets because the supplied project archive does not contain the original React/TypeScript source tree or package manifest.

## Required migration
**The enhancement layer MUST be merged into the React/TypeScript source tree before the next major frontend release.**

The permanent implementation should move these responsibilities into typed application modules:

- server-authoritative wallet state and reconciliation UI
- Supabase Realtime subscriptions
- backend-state-to-human-message mapping
- KYC status presentation
- cooling-off countdown component
- payment/provider verification states
- receipt and transaction status presentation

## Compatibility rule
The enhancement layer is compatible with the current compiled application bundle dated 2026-09-24. Any rebuild of the core frontend can invalidate DOM selectors used by this bridge. After every core rebuild, run the PAXI frontend QA checklist before promotion.

## Supabase Realtime dependency
The production project `xbhfducgxdzpertcjdpy` now has these tables in the `supabase_realtime` publication:

- `paxi_transactions`
- `paxi_wallets`
- `paxi_deposits`
- `paxi_utility_purchases`
- `paxi_bank_transfer_attempts`

The client uses Realtime when available and retains periodic server refresh as a resilience fallback.

## Error handling
The enhancement layer exposes `window.PAXI.getFriendlyError()` and a frozen `window.PAXI.errorMap`. This is a bridge utility only; the eventual typed source implementation should centralize error normalization at the application/API boundary.

## Financial safety
The bridge intentionally does **not** perform optimistic wallet-balance deductions or financial writes. It presents initiation/pending states while the backend remains authoritative for balances, holds, transaction status and provider reconciliation.


## Provider-role wording
The current bridge also adds explicit UI labels so provider responsibilities are not conflated:

- Flutterwave: personal PAXI bank-account number / receiving account, plus configured outbound bank-transfer provider paths.
- Paystack: optional extra Add Money / wallet-deposit checkout and funding path; not required for normal receiving.

This boundary must be retained when the enhancement layer is merged into the typed source tree.

## 2026-09-25 production hardening note
The frontend enhancement layer remains a bridge over compiled customer assets. It must be merged into the React/TypeScript source tree before the next major frontend rebuild. The live backend changes in this release are production code and migrations, not mock/demo substitutes.
