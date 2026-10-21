# Front-door validation browser findings

## Initial local preview

The configured local preview loaded at `http://localhost:4181/` and redirected to `/welcome` for an unauthenticated fresh browser state. The Welcome screen visibly showed PAXI Pay branding, “WELCOME TO PAXI”, “Your money, your way.”, concise product explanation, Create Account, Login, and Terms/Privacy links. The mobile-sized viewport did not show a blank page or configuration error after temporary public Supabase configuration was supplied.

## Fresh-user onboarding

Selecting Create Account navigated to `/onboarding`. The first onboarding panel visibly showed Skip, the SEND MONEY eyebrow, “Send money simply.”, the Nigerian bank/PAXI transfer description, a branded visual element, progress controls for three steps, and Next. No emoji was visible.

## Limitation at this checkpoint

The browser walkthrough is using the canonical project’s public publishable key in a temporary untracked local `.env.local` only. No financial action has been performed. The key is not included in this findings file, source archive, or user-facing output.

## Onboarding steps two and three

Step two visibly showed SAVE WITH PURPOSE, “Save towards your goals.”, the normal/locked savings description, branded amber visual, progress controls, and Next. Step three visibly showed EVERYDAY SERVICES, “Everyday services in one place.”, the provider-availability description, branded green visual, progress controls, and Get Started. Both steps remained readable and unclipped at the mobile-sized browser viewport.

## Create Account

Completing onboarding opened `/register`. The mobile-sized browser view showed a single full-name/email/password/confirm-password form with visible labels, password visibility control, live requirements including special character, Terms/Privacy consent, primary Create account, and collapsed secondary Google/email-code options. The page remained readable with only a small amount of scroll below the viewport.

Non-sensitive dummy values were entered into all fields. The password checklist updated live, showing the uppercase requirement as met while the other requirements remained unmet. No account was submitted and no real credentials were used.

## Registration error and Login

Submitting the dummy registration displayed a visible inline error with truthful password requirements and no backend call was needed. The error was readable within the form and did not expose raw backend details.

The Login screen showed the PAXI brand, SECURE ACCESS eyebrow, Welcome back heading, labeled email/password inputs, password visibility control, Forgot password link, prominent Log in button, and collapsed Other sign-in options containing Google and email-code alternatives. The mobile viewport showed the complete form without clipping.

## Forgot Password and Email Verification

Forgot Password loaded as a restrained ACCOUNT ACCESS screen with Back to login, a labeled email field, primary Send reset link action, and the safety note that PAXI will never ask for a password, PIN, or OTP. The initial state was unclipped and readable on mobile.

Email Verification loaded as CHECK YOUR EMAIL with a branded mail icon, explanation that the verification link was sent for the PAXI account, email input, Resend verification email, and I've verified my email. It did not claim verification without Supabase confirmation. The mobile view remained readable and unclipped.

## Secondary OTP and MFA gate

The secondary email-code screen clearly labeled itself SECONDARY OPTION and stated that email/password remain primary. It displayed a labeled email field, Send verification code action, Back to login, and the safety note.

Opening `/mfa?mode=challenge&returnTo=/wallet` without an authenticated session redirected to `/login`. This confirms the protected MFA route did not expose a challenge or secret and did not bypass the authentication gate. An authenticated MFA challenge could not be visually walked through without a real session.

## PIN setup and KYC route protection

`/create-pin` visibly rendered SECURITY SETUP with separate Create PIN and Confirm PIN groups, eight labeled password inputs, Continue, and the explicit warning not to share the PIN. No PIN was entered. This route is intentionally not self-sufficient without a live Supabase session; its save handler checks the live session before calling the approved PIN adapter.

Opening `/kyc` without a live authenticated session redirected to `/login`. This confirms the KYC flow remains protected and no KYC status or success was fabricated for an unauthenticated browser.

## Real Supabase login attempt

With user confirmation, the temporary local preview used the canonical project public configuration and the previously supplied test account. The login request reached the real Supabase Auth flow but returned the app’s generic “Incorrect email or password. Please try again.” state. No session was established, no financial action occurred, and the password is not recorded here. This blocks the authenticated Wallet/MFA/KYC browser walkthrough for this account/session.

## Desktop dark-mode review

The browser evaluator reported a 1280×1100 viewport. Applying the existing temporary `theme-dark` class to Login produced a dark navy background, dark surface card, light heading/body text, visible input borders, readable Forgot password link, blue primary button, and visible generic error state. The PAXI safety note remained visible. No theme setting was persisted and no auth state was changed.

The preceding evaluator attempt with a JavaScript semicolon syntax error had no application effect; the wrapped expression then applied the class successfully.

## Password recovery

Recovery mode with `#type=recovery` and no valid session displayed the truthful invalid/expired-link message and a reset-link request form. Entering a deliberately invalid email caused the browser’s native email validation prompt; no reset request was sent. The layout and error presentation remained readable at the desktop-sized browser viewport.

## Desktop Welcome and Onboarding

At the 1280×1100 browser viewport, Welcome used a restrained centered max-width layout rather than stretching edge-to-edge. The brand remained at the top, the circular branded visual was centered above the hero, headings and descriptive text had clear hierarchy, and the Create Account/Log in actions were full-width within the bounded shell.

Desktop Onboarding used the same bounded shell, a larger branded visual, readable headline/body, accessible Skip, three progress buttons, and a full-width Next action. No content was cut off.

## Dedicated real Supabase validation account

A new clearly labeled validation-only account was submitted through the temporary PAXI preview using the canonical Supabase public configuration and a disposable inbox. The real Auth flow accepted the registration and routed to `/verify-email`, showing the account email field, Resend verification email, I've verified my email, and the safety note. The disposable address and one-time password are intentionally not recorded in this file or any report.

## Real email verification

The disposable inbox received a message from Supabase Auth with subject “Confirm your email address.” Opening the confirmation link redirected to the local PAXI preview root and showed the branded Splash/loading state. The email address, password, and verification token are intentionally not recorded in project files or reports.

## Authenticated Wallet and Me

After confirming the real Supabase email, the temporary PAXI preview opened `/wallet` through Splash/session hydration. Wallet displayed the validation account greeting, server-backed available balance of ₦0.00, monthly movement of +₦0.00, quick actions, Statements & activity, Account limits, empty Recent activity, and the four primary navigation links. No transaction or balance mutation was performed.

Opening `/me` showed ACCOUNT CENTER, the real validation account identity, Tier 1, Not verified, Profile, Verification, Security, Settings, Money access, records/help, privacy, appearance, notification, hide-balance, language, and Log out controls. The authenticated desktop layout used a left sidebar and bounded content column; the page remained readable with expected vertical scrolling.

## Authenticated Finance and Card

Opening `/finance` from the authenticated shell showed the Everyday Money hub with Savings, Airtime, Data, Electricity, Cable TV, and Internet categories. The provider availability note stated that catalogue-backed services appear only when an approved provider confirms them, with no demo providers or prices shown.

Opening `/card` showed PAXI Cards as Coming soon with a visual placeholder, no card number/CVV/expiry/balance/freeze controls, and a Manage account action. The authenticated desktop sidebar and four primary destinations remained visible.

## Authenticated Security

The authenticated Security screen loaded at `/security` and showed ACCOUNT PROTECTION, Password, Two-factor authentication with Manage, Transaction PIN, Trusted devices and Active sessions as clearly marked coming-soon areas, Login history, App Lock, Back to Me, and Log out of this device. It explicitly stated that PAXI never displays or stores a plaintext PIN on this screen. No security control was changed.

## Authenticated security authorization gate

Selecting Transaction PIN from the authenticated Security screen correctly initiated the existing AAL2 challenge route (`/mfa?mode=challenge&returnTo=/security`). Because the temporary account has no verified authenticator, the screen showed “No verified authenticator is available for this account.” No MFA code was entered and no security setting was changed. Returning to `/me` restored the authenticated account center.

## Authenticated KYC introduction and safe fallback

After rebuilding the preview, authenticated `/kyc` attempted the real server-backed KYC status query. The current canonical project returned a schema/status error; the UI now fail-closed with VERIFICATION UNAVAILABLE, generic retry copy, Try again, and Do this later. It no longer opens the identity form when server status cannot be confirmed and does not display a raw backend error.

Selecting Do this later returned to authenticated `/wallet`, which still showed the real validation account identity and ₦0.00 authoritative balance. No identity details were submitted and no verification state changed.

## Logout test status

The authenticated Me Log out action was attempted, but the browser interaction timed out and the browser session became unavailable. Reopening the preview at `/wallet` showed the route shell with a loading/skeleton state and no confirmed authenticated identity; logout completion is not yet claimed. A follow-up session check is required before reporting protected-route behavior.

## Logout follow-up

After the logout interaction timed out, the reopened `/wallet` route settled to the authenticated Wallet UI. A storage-key inspection showed the Supabase auth-token key still present (values were not read or logged), so logout did not complete or was not confirmed. The session remains active and requires one alternate logout attempt through the existing UI before testing protected-route denial.

## Logout succeeds with in-app confirmation

The revised in-app confirmation dialog opened without a native browser modal. Its accessible dialog copy explained that the current session would end, with Cancel and Log out actions. Confirming Log out redirected to `/login`, demonstrating the existing sign-out adapter completed through the real Supabase session.

## Protected-route denial and re-login

After logout, opening `/wallet` redirected to `/login`, confirming the protected-route boundary. A second login attempt with the same validation-only credentials reached real Supabase Auth but returned the app's generic invalid-credentials state, so a new authenticated session was not established. No password or address is recorded here.

## Second-session re-login attempt

The protected Wallet route correctly redirected to Login after logout. Re-entering the validation-only account credentials into the primary password flow reached real Supabase Auth but returned the generic invalid-credentials state. The secondary email-code flow was then opened and the code request was submitted to the same disposable inbox; no code value is recorded here.

## Secondary sign-in email delivery

The disposable inbox received a second Supabase Auth message with subject “Your sign-in link.” The message was opened for the real email-code re-login test. No sign-in code, magic-link token, email address, or password is recorded in the validation evidence.

## Second authenticated session and KYC handoff

The one-time Supabase sign-in link established a second authenticated session and routed to the existing first-time security setup. A randomly generated one-time PIN was entered only in the browser and submitted through the approved `setPin` flow; its value was not logged or recorded. PAXI showed SECURITY READY and offered Review verification or Go to Wallet.

Review verification opened authenticated `/kyc`, where the real profile-status query returned unavailable in the canonical project. The UI displayed VERIFICATION UNAVAILABLE, generic retry copy, Try again, and Do this later. No identity form was shown, no KYC status was fabricated, and no identity information was submitted.

## Re-login to Wallet and Me

The second real Supabase session reached `/wallet` successfully after the one-time sign-in link and PIN setup. Wallet again displayed the validation account and authoritative ₦0.00 balance. Authenticated navigation to `/me` also worked, confirming the second session could access the customer shell and account center.

## Final logout

The second authenticated session was signed out through the accessible in-app confirmation dialog. The existing PAXI flow redirected to `/login` after confirmation, with no financial or identity action performed.

## Protected routes and session storage after final logout

Opening `/wallet` after the final logout redirected to `/login`. A key-name-only browser-storage inspection reported zero `sb-…-auth-token` keys; only onboarding and local user-collection keys remained. Stored values were not read. This confirms the usable Supabase session was removed from the browser after logout.

## Password recovery for validation account

The real Supabase password-reset request was submitted through the existing generic recovery flow. PAXI displayed “If an account exists, reset instructions have been sent. Check your inbox and spam folder.” No reset token or credential was recorded.

## Password reset delivery status

The disposable inbox was polled after the generic reset request. At this point it still showed only the prior Supabase confirmation and sign-in messages; no password-reset message had arrived. The reset path remains a secondary diagnostic only, and no token or credential is recorded.
