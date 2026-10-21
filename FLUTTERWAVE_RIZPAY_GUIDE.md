# Flutterwave, customer funds and Rizpay

Updated 21 October 2026.

Paystack is disabled by owner instruction, including its checkout, transfers, dedicated accounts, webhook processing and reconciliation endpoints. Ninja KYC and automated KYC stay retired. Manual KYC submission and admin review remain in use. No Paystack/Ninja keys need to be configured or enabled.

## Deployed 1.9.0 KYC-photo update

The private portrait/NIN front/NIN back evidence database update and matching functions are deployed. Virtual-account version 33 reads the new encryption context while preserving legacy fallback. KYC submit v54 and admin gateway v90 are active. Actual-schema rollback tests and deployed-file matching passed. This does not certify a new provider account, fund location or settlement destination. No provider preference, cashout or real payment was changed/tested by this deployment. See MANUAL_SETUP_CHECKLIST.md and KYC_PHOTOS_RELEASE_REVIEW.md.

## Previous account check and the cashout you reported

The connected database contains one Flutterwave account marked live, active and static, plus one pending provisioning request. Aggregate checks found no duplicate account numbers or provider customer mappings and no approved KYC submission missing its protected identity secret. These are saved database records, not a fresh provider-dashboard balance confirmation.

Virtual-account function version 32 is deployed. New provider customers use the approved manual-KYC legal name and confirmed Auth email. Protected identity type must match the approved submission. Existing mappings are reused. NIN and BVN both pass through the static-account request; no real account was created as a test. The frontend only displays active receiving accounts and prevents duplicate submissions. Paystack and Ninja KYC remain disabled.

The automatic cashout may have been a settlement, but its status and destination have not been inspected. Missing bank details do not prove where the funds are. Open Flutterwave **Balances → Settlement History** and **Balance History**, locate the original entry and check its reference, amount, currency, status and destination. Do not initiate another cashout or add a personal account merely to clear it. If pending, failed, flagged or unclear, ask Flutterwave support to trace the original reference before moving funds. Do not share secret keys, PINs or customer identity documents in chat.

Collection balance and payout balance are different. A permanent customer number routes collections to your merchant settlement wallet; it is not a separate ring-fenced balance for each customer. A change to future settlement preferences does not reverse an earlier settlement. No dashboard preference was changed during this review.

## Prevent an accidental withdrawal of customer money

Your Flutterwave permanent virtual accounts are reusable payment-collection addresses. The PAXI ledger records what is owed to each customer. A transfer made directly in Flutterwave's dashboard does not automatically lower the customer's PAXI balance. The total provider balance is not your profit.

1. In Flutterwave, open **Settings → Business preferences → About → How do you want to get your earnings?** If this is the arrangement approved for your business, select **Settle to my payout balance** rather than an operating bank account. Confirm availability and suitability for your wallet business with Flutterwave. We have not changed this dashboard setting. This setting changes the settlement destination; it does not block dashboard withdrawals.
2. Keep customer funds separate from operating money. If you settle to a bank, use the approved dedicated business/customer-funds account rather than a personal spending account.
3. Enable available MFA and transfer PIN protections, restrict staff transfer and settlement-setting permissions, and ask Flutterwave about two-person approvals, limits and alerts supported by your account. App code cannot prevent the provider account owner from withdrawing through the dashboard.
4. Reconcile collections, settled Flutterwave funds, bank funds, customer balances, held money, savings, pending payouts, fees, refunds and Rizpay prefunding every business day. Investigate differences before withdrawing earnings.
5. Keep sufficient immediately usable funds to cover customer liabilities, committed costs/refunds not already included, and an operating reserve. Do not count a pending payout twice if it is already represented by held funds. Unsettled collections are not immediately available cash. Withdraw only separately reconciled earned net profit.
6. Obtain Flutterwave confirmation that your account and settlement arrangement support the intended customer-wallet model, static NGN accounts and payouts. Confirm the applicable safeguarding arrangement with the provider and your professional adviser. API access alone does not establish approval to hold customer funds.

If funds are accidentally transferred to your bank, preserve the record, stop using that money, restore it to the approved customer-funds arrangement and reconcile. Pause affected payouts if coverage is insufficient. Do not edit customer balances to conceal a shortfall.

Official settlement instructions: https://flutterwave.com/us/support/payments/manual-settlements

## Permanent virtual accounts

The implementation uses **Flutterwave v4 OAuth** and `/virtual-accounts`. Do not mix it with v3 secret-key credentials or payloads. A static account is requested with `account_type: static`, `amount: 0`, the customer's stored provider ID, verified KYC, reference and idempotency key.

Keep these secrets in Supabase only: `FLUTTERWAVE_CLIENT_ID`, `FLUTTERWAVE_CLIENT_SECRET`, `FLUTTERWAVE_WEBHOOK_SECRET_HASH`, plus the correct `FLUTTERWAVE_BASE_URL`, `FLUTTERWAVE_MODE` and approved `FLUTTERWAVE_VA_BANK_CODE` when required. Never put private provider keys into the APK or send them in chat.

Register the matching signed webhook:

`https://xbhfducgxdzpertcjdpy.supabase.co/functions/v1/flutterwave-webhook`

Enable the charge and transfer events relevant to your approved integration. Test signature verification and delivery. The code verifies provider charge details before crediting the ledger. Account recovery requires matching account reference and customer; saved accounts must be active static NGN accounts. Uncertain provisioning requests are reconciled rather than posted again. Concurrent requests claim one provisioning record.

Manual deposit rechecks count only newly credited ledger results. Ignored or duplicate payments do not become a new-credit success message. Webhooks and rechecks use a consistent reference preference and preserve previously recorded charge references. Manual checks cover a recent window of up to 50 charges; older omissions need operations reconciliation.

Official account guide: https://developer.flutterwave.com/v4.0.0/docs/pay-with-bank-transfer

## Rizpay findings and setup

The review found four completed purchases and three processed webhook records. One purchase remains `submission_unknown`, with provider status `pending` and reason `provider_requery_unavailable`. Earlier activity does not prove that all current live products, credentials or balances are valid.

Find this purchase in the admin records, use its original external reference in Rizpay, and confirm the outcome with Rizpay support if API rechecks still fail. Do not submit the purchase again or automatically refund it while delivery remains unknown. Restore the correct credentials, API scopes or connectivity, then reconcile the same original purchase.

Keep `RIZPAY_API_KEY`, `RIZPAY_WEBHOOK_SECRET` and the correct live `RIZPAY_BASE_URL` on the server. Confirm live business access, read/purchase scopes, catalog prices, funded partner balance and low-balance alerts. **Flutterwave deposits do not automatically fund your Rizpay partner wallet.** Treasury prefunding and customer bill purchases must be reconciled separately.

Register:

`https://xbhfducgxdzpertcjdpy.supabase.co/functions/v1/rizpay-webhook`

Subscribe to transaction pending, successful, failed and reversed events. The webhook checks the raw-body timestamped HMAC, event identity, purchase reference, provider ID, amount and currency. It rejects stale/malformed signatures and deduplicates events. The webhook signing secret differs from the API key. The corrected status endpoint returns the customer purchase even though server-side service-role reads have no customer `auth.uid()`.

Official guides:
- https://developers.rizpay.app/guides/verify-rizpay-webhooks
- https://developers.rizpay.app/docs/webhooks/events
- https://developers.rizpay.app/docs/account/balance

## Launch gates

Use a dedicated tester and agreed small amounts for real-money tests. No purchases, transfers, deposits or withdrawals were initiated during this review.

- Register, verify email, log in/out, reset password, set a transaction PIN and check failed-PIN lockout.
- Submit KYC, exercise failed-save recovery, approve with an MFA-authenticated admin, provision an account and confirm refresh preserves the same account.
- Test two distinct deposits to one account. Verify balance, incoming history, receipt and balanced ledger entries. Replay/check one deposit and verify it cannot credit twice.
- Test internal transfers, bank transfers, insufficient funds, pending/uncertain outcomes, failures and genuine provider reversals. Verify held and available funds at each step.
- Test airtime, data, electricity and cable with live products and valid recipients. Check actual delivery, fees/discounts, electricity token/units, receipts, duplicate protection and original-transaction timeout recovery.
- Resolve the outstanding Rizpay purchase. Verify provider dashboard settings, approvals, balances and reconciliation before accepting customer money.
- Test the APK on physical phones: login, keyboard, back navigation, KYC, receipt saving, external checkout links, connectivity loss and app restart. The native host does not add contact import, biometric authentication or push notifications.
- Verify admin roles. Privileged writes require an MFA-authenticated `aal2` session; enroll and verify an authenticator before financial/KYC admin operations.
- Enable Supabase leaked-password protection if your plan supports it. Review the remaining privileged-RPC advisor notices function by function. Internal tables without direct RLS policies may intentionally be accessible only through guarded server functions; do not add permissive policies just to remove notices.

This is a hardened candidate for controlled testing. Physical-device tests, real-money acceptance tests, complete RPC authorization review and the unresolved purchase remain required before a production release.
