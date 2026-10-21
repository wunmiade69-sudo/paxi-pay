# PAXI Pay Release 9.25 v23 — Production hotfix

- Fixed `admin-gateway` CORS fallback for `https://admin.netlify.app` when `PAXI_ADMIN_ORIGIN` is absent.
- Hardened utility purchase error handling so `Utility purchase could not be authorized` is mapped to the transaction-PIN error instead of the generic submit banner.
- Expanded safe utility authorization messages for reward coupons and server-side purchase validation failures.
- Added regression coverage for the production CORS and authorization-error paths.
- Deployed Supabase Edge Functions: `admin-gateway` v69 and `utilities-purchase` v50.

The Netlify frontend itself still needs a Netlify deployment/connection to publish the frontend source change; the patched source is included in this archive.
