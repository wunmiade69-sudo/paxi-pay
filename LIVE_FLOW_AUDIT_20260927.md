# PAXI money flows, security and frontend review — 2026-09-27 (updated 2026-09-28)

## Summary

**Status update — 2026-09-28:** after user approval, deployed admin-gateway v86 with only the iOS and Android Capacitor origins added. Live CORS and unauthenticated-access checks passed.

The live deposit-credit and bank-transfer database/function contracts still appear internally consistent based on the earlier read-only audit. PAXI-to-PAXI requests use authenticated search/create/accept routes. This review found two routing issues: the web/admin frontend uses an unavailable same-origin route in its existing production build, and native WebViews were not in the admin gateway's CORS allowlist. The latter is now fixed live; frontend asset changes remain local.

1. The current production admin UI still has calls that use a missing Netlify proxy route. `POST https://paxi-pay1.netlify.app/api/admin-gateway` returns **404**. The revised web/Android/iOS bundles now make one authenticated request directly to the existing Supabase admin function, avoiding the dead route and eliminating any retry that could repeat an admin write.
2. The admin gateway's CORS allowlist was missing the default Capacitor origins. After approval, `admin-gateway` v86 added only `capacitor://localhost` (iOS) and `https://localhost` (Android). Both now pass live preflight; JWT and server authorization are unchanged.

The frontend UI cleanup is included in the local project package. It has not been published to Netlify and native app binaries have not been rebuilt.

## Production checks

### Incoming Flutterwave deposits

- The prior production audit recorded active `flutterwave-webhook` v39 (JWT off; provider webhook signature validation) and `flutterwave-virtual-account` v27 (JWT on).
- The live `paxi_credit_flutterwave_dva_payment` RPC requires verified-provider metadata, maps a provider account/customer to an active user account, serializes duplicate charge handling, and calls the service-only ledger-credit path. Its access and transaction-ID protections were reviewed previously.
- The manual requery path was verified to require a successful Flutterwave charge lookup and pass `verified_from_provider=true` with the provider customer ID.
- No genuine provider event or incoming payment was generated. Settlement and webhook retries are not certified by this review.

### Outgoing Flutterwave bank transfers

- The prior live inventory recorded `flutterwave-bank-transfer-initiate` v40 and `flutterwave-bank-transfer-status` v44, both with JWT verification enabled. The customer web origin's preflight succeeded.
- Existing SQL/function paths were previously checked for owned/verified recipients, risk/limit checks, idempotency, PIN-backed holds, provider-status verification, and safe completion/reversal/release behavior.
- No bank transfer, PIN entry, wallet write or provider payout was performed. This remains a contract review, not a payout certification.

### PAXI-to-PAXI Request Money

- The live recipient search returns `id`; the create request RPC expects that UUID as the payer. Acceptance remains behind the authenticated PIN-protected RPC.
- The table has no authenticated direct-update grant, so a customer cannot accept a request by changing its row directly.
- The production Request Money chunk now matches the corrected local chunk; its earlier `user_id`/unselected-`reference` mismatch is no longer present in the served chunk.

### Admin frontend and gateway

- The live `admin-gateway` is active at **v86** with Supabase JWT verification enabled. Its handler authenticates the user, checks the admin role/operation authorization and rate limits requests before dispatching allowed operations.
- CORS preflight returned **204** with the exact matching allow-origin for `capacitor://localhost`, `https://localhost`, `https://paxi-pay1.netlify.app`, and `https://admin.netlify.app`. An unauthenticated POST from `capacitor://localhost` still returned **401**.
- The production Netlify same-origin endpoint `/api/admin-gateway` returns **404**. The production operations bundle still includes that proxy route for some reads. The corrected local builds use one authenticated `POST` directly to Supabase for reads and writes; there is no second-submit fallback.
- Direct browser use is still protected by the Supabase JWT plus server-side admin authorization; CORS is not an authorization control.

### Receipt endpoint

- `paxi-receipt-pdf` is active (v4) with JWT verification enabled.
- From the public PAXI web origin, preflight returned **204**. An unauthenticated POST returned **401** before any receipt lookup.
- The receipt SQL function filters by the current authenticated user as actor, sender or recipient, rather than trusting the supplied reference alone.

## Frontend cleanup included in the package

- Removed the add-on's duplicate balance/status cards and its recurring extra account/transaction polling. The app's own wallet screen already calculates and shows available and held balances.
- Removed repeated `Budgets` and `Recurring` entries from Pay while keeping each once under Grow. Added the existing Account Settings route to the Me/More list so settings can be reached from the main app navigation.
- Replaced customer-facing provider/reconciliation/KYC jargon with short status and help text. Internal enum values and transaction rules were not changed.
- Simplified the desktop shell into a left-hand navigation rail and kept the mobile bottom bar. Settings cards now use consistent grouping, spacing and legible action labels on narrow phones.
- Kept the server-generated receipt download and timed security wait display; did not change financial decisions or server validation.
- Applied the same JS/CSS and app/admin bundle changes across the web, Android and iOS asset folders in the package.

## Validation

- TypeScript's JavaScript parser accepted all **272** JavaScript bundle files across web, Android and iOS targets.
- Automated checks confirmed that all four packaged targets have unique More-menu destinations, a Settings link, and one direct admin request with no `/api/admin-gateway` fallback.
- The main app and admin frontend changes were previewed locally at desktop and phone sizes. No live authenticated session or test customer account was used.
- Production static responses use `Cache-Control: public,max-age=0,must-revalidate`; after a future publish, the browser should revalidate updated bundle bytes instead of retaining the old copy indefinitely.
- No financial transaction, customer-record write, database migration, role grant, or admin authorization rule was changed. The only live change was the two-origin CORS allowlist update; JWT verification remains enabled.

## Remaining actions and limits

1. **Frontend publication:** the web changes are local only. The Netlify connector is not enabled in this session, so the revised navigation/layout/admin bundle has not been published. The live Request Money bundle itself already matches the corrected asset.
2. **Native release:** Android/iOS web assets are updated in the project snapshot, but native binaries were not rebuilt or distributed. The live CORS update is ready for the packaged native app origins.
3. **Payments:** test incoming deposits and bank payouts only through provider sandbox/staging first. No live customer transaction was used to certify money settlement.
