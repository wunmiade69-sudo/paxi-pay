# Android 1.9.2 / versionCode 13

Use TERMUX_PUSH.md. This release restores normal native scrolling behavior and updates viewport settings. Build/lint in GitHub Actions and verify on the affected phone.

# PAXI Pay 1.9.1 Android build

Follow TERMUX_PUSH.md for the existing repository and Actions APK download. Build version 1.9.1 / code 12; no newly compiled APK accompanies this source update. Both workflows configure Android SDK platform-tools explicitly. Read MOBILE_1_9_1_REVIEW.md for acceptance limits.

## Earlier build guidance (historical)

# PAXI Pay Android build

The supplied `PAXI-Pay-1.9.0-test.apk` is a **debug-signed test build** connected to your existing PAXI backend. It is not a signed production/store release. Real actions can use real money; use a dedicated tester and approved small amounts.

Download the APK on Android, open it and allow installation from that source when Android requests it. Android 6.0+ is supported. Keep Android System WebView updated. If an installed version uses a different signing key, Android will reject an update. Preserve account recovery access before removing any installed app.

## GitHub Actions — no Node.js build

1. Extract the updated project ZIP. Upload its **contents** to your repository root, including `android/`, `site/`, `scripts/` and `.github/`.
2. Open Actions → **PAXI Android (no Node.js)** → Run workflow.
3. When the run passes, download the `paxi-pay-test-apk` artifact.

The application build uses Python, JDK 17, Gradle and Android SDK 35. It does not install or use Node.js, npm, pnpm or Capacitor to build the application.

If uploading with Termux:

```sh
pkg update
pkg install git openssh python unzip
termux-setup-storage
mkdir -p ~/paxi-pay
cd ~/paxi-pay
# Extract the downloaded project ZIP here, or use your file manager.
# Run these only when creating a new local repository:
git init
git add .
git commit -m "Harden PAXI payments and add native Android build"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
git push -u origin main
```

For an existing repository, clone it first and copy the extracted project files into that clone. Keep its `.git` directory. Use GitHub's supported authentication; do not hardcode account passwords or tokens in scripts. This workflow builds on GitHub's Linux runner, avoiding Android SDK host-tool incompatibilities in Termux.

## Local computer build

Install JDK 17 and Android SDK platform/build-tools 35, set `ANDROID_HOME`, then:

```sh
python3 scripts/prepare_android.py
python3 scripts/check_release.py
cd android
chmod +x gradlew
./gradlew --no-daemon assembleDebug lintDebug
```

Output: `android/app/build/outputs/apk/debug/app-debug.apk`.

## Production signing

Use your own securely backed-up production keystore. If the app already has a production signing identity or Play App Signing setup, keep using it for updates. The provided test APK's debug key is not a production signing identity.

The release build reads `PAXI_KEYSTORE_PATH`, `PAXI_STORE_PASSWORD`, `PAXI_KEY_ALIAS` and `PAXI_KEY_PASSWORD` from your build environment. Configure these privately, then run:

```sh
./gradlew --no-daemon assembleRelease bundleRelease lintRelease
```

Do not distribute an unsigned release. Complete the launch tests and provider checks in `FLUTTERWAVE_RIZPAY_GUIDE.md` before customer distribution. Store submission requires your privacy policy, accurate app/financial-service declarations and current store requirements.

## Native host features and limits

- PAXI branding and the bundled web app at a local HTTPS origin.
- KYC document selection from Android's picker for images/PDFs.
- Server-generated PDF receipt saving through Android's save dialog.
- Back navigation, loading progress, screen-capture protection, disabled backups/cleartext traffic, controlled external navigation and scoped receipt messages.
- No new contact import, push notifications or biometric implementation.

The original React/TypeScript source was not provided. The native build uses the supplied compiled frontend and maintained upgrade layer. Recover the original frontend source repository for future development. Build/lint success does not replace physical Android testing.

## Installing this test APK

Version 1.9.0 uses versionCode 11. A regenerated debug key may differ from your installed test build. If Android rejects the update because its signature differs, preserve account access and recovery details first; do not casually uninstall an app containing needed local information. Use the same production signing identity for all public updates. Physical-phone acceptance remains pending.
