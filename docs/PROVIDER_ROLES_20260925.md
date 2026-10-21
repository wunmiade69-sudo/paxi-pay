# PAXI Provider Roles — 2026-09-25

## Customer-facing contract

### Flutterwave — primary money rail
- Personal PAXI NGN bank-account number provisioning.
- Server-only KYC-backed receiving-account assignment after approved KYC.
- Primary outbound Nigerian bank-transfer rail.
- Users can use their PAXI account to receive bank transfers and the Pay tab to send bank transfers.

### Paystack — optional extra deposit rail
- Optional Add Money / wallet-deposit checkout.
- Paystack is not required for normal receiving.
- Paystack is not the primary outbound bank-transfer rail.
- Wallet balance changes only after server-side payment verification/settlement.

## UX rules
- Receive should present the account as **Your PAXI Account**, not as a provider-branded virtual account. The real bank name returned for the account may be displayed.
- Add Money may offer Paystack as an **extra** way to fund the wallet; it must not imply that Paystack is required to receive money.
- Send to Bank must use the Flutterwave recipient rail. Legacy Paystack bank recipients are hidden from the active transfer-recipient list.
- Never silently create a second receiving account if Flutterwave provisioning is `submission_unknown` or `reconciliation_required`.
- If Flutterwave provisioning hard-fails before an assignment exists, do not automatically create a Paystack receiving account. Any future fallback requires an explicit product/compliance decision.
