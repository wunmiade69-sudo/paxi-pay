# PAXI Pay — RizPay Utilities Provider Contract (Release 9)

## Purpose

This document defines the server-side provider boundary for Nigerian airtime, data, electricity, and cable TV services. The browser talks only to PAXI server endpoints. The server owns biller/product discovery, provider validation where required, price and fee resolution, authorization, wallet holds, provider submission, provider status, reversal/reconciliation, and audit logging.

Release 9 uses RizPay as the utilities provider. RizPay documents the four supported categories and provides product catalogues, transaction status, and webhooks. Provider secrets remain server-only; the browser never calls RizPay directly. See the provider-specific integration in `supabase/functions/_shared/rizpayProvider.ts`.

## Normalized adapter boundary

A provider adapter must implement the following server-side operations:

| Operation | Purpose |
|---|---|
| `getBillers` | Retrieve provider-confirmed billers by category |
| `getProducts` / `getPlans` | Retrieve provider-confirmed products and plans |
| `validateCustomer` | Validate a meter or smart-card where the provider requires it |
| `purchaseAirtime` / `purchaseData` / `purchaseElectricity` / `purchaseCable` | Submit exactly one provider purchase using the persisted provider reference |
| `getTransactionStatus` / `requeryTransaction` | Reconcile an existing provider transaction without creating a second purchase |
| `refundTransaction` | Remains disabled unless the provider contract explicitly exposes a safe refund/reversal operation |

Every response is normalized to a provider reference, PAXI reference, normalized status, amount, currency, provider metadata, and customer/product metadata needed for reconciliation. Raw secrets never cross the server boundary.

## RizPay production configuration

Only server-side deployment configuration may define:

```text
RIZPAY_PROVIDER_ENABLED=true
RIZPAY_API_KEY=<server-only RizPay production key>
RIZPAY_BASE_URL=https://my.rizpay.app/api/partners/v1
RIZPAY_WEBHOOK_SECRET=<server-only whsec_... secret>
```

RizPay documents separate production and sandbox environments and scopes for product viewing, purchases, balances/transactions, and webhooks. The production API key must have the scopes required by the categories enabled in PAXI.

## Catalogue synchronization

All RizPay product list endpoints are paginated. Release 9 requests up to 100 records per page and walks every returned page for each supported network/distributor/provider. No synthetic catalogue is inserted when RizPay is unavailable. This prevents a second provider transaction from being created for the same PAXI purchase.

## Financial lifecycle

The lifecycle is controlled by the `paxi_utility_purchases` table and server-only RPCs:

```text
CREATED → FUNDS_HELD → SUBMITTING → PROCESSING → COMPLETED
                                  └→ SUBMISSION_UNKNOWN → reconciliation

Failure: FUNDS_HELD → FAILED_PENDING_RELEASE → FAILED
Unknown: never auto-retry a provider purchase
```

An ambiguous provider response keeps the hold protected. Reconciliation queries the original provider transaction and can move the purchase to processing, completed, failed, or remain unknown. It never creates a second provider purchase.

## Category rules

Airtime and data use provider catalogues for MTN, Airtel, Glo, and 9mobile. Airtime accepts a variable amount within the provider-confirmed range. Data amount is fixed by the selected RizPay product and is **not** sent as a caller-supplied amount; PAXI uses the selected provider product price. RizPay documents Data purchases as catalogue-priced with no verification step. Electricity supports the documented DisCos and requires meter verification before payment; the verified response supplies the supported minimum and maximum amount and PAXI enforces that range again immediately before provider submission. Cable supports DStv, GOtv, and Startimes and requires decoder/smart-card verification before payment; the verified package price is rechecked before submission.

Before the provider submission call, PAXI re-reads fixed-price Data/Cable products from RizPay and rejects stale prices before the provider can be charged. A failed preflight releases the PAXI hold rather than being misclassified as an ambiguous provider transaction.

## Onboarding gate

Before enabling LIVE purchases, operators must configure the RizPay production API key with the necessary scopes, configure the webhook signing secret, verify the PAXI production URL allowlist, synchronize the catalogue, and execute controlled provider tests. The app must never show a fabricated provider balance, catalogue, verification result, purchase result, or transaction status.
