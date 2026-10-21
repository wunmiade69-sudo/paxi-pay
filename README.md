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
