# PAXI phone + Flutterwave bank-transfer mismatch fix — 2026-09-25

- Adding a mobile number now saves through `paxi_update_profile_contact`; it no longer launches phone OTP/Twilio verification.
- Nigerian phone numbers are normalized to `+234...` and displayed as `(+234) 8102381850`.
- Existing login/signup/MFA SMS routes remain available where they are part of authentication/security; the profile “Add mobile number” flow no longer enters phone OTP mode.
- Restored the missing `paxi_list_flutterwave_bank_recipients()` RPC contract expected by the deployed bank-transfer frontend.
- The bank-transfer UI now preserves `recipient_id`, and failure to load recent recipients no longer blocks the bank-transfer form.
- Added mobile-safe bottom padding so `Continue` cannot be hidden behind fixed bottom navigation.
- No demo balances, fake transactions, fake provider responses, or fake verification were introduced.
- Direct navigation to `/phone-otp?mode=change` now returns to the Profile page instead of starting a phone-change OTP flow.
- Flutterwave sandbox recipient-domain values are normalized server-side to the database's accepted `test` value; live stays `live`.
- The Flutterwave recipient RPC now exists with the exact contract expected by the bank-transfer frontend.
