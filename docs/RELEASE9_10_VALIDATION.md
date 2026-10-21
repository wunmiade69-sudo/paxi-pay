# PAXI Release 9.10 — Ninja KYC Validation

Date: 2026-09-19

## Automated evidence

- `npm test`: **174/174 passed**.
- `npm run lint`: **passed; 339 text files scanned**.
- `npm run validate:foundation`: **passed; 19 checks**.
- Ninja-specific regression suite: **9/9 passed**.
- Existing Phase 22 security suite: **13/13 passed**.
- Release 9.9 to Release 9.10 comparison: **8 added, 6 modified, 0 removed**.

## Added

- `supabase/functions/_shared/ninja.ts`
- `supabase/functions/ninja-kyc/index.ts`
- `supabase/functions/ninja-webhook/index.ts`
- `supabase/migrations/20260919040000_release10_ninja_kyc.sql`
- `tests/release925-manual-kyc-only.test.mjs`
- `docs/RELEASE9_10_NINJA_KYC.md`
- `docs/RELEASE9_10_VALIDATION.md`
- `supabase/functions/ninja-webhook/README.md`

## Modified

- `.env.example`
- `src/lib/kyc.js`
- `src/pages/Kyc.jsx`
- `src/pages/Operations.jsx`
- `supabase/functions/admin-gateway/index.ts`
- `tests/phase22-security-hardening.test.mjs`

## Environment limitations

The uploaded package does not contain `node_modules`; the local Vite executable is therefore unavailable and `npm run build` cannot run in this environment (`vite: not found`).

Deno, Supabase CLI and `psql` are also not installed in this environment. The migration and Edge Functions were therefore validated by source-level regression/security tests but were not executed against a disposable PostgreSQL/Supabase instance here.

No live Ninja KYC request, live webhook delivery, or real customer identity was executed in this environment. Production verification remains a deployment gate.


> Superseded: Release 9.10 automated Ninja KYC is retired. Current PAXI KYC is manual compliance review only.
