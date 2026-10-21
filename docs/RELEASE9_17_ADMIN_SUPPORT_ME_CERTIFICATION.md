# PAXI Pay Release 9.17 — Admin Customer Care + Me Certification

Date: 2026-09-19

## Scope

Customer support was connected to the protected Founder/Operations workspace and the Me tab was audited one destination at a time.

## Customer care

- Added `SUPER_ADMIN` as the highest administrative role.
- Super Admin can view the active/disabled admin team from Operations.
- Super Admin can change an administrator's role and enable/disable access through server-authorized functions.
- Role changes are audited.
- Only one active role is retained per administrator when a new role is enabled.
- At least one enabled Super Admin is required.
- Super Admin can assign a support case to a selected enabled `SUPER_ADMIN`, `ADMIN`, or `SUPPORT` staff member.
- The selected staff member can open the assigned case and reply to the customer through the existing protected admin gateway.
- Customer-visible replies remain server-authorized, owner-checked, assigned-case controlled, audited, and rate-limited.
- Customer support retains `paxisupport@gmail.com` as the direct email fallback on the Support page and support conversation page.
- Operations displays the same support email for staff.
- No service-role credentials are exposed to the browser.

## Me tab — one-by-one certification

1. **Personal information** → `/profile` exists and is wired.
2. **Identity verification** → `/kyc` exists and reports server-backed KYC state.
3. **Account tier & limits** → `/account-limits` exists.
4. **Security settings** → `/security` exists.
5. **Trusted devices** → `/account-settings#trusted-devices` resolves to the real Settings anchor.
6. **Sessions** → corrected to `/account-settings#security-activity`, which is the real Settings anchor.
7. **Notifications** → `/account-settings#notifications-settings-title` resolves to the real Settings heading.
8. **Preferences** → `/account-settings` exists.
9. **Privacy & data** → `/privacy` exists.
10. **Cards** → `/card` exists and remains truthful about issuer availability.
11. **Help & contact support** → `/support` exists.
12. **Disputes** → corrected to `/support#disputes`; the Support page now exposes the matching anchor.
13. **Send to PAXI** → `/transfer-paxi` exists.
14. **Send to bank** → `/transfer-bank` exists.
15. **Grow your money** → `/savings` exists.
16. **PAXI account number** → server-issued account number is displayed; Copy uses the browser clipboard and reports failure honestly.
17. **Profile shortcut** → header opens `/profile`.
18. **Security note** → warns users not to share PIN/password/OTP/private credentials.

## Existing account-centre controls verified

Settings also exposes Profile, Limits & tier, Verification, Statements & history, Help & support, Operations, Privacy, Terms, Privacy Policy, appearance, balance masking, notifications, trusted devices, security activity, Security Centre, and sign-out.

## Validation

- Full repository test suite: **188/188 passed**
- Release 9.17 targeted tests: **4/4 passed**
- Security lint: **353 text files passed**
- Foundation validation: **19/19 passed**
- Production Vite build: **not verified** because the packaging environment does not have the Vite executable installed.

## Deployment boundary

This release contains the migration, Edge Function authorization changes, client Operations UI, and tests. It does **not** claim that the new Super Admin role or staff-routing functions are live until the migration and updated `admin-gateway` are deployed to the intended Supabase production project and tested with real admin accounts.

Customer email fallback is already present in the application source and does not require the live support chat service to be available.
