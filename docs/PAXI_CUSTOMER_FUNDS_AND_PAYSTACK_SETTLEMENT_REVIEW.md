# PAXI Customer-Funds and Paystack Settlement Review

**Canonical project:** `xbhfducgxdzpertcjdpy`  
**Review scope:** customer deposits, Paystack settlement, PAXI fees, and customer-fund segregation. No LIVE settings or balances were changed during this review.

## Findings

The PAXI deposit credit routine posts the verified deposit amount to the user's wallet and records a balanced ledger entry between `CLEARING:NGN` and the user's wallet ledger account. It does not post the deposit principal to the `FEES:NGN` account. The internal `CLEARING:NGN` ledger account is an accounting account, not a bank account or regulated safeguarding arrangement.

The current deposit funding configuration introduces no PAXI funding fee. The configured `bank_transfer` fee is currently zero by default. The separate `FEES:NGN` ledger account is used by approved fee-bearing outbound/internal service paths, but it does not by itself cause Paystack settlements to be separated into customer principal and business revenue.

The current Paystack integration does not configure a Paystack subaccount, split code, or transaction-charge split for customer deposits. Therefore Paystack's settlement to the merchant settlement account should be treated as merchant-level collection settlement, not as proof that only PAXI profit has been paid out. The application ledger and the Paystack settlement report must be reconciled before any customer-money settlement is treated as available business revenue.

## Safe boundary

Customer deposit principal must be treated as customer funds or customer liability until the applicable licensed safeguarding and settlement structure confirms otherwise. PAXI revenue should consist only of an explicitly disclosed PAXI fee, posted to a dedicated fee/revenue ledger account and reconciled independently from customer principal. Paystack processing fees are costs of collection unless the approved commercial and customer-pricing model explicitly passes them through.

No automatic sweep, owner withdrawal, settlement-account change, split configuration, or fee change should be enabled from this review. Those actions require the business's licensed payments structure, approved settlement-account ownership, fee schedule, and reconciliation policy.

## Recommended implementation sequence

1. Confirm the licensed entity and safeguarding model with qualified Nigerian payments/legal and accounting advisers.
2. Design separate accounting for customer principal, Paystack processing fees, PAXI service-fee revenue, and settlement discrepancies.
3. Decide whether customer deposits use a safeguarded collection account, an approved Paystack subaccount/split arrangement, or another licensed partner structure. Do not assume a Paystack split is a substitute for regulatory safeguarding.
4. Add settlement reconciliation that compares Paystack gross processed amounts, Paystack fees, net settlement, PAXI credited customer principal, PAXI fee revenue, refunds, reversals, and unresolved discrepancies.
5. Only after approval, configure a non-zero PAXI fee in the relevant server-side fee configuration and show it before authorization. Never derive PAXI profit as the unexplained remainder of settlement.
6. Keep all settlement, fee, and revenue controls server-side, append-only where appropriate, and inaccessible to browser clients.

## Official references

- Paystack's Settlements API reports `total_processed`, `total_fees`, and `effective_amount` for settlements: <https://paystack.com/docs/api/settlement/>
- Paystack's Split Payments documentation describes subaccounts, flat transaction charges, and fee-bearer behavior: <https://paystack.com/docs/payments/split-payments/>
- Paystack's Dedicated Virtual Accounts documentation describes customer-specific virtual accounts and optional subaccount/split configuration: <https://paystack.com/docs/api/dedicated-virtual-account/>
