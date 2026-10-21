# PAXI Pay 1.8.0 — tabs and permanent accounts

Reviewed 21 October 2026. Paystack and Ninja KYC stay disabled; KYC is manual.

## Interface

Wallet keeps balances and activity; repeated savings summaries were removed. Pay has one transfer grid and one bills grid. Grow has a single savings action, distinct goals, rewards and planning. Me keeps account and settings actions without repeated transfer shortcuts. Legacy deposit, withdrawal and finance screens redirect to Receive, bank transfer and Pay. Receive separates bank and PAXI details, shows only active bank numbers, retains consent, blocks creation after failed loading and prevents repeated assignment requests. Refresh reads existing accounts. Shared card spacing, focus, touch areas and reduced-motion rules were added across the main tabs.

The maintained app is compiled React ESM plus reviewed enhancements; the original frontend authoring project was not provided. This review removes identified duplicate routes and shortcuts, not every intentionally repeated financial label.

## Permanent account mapping

Flutterwave v4 static accounts use amount zero, approved manual-KYC NIN/BVN, a stable customer mapping, consent, reference and idempotency key. Version 32 now uses approved legal names and confirmed Auth emails when creating customers, and checks protected identity type against the approved submission. Reference recovery also checks provider customer ownership. Provider account identifiers, static status, active status, currency and ownership are validated before display/persistence. Existing customer accounts were not recreated or renamed.

The live database has one live active static account and one pending request. Duplicate account numbers/customer mappings and approved submissions lacking protected secrets: zero. This does not confirm the location of any settlement or certify every provider outcome. See FLUTTERWAVE_RIZPAY_GUIDE.md for dashboard steps and customer-funds reconciliation.

## Verification and remaining gates

76 frontend modules parse and link. Payment/backend parsing, auth/email-code, MFA/PIN, savings, admin, disabled-provider, reward/chat, Settings guide and receipt/PDF regression checks passed. New tab/Receive tests cover unique destinations, inactive number hiding, failed-load creation guard, one assignment and canonical redirects. New KYC tests cover confirmed email, approved name, static NIN/BVN payloads, stable keys and reuse using mocked provider responses. No live payment, account provisioning, email or chat message was sent as a test.

The rebuilt APK passed exact byte comparison against all 98 site files. Android compilation and lint passed with zero errors and one intentional JavaScript warning. Native-device layout, dark mode, keyboard, uploads, sharing, enrolled MFA and controlled provider acceptance remain pending. SMTP is deferred. One Rizpay purchase remains uncertain and requires original-reference reconciliation. Use production signing and complete launch checks before accepting public deposits. No GitHub push or hosted frontend deployment was performed.
