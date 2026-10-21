# Paystack webhook requirements

Verified from Paystack’s official webhook documentation on 23 August 2026:

- Paystack webhook requests include the `x-paystack-signature` header.
- The signature is an HMAC-SHA512 digest of the event payload, signed with the Paystack secret key.
- Signature validation must occur before processing the event.
- Paystack recommends webhook-driven status updates instead of trusting a browser callback or polling alone.
- Paystack also documents IP allowlisting as an additional origin-control measure.

Source: https://paystack.com/docs/payments/webhooks/


Verified from Paystack’s official transaction API documentation on 23 August 2026:

Paystack exposes `GET /transaction/verify/:reference` for server-side verification. The response includes the transaction status, reference, amount in the currency subunit, currency, paid timestamp, and customer details. The backend must compare those values with its own pending deposit record before creating wallet ledger entries.

Source: https://paystack.com/docs/api/transaction/
