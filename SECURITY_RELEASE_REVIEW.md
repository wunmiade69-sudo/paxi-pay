# PAXI 1.5.0 — authenticator and transaction PIN review

Reviewed 21 October 2026. This is a verified test release, not blanket production certification. SMTP remains deferred. Paystack and Ninja KYC remain disabled; KYC remains manual.

## Fixed

- The authenticator challenge screen previously loaded a factor without creating a challenge ID, so verification could never complete. TOTP verification now creates a fresh challenge for each submitted code and checks that the resulting Auth session reaches AAL2 before continuing. Existing SMS factors require an explicitly sent challenge; resend has a 60-second cooldown. New SMS enrollment is not offered while its provider setup remains unverified.
- Factor selection prefers a verified authenticator instead of an SMS factor. Enrollment always uses its actual TOTP factor, displays the QR/manual setup key, and clears enrollment/code state after verification. Cancel removes only the unfinished enrollment created in that flow. Existing unfinished setups can be managed separately. Factor removal requires the user to confirm; verified-factor removal requires AAL2.
- Clipboard success is reported only after copying succeeds. Setup keys and security codes are held in component state, not added to profile/local/session storage or logs. Normal Supabase session tokens remain in its configured client storage.
- The custom database recovery-code generator was disconnected from any working Auth verification endpoint. It can no longer be called by customers. The UI only offers native Auth backup codes when both native generation and verification exist; verification must produce AAL2. No database-code fallback fabricates an authenticated session. No existing factor or recovery code was changed for a real user.
- MFA assurance lookup failures now block the protected route instead of being treated as “MFA not required.” Return paths reject external URLs, backslashes and control characters. Repeated security-button submissions are guarded.
- PIN creation now uses complete masked inputs rather than four boxes whose values could collapse when edited out of order. Full-code paste and editing work; confirmation mismatches are rejected, requests are guarded, and successful submissions clear PIN state. No PIN is passed to profile-cache helpers.
- PIN change requests use the existing verified authenticator requirement, a current-PIN field and confirmation of the new PIN. Forgotten PINs can be recovered after AAL2 without knowing the old PIN. App Lock now has a Forgot PIN route that challenges the authenticator and opens the protected reset form; it does not unlock the wallet directly.
- The PIN verifier and setter now require a current, unexpired Auth session belonging to an active, non-anonymous account. If any verified MFA factor exists, PIN authorization also requires AAL2 on the server. This protects direct money-authorization RPC calls as well as UI navigation. Internal background savings execution retains its separate service boundary.
- Five incorrect PIN attempts lock PIN authorization for 15 minutes. The correct PIN cannot authorize while locked. Once the lock expires, a failed attempt starts a fresh attempt window instead of immediately relocking the user. PIN changes/recovery clear the counter only after successful authorization. The legacy throwing verifier and void PIN setter remain unavailable to customers.

## Verification

Live migration: `20261021004215_authenticator_pin_session_and_recovery_safety.sql`.

A synthetic database transaction tested initial PIN creation, five-attempt lockout, rejection of a correct PIN while locked, cooldown recovery, rejection of AAL1 PIN changes and recovery, rejection of AAL1 authorization after MFA enrollment, successful AAL2 PIN recovery, cross-user rejection, suspended accounts and revoked sessions. The entire transaction rolled back. Repeated brute-force checks use a low-cost synthetic hash for test speed; production PIN creation/recovery still uses bcrypt cost 12. MFA fixtures and JWT claims in this database regression are synthetic: they test database enforcement, not issuance of a real Auth MFA token.

The updated savings database regression also passed with the new session requirement. Live checks found no retained synthetic users and no negative wallets. Customer access to the legacy recovery generator and anonymous access to PIN changes are denied.

JavaScript regressions exercise the maintained authenticator screen, fresh challenges, duplicate submission guards, SMS challenge requirements, safe return paths, AAL2 confirmation, failure/network paths, native-only recovery and the App Lock PIN-recovery handoff. PIN form tests cover mismatch rejection, full-code entry/paste, duplicate setup submission, cleared state and profile-cache isolation. Existing auth, savings, admin, card, payment-provider and module-link checks pass. All 74 modules parse/link; the current named-RPC check covers 75 literal client calls and 12 recovered Edge calls.

The clean Android debug build uses versionName 1.5.0 and versionCode 7. It is checked against exactly 93 bundled web files, byte for byte. Compilation uses Java/Gradle/Python. Optional developer JavaScript tests use Node 24; Node is not required to compile the APK.

## Termux and GitHub

Use TERMUX_PUSH.md. GitHub was declined as a connected app, and no destination repository or authenticated Git remote was supplied. No remote push, pull request or workflow run was performed here. The supplied import helper was tested in an isolated local Git fixture: it preserves history/ignore rules, removes stale generated assets and refuses a dirty clone. Credential scanning checks recognizable private credentials/signing files without printing values; it is a guard, not a complete secret audit. The CI workflows run that guard before building. Signing material remains excluded from Git.

## Required acceptance before public launch

1. Install the 1.5.0 test APK on a physical Android phone with an account and authenticator you control. Enroll TOTP by QR and manual key, verify a wrong/expired/current code, sign out/in, and verify again. Check cancellation and unfinished-setup management without removing your only working factor.
2. Create a PIN, change it after MFA, confirm the new PIN works, and verify the old PIN fails. Using a disposable test account, confirm lockout/cooldown and forgotten-PIN recovery from App Lock. Do not deliberately lock a customer or your only operational admin account.
3. Verify real account recovery and native backup codes only if supported/configured; a missing method must remain unavailable. Loss of every verified factor requires a separately reviewed support recovery process; this review adds no staff bypass.
4. Complete SMTP/template setup and inbox delivery tests when ready. Run controlled provider-backed payment, history and receipt acceptance tests, and reconcile the previously uncertain Rizpay purchase.
5. Test mobile layout, dark mode, keyboard, accessibility, navigation and receipt saving. No physical-device or rendered-browser visual acceptance was completed here. Configure your own production signing key, publish `site/`, and complete the remaining launch/security checklist before accepting public deposits.

Auth session checks added here protect PIN-authorized movements and PIN changes; they are not a claim that every read policy immediately invalidates an already issued access token. Remaining RLS/RPC review, provider approvals, settlement coverage and leaked-password protection/plan availability are still part of production readiness.

Official references: https://supabase.com/docs/guides/auth/auth-mfa/totp and https://supabase.com/docs/reference/javascript/auth-mfa-recovery-codes-verify .
