# PAXI Pay 1.9.5 — Termux import, push and APK build

Download `PAXI-Pay-1.9.5-complete-project.zip` to your Android Downloads folder. The ZIP contains project files directly. These instructions use a fresh clone to preserve existing work in `~/paxi-pay`.

## Prepare and import

Your GitHub login and private repository already exist. Install any missing tools:

```sh
pkg install git gh python unzip
termux-setup-storage
gh auth setup-git
mkdir -p "$HOME/paxi-release-1.9.5"
unzip "$HOME/storage/downloads/PAXI-Pay-1.9.5-complete-project.zip" -d "$HOME/paxi-release-1.9.5"
git clone https://github.com/wunmiade69-sudo/paxi-pay.git "$HOME/paxi-github-1.9.5"
cd "$HOME/paxi-github-1.9.5"
git switch -c paxi/update-1.9.5
python "$HOME/paxi-release-1.9.5/scripts/import_release.py" "$HOME/paxi-release-1.9.5" "$HOME/paxi-github-1.9.5"
python scripts/check_push_safety.py
python scripts/prepare_android.py
python scripts/check_release.py
git status --short
git --no-pager diff --stat
```

Use the actual downloaded filename if Android renames it. If either destination folder already contains another attempt, choose new folder names in every command. The importer requires a clean clone and replaces generated asset trees so old screens do not remain. It preserves Git history and does not push. If any check fails, stop and share the error, without credentials.

## Commit and push

If Git asks for an author, set your own repository-local `git config user.name` and `git config user.email` (your GitHub verified or noreply email).

```sh
git add -A
git --no-pager diff --cached --stat
python scripts/check_push_safety.py
git commit -m "Fix payment confirmation, own-number entry and source packaging"
git push -u origin paxi/update-1.9.5
```

Open a pull request from `paxi/update-1.9.5` to `main` after reviewing the changes. No force push is needed. Commands run at the `$` prompt; if a pager shows `(END)`, press `q` first. The `--no-pager` commands above avoid that screen.

## Download and install the test APK

On GitHub open your repository → Actions → **PAXI Android (no Node.js)** → the successful run for this commit → **paxi-pay-test-apk**. Download and extract the artifact ZIP, then open `app-debug.apk` on your phone. Allow installation from your file manager if Android asks. Phone preparation uses Python; APK compilation runs in GitHub Actions using Java/Gradle and the Android SDK, without Node/npm/Capacitor.

Install an update over the current app only if Android accepts the signing identity. If it reports a conflicting signature, use the same signing key as your existing installation. Back up any needed local data before considering uninstalling. The test build is debug-signed; use your existing production signing key and the signed-release workflow for public distribution.

To inspect a failed run without guessing a run ID:

```sh
gh run view "$(gh run list --status failure --limit 1 --json databaseId --jq '.[0].databaseId')" --log-failed
```

The SDK workflow sets `packages: platform-tools`, avoiding the removed SDK `tools` package. The error must come from the run for this new commit; rerunning an old commit retains its old workflow.

## After installing

Confirm the app version is 1.9.5 (Android versionCode 16). Test signup/login scrolling, each tab, bank search/account verification, logout Cancel/Confirm and the notification bell → inbox → unread/mark read → details. Test the account with normal permissions, and admin flows separately. Real provider and SMTP acceptance are still required before public launch.

The current Supabase migrations and function updates are already deployed; do not replay all SQL. Publishing `site/` to your existing web host is separate from GitHub push or APK build. No new APK, GitHub push or website publish was performed by this code update.
