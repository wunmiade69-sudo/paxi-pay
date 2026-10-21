# PAXI 1.3.1 — manual email codes and SMTP

This replaces the old auth setup notes. The app uses Supabase email/password signup and login, with manually entered email codes for signup confirmation, optional existing-user email-code login, and password recovery. Manual KYC is separate. Paystack and Ninja KYC remain disabled.

## Required hosted Supabase settings

Open https://supabase.com/dashboard/project/xbhfducgxdzpertcjdpy/auth/templates and configure:

| Template | Copy the contents of | Suggested subject |
| --- | --- | --- |
| Confirm signup | `supabase/templates/confirmation.html` | Verify your PAXI email |
| Magic link | `supabase/templates/magic_link.html` | Your PAXI sign-in code |
| Reset password | `supabase/templates/recovery.html` | Reset your PAXI password |

Each template contains `{{ .Token }}`. The app asks the user to enter the full emailed code; a template containing only a link will not provide the required code. Do not replace this placeholder with a fixed number or `TokenHash`. Hosted template settings must be updated in the dashboard; the supplied files do not change them automatically.

Under Authentication → Email → SMTP settings, retain your configured SMTP provider, sender address, host, port, username and password. Use a verified sending domain with SPF/DKIM and DMARC. Keep SMTP credentials in Supabase, never in the APK or frontend. Check your provider's rate limits, sender verification and delivery/bounce logs. Keep email confirmation enabled and signup open only if intended. The public Auth settings confirmed email authentication enabled, signup enabled, email confirmation required and Google disabled on 20 October 2026. Those settings do not prove SMTP configuration or inbox delivery. The connector does not expose SMTP/template management, so these dashboard values were not changed or certified.

The live dashboard currently has 8-digit email OTPs and a 3600-second expiry. The app now accepts numeric codes from 6 to 10 digits without truncation; Supabase validates the exact configured code. These server settings were preserved. Retain server-side rate limits. The frontend adds a 60-second resend cooldown; it does not replace Supabase rate limiting. Auth state does not store codes or passwords in session/local storage. Normal Supabase session tokens remain in its configured client storage. Signup still requires password rules and acceptance of the existing Terms and Privacy Policy; the alternative email-code registration route goes through the same signup screen.

## Acceptance test with an inbox you control

1. Install the new test APK or publish `site/`. Register using your own test email. Confirm that the SMTP message contains the full code and enter it manually. Check PIN setup and login after confirmation.
2. Sign out, use **Use email code** and enter the new sign-in code. Confirm an expired/incorrect code is rejected, resend is rate limited, and a different email can be chosen.
3. Use **Forgot password?**, request a recovery code, enter it, set a new password and sign in again. A normal sign-in code must not substitute for a recovery code. Password reset signs out the local session afterward.
4. Check MFA challenges with an enrolled test user. Email login is not an AAL2/MFA substitute; PIN recovery and all admin customer/financial data reads and writes require verified MFA.
5. Check inbox, spam and SMTP delivery logs. Never send real users codes merely to test configuration.

The agent did not send an email or verify actual inbox delivery. Do not launch until these tests pass. Read official details at https://supabase.com/docs/guides/auth/auth-email-templates and https://supabase.com/docs/guides/auth/auth-smtp .

## Dashboard inspection — 21 October 2026

Signed-in inspection confirmed custom SMTP is disabled and sender/host/username/password fields are empty. Templates are locked to defaults until custom SMTP is enabled. Enter and save your provider credentials privately in the dashboard, then apply the three supplied templates. No SMTP credentials or template change was saved during inspection. Leaked-password protection is only available on Pro and above; this project is Free, so it could not be enabled without a paid upgrade. No upgrade was initiated.
