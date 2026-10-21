# PAXI live-path fixes — 2026-09-24

- Supabase `admin-gateway` deployed as v78 with the live Netlify origin `https://paxi-pay1.netlify.app` added to the exact CORS allow-list.
- Web/Android/iOS Operations bundles now include `review_kyc` in the direct-function-first fallback list. Read-only KYC detail can continue using the direct path; approval can now use the direct Edge Function when the Netlify `/api/admin-gateway` proxy is unavailable, then fall back to the proxy.
- Profile phone editing no longer closes the edit modal before the asynchronous save finishes. Unverified phone numbers are not written into local profile state before OTP verification succeeds.
- Phone-change failures from the live Twilio trial recipient restriction are surfaced explicitly instead of being shown as a generic verification/provider error.
