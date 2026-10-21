# Flutterwave v4 webhook implementation notes

Sources reviewed on 2026-09-25:

- https://developer.flutterwave.com/v4/docs/webhooks
- https://developer.flutterwave.com/v4/docs/pay-with-bank-transfer

Verified integration facts used in the implementation:

- V4 webhook payloads include `type`, webhook `id`/timestamp, and transaction `data`; charge events use `charge.completed` and the transaction ID is `data.id`.
- Flutterwave v4 documents the `flutterwave-signature` header as an HMAC-SHA256 signature of the **raw request body**, base64 encoded using the configured webhook secret hash.
- The handler should acknowledge successfully received events with HTTP 200. If processing fails, a non-200 status allows configured webhook retries; current docs describe three retries at 30-minute intervals when enabled.
- For NGN virtual-account transfers, Flutterwave sends a `charge.completed` event and directs integrators to verify `data.id` through `GET /charges/{id}` before crediting, including succeeded status, amount, currency, customer ID, and matching reference.
- The documented charge examples do not include a virtual-account ID. The project should therefore resolve the owner by verified provider customer ID as a fallback to account ID/reference, and keep PAXI's server-side account-to-customer association authoritative.

No test payment or webhook was sent to Flutterwave during this review.
