# PAXI Pay 1.9.4 — payment motion and transfer safety

Android versionCode 15 / versionName 1.9.4. Complete maintained project: prebuilt frontend modules, native Java Android host, Supabase source/migrations, targeted checks and Termux instructions. No APK is included in this source bundle. The original frontend TypeScript project and a clean-database bootstrap were not supplied.

## Payment screens

Airtime, Data, Electricity and Cable TV now share scoped entrance animations, animated selection feedback, touch responses, customer-verification entrance states and a loading shimmer. Bank wizard steps have a short entrance animation. The animations do not delay payments or alter amounts, PIN checks, provider verification, settlement or retry rules. Reduced-motion preference disables these animations. Controls and fonts retain the compact Android layout and page scrolling fixes.

## Bank transfer finding and deployed correction

Read-only inspection found three historical bank-transfer attempts: two created and one failed, with no completed bank transfer. A normal successful live transfer is therefore NOT confirmed by the available records.

During code review, a successful HTTP response with a malformed or mismatched provider transfer body could fall into the failure/release branch. `flutterwave-bank-transfer-initiate` v44 is now deployed with JWT verification. It keeps these responses in `submission_unknown`, prohibits resubmission and requires reconciliation. This avoids releasing held funds for a transfer that may already have been accepted. Downloaded deployed source exactly matched the packaged change.

Targeted mocked-provider checks cover owner filtering, PIN rejection before provider submission, concurrent submission claims, stable provider idempotency, matching amount/reference/currency, accepted mismatched responses, timeout, reference conflict, terminal replay and explicit provider rejection. No real bank transfer or purchase was initiated. A live transfer still needs checking from the new APK through beneficiary lookup, PIN approval, bank receipt, webhook/requery and wallet reconciliation. Never resend an uncertain transfer before checking its existing reference.

## Account cleanup completed

The owner confirmed three specified accounts were test accounts and the Paystack funds had already been withdrawn externally. An atomic, audited internal correction removed NGN 4,552.40 of remaining test wallet/savings credits, retaining the NGN 100 Flutterwave credit. Wallet and savings ledger post-checks passed. The operation did not call a payment provider, refund, or withdraw funds. This was a one-time data correction, not a reusable migration; it must not be replayed from the source ZIP.

Paystack and Ninja KYC remain disabled, Flutterwave remains the active bank-funding provider, and KYC remains manual. Original accounting records remain in the audit ledger.

## Release limits

Build the new APK through GitHub Actions using TERMUX_PUSH.md. Reuse the existing production signing identity for an update. No new APK was compiled or installed on a phone here; no GitHub push or hosted-site publish was performed. SMTP/code delivery, real-device security checks and provider acceptance remain public-launch checks. See MANUAL_SETUP_CHECKLIST.md and AUTH_SETUP_NOTES.md. Earlier review files describe historical results and limitations.

## Current verification

All 25 non-browser regression suites passed (the two isolated database suites were rerun after restoring their temporary PGlite dependency). The new browser suite passed all four populated utility screens at 320/393/800 widths, network/amount/plan selection, simulated meter and smart-card verification, visible animation completion and reduced-motion behaviour. Touch-scrolling regression was also run against the updated modules. These are development-only checks; Termux and GitHub Android builds do not need Node.js or these temporary testing dependencies.
