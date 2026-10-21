# PAXI 1.5.0 — auth, admin and feature review

Reviewed 21 October 2026 (Nigeria time). This report and START_HERE.md describe the current package; older reports are historical.

## Authentication and admin access

Email/password signup and login, manual email codes, recovery codes, transaction PINs and MFA retain their distinct purposes. Email codes do not substitute for an AAL2 authenticator challenge. Paystack and Ninja KYC remain disabled; identity checks are manually reviewed.

Staff sign in with an existing enabled admin account and open `/operations`. Before customer or financial data loads, the app sends staff to authenticator enrollment or verification as needed. After enrollment, use **Back to admin**. The server verifies the bearer token, checks the session still exists and has not expired, checks active account status and reads current staff permissions. Revoking a session or staff access takes effect on later admin requests. The safe context endpoint only returns the user's staff role and capability names before MFA.

Only Super Admin can manage staff. Role updates serialize and cannot disable/demote the last enabled Super Admin. No staff account was created, promoted, demoted or disabled during this review. Live rollback checks confirmed the protected last-admin demotion is rejected, ADMIN lacks staff-management permission, invalid sessions are rejected and the transaction queue executes.

Dashboards load their permitted datasets separately. Analyst, Finance, Technical Admin and KYC Reviewer no longer fail because a shared boot routine demanded Customer Care permissions. Navigation uses server-returned capabilities. KYC details are withheld from Customer Care-only and financial-only queries. Risk/reconciliation permission names now agree between the API and database. Pending bank attempts appear even before a financial transaction row is created.

Admin financial actions require stable request identifiers. Internal PAXI reversals are separated from bank/provider/savings recovery: a ledger reversal alone does not recover funds from a provider or update a savings goal. Unsupported external refunds are rejected rather than shown as successful. Existing financial records are preserved.

## Feature status

| Area | Current implementation | Still needed |
| --- | --- | --- |
| Auth | Signup, password login, manual email confirmation/sign-in/recovery codes; PIN setup/change; admin MFA/session checks | Real inbox delivery, recovery and enrolled-admin device test |
| Manual KYC | Submission/review APIs, scoped staff queue, reasons, decisions and notifications | Controlled test submission and review by an authorized tester |
| Admin | Role-scoped dashboard, support, customer data, audit, KYC, risk, reconciliation, pending transfers, coupons, staff safeguards | Signed-in browser/device acceptance of each permitted role |
| PAXI/bank transfers | Ledger-backed APIs, PIN checks, retry identity, risk controls, pending history/receipts | Provider-backed success/failure/retry/reversal acceptance tests |
| Airtime/data/bills | Active Rizpay catalogue and authorization/status APIs; rewards/promos reflected in status totals | Real provider fulfilment and reconciliation of one uncertain purchase |
| Savings | Goals, deposits/withdrawals, locked-break repair, automation APIs and owner-bound retries | Controlled goal/maturity/fee/automation tests |
| Cards | Existing records and protected card management retained; native-origin preflight fixed | New issuance/funding blocked: old adapter used unverified provider routes and unsafe retry keys |
| Investments | Published catalogue and customer watchlist; loading/error states | No published products or working application backend; purchases/applications are unavailable |
| Credit | Explicit coming-soon screen | Approved lender and application workflow |
| Recurring | Existing saved schedules viewable/cancellable; new schedules blocked | Reviewed scheduler, run idempotency, fees/limits and mandate rollout |
| Privacy/export/support/budgets/payment requests | Frontend RPC/Edge names checked against recovered backend; existing implementations retained | Complete account-based acceptance tests; name matching is not proof of every business rule |

No real-money action was initiated, no KYC decision was made and no test email was sent. This is not a blanket production certification.

## SMTP and dashboard access

The connected database/Edge tools do not expose hosted SMTP or email-template configuration. Signed-in dashboard inspection confirmed custom SMTP is disabled and its configuration fields are empty. Template editing is locked until custom SMTP is configured. Server email OTPs are 8 digits; the 1.5.0 app accepts the full code. Leaked-password protection requires a paid Pro plan or above and was not enabled. Use the supplied AUTH_SETUP_NOTES.md and HTML templates. Do not paste passwords or email codes into chat.

Security advisors still report authenticated SECURITY DEFINER RPC exposure; the reviewed customer functions need this execution boundary, but every remaining function should be reviewed for ownership and authorization. Core profile, PIN/security, wallet, ledger, financial transaction, savings and KYC tables do not allow direct customer INSERT/UPDATE/DELETE. RLS tables without policies are deny-by-default; no broad policy was added to suppress a notice. Enable [leaked-password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection) in hosted settings. See [RLS policy diagnostics](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy).

## Signed release workflow

The provided APK is still a debug test build. A production signing key must remain under your control. The new `android-release.yml` workflow builds a signed release with Java/Gradle/Python and does not use npm/pnpm/Node to compile the application.

Configure repository secrets `PAXI_KEYSTORE_BASE64`, `PAXI_STORE_PASSWORD`, `PAXI_KEY_ALIAS`, `PAXI_KEY_PASSWORD` using your existing production keystore. Run **PAXI signed Android release**. It stops if signing material is missing, verifies the resulting APK signature and removes the temporary key. Never commit a keystore or its passwords; preserve the key because Android updates require the same signing identity. No production key was generated or submitted during this review.

Publish `site/` to the existing web host and install the updated APK promptly: the backend now requires MFA/session checks and advertises current capabilities to the new admin panel. The website was not deployed by this review.
