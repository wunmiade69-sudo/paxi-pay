# PAXI Pay 1.9.5

Read REMAINING_FIXES_1_9_5.md and TERMUX_PUSH.md first. Includes bank-response handling, payment submission guards, phone-format fixes and a rebuilt source archive. Android versionCode 16. Run scripts/prepare_android.py before Gradle; workflows do so automatically. Current source is site/ plus supabase/ and android/.

## Earlier release notes

# PAXI Pay 1.9.4

Read PAYMENT_MOTION_1_9_4_REVIEW.md and TERMUX_PUSH.md. Includes animated utility screens and the deployed bank-transfer response safety fix. Android versionCode 15. Bank success still requires a live acceptance test; this source bundle is not an APK. The confirmed Paystack test balance cleanup is complete.

## Earlier release notes

# PAXI Pay 1.9.3 verification

See ACCOUNT_INBOX_1_9_3_REVIEW.md for this release’s tests, deployed versions and limitations. Earlier results below are historical. No fresh APK or live bank transfer was performed in this update.

## Earlier release notes

# Current release: 1.9.2

See SCROLL_1_9_2_REVIEW.md for direct touch-scroll regression evidence and limitations.

# Verification — PAXI Pay 1.9.0 test release

Checked on 21 October 2026 (Nigeria time) against connected project `xbhfducgxdzpertcjdpy`.

## Current 1.9.0 deployed review

See KYC_PHOTOS_RELEASE_REVIEW.md and MANUAL_SETUP_CHECKLIST.md. Migration 20261021084711 and KYC submit v54, admin gateway v90 and virtual-account v33 are deployed with JWT checks. Retrieved files match reviewed source. Actual-schema KYC/photo/retry/checklist/approval tests passed before and after deployment using fully rolled-back synthetic fixtures. Private-bucket restrictions, RLS and denied customer access were checked. No real provider action or photo upload was initiated as a test. No fixture records remain.

The APK remains versionCode 11 with 101 matching web files, zero lint errors and one intentional JavaScript warning. Hosted frontend publication, native-phone and authenticated HTTP end-to-end acceptance, SMTP, signing, retention and provider/remaining security checks are not launch-cleared. Earlier pending-deployment statements are superseded by this section and the current release review.

## Previous 1.8.0 review

See TABS_VIRTUAL_ACCOUNTS_REVIEW.md. The current release uses 76 `.r180.js` modules, versionCode 10 and 98 bundled web files. Later historical counts below describe earlier builds, not this package. The full mocked auth/security/PIN/savings/admin/payment/provider/rewards/support/receipt suite passed again, alongside the new tab/Receive and approved-KYC account checks. Android compilation, 98-file exact APK comparison and lint passed (0 errors, 1 intentional JavaScript warning). Flutterwave virtual-account version 32 is live. No real provider transaction or dashboard settlement change was performed.

## Previous wording and receipt review

Read WORDING_RECEIPTS_REVIEW.md. Both receipt database regressions passed against fully rolled-back synthetic fixtures. The PDF renderer generated and paginated an actual PDF, which was rendered and inspected. New receipt/UI/guide tests and existing regression checks passed. PDF Edge Function version 7 is deployed. Physical device export/share testing remains pending.

## Previous rewards/support review

Read REWARDS_SUPPORT_REVIEW.md for scope and limits. The final APK contains exactly 97 reviewed web files byte for byte and native lint reports 0 errors with 1 intentional JavaScript warning. The rewards/support SQL regression passed live with fully rolled-back synthetic fixtures. The new mocked UI tests passed for stale coupon results, single submission, chat retries, retained drafts and poll failures. The full existing auth/PIN/savings/admin/provider regression suite was rerun. No real person received a support message. Native/physical-device acceptance and real provider/auth testing remain separate.

## Completed

- Native Android debug APK compilation and Android lint passed. Final lint: **0 errors, 1 warning**, for intentionally enabling JavaScript in the bundled WebView app. APK build uses Python preparation, Java 17, Gradle and Android SDK 35; no npm/pnpm/Node/Capacitor is used to compile the application.
- 76 frontend modules passed parsing and static import/export linking, including the new email-code screens and SVG onboarding art. This detects unresolved named imports as well as syntax errors.
- Mocked auth state/UI-handler regressions passed for signup code verification, existing-user-only email-code sign-in, expired-code rejection, signup resend cooldown, preserved terms acceptance through registration, correct recovery-code type, password update/sign-out, and PIN setup routing. These tests do not send emails or prove actual Supabase inbox flows.
- 58 recovered backend TypeScript files passed parsing. Mocked checks passed for permanent virtual-account recovery/reference matching, customer ownership, new versus ignored/duplicate credit counts, cross-customer rejection and native CORS origins.
- Mocked checks passed for Rizpay status response compatibility, stopping rejected PIN authorization before provider submission, admin MFA, all 9 disabled Paystack handlers and all 3 retired automated-KYC handlers.
- Five reviewed migrations were applied live: PIN-attempt persistence/savings retry integrity; immutable utility retry/promo snapshots; protected PIN changes/server-date rewards/retired RPCs; blocking unconfigured recurring-payment creation; and closing legacy Paystack bank preparation/authorization.
- Updated `utilities-purchase` Edge Function deployed as version 66. It returns a safe rejected-PIN response before claiming submission or contacting Rizpay.
- Live privilege checks confirmed customers cannot execute the old void PIN setter, Paystack funding preparation, legacy Paystack bank preparation or automated KYC preparation. The JSON PIN setter remains authenticated-only. Existing Paystack history is retained; its handlers and cron remain disabled.
- Live aggregate ledger checks found **0 negative wallets** and **0 unbalanced posted transactions**. These are limited integrity checks, not a complete financial reconciliation.
- Live RLS check found **0 readable public tables without RLS**. A full authorization/policy review is still required before launch.
- Rizpay has active billers: 4 airtime, 4 data, 12 electricity and 3 cable; active products: 4 airtime, 403 data, 12 electricity and 103 cable. Catalogue presence does not prove fulfilment, provider balance or production entitlement.
- Public Auth settings confirmed email enabled, confirmation required, signup enabled and Google disabled. SMTP credentials, template contents and inbox delivery were not accessible through the connector and were not certified. Supplied code templates must be configured in hosted Supabase.
- New module URLs use `.r131.js`, with versioned enhancement assets. Hosting/native mirrors are synchronized. A clean isolated final build was checked byte for byte: exactly 89 web files in the APK, with no stale chunks. Transfer input conversion now rounds to integer kobo before calling integer-money APIs.
- Native backup rules now explicitly cover older Android versions, unused strings were removed and a monochrome adaptive icon was added. JavaScript remains intentionally enabled because the bundled application requires it; no warning is suppressed to disguise this.

## Added in 1.7.0

- Live `admin-gateway` version 89 checks current sessions, MFA for customer/financial reads and writes, and normalized role permissions. Admin context returns capabilities; role-specific UI queries avoid unauthorized shared boot requests. Last-Super-Admin protection and removal of staff management from legacy ADMIN are live.
- Live rollback checks passed for permission boundaries, last-admin demotion rejection, invalid-session rejection and pending transaction queue execution; no staff change was retained.
- Live `utilities-status` version 62 includes rewards and coupon discounts in charged totals. Live `card-api` version 48 blocks unverified new card issuance/funding before contacting providers; existing card management remains available when configured.
- Two further migrations protect admin/session/queue/refund boundaries and revoke unsafe card funding preparation. Generic ledger reversals now reject external-bank/provider/savings transactions; reviewed PAXI reversals remain supported.
- Mocked admin tests passed for MFA, revoked sessions, permission enforcement, native CORS, stable financial request identifiers, external reversal rejection and role-specific dashboard loading. Card gate tests passed without a provider call.
- 75 literal customer RPC names match the reviewed deployed authenticated grants and 12 Edge invocations have recovered source. This checks named connections, not every business outcome or dynamically constructed call.
- Investments now show a catalogue/watchlist with honest loading/error states; unavailable application RPCs were removed. New card funding no longer shows a false success. Recurring, credit and investment purchases remain unavailable as detailed in ADMIN_AUTH_REVIEW.md.
- Final live aggregate check: 0 negative wallets, 0 imbalanced ledger groups and 1 uncertain utility purchase. Signed-release GitHub workflow was added but has not run; the delivered APK is debug-signed, versionCode 9.

## Not certified / release gates

No real-money action was initiated and no email was sent as a test. Bank transfers, PAXI transfers, airtime/data/bills, savings deposits/withdrawals/breaks, pending/reversed history and receipts still need controlled account acceptance tests with provider evidence. See AUTH_SETUP_NOTES.md and FLUTTERWAVE_RIZPAY_GUIDE.md.

One Rizpay purchase created on 19 September remains `submission_unknown`. Reconcile its original provider reference; do not resubmit or refund blindly. Dormant recurring-payment mandates were not executed: there is no active worker. New schedules are disabled in the frontend and backend; existing schedules remain viewable/cancellable.

No physical Android device or interactive browser-rendering QA completed. The hosted Supabase dashboard requires sign-in; no signed-in app acceptance test was performed. Visual layout, keyboard handling, back navigation, uploads/downloads, accessibility, dark mode and actual email-code sessions require device checks. The APK is a debug test build, not a store-signed production release. Release signing, provider approvals/settlement coverage, leaked-password protection, remaining authorization checks and real SMTP delivery are launch gates.

The hosted frontend was not published by this review. Publish the supplied `site/` promptly; PIN management now requires the new API. Historical source/migrations are not a clean database bootstrap and must not be replayed blindly into production.

## 1.7.0 dashboard findings

Signed-in inspection confirmed custom SMTP is disabled, configuration fields are empty and template editing is locked until SMTP is configured. Server OTP length is 8 with 3600-second expiry. The app now accepts full 6–10 digit numeric codes without truncation, fixing the 8-digit incompatibility while retaining server-side validation and existing OTP settings. Regression coverage checks 8-digit confirmation, sign-in and recovery, legacy 6-digit codes, normalization and rejection of incomplete codes. Leaked-password protection requires Pro or above; no billing upgrade was requested or made. Earlier statements about inaccessible dashboard values are superseded by these observed findings. Real inbox delivery remains untested.

## 1.7.0 savings and UI checks

See SAVINGS_REVIEW.md. A live rollback-only synthetic regression passed for deposits, withdrawals, retries, PIN-failure persistence, ownership rejection, locked breaks, reviewed fees, schedule resume/cancellation, month-end dates, ledger balance and closed-goal history. No synthetic data or balances were retained. New UI tests passed for exact-kobo parsing, grouped previews, retry recovery and concurrent PIN submissions. 72 frontend modules parse/link; 76 literal RPC names match live grants. The new clean APK contains exactly 91 reviewed web files and uses versionCode 9. The savings scheduler was already active and had 96 successful worker runs in the inspected preceding day; no existing mandate was manually executed. SMTP work is deferred. No physical-device or rendered-browser visual QA was completed.

## 1.7.0 authenticator, PIN and Termux checks

Read SECURITY_RELEASE_REVIEW.md. Fresh TOTP challenges, AAL2 confirmation, PIN recovery from App Lock, complete masked PIN fields and submission guards are implemented. A live rollback-only security regression passed for PIN creation, lockout, cooldown reset, MFA-gated changes/recovery, ownership, suspended accounts and revoked sessions; no synthetic account/factor/session was retained. The savings regression still passes. Auth, admin, savings, payment and module regressions pass. 76 frontend modules parse/link; the clean APK uses versionCode 9 and contains 93 reviewed web files exactly. Existing release-signing and real-device/provider/inbox gates remain. No GitHub push or workflow run was performed; TERMUX_PUSH.md contains the handoff.
