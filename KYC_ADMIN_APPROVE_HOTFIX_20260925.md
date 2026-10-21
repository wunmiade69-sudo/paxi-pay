# KYC admin action hotfix — 2026-09-25

## Change
The admin KYC Approve action no longer depends on the generic text-entry confirmation dialog.

Approve now:
1. Shows a native confirmation prompt.
2. Calls the existing server-authorized `review_kyc` gateway operation directly.
3. Sends the real `paxi_admin_decide_kyc` decision through `admin-gateway`.
4. Refreshes the operations data only after the server call succeeds.
5. Does not directly modify the database from the browser.

Reject and Request resubmission continue to require a reason and use the existing server-authorized gateway path.

## Safety
No KYC record was changed while preparing this archive. The live `admin-gateway` was inspected and already exposes `review_kyc`, and the live database contains `paxi_admin_decide_kyc` with server-role authorization.

## Netlify
The root `netlify.toml` publishes the prebuilt `site/` directory. The package also contains `dist/` for deployments configured to publish that directory.
