# PAXI Frontend Upgrade — 2026-09-24

This release adds a maintainable UX enhancement layer on top of the existing compiled PAXI frontend.

## What changed

- Home wallet now surfaces **Held / pending** separately from Available and Total balance.
- `submission_unknown` is presented as **provider verification** rather than a failure.
- Pending utility purchases surface a contextual status rail on Home.
- Pending manual KYC gets an explicit verification/review state.
- KYC route receives a 1 → 2 → 3 journey indicator and security boundary copy.
- History gets a reconciliation banner whenever server history contains `submission_unknown` records.
- Grow gets a simple growth rail linking Savings, Rewards, and Investments.
- Financial enhancement state refreshes on focus, reconnect, visibility restore, and a 30-second reconciliation cadence.
- No new financial mutation endpoints are introduced by this layer; existing RPCs/Edge Functions remain authoritative.
- Native Android and iOS public assets are updated with the same enhancement layer.

## Security note

The upgrade never stores raw BVN/NIN. KYC identity data remains a backend concern. The browser only reads the authenticated user's server-authoritative state needed for presentation.

## Balance behavior

The enhancement does **not** optimistically mutate authoritative wallet balances. It only presents server-confirmed balance/hold state and dispatches the existing `paxi-financial-state-changed` refresh event when a server snapshot changes.
