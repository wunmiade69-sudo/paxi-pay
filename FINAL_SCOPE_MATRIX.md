# PAXI Pay Release 9.25 — Final Scope Matrix

| Area | State |
|---|---|
| Customer auth / protected routes | Implemented and covered by tests |
| Wallet / ledger authority | Implemented and server-authoritative |
| Paystack funding | Live-tested previously; settlement/reconciliation architecture present |
| RizPay Airtime / Data / Electricity / Cable | Live-tested and hardened |
| Electricity detailed receipts | Implemented with provider evidence persistence |
| KYC customer journey | Implemented |
| KYC reviewer console | Implemented + server-gated |
| Customer Care inbox / conversation | Implemented + server-backed |
| Coupons & Promotions | Implemented for supported checkout paths |
| Transfer fee-waiver coupons | Implemented for Flutterwave bank transfer path |
| Cashback ledger separation | Implemented |
| Refund request / execution queue | Implemented |
| Provider webhook monitoring | Implemented |
| Flutterwave virtual-account provisioning | Implemented; requires live provider provisioning/funding test |
| Flutterwave incoming VA credit | Implemented; requires live provider funding event to validate end-to-end |
| Betting purchasing | Provider-gated; not falsely enabled |
| Education purchasing | Provider-gated; not falsely enabled |
| ePIN purchasing | Provider-gated; not falsely enabled |
| Netflix / Showmax purchasing | Provider-gated; not falsely enabled |
| Supabase Auth leaked-password protection | Dashboard-only setting remains to be enabled if plan supports it |
| Vite production build | Not claimed; dependencies are not installed in this environment |
| Automated tests | 280/280 passed |


## Release 9.25 v8 verification

The v8 continuation adds fail-closed Flutterwave virtual-account persistence handling and boundary tests for the amount-dependent bank-transfer fee schedule. Current local validation is 280/280 tests, 421-file security lint, and 19/19 foundation checks. Provider and deployment gates remain external and are listed in `RELEASE925_CONTINUATION_V8_AUDIT.md`.
