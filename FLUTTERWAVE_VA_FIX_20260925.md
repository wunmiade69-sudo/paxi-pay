# Flutterwave VA + Rewards fix — 2026-09-25

- Flutterwave v4 production base is `https://f4bexperience.flutterwave.com` per current Flutterwave documentation.
- The app previously defaulted to `https://api.flutterwave.com`, which caused customer creation to fail before virtual-account provisioning.
- The live Supabase test account reached `flutterwave-virtual-account` and returned 422 while `paxi_flutterwave_va_provisioning` remained `pending` with no provider customer ID.
- The database rewards eligibility rule now accepts an approved, identity-verified NIN **or** BVN.
- No fake account number or demo account is inserted. A PAXI receiving account is only shown after Flutterwave returns and PAXI safely persists a real account.
