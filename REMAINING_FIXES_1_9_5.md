# PAXI Pay 1.9.5 — remaining code fixes

Android versionCode 16 / versionName 1.9.5. This package contains the maintained frontend, Supabase backend, Android host, checks and build instructions.

## Applied

- Bank initiation reads structured HTTP error responses. An explicit uncertain response, server failure or lost response opens the existing transfer's confirmation/reconciliation path instead of presenting a generic retry failure. It never reports an uncertain response as completed. Cross-transfer response IDs are refused.
- Expired sessions, denied permissions, rate limits, invalid PINs and authenticator challenges now produce separate, concise messages. Broad matching of the word “required” no longer redirects unrelated errors into MFA.
- Airtime/Data “My number” and the default bill-payment phone convert Nigerian +234/234/00234 notation to the local 11-digit form. Foreign, incomplete and alphabetic phone values remain invalid.
- A synchronous payment guard prevents rapid duplicate PIN submissions in the shared transfer/payment sheet. It is released in finally. The backend's independent claim/idempotency protections remain in force.
- The payment sheet locks background scrolling, restores scrolling and focus when closed, traps keyboard focus and supports Escape. Dismissal is blocked while a payment is being submitted.
- The preview configuration uses the same prebuilt site as Android and production hosting; it no longer invokes a nonexistent npm build.
- Rebuilt the source archive after discovering the prior downloaded ZIP was truncated. The new package uses one canonical frontend at site/ and excludes redundant generated mirrors. Android assets are reproduced exactly by scripts/prepare_android.py, already called in both Android workflows. This packaging change does not remove backend or maintained frontend code.

## Package and build

This is a complete maintained source bundle for Android and the web frontend/backend, not an APK. It includes prebuilt readable JavaScript modules; the original uncompiled frontend TypeScript source and a clean-database bootstrap were not supplied. Historical iOS files are excluded from the Android release; iOS remains a separate future target.

Always run `python scripts/prepare_android.py` before calling Gradle directly. GitHub Actions already does this. Hosting publishes site/. Root-level generated frontend assets, dist/, netlify-preview/ and android/app/src/main/assets/public/ are regenerated or unused mirrors and are intentionally excluded from the source ZIP.

Use TERMUX_PUSH.md to import into a clean clone and push a review branch. No Node/npm/Capacitor installation is required for Termux preparation or Android compilation. Existing production signing keys must be reused.

## Still requires owner/device/provider acceptance

- Build and install the APK; test the actual phone's keyboard, text size, back button, light/dark theme, authenticator, PIN, KYC photos and receipt sharing. Responsive browser tests cannot certify every Android device.
- Complete one deliberately authorised bank transfer to a bank account you control, verify the receiving bank credit, provider status, webhook/reconciliation and wallet debit. Existing records have no completed bank transfer; successful live bank payout remains unverified. An uncertain transfer must be reconciled by its existing reference before considering another payment.
- Configure SMTP sender credentials/domain privately in Supabase, apply the manual email-code templates and verify signup, resend, expiry and recovery inbox delivery. No credentials were available for this task, and manual email codes remain enabled in the app.
- Review Flutterwave withdrawal/settlement permissions and backing funds, complete live Rizpay acceptance/reconciliation, production signing and hosted-site publication. Do not activate Paystack or Ninja KYC.
- Complete the remaining project-wide security and operational review; this release does not certify all Supabase advisor items or production readiness.

The prior owner-confirmed test balance correction remains complete and audited. No new balance change, purchase, bank transfer or withdrawal was performed in this update. The latest backend transfer safety version remains v44; this release fixes client handling and does not require replaying migrations or redeploying that unchanged function.

## Verification

26 non-browser suites passed. Browser checks passed all four utility forms, local/international own-number handling, payment-review dialog open/Escape/scroll cleanup, reduced motion and responsive widths; the touch-scrolling suite also passed. An extracted ZIP was imported into a clean fixture Git repository, preserving its history and removing obsolete generated root assets; Python preparation recreated the Android web assets byte for byte. Source archive CRC and byte comparisons passed. No new APK, physical-phone acceptance or live provider payment was performed.
