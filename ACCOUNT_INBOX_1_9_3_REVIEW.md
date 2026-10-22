# PAXI Pay 1.9.3 — account verification, logout and inbox

Android versionCode 14 / versionName 1.9.3. This is the complete maintained project, including the prebuilt frontend, Java Android host, Supabase functions, migrations and checks. It is not an APK. The original TypeScript frontend source and a full clean-database bootstrap were not supplied.

## Changes

- Bank resolution now uses a stable recipient reference that includes the customer, bank, account hash and provider mode. Live logs showed a successful provider lookup followed by a duplicate recipient-reference failure. Bank verification still requires a matching account number and a provider-verified account name. No account name is guessed and no transfer is initiated during lookup.
- Fixed the bank-directory cache return so stale entries can refresh. Search, bank logos and accessible selection remain available.
- Replaced browser confirmations for logout, authenticator removal, passkey removal, card closure and manual KYC approval with branded account dialogs. Android also labels any fallback JavaScript alert/confirmation “PAXI Pay”. The internal HTTPS localhost address remains the Android WebView's secure local origin; it is not a remote payment address.
- Added a dedicated Notifications page and unread bell. Supports All/Unread filters, mark one/all, persistent read status, retry and links to account/payment details. Only the latest 100 account updates are included; older financial records remain in History. This is an in-app inbox, not OS push messaging.
- Notification content is owner-filtered at the backend. Read receipts have RLS, no customer write grant, and updates validate each requested notification against the signed-in customer's feed. Text is rendered as text and routes are limited to app destinations.
- Customer history excludes identifiable Paystack deposit entries. The ledger and admin audit retain the original records and amounts. Paystack and Ninja KYC remain disabled; Flutterwave remains the active bank-funding provider. Manual KYC is unchanged.
- Simplified customer account/savings copy, styled inbox and confirmation states, and retained the scrolling fixes and compact bottom tabs from 1.9.2. Dialogs respect reduced-motion settings.

## Applied to the connected Supabase project

`20261021133804_customer_notification_reads.sql` was applied. `flutterwave-account-resolve` v50, `flutterwave-bank-directory` v50 and `customer-notifications` v1 are ACTIVE with JWT verification enabled. Downloaded deployed function files exactly matched the packaged source. Do not replay historical migrations against this project. The hosted frontend has not been published by this update.

## Balance cleanup remains account-specific

No wallet balance, settled payment, ledger entry or user account was deleted/reset. Some older credits are marked live, and funding already spent on payments or savings cannot safely be removed by changing the displayed balance. Supply the exact email addresses and identify the credits that were test money. Review each account's funding, spend, savings and holds before recording an auditable correction. Flutterwave settlement funds and customer wallet liabilities are different accounting records; enabling one provider does not recompute the wallet from that provider alone.

## Verification and limits

24 non-browser regression suites passed, covering frontend module links, payments, security/PIN/MFA, savings, rewards/support, receipts, KYC/photos, admin gates, account-resolution collisions, directory refresh, notification authentication/ownership and isolated SQL migration behavior. Three Chromium mobile suites cover viewport sizes, bank search, KYC progression, touch scrolling, compact tabs, inbox read persistence/navigation/error retry, escaped text, and branded logout cancellation/confirmation. Browser APIs use test fixtures; they are not a real customer payment or a physical Android device.

Wallet count and aggregate balances were unchanged by this release. No real bank transfer, withdrawal, email delivery or customer balance adjustment was initiated during testing.

A new APK was not compiled here. Build it through GitHub Actions, then test on your phone before distribution. Production signing, SMTP/code delivery, real-device authenticator/PIN recovery, bank lookup/transfer and reconciliation acceptance remain launch checks. Previous deployment does not establish production readiness. See MANUAL_SETUP_CHECKLIST.md and AUTH_SETUP_NOTES.md.

The connected project still reports existing security advisory items, including leaked-password protection disabled and privileged RPC review notices. This update does not certify that all project-wide advisories are resolved.
