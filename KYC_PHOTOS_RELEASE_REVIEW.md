# PAXI Pay 1.9.0 — deployed KYC photos and launch status

Updated 21 October 2026. **The KYC-photo backend is deployed. Public launch is not yet cleared.** The frontend is bundled in the supplied test APK; the hosted customer/admin site has not been published by this review. Use MANUAL_SETUP_CHECKLIST.md for the owner tasks before GitHub push and before launch.

## Deployment verified

Connected Supabase project: `xbhfducgxdzpertcjdpy`.

- Applied migration `20261021084711_kyc_photo_evidence_and_atomic_identity.sql`.
- `kyc-submit` version **54**, `admin-gateway` version **90**, `flutterwave-virtual-account` version **33** are ACTIVE with JWT verification enabled. Retrieved deployed files match the packaged reviewed source exactly.
- Private photo bucket accepts JPEG copies up to 4 MB. Both new evidence/access-log tables have RLS; customer reads of evidence and encrypted identity secrets are denied. Customers cannot directly execute the server submission RPC. A restrictive Storage policy prevents unrelated permissive policies granting access to these photos.
- Actual-schema integration passed before application in a fully rolled-back transaction, and the regression passed again after deployment. It covers identity/evidence creation in one transaction, stable retries, changed retry rejection, required review checklist and resulting profile approval. All users, approval notifications, audit fixtures and Storage object metadata were rolled back. No synthetic photo blobs, real identity documents, emails or provider requests were sent as tests. Post-test evidence row count was zero.
- The live schema revealed an existing ambiguous `ON CONFLICT(submission_id)` in its nine-argument atomic KYC function. The migration repairs the conflict target using its actual primary-key constraint, then the photo RPC calls that atomic overload. It preserves existing identity validation/fingerprint rules. This corrects the earlier prepared integration, which had only been tested against a stub.
- Legacy encrypted identity records retain their original associated-data fallback. Existing approved customers/accounts were not recreated, renamed or revoked.

## Customer and admin behaviour

Customers provide a portrait, NIN document front and back, identity details and consent. NIN is the default number type; existing BVN entry remains supported with NIN photo evidence required. JPG/PNG/WebP inputs up to 12 MB and 20 megapixels are decoded and re-encoded to JPEG copies up to 4 MB in the normal client flow. Previews, replace/remove controls, upload preparation, progress and subtle animations are included; reduced-motion preferences are respected. Images/identity numbers are not saved in browser storage. Long instructions are in Settings → Guide → KYC photos & privacy.

The authenticated endpoint independently bounds the body, checks JPEG headers/dimensions, requires distinct images and builds its own owner paths. It uses private immutable uploads and HMAC-bound stable request retries. Encrypted identity, its context and evidence commit atomically. Failed/uncertain uploads can leave private orphan files; no cleanup job was enabled.

The admin opens private evidence using an authorised MFA-verified session, receives three-minute signed links and completes a four-point checklist. Approval requires a recent viewing record and reviewed evidence; a database trigger enforces the photo requirement. Links already issued remain usable until expiry even if staff access is later revoked. Do not log or share them. Historical submissions and the separate tier-upgrade flow retain their previous requirements.

This is manual visual review. No liveness, face-recognition, OCR or issuing-authority NIN validation was added. Photos cannot prove that a NIN document is genuine. Paystack and Ninja/automatic KYC remain disabled.

## Tests and precise limits

The final Android test APK compiled successfully as 1.9.0/versionCode 11. It contains exactly 101 reviewed web files byte for byte; lint has zero errors and one intentional JavaScript warning. The client bundle has not changed during this backend-only deployment, so the existing 1.9.0 APK remains the matching test build.

Auth/email-code, MFA/PIN, payment/provider, savings, admin, rewards/support and receipts/PDF regressions passed. New tests cover multipart bounds, missing/duplicate photos, owner paths, upload errors, stable retries, consent, stale image preparation, one submission, memory clearing, admin MFA/session/permission checks, expiry and checklist gates. Real AES-GCM tests pass for new/legacy contexts and reject altered context. Isolated Postgres tests include rollback on secret persistence failure and restrictive Storage access; the actual-schema rollback regression is in `scripts/kyc_photos_live_rollback.sql` (run inside BEGIN/ROLLBACK only).

No physical-phone or rendered-browser acceptance was performed. No authenticated HTTP upload-to-admin end-to-end test was completed. No live Flutterwave account creation, cashout, deposit, bank transfer or Rizpay purchase was initiated. Database/source verification does not certify every provider or native outcome.

## Remaining gates

Publish the matching hosted frontend and use the updated APK/client for KYC. The old JSON-only KYC form must be updated; the new endpoint requires photos. GitHub push does not publish the website.

Complete real-phone acceptance, consent/privacy/retention decisions and a reviewed cleanup process, SMTP/template/inbox setup, production signing and controlled provider testing/reconciliation. The older uncertain Rizpay purchase still needs original-reference resolution. Confirm the Flutterwave customer-wallet and settlement arrangement with the provider; this deployment changes no settlement preference.

Security advisors were checked after deployment. They report 47 informational RLS-with-no-policy findings (including intentionally server-only tables), 101 authenticated SECURITY DEFINER RPC warnings requiring continued function-by-function authorization review, and disabled leaked-password protection. These are not all new vulnerabilities and must not be “fixed” by blindly exposing tables or revoking every application RPC. No full project security certification is claimed. Relevant remediation:

- https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy
- https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable
- https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection

The APK is debug-signed, the original frontend authoring project and full database bootstrap remain unavailable, and no GitHub push was performed. Historical predeployment notes are retained in `docs/KYC_PHOTOS_PREDEPLOY_REVIEW.md`; this file supersedes their pending-deployment statements.
