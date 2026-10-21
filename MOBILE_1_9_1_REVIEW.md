# PAXI Pay 1.9.1 — Android layout and tier verification

21 October 2026. Complete project update; Android versionCode 12. This is a test release, not clearance to accept public deposits.

## Changes

- Removed legacy Paystack provider readiness, configuration, webhook and reconciliation cards from the admin interface. Provider-only service rows and Paystack receiving accounts are excluded. Disabled Paystack and Ninja handlers remain disabled. Transaction history, money balances and ledger records were preserved; no funds were moved or erased.
- Added a searchable bank picker using the live Flutterwave directory. It preserves the directory bank ID, offers case-insensitive bank-name/code search, keyboard dismissal and focus management, and uses 29 bundled bank logos with a neutral fallback for unsupported artwork. Bank logos are identification assets, not account verification. Account resolution, PIN, fee and server authorization checks remain required.
- Corrected home header wrapping, invisible balance breakdown, bottom tab alignment, mobile gutters, typography, input sizing, toast contrast and dark navigation. Tested widths 320, 360, 393, 600 and 800 CSS pixels. The four navigation tabs stay aligned. More destinations remain available in Home and Me; the overlapping floating navigation button is removed on mobile.
- Bundled Font Awesome icons, removed remote Google font imports and used device fonts. Added an animated app launch screen and removed the Android WebView horizontal loading bar. Android system-bar and keyboard insets remain enabled. This remains a Java/WebView Android application, not a rewritten Flutter app.
- Connected the approved first KYC screen to the existing tier backend. Tier 2 requests whichever of BVN/NIN was not used in Tier 1 plus a portrait. Tier 3 supports government ID, proof of address and source of funds. Forms check the server tier and pending status before retries, prepare images, use private owner-scoped uploads and clear sensitive form data after success.
- Added admin tier queues, private three-minute document links and decision controls with an approval checklist. Existing MFA, active-session, KYC permission, rate limiting, encrypted identity storage and server-controlled tier progression are retained.
- Fixed profile refresh so the current tier comes from the server. Removed a stale configuration-required boot branch from the supplied prebuilt entry, whose Supabase public client was already configured. Module-load failure has a distinct app-opening error.
- Both Android workflows explicitly request platform-tools, avoiding the retired tools package. All web JavaScript chunks now use the r191 release suffix to avoid old browser-cache chunks.

## Backend deployment

Connected project: xbhfducgxdzpertcjdpy. kyc-tier-submit v5 and admin-gateway v91 are ACTIVE with JWT verification enabled. Retrieved deployed source matches this package byte for byte. No new migration, table policy, auth setting, provider key or payment toggle was applied. Existing tier status RPC is authenticated; tier staging is not anonymous-executable; tier decision is not customer-executable; the document bucket is private, 5 MB bounded, and the tier table has RLS.

Do not replay historical migrations. The prior KYC photo migration is already deployed. Admin users must install/publish the matching client to see tier upgrade reviews.

## Validation and limits

81 frontend modules parse/link. All 22 non-browser regression suites pass; the simulated browser suite also passes. Payment, provider-disablement, savings, rewards/support, receipts/PDF, email-code, PIN/MFA, admin access, KYC photo and new mobile/tier regression checks run against the supplied source. The isolated photo SQL regression passes with its mocked legacy function; it is not a fresh database replay.

Browser checks use synthetic users and mocked Supabase responses; no real customer was submitted or approved. They cover home layout/tab alignment at 320–800 px, bank search/selection/no results/Escape, portrait preparation, private upload request shape, Tier 2 pending status and page overflow. These are not live end-to-end customer acceptance tests. Tier upload tests refuse missing, corrupt or cross-owner documents before encrypted staging; admin tests deny insufficient MFA, revoked sessions, missing permissions and invalid document paths, and require a decision reason/checklist.

A new APK has not been compiled in this review environment. Use the included GitHub Actions workflow to compile/lint 1.9.1, then test the APK on your Android phone. The old 1.9.0 APK does not contain these changes. Android 6+ requires an updated Android System WebView; screen/font-scale/keyboard behavior still needs physical-phone acceptance. GitHub-generated debug keys can differ between runs: never uninstall a finance app without confirming account recovery access.

Manual KYC does not prove document authenticity or liveness. Physical-phone acceptance, SMTP/inbox verification, production signing, provider testing/reconciliation, retention/cleanup and the existing launch gates remain open. No real transfer, withdrawal, Flutterwave account creation or Rizpay purchase was made here. Flutterwave settlement settings were not changed.

Existing security advisor notices remain: 47 informational server-table RLS/no-policy findings, 101 authenticated SECURITY DEFINER warnings requiring function-by-function authorization review, and leaked-password protection disabled. No broad grants or policy bypasses were added.

- https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable
- https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection

Bank artwork provenance/license is in site/brand/banks/LICENSE.txt. Font Awesome 6.5.1 copyright/license notice is retained in site/icons.css; fonts use SIL OFL 1.1, icons CC BY 4.0, code MIT (https://fontawesome.com/license/free).
