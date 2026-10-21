# PAXI Pay Release 9.7 — Airtime Rewards & Wealth Foundation

## Scope

Release 9.7 applies the requested product behavior:

- Reward points are an Airtime discount balance. One point represents ₦1 of Airtime value.
- The 7-day streak reward is a fixed ₦200 Airtime coupon.
- Airtime rewards never settle directly as withdrawable wallet cash.
- Reward redemption is server-authoritative and tied to the utility purchase hold/settlement lifecycle.
- Lending remains explicitly **Coming soon**.
- Savings remains an active, server-backed product and is presented as a direct Grow path.
- Investments can be **started as a provider-backed application/onboarding request** without pretending that a trade, holding, or wallet debit has occurred.

## Airtime reward behavior

The Airtime screen remains review-first. The customer can choose:

- Pay normally
- Use reward points
- Use an available Airtime coupon

Reward points are entered in whole-Naira units and are capped so the reward does not cover the Airtime fee or exceed the Airtime face value. The final review shows the gross Airtime amount, fee, reward discount, net wallet charge, recipient, and network before PIN authorization.

The ₦200 coupon is restricted to Airtime purchases, must be unexpired and available, and cannot be repurposed for Data, Electricity, Cable TV, Internet, transfers, withdrawals, or cash-out. A coupon must be used at its full face value and cannot be changed by the browser.

## Atomic redemption and failure recovery

A new `paxi_reward_redemptions` reservation record links a reward to a specific utility purchase. The lifecycle is:

`reserved → redeemed`

or, on a confirmed provider failure with a successfully released wallet hold:

`reserved → released`

Point redemptions are deducted from the server reward account during authorization and are restored on confirmed failure. Coupon redemptions are reserved during authorization, redeemed only after verified provider success, and returned to `available` on confirmed failure.

Settlement also records the reward leg in the financial ledger through the `REWARDS:NGN` account so the wallet, provider clearing amount, fee, and reward contribution remain balanced.

Unknown/submission-uncertain outcomes are not treated as failures merely because the provider response is ambiguous; the existing reconciliation path remains authoritative.

## Investment start

Release 9.7 adds `paxi_investment_applications` and the `paxi_investment_start` server boundary.

The application is KYC-gated, idempotent, and tied to an active investment product and its server-defined minimum. Starting an application does **not** debit the PAXI wallet, create fake holdings, report a fake fill, or manufacture a provider success. The record explicitly states that provider onboarding is still required.

This is intentionally a provider-neutral foundation until a specific regulated investment provider and its live onboarding/trading lifecycle are selected and verified.

## Lending and Savings

The customer-facing Credit/Lending page now states **Lending is coming soon** and does not expose the previous loan-application action.

Savings remains available through `/savings`, including goals, locked savings, Auto-Save, Spend & Save, maturity handling, and the existing server-backed ledger/movement contracts. Grow now presents a direct **Start Savings** path when the customer has no goals.

## Verification

- `npm test`: **152/152 passed**
- `npm run lint`: **Security lint passed (319 text files scanned)**
- `npm run validate:foundation`: **19/19 checks passed**
- `npm run build`: **not verified** in the packaging runtime because Vite is not installed (`vite: not found`). An attempted dependency install did not complete within the runtime timeout.

## Live deployment status

The Release 9.7 migration was **not deployed** to the connected Supabase production project.

A read-only check against project `xbhfducgxdzpertcjdpy` confirmed that these Release 9.7 objects are not present yet:

- `paxi_reward_coupons`
- `paxi_reward_redemptions`
- `paxi_investment_applications`

The connected live project still exposes the earlier 6-argument `paxi_prepare_utility_purchase` signature, confirming that the new 9-argument reward-aware contract has not been applied there.

This package therefore represents the completed code/migration artifact and local/static verification, not live-production verification of Release 9.7.
