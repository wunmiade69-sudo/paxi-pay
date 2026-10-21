# Flutterwave customer-reference fix — 2026-09-25

## Root cause found
The live Supabase `flutterwave-virtual-account` Edge Function was still version 17 and its deployed `_shared/flutterwave.ts` defaulted to `https://api.flutterwave.com`. Current Flutterwave v4 production documentation specifies `https://f4bexperience.flutterwave.com/` for v4 production APIs.

The Netlify frontend package was not enough to change the already-deployed Supabase Edge Function. The live function must also be deployed.

## Required Supabase deployment
Deploy:
- `supabase/functions/flutterwave-virtual-account/index.ts`
- `supabase/functions/flutterwave-virtual-account/_shared/flutterwave.ts`
- `supabase/functions/flutterwave-virtual-account/_shared/paxiCrypto.ts`

Keep JWT verification enabled.

## Important environment values
- `FLUTTERWAVE_CLIENT_ID` = Flutterwave v4 production client ID
- `FLUTTERWAVE_CLIENT_SECRET` = Flutterwave v4 production client secret
- `FLUTTERWAVE_MODE=live`
- `FLUTTERWAVE_BASE_URL` may be omitted; the function defaults to `https://f4bexperience.flutterwave.com`. If an old value `https://api.flutterwave.com` is present, this release deliberately overrides that legacy value to the v4 production base.

## Expected flow
1. Approved KYC user requests the PAXI receiving account.
2. PAXI creates/reuses the Flutterwave v4 customer and stores `customer_id`.
3. PAXI creates the static NGN virtual account with `amount: 0`, `account_type: static`, and the verified BVN/NIN.
4. PAXI stores the real provider-issued account number.
5. The UI displays it only after successful persistence.

No account number is fabricated.
