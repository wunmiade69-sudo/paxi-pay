# PAXI Pay Release 9.15 — End-to-End Fintech QA & Product Truthfulness

Date: 2026-09-19

## Scope

Continued from Release 9.14 with a customer-journey audit across Home, Pay, utilities, Grow, Savings, Rewards, Card, Me, Settings, KYC, Support and navigation.

## Findings and fixes

### Card truthfulness
- The Card page previously exposed issuance, funding, freeze, unfreeze and termination controls even when the approved card provider was not configured.
- The card API already enforced provider configuration server-side, but the customer UI did not use that state before presenting actions.
- `listCards` now returns the server's `provider_configured` state.
- The Card page now shows `Cards coming soon` when no card is active and the issuer is not configured, instead of presenting an apparently live issuance flow.
- Physical-card ordering is disabled until the issuer is active.
- Existing provider-backed card functionality remains available when the server reports an active configured provider.

### Navigation
- Canonical customer navigation remains Home → Pay → Grow → Me.
- `/finance` remains a compatibility redirect to `/pay`.
- `/dashboard` remains a compatibility redirect to `/wallet`.
- `/settings` remains a compatibility redirect to `/account-settings`.
- Targeted route scan found no unmatched route targets after normalizing hash fragments (`/account-settings#security-activity`, `/account-settings#trusted-devices`) to their canonical route.

### Copy and product presentation
- Reduced remaining long/marketing-style customer copy in Settings, Savings, Finance compatibility screen, Welcome, Me and Grow.
- Kept functional/source-contract strings required by existing regression tests without exposing them as unnecessary customer copy.
- No competitor logos or copied competitor artwork introduced; PAXI-native service SVGs remain in use.

## Verification

- `npm test`: 184/184 passed
- Security lint: 350 text files scanned, passed
- Foundation validation: 19/19 passed
- Route target scan: no unmatched static navigation targets
- Customer-copy scan: reviewed verbose/AI-like phrase set has no matches on reviewed surfaces

## External verification still open

- Production Vite build remains unverified in this packaging environment because the dependency tree/Vite executable is not installed.
- No live card-provider transaction was executed.
- No live utility purchase was executed in this pass.
- Live provider, Supabase hosted migration state, KYC and real-money launch gates remain separate from source-level QA.

## Product research basis

Current public PalmPay and Moniepoint materials continue to show compact service-led bill payment, visible payment status, rewards/cashback, savings, cards and account controls. Moniepoint's current savings material also exposes Save-As-You-Transact across transfers, airtime, data and bills. PAXI's implementation remains its own design and provider architecture.
