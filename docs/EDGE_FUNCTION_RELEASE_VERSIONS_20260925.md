# Live Edge Function Versions — 2026-09-25

Canonical project: `xbhfducgxdzpertcjdpy`

| Function | Live version | JWT | Purpose of this release change |
|---|---:|---|---|
| `flutterwave-bank-transfer-initiate` | 36 | enabled | Bank outbound kill switch |
| `paystack-bank-transfer-initiate` | 55 | enabled | Bank outbound kill switch |
| `utilities-purchase` | 61 | enabled | Utility outbound kill switch |
| `utilities-status` | 56 | custom auth | Customer JWT + service-only cron-secret reconciliation |
| `card-api` | 43 | enabled | Card mutation kill switch |
| `paxi-receipt-pdf` | 1 | enabled | Server-authoritative PDF receipts |

These versions were read back from the live Supabase project after deployment. No financial transaction was generated for this verification.
