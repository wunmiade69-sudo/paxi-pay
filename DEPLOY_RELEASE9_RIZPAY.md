# PAXI Pay Release 9 — Deployment Runbook

## 1. Build PAXI for Netlify

Use the repository/source bundle so Netlify runs the Vite build.

Build command:

```text
npm run build
```

Publish directory:

```text
dist
```

Frontend variables:

```text
VITE_SUPABASE_URL=<your Supabase project URL>
VITE_SUPABASE_PUBLISHABLE_KEY=<your Supabase publishable key>
```

Do not put server provider secrets in `VITE_*` variables.

## 2. Apply Release 9 migrations

Apply the Release 9 migration files in filename order after the existing migration chain:

```text
20260918150000_release9_fintech_completion.sql
20260918151000_rizpay_utility_authority.sql
20260918152000_card_funding_and_finance_tools.sql
20260918153000_recurring_execution.sql
20260918154000_rizpay_catalogue_lockdown.sql
20260918160000_rizpay_utility_catalogue_metadata.sql
20260918161000_rizpay_biller_category_key.sql
20260918162000_utility_status_evidence.sql
20260918163000_rizpay_external_reference_fix.sql
```

The catalogue-lockdown migration should be applied after the RizPay utility authority migration so legacy non-RizPay catalogue rows become inactive for new customer purchases.

## 3. Deploy the new Edge Functions

Deploy these functions from `supabase/functions`:

```text
utilities-directory
utilities-purchase
utilities-status
utilities-validate
rizpay-webhook
savings-interest-worker
recurring-worker
card-api
```

Use JWT verification for authenticated customer functions. Webhooks and other already-existing provider callbacks retain their documented verification model.

## 4. Configure RizPay server secrets

Create the production RizPay API key in the RizPay dashboard with only the scopes required for PAXI:

```text
read_balance
read_transactions
view_products
purchase_airtime
purchase_data
purchase_electricity
purchase_cable_tv
manage_webhooks
```

Supabase Edge Function secrets:

```text
RIZPAY_PROVIDER_ENABLED=true
RIZPAY_API_KEY=sk_live_...
RIZPAY_BASE_URL=https://my.rizpay.app/api/partners/v1
RIZPAY_WEBHOOK_SECRET=whsec_...
```

Never expose these values in the frontend.

## 5. Configure the RizPay webhook

Webhook URL:

```text
https://<SUPABASE_PROJECT_REF>.supabase.co/functions/v1/rizpay-webhook
```

The implementation validates the RizPay signature using the raw request body, the timestamp, and the webhook secret before changing the transaction state.

## 6. Synchronize the catalogue

After the API key is configured and the utility functions are deployed, run the `utilities-directory` function for each customer-facing category:

```text
airtime
data
electricity
cable
```

The synchronized catalogue becomes the only active customer purchase catalogue. If RizPay is unavailable, PAXI must fail closed rather than manufacture products.

## 7. Test Airtime

The customer flow is intentionally review-first:

```text
Network
  → Phone number
  → Amount
  → Review purchase
  → Review network / phone / amount / fee / total / balance-after
  → PIN
  → RizPay purchase
  → Provider status / webhook
  → Final receipt
```

Use a small controlled test amount and a permitted test customer destination first.

## 8. Test electricity and cable

Electricity:

```text
Select DisCo
→ meter number
→ prepaid/postpaid
→ provider verification
→ amount
→ review
→ PIN
→ RizPay purchase
→ status/webhook
```

Cable:

```text
Select DStv/GOtv/Startimes
→ smart-card number
→ provider verification
→ package
→ review
→ PIN
→ RizPay purchase
→ status/webhook
```

## 9. Release gate

Before enabling real customer utility purchases, verify:

- RizPay key is production (`sk_live_`)
- all required scopes are present
- catalogue synchronization returns live provider products
- webhook signature verification passes
- a controlled purchase reaches the provider
- final provider status is reconciled
- failed/reversed purchases release the PAXI hold correctly
- an ambiguous provider response is not resubmitted automatically
- no provider secret exists in `src/` or `public/`

## 10. Current code verification

Release 9 source validation:

```text
npm test                 → 139 passing / 0 failing
npm run lint             → passed / 314 files scanned
npm run validate:foundation → 19/19 passed
```

A production Vite build was not executed in the isolated build environment because dependency installation timed out. Run the Netlify build as the final deployment verification.

## 11. Data / Electricity / Cable API contract notes

RizPay Data Plans use `/products/dataplans`, require a provider product plus phone, network, and external reference for purchase, and do not accept a customer-supplied amount because the product price is fixed. Electricity uses `/products/electricity`, then `/purchases/verify`, then `/purchases` with meter type and face-value amount. Cable TV uses `/products/cabletv`, then `/purchases/verify`, then `/purchases` with the verified smart number and fixed package amount. Pending transactions may be requeries with `/purchases/{transaction_id}/query`; webhooks remain the asynchronous notification path.


## Paystack DVA Release 9.5 additions

Deploy migration `20260918171500_paystack_dva_consent_assignment_requery.sql` after the earlier Release 9 DVA migrations. Deploy the updated `paystack-dedicated-account` and `paystack-webhook` Edge Functions.

The receiving-account UI records the consent version `2026-09-18-v2`. Do not bypass the consent check. The receiving-account requery action is intentionally rate-limited to one attempt per 10 minutes in the database and then calls Paystack's `/dedicated_account/requery` endpoint.

Keep `PAYSTACK_SECRET_KEY` and `SUPABASE_SERVICE_ROLE_KEY` server-only. No Paystack secret belongs in Netlify/Vite frontend variables.
