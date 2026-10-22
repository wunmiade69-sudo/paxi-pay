# PAXI Pay 1.9.5

Read REMAINING_FIXES_1_9_5.md and TERMUX_PUSH.md first. Includes bank-response handling, payment submission guards, phone-format fixes and a rebuilt source archive. Android versionCode 16. Run scripts/prepare_android.py before Gradle; workflows do so automatically. Current source is site/ plus supabase/ and android/.

## Earlier release notes

# PAXI Pay 1.9.4

Read PAYMENT_MOTION_1_9_4_REVIEW.md and TERMUX_PUSH.md. Includes animated utility screens and the deployed bank-transfer response safety fix. Android versionCode 15. Bank success still requires a live acceptance test; this source bundle is not an APK. The confirmed Paystack test balance cleanup is complete.

## Earlier release notes

# PAXI Pay 1.9.3

Bank account verification, branded account dialogs, persistent notification inbox and customer history cleanup. Read ACCOUNT_INBOX_1_9_3_REVIEW.md and TERMUX_PUSH.md. This is the complete maintained source package; build the APK through GitHub Actions.

## Earlier release notes

# PAXI Pay 1.9.2

Android scrolling and compact navigation hotfix. Read SCROLL_1_9_2_REVIEW.md and TERMUX_PUSH.md. Includes all maintained 1.9.1 features and backend sources.

# PAXI Pay 1.9.0

Start with START_HERE.md. This package contains the maintained prebuilt web app, a Java/WebView Android host, recovered Supabase functions/migrations and targeted checks. The original frontend source project and a complete clean-database bootstrap were not supplied. Android is the maintained native target; historical iOS files are not a certified release.

- KYC photos and current launch blockers: KYC_PHOTOS_RELEASE_REVIEW.md
- Security review: SECURITY_RELEASE_REVIEW.md
- Push from Termux: TERMUX_PUSH.md
- Android build/signing: ANDROID_BUILD_NO_NODE.md
- Savings review: SAVINGS_REVIEW.md
- SMTP setup (deferred): AUTH_SETUP_NOTES.md
- Provider/settlement guidance: FLUTTERWAVE_RIZPAY_GUIDE.md

Paystack and Ninja KYC stay off; KYC stays manual. Earlier backend fixes were applied to the connected project. The new 1.9.0 KYC-photo SQL and function changes are deployed and verified. The website has not been published by this review. See MANUAL_SETUP_CHECKLIST.md. The APK is debug-signed for acceptance testing. Production signing, real-device/authenticator/inbox/provider acceptance and remaining launch gates are required before public distribution.
