# Release 9.25 v24 — Admin CORS + SMS OTP + Fee Activation

- Deployed `admin-gateway` v72 with Supabase SDK-maintained CORS headers and OPTIONS handling.
- Added a stronger same-origin `/api/admin-gateway` Netlify proxy and Vite development proxy so the admin browser does not depend on cross-origin requests to Supabase.
- Added native Supabase Phone OTP login route for both the customer and admin surfaces.
- Added phone-number change verification using Supabase `phone_change` OTP.
- Added user-friendly errors when the Supabase SMS provider is not connected or the SMS rate limit is hit.
- Activated the pending live utility-fee configuration: Data ₦5, Cable TV ₦10, Airtime ₦0, Electricity ₦0.
- Bank-transfer fee authority remains server-side and continues using the configured amount bands.

Supabase Phone OTP still requires a supported SMS provider (for example Twilio, MessageBird or Vonage) configured in Supabase Auth.


## SMS provider requirement

Phone sign-in, phone-number change verification, and Phone MFA use Supabase Auth SMS/WhatsApp OTP. Supabase requires a configured messaging provider; the app now exposes clear provider-connection errors instead of failing silently. Supported native providers include Twilio, MessageBird, and Vonage.

## Latest v24 validation pass

- Admin CORS: switched to Supabase SDK-maintained `corsHeaders` with `OPTIONS` support in the live `admin-gateway` function, and added a same-origin Netlify proxy at `/api/admin-gateway` so browser admin traffic no longer relies on cross-origin CORS.
- Admin local development: Vite now proxies `/api/admin-gateway` to the Supabase Edge Function.
- Phone OTP/MFA: customer and admin surfaces share the same phone OTP route and Supabase phone MFA implementation. Phone MFA verification reuses the exact challenge that sent the code.
- Live utility fees: Data ₦5, Cable TV ₦10, Airtime ₦0, Electricity ₦0.
- Full repository tests: 325/325 passed.
- Security lint: passed (455 text files scanned).
- Foundation validation: passed (19 checks).
- Frontend production build is not claimed as verified in this environment because the Vite toolchain is not installed locally and external npm resolution is unavailable here.
