# Current release: PAXI Pay 1.9.5

Use REMAINING_FIXES_1_9_5.md for the current remaining tasks, and TERMUX_PUSH.md for current filenames/branches. The checklist below is historical; its 1.9.0 APK and bundle filenames are superseded.

## Historical checklist

# PAXI Pay — owner checklist after KYC deployment

21 October 2026. Backend deployment is complete: migration 20261021084711; KYC submit v54; admin gateway v90; Flutterwave virtual account v33. The 1.9.0 APK is still a test build. Paystack and Ninja KYC remain OFF. Nothing below requires enabling either provider.

## Before pushing a private GitHub review branch

1. Download the newly updated `PAXI-Pay-1.9.0-updated-project.zip`. If Android adds `(1)` or another suffix, use the exact filename in Termux. Older copies have stale pending-deployment instructions and the preflight SQL draft; use this updated copy.
2. Confirm your PAXI Pay repository HTTPS URL. Reuse your existing PAXI repository, or create a private one. Do not use a different app's repository. Keep the existing default-branch history.
3. Install/update Termux packages `git`, `gh`, `python`, `unzip`; run `termux-setup-storage` and allow Downloads access. Follow TERMUX_PUSH.md to authenticate GitHub in its official browser/device flow. Set your own Git author name and verified/noreply email if required. Never paste a token here or put it in a remote URL.
4. Clone the repository to Termux's home directory, create branch `paxi/kyc-photos-1.9.0`, and import the release using the supplied script. Run `python scripts/check_push_safety.py`, `python scripts/prepare_android.py` and `python scripts/check_release.py`. Review `git status`, `git diff --stat` and the staged diff before committing. Do not commit provider secrets, service-role keys, `.env`, signing keys, tokens, KYC photos or customer exports. The scanner is a useful check, not a full secret audit.
5. Commit and push the review branch using TERMUX_PUSH.md. Open a pull request and enable GitHub Actions if your repository asks. Check the Android build run and download its test APK artifact. Do not force-push the default branch. Review any existing deployment automation before merging a branch that could publish the production site.

**You do not need to finish SMTP, production signing or real-money testing merely to push a private review branch.** GitHub push does not replay SQL or deploy Supabase, and this migration has already been applied. Do not manually replay the historical migration directory on the connected database. No GitHub push has been made for you.

## Before using the new hosted KYC/admin screens

Publish the matching contents of `site/` to your existing customer/admin web host(s), including `_headers`, the new CSS and all `.r190.js` files. If the host deploys through GitHub, verify its publish directory and branch first. The supplied APK already includes these screens. Verify your actual host origins are allowed by the existing server configuration; do not use a wildcard as an upload fix. Older JSON-only KYC clients need updating after this backend deployment.

Use your own authorised customer/admin test accounts. Do not approve a real customer merely to test. Confirm that the admin can complete MFA and has the intended KYC role, without giving support staff withdrawal or unrestricted finance permissions.

## Before public launch or accepting customer deposits

1. **Phone acceptance:** install the 1.9.0 test APK; check signup/sign-in/recovery, full email codes, authenticator challenge, PIN setup/change/recovery and inactivity lock. Test KYC selection/cancellation/replacement, readable portrait/NIN front/NIN back previews, retry after lost connectivity, pending status, and admin reject/resubmit/approve. Check dark/light themes, keyboard, back navigation, upload memory use, zoom/expiry, accessibility and reduced motion. Reuse the existing production signing identity for public updates; if an Android signature mismatch occurs, preserve account/recovery access before any uninstall.
2. **SMTP:** when ready, configure your chosen email provider privately in Supabase and verify its sender domain/DNS. Apply the supplied confirmation/sign-in/recovery templates and test delivery, expiry, resends and recovery with an inbox you control. Keep PAXI Pay's manual email-code flow. SMTP was deferred and inbox delivery has not been cleared.
3. **Identity privacy and review:** approve/publish an appropriate privacy notice, retention period, correction/deletion procedure and support contact. Set up a reviewed cleanup process for abandoned uploads and expired records, preserving required/uncertain evidence. Restrict reviewers, enable MFA and review the access log. Keep photos out of public storage, GitHub and support chat. Manual photo comparison does not prove NIN authenticity; establish the authorised verification/escalation process required for your business without enabling Ninja KYC.
4. **Flutterwave:** confirm your business is approved for the intended wallet/static-account/payout arrangement. Check the original cashout in Balance History and Settlement History, including status and destination. If appropriate for your approved arrangement, set Settings → Business Preference → About → “Settle to my payout balance” for future collections. This does not block manual withdrawals or reverse earlier settlements. Restrict withdrawal/settings permissions, enable MFA and transfer PIN, and reconcile customer wallet/savings/held/pending obligations before withdrawing any profit. No Flutterwave preference was changed by this deployment.
5. **Controlled provider acceptance:** verify bank/PAXI transfers, deposits, airtime/bills, savings, fees, rewards/coupons, reversals/refunds, history and receipt export/share with authorised test accounts and provider evidence. Any real-money test needs your deliberate authorization and accounting. Reconcile the uncertain existing Rizpay purchase against its original reference; do not resubmit or refund blindly.
6. **Production signing and publication:** configure your own securely backed-up production Android keystore and the signed-release workflow secrets privately in GitHub. Reuse any existing production key. Debug builds do not need those secrets; public updates do. Publish the privacy/support information, run the signed-release workflow, verify its result and distribute only after launch gates pass.
7. **Security/operations:** complete the remaining authorization/RPC review and monitor failed KYC/payment jobs, reconciliation and backups. Supabase reports disabled leaked-password protection; enable it if available on your plan, or decide the appropriate plan/security control before launch. No paid upgrade was made. Review the advisor links in KYC_PHOTOS_RELEASE_REVIEW.md; do not blindly revoke all financial RPCs or expose server-only tables.

Detailed evidence and limits: KYC_PHOTOS_RELEASE_REVIEW.md. Termux commands: TERMUX_PUSH.md. Native signing: ANDROID_BUILD_NO_NODE.md. Email templates: AUTH_SETUP_NOTES.md. Customer-funds guidance: FLUTTERWAVE_RIZPAY_GUIDE.md.
