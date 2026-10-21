# Supabase fixes included with this package

The uploaded application archive did not contain a `supabase/` source tree, so this package adds the affected backend files needed for the audited KYC/Flutterwave fixes rather than fabricating an unrelated full backend project.

Included:

- `supabase/migrations/202609250001_release926_admin_kyc_approval_fix.sql`
  - KYC approval no longer requires a reason.
  - Reject/resubmit still require a reason.
  - Approval updates the submission and profile consistently and writes an audit event.
  - One-time founder bootstrap is included and burns the setup secret.
  - Authenticated execute grants for the three user-facing Flutterwave DVA RPCs are included.
- `supabase/functions/flutterwave-virtual-account/index.ts`
  - Uses root `../_shared/` imports instead of duplicate local shared libraries.
  - Reconciles both HTTP 409 and duplicate/reference 400 responses.
  - Preserves submission-unknown/reconciliation recovery.
  - Removes an invalid `p_provider_customer_id` argument from the requery credit RPC; the live database RPC signature does not accept that argument.
- `supabase/functions/_shared/flutterwave.ts`
- `supabase/functions/_shared/paxiCrypto.ts`

The live Supabase project was already verified to have the KYC approval function fixed, the three authenticated RPC grants, and `paxi_dva_consents` keyed by `user_id` with `paxi_record_dva_consent` using `ON CONFLICT (user_id) DO UPDATE`.

Secrets from the uploaded `.env` are intentionally not redistributed. Use `.env.example` / your Supabase secret store for deployment values.
