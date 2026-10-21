# PAXI Pay 1.9.0 — start here

**Status: NOT READY FOR PUBLIC LAUNCH.** KYC photo uploads and review are implemented in this test package, but their new database/Edge Function changes are NOT deployed. Read KYC_PHOTOS_RELEASE_REVIEW.md before publishing or testing KYC submission. The previous release is the last confirmed backend state; no new backend deployment was made in this review.

Read TABS_VIRTUAL_ACCOUNTS_REVIEW.md for the current tab cleanup, receiving account safeguards and manual KYC mapping.

Read WORDING_RECEIPTS_REVIEW.md for the Settings guide, concise customer wording, receipt pricing, savings credits, native sharing and PDF changes.

Read REWARDS_SUPPORT_REVIEW.md for referral qualification, coupons, chat retry safety and animated interface changes.

Read SECURITY_RELEASE_REVIEW.md for the authenticator/PIN fixes and acceptance checklist. Use TERMUX_PUSH.md to push from your phone and build with GitHub Actions.

Read SAVINGS_REVIEW.md for this release’s savings safeguards, scheduling fixes and interface changes. SMTP is deferred at your request.

Read ADMIN_AUTH_REVIEW.md for the new admin capabilities, role protections, MFA/session enforcement, feature status and signed-release workflow. Admin data now requires MFA, not only admin writes. The new backend and UI must be deployed together.

This package contains the maintained prebuilt web app, a native Android Java/WebView host, recovered Supabase functions, migrations and checks. The original frontend source project and a complete database bootstrap were not supplied. Existing historical reports are retained as history; this file, AUTH_SETUP_NOTES.md and VERIFICATION.md describe this release.

- **Install:** use the supplied 1.9.0 test APK. It is a debug build for device acceptance, not a store-signed production release.
- **Web:** publish the contents of `site/` using your existing Netlify deployment. No new web deployment was made by this review. Update the frontend promptly: PIN setup/change now uses `paxi_set_transaction_pin`, and direct access to the older unsafe setter is revoked.
- **Auth/SMTP:** apply the three email code templates and complete the inbox checklist in AUTH_SETUP_NOTES.md. SMTP is deferred at your request. Dashboard review showed custom SMTP disabled and default templates; configuring those and inbox delivery testing remain pending.
- **Android:** follow ANDROID_BUILD_NO_NODE.md. APK compilation uses Python preparation + Java + Gradle. No npm/pnpm/Node/Capacitor Android toolchain is required. Optional developer-only JavaScript regression scripts use Node 24.
- **Providers:** follow FLUTTERWAVE_RIZPAY_GUIDE.md. Paystack and Ninja KYC remain off; KYC is manually reviewed. Funds backing customer wallet liabilities must not be treated as business profit.
- **Backend:** the five payment migrations and two admin/card safety migrations dated 20261020 plus the savings review and authenticator/PIN session and rewards/support migrations dated 20261021 and the reviewed utility, admin and card Edge Function updates were applied to connected project `xbhfducgxdzpertcjdpy`. Do not replay all historical migrations against production. Use reviewed migrations for your target environment.

## What changed

Premium splash, illustrated welcome/onboarding, clearer signup/login, manually entered email confirmation/sign-in/recovery codes, resend cooldowns, MFA/PIN routing, removal of unavailable Google buttons, PIN lockout preservation, protected PIN changes, owner/request-bound savings and payment retries, locked-savings early-break query repair, immutable utility promo pricing on retry and a server-date guard for reward check-ins. Direct Paystack funding/bank and automated KYC preparation RPCs are no longer customer-executable.

Recurring payments have no active scheduler. New schedules are blocked on the server and in the UI. Saved schedules remain visible/cancellable; no dormant mandate was executed. A worker rollout must review run idempotency, limits, fees and renewed consent before enabling automatic payments.

## Release gates

Read VERIFICATION.md for precise checks and limitations. One Rizpay purchase remains uncertain and needs provider reconciliation against its original reference. Complete controlled bank/PAXI/utility/savings success, rejection, retry, reversal/refund, history and receipt tests; perform physical Android QA, SMTP delivery checks, release signing and the remaining authorization/security review before accepting public deposits. No real-money payment was initiated as a test.
