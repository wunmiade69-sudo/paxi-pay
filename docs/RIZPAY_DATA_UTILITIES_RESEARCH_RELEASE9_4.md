# PAXI Pay — RizPay Data & Utilities Research (Release 9.4)

Research date: 2026-09-18.

## Official provider contract used by this release

Source: RizPay Developer API documentation.

### Data Plans

RizPay supports MTN, AIRTEL, GLO and 9MOBILE. Data plans are catalogue-priced with a fixed `price.amount`; the purchase request uses `product_id`, `phone_number`, `network` and a 16-character `external_reference` and does not accept a customer-supplied amount.

Official source: https://developers.rizpay.app/docs/products/data-plans

### Electricity

RizPay documents 12 electricity distributors: IKEDC, EKEDC, AEDC, KEDC, JEDC, IBEDC, KAEDC, EEDC, PhED, BEDC, ABA and YEDC. Electricity uses a verify-then-purchase flow. Meter verification returns customer information and the supported amount range. Purchase accepts `product_id`, `meter_number`, `meter_type`, `amount`, `phone_number` and `external_reference`. Successful prepaid purchases return a recharge token.

Official source: https://developers.rizpay.app/docs/products/electricity

### Cable TV

RizPay documents DStv, GOtv and Startimes. Cable uses a verify-then-purchase flow. Products are fixed-price. Verification returns customer information such as name, current bouquet and due date. Purchase accepts `product_id`, `smart_number`, `amount`, `service`, `phone_number` and `external_reference`.

Official source: https://developers.rizpay.app/docs/products/cable-tv

### Authentication and scopes

Production uses the RizPay partner API with a server-side bearer API key. PAXI requires product viewing, transaction/balance reads, and the purchase scopes needed for each enabled service. Provider secrets are never exposed to the browser.

Official source: https://developers.rizpay.app/docs/getting-started/authentication

### Production, sandbox and duplicate prevention

Production and sandbox are isolated. Release 9.4 uses the documented production base URL when a production key is configured. Provider outcomes remain pending/successful/failed/reversed, and uncertain provider calls are not automatically resubmitted. The PAXI provider reference is now generated server-side in RizPay's required 10-digit Unix timestamp + 6 alphanumeric format.

Official source: https://developers.rizpay.app/docs/core-concepts/sandbox

### Webhooks

RizPay webhook authenticity is verified using the raw request body, timestamp and `X-RizPay-Signature`; event IDs are used for event tracking and replay protection.

Official source: https://developers.rizpay.app/docs/webhooks/security
