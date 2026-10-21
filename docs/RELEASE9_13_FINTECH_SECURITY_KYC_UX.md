# PAXI Pay Release 9.13 — Fintech Security, Payment Review & KYC Tier UX

## Scope

Release 9.13 extends Release 9.12 with a fintech-native transaction review surface, stronger transaction-PIN presentation, five-minute inactivity re-entry locking, adaptive Android/iOS layout handling, resilient route/KYC loading states, and explicit KYC tier eligibility guidance.

No browser-side financial authority was introduced. Transaction amounts, balances, fees, limits, PIN verification, KYC outcomes, account tier and provider reconciliation remain server/provider controlled.

## Payment review pattern

The shared `TransferSheet` now uses a review-first structure for PAXI-to-PAXI, bank transfer, airtime, data and bill payment flows where the sheet is already used:

1. Review amount first.
2. Show the recipient/service identity.
3. Show available balance before the transaction.
4. Show amount, fee, reward and note.
5. Show the exact amount the customer will pay.
6. Show the expected balance after the transaction when an authoritative balance is available.
7. Require the existing server-verified transaction PIN.
8. Block the review CTA visually when the supplied balance is insufficient, while retaining server-side financial validation.
9. Preserve uncertain-provider status, webhook-as-source-of-truth messaging, reconciliation actions and no-duplicate-submission handling.

This is a PAXI-native implementation of a review-before-confirm pattern seen in Nigerian consumer-finance products. OPay's public product material describes transfers, payments and account opening around phone/NIN/BVN/valid-ID onboarding, while PalmPay's published terms explicitly use transaction PIN/password confirmation and a three-level KYC model. These sources were used for pattern research only; PAXI does not copy competitor branding or proprietary UI.

## Transaction PIN UX

`PinKeypad` remains a 4-digit, server-verified PIN control. Release 9.13 adds:

- branded security context for transaction authorization vs app re-entry;
- larger tactile key targets;
- visible filled/empty PIN indicators;
- pressed-state feedback;
- failure shake/reset behavior;
- responsive keypad sizing for compact screens;
- reduced-motion accommodation;
- accessible labels and disabled-state handling.

## Five-minute inactivity protection

PAXI now defaults to App Lock enabled with a 300-second (5-minute) inactivity threshold unless an existing user has explicitly saved a different setting.

The implementation is an **in-app re-entry lock**, not a destructive server logout. The Supabase session remains the authentication authority. After inactivity or a sufficiently long background period, PAXI overlays the secure re-entry screen and requires the existing transaction PIN or enrolled biometric credential. Unlocking resets the inactivity timer.

Activity is recorded from pointer, touch, keyboard, scroll and wheel interaction while the app is visible. Session state is scoped to the authenticated user so an unlocked state is not reused for a different account in the same browser tab.

## Android and iOS adaptation

The UI is intentionally not hard-coded to individual phone models or physical screen resolutions. The browser layout uses viewport/window width, dynamic viewport units and safe-area environment variables.

Responsive bands include:

- under 600 CSS px: compact phone layout;
- 600–839 CSS px: medium layout;
- 840–1199 CSS px: expanded layout;
- 1200–1599 CSS px: large layout;
- 1600+ CSS px: extra-large layout;
- compact-height landscape handling below 480 CSS px.

PAXI uses `viewport-fit=cover`, `env(safe-area-inset-*)`, `100svh`/`100dvh`, and large touch targets so content can adapt around iPhone safe areas/Dynamic Island, Android foldables, split-screen and resizable windows. This follows the platform guidance to adapt to the actual window rather than a hard-coded device list.

## KYC tier UX

PAXI now presents an explicit three-tier ladder with requirements and a current/next-tier relationship. The model is descriptive; it never grants an upgrade locally.

- Tier 1: core profile plus a BVN or NIN identity anchor where required.
- Tier 2: Tier 1 information plus both BVN and NIN where the applicable regulatory tier requires both, with identity/selfie/liveness and additional risk checks as required.
- Tier 3: enhanced verification with government-issued identification, recent proof of address and additional review/source-of-funds information when required.

PalmPay's official terms publish a Level I/II/III KYC structure with progressively stronger verification requirements and higher limits. Current Nigerian regulatory guidance also distinguishes lighter initial identity verification from stronger requirements for higher-risk/higher-tier individual accounts. PalmPay’s published terms are used as a product-pattern reference; PAXI’s actual limits and eligibility remain its own server-side policy. PAXI displays eligibility guidance without treating competitor limits as its own limits; the live limits remain server-configured.

## Loading stability

KYC loading now uses a skeleton surface and `aria-busy` state instead of an abrupt text-only wait screen. Lazy route loading has a consistent branded loading card. Retry paths remain available where server status cannot be confirmed.

## Compliance follow-through

CBN guidance taking effect July 1, 2026 adds device-linkage and stronger identity-verification controls for online account opening/reactivation, including a temporary NGN 20,000 transaction limit for a newly activated app on a new device during its first 24 hours. This release does not claim those backend/device-trust controls are complete; they remain part of the launch-readiness gate.

## Current environment limitation

The release archive intentionally does not include installed dependencies. This environment could not reach the npm registry to install the lockfile's package manager/Vite dependencies, so the production Vite bundle could not be verified here. All repository tests, foundation validation and security lint run without those dependencies and were executed for this release.
