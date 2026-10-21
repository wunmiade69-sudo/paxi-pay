# PAXI Pay 1.9.0 — KYC photos and launch review

Status: **NOT READY FOR PUBLIC LAUNCH**. Prepared 21 October 2026. The new backend is NOT deployed. A Supabase inspection was rejected, so local implementation and isolated tests were used. No real identity documents, customer-photo uploads, KYC decisions, provider account assignments, emails, payments or support messages were initiated.

## Implemented

The customer KYC form requires a clear portrait, NIN document front and NIN document back, plus explicit photo-review consent. NIN is the default identity type; the existing BVN identity-number option remains available, with NIN photo evidence still required. All photos are private KYC evidence, not public profile avatars. Previews, replace/remove controls, selection progress, preparation feedback and subtle entrance/transition animations are included. Reduced-motion preferences disable animation. Longer instructions are in Settings → Guide → KYC photos & privacy.

The app accepts JPG/PNG/WebP input up to 12 MB and 20 megapixels. It decodes and re-encodes photos into JPEG copies no larger than 4 MB, removing metadata from the normal client flow. The endpoint independently bounds the multipart body, validates JPEG headers and dimensions, checks three distinct byte hashes, enforces authentication/rate limits and builds owner-scoped paths. It does not rely on client-supplied paths, filenames or user IDs. No sensitive images or identity numbers are placed in browser storage or logs. Server-side JPEG checks are not a full malware scan or an authenticity check.

Photos use a separate private bucket with a restrictive policy denying direct customer/public access, even if unrelated permissive storage policies exist. The server uploads without overwriting. A HMAC-bound request fingerprint and stable client request ID support replay after a lost response and reject changed retries. Identity ciphertext, its protected encryption context, the KYC submission and photo manifest commit in one database transaction. Uncertain responses do not trigger unsafe photo deletion. Orphan files may remain and require the retention process described below.

The admin review shows all three images, enlargement and a four-point manual checklist. Images must load before checks can be completed. Failure/expiry resets the checklist. Access requires the existing admin MFA, session validation and KYC permission; three-minute signed URLs are issued with an access log. Previously issued signed links remain usable until expiry even if a staff session is subsequently revoked; they must never be logged or shared. Server approval requires a fresh viewing record and complete checks. A database trigger prevents approval of new photo-required submissions without reviewed evidence, existing objects and the protected identity record. Previously approved accounts are not revoked or recreated; historical submissions without this new requirement retain their previous review rules.

The separate existing tier-upgrade flow retains its current document rules; this release changes the main manual KYC flow. Review tier rules against the actual schema before rollout. Paystack and Ninja/automatic KYC remain disabled. No automatic facial matching, liveness detection, OCR or authoritative NIN validation was added. A manual comparison cannot prove that a document is genuine or that its presenter is live. Suspicious evidence should be rejected/escalated, and authoritative verification requires an approved verification route outside this photo-only flow.

## Backend rollout — staging first

1. Inspect the actual `kyc_submissions`, `paxi_kyc_identity_secrets`, Storage policies and `fn_submit_kyc` definition/signature. The original database bootstrap was not supplied. Check `supabase/pending/kyc_photo_preflight.sql` read-only. Confirm the existing function returns a UUID and accepts the documented named arguments/date type; preserve its existing identity, eligibility, notification and review checks.
2. Back up and reproduce the current schema in a separate staging project. Review `supabase/pending/kyc_photo_evidence.sql`; it is proposed SQL, not an applied migration. Use the current Supabase CLI help to create a migration, then validate that migration in staging. Do not replay the entire historical migration directory against production.
3. Apply the reviewed SQL, inspect security advisors, and verify the private bucket, restrictive policy, no customer access to secrets/evidence tables, service-only submission/review RPCs and approval trigger. All new tables have RLS. Do not make identity images public to fix upload failures.
4. Deploy the matching `flutterwave-virtual-account` (legacy/new encryption-context reader), `kyc-submit` (multipart photos) and `admin-gateway` (private evidence/review gate) together after the database change. Keep the supplied shared files. Preserve their existing JWT settings and exact origin allow-lists. Never deploy the new virtual-account reader before its database column exists.
5. Publish `site/` to the existing customer/admin host(s), including the new CSS, versioned modules and updated image CSP. The provided APK already bundles these client files. GitHub push alone does not deploy SQL or Edge Functions. Coordinate rollout: older JSON-only KYC clients need updating once the multipart endpoint is deployed.
6. Use authorised staging accounts and synthetic/approved test documents to run the acceptance checks below. Only promote after the actual schema integration, provider arrangements and remaining launch gates pass. Keep the app closed to public deposits until then.

## Android package result

Android version 1.9.0 / versionCode 11 compiled successfully. The final APK contains exactly 101 reviewed web files byte for byte, with no old release chunks. Lint: zero errors, one intentional JavaScript warning. This verifies compilation and packaged assets, not native-phone acceptance or live KYC deployment.

## Tests performed

- Frontend static parse and import/export linkage; backend TypeScript parse; existing payment, Auth/email-code, MFA/PIN, savings, admin, disabled-provider, rewards/chat and receipt/PDF regressions.
- `check_kyc_photos.cjs`: mocked authenticated bounded multipart, required/distinct photos, private owner paths, no overwrite, encryption context, same-request recovery, cross-owner conflict rejection, missing configuration and upload failure. Fixtures are coloured geometric JPEGs containing no people or identity data.
- `check_kyc_photo_crypto.cjs`: real AES-GCM round trips for legacy/new contexts and rejection when the context changes; the account reader preserves legacy fallback. Synthetic values only.
- `check_kyc_photo_ui.cjs`: stale preparation ignored, consent gate, one submission, stable retry key, memory clearing, loaded-image check gating, failure reset and expiry removal.
- `check_kyc_photo_admin.cjs`: mocked admin MFA/session/permission denial, owner mismatch, signed-link TTL, access log and checklist gate before the existing decision RPC.
- `check_kyc_photo_database.cjs`: isolated PGlite/Postgres test of proposed SQL, atomic staging and rollback on secret-persistence failure, idempotency, missing-object/approval/checklist/view lease, role denial, restrictive storage and preserved historical approval. The existing KYC function is a stub, so this does not establish live-schema compatibility. Optional developer tests use Node 24; Android compilation itself uses Java/Gradle/Python without Node. The isolated test used PGlite 0.5.10. Set `PAXI_PGLITE_TEST_MODULE` to its installed `dist/index.cjs` for this optional check.

## Acceptance and remaining production gates

- Live/staging integration and security advisors were not run for this change. Test owner A/owner B/unauthenticated image access, expired/revoked staff sessions, non-KYC staff access, upload size/type rejection, lost network response/retry, duplicate taps, approval without evidence/checks, rejection/resubmission and resulting history/notifications. Confirm both new-context and legacy identity records can provision/reconcile their original static accounts without creating duplicates.
- Test on physical Android: portrait/document selection, cancel and replace, large-phone image preparation, memory use, navigation, permissions, dark/light layouts, keyboard, reduced motion, admin enlargement, expiry and accessibility. Native selection honours accepted MIME types and remains single-file. This is an upload picker, not implemented liveness or a guaranteed in-app camera capture.
- Set and publish an appropriate identity-data privacy/retention policy and deploy a reviewed cleanup process for abandoned uploads, deletion requests and expired records. No retention/deletion job was enabled. Do not delete referenced review evidence or pending uncertain submissions blindly. Images uploaded before a transaction failure can otherwise remain private orphans.
- Complete deferred SMTP/template and real inbox tests, production signing, controlled real-provider acceptance, customer-funds reconciliation/Flutterwave approval and the outstanding original-reference Rizpay investigation. No new live reconciliation was performed in this review.
- This APK is debug-signed for testing. Reuse the same production signing key for public updates. The original frontend authoring project and a complete database bootstrap remain unavailable. No hosted frontend, production backend or GitHub push was published by this release.

## Official implementation references

- https://supabase.com/docs/guides/storage/security/access-control
- https://supabase.com/docs/guides/storage/uploads/standard-uploads
- https://supabase.com/docs/guides/storage/serving/downloads
- https://supabase.com/changelog/cbc-tls-ciphers-deprecated (review Android/WebView TLS compatibility before the announced November 2026 change)
