# PAXI Pay Release 9.13 — Validation

## Gate result

**PASS for repository regression/security/static validation.**

## Executed checks

- `npm test` — 184/184 passed.
- `npm run test:ui` — 10/10 passed.
- `npm run lint` — passed; 348 text files scanned.
- `npm run validate:foundation` — 19/19 checks passed.
- `tests/release9_13_fintech_security.test.mjs` — 6/6 passed.

## Release 9.13 coverage

The new release-specific tests cover:

- five-minute app-lock default and activity listeners;
- authenticated-user isolation for lock state;
- payment review amount/recipient/balance/total/balance-after sequence;
- insufficient-balance visual guard;
- purpose-aware transaction/app-lock PIN keypad;
- touch-target and reduced-motion CSS;
- Android-style adaptive width bands;
- iOS safe-area/dynamic viewport handling;
- KYC tier requirements and non-authoritative client presentation;
- skeleton loading and retry-state structure.

## Financial safety regression

The release preserves prior test coverage for:

- server-side PIN verification;
- server-owned balances and transactions;
- idempotent PAXI and bank transfer execution;
- uncertain provider submissions and reconciliation-required states;
- Flutterwave provider reconciliation;
- no duplicate resubmission after ambiguous provider outcomes;
- server-backed KYC state;
- privacy/security boundaries.

## Build limitation

`pnpm install --frozen-lockfile` could not be executed because this environment could not reach `registry.npmjs.org` to bootstrap the required package manager. The package therefore has no installed `node_modules`, and `vite build` remains unverified in this environment.

This is an environment limitation, not a claim that the production bundle was successfully compiled.

## Research references

Research reviewed for the release included:

- CBN 2026 reforms and instant-payment guidance.
- PalmPay published customer terms/KYC levels.
- OPay public product/account-opening material (used as pattern research; its public page is older than the current release).
- Android window size classes.
- Apple Human Interface Guidelines for safe areas and touch targets.

The final app implementation remains PAXI-branded and server-authoritative.

## Compliance item for launch gate

CBN guidance effective July 1, 2026 includes stronger identity verification for online account opening/reactivation and a one-device-at-a-time mobile-banking-app linkage model, with a temporary NGN 20,000 transaction limit for a newly activated app on a new device during the first 24 hours. Release 9.13 does not claim these regulatory controls are fully implemented; they remain a launch-gate item for the backend/device-trust phase.
