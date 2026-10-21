# PAXI Pre-Netlify Safe Hardening — 2026-09-25

## Changes applied

- Changed the production `Permissions-Policy` header from `camera=()` to `camera=(self)` so the manual KYC selfie flow is not blocked by the deployed security header. Microphone and geolocation remain disabled.
- Removed Flutterwave provider branding from the customer-facing receiving-account enhancement card. The customer sees **Your PAXI Account** rather than a provider-branded receiving-account label.
- Kept Paystack visible only as the optional Add Money/deposit rail.

## Safety

No customer balances, transactions, KYC records, provider records, or ledger entries were modified by these frontend/package changes.
