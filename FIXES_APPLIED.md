# Paxi final package — fixes applied

1. Web/admin KYC approval UX now supplies the standard audit reason when approval is submitted without a reason; reject/resubmit remain reason-required at the UI and database boundary.
2. Flutterwave receiving-account UI now gives a specific reconcile/retry message when the provider request is uncertain.
3. Netlify configuration publishes the existing `dist/` build directly; it no longer tries to run `npm run build` because this uploaded archive does not contain the original package.json/source build tree.
4. `dist/_redirects` was added for SPA route fallback when `dist/` is uploaded directly.
5. The same KYC/receiving fixes were synchronized into the Android and iOS packaged web assets included in this archive.
6. The audited Release 9.26 SQL migration and affected Flutterwave Edge Function source were added under `supabase/`.
7. The Flutterwave requery function source also removes the invalid `p_provider_customer_id` RPC argument observed against the live database signature.

Validation: touched JavaScript bundles pass `node --check`.
