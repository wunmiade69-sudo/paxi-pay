# PAXI Pay Phase 2.2 Admin Gateway

**Status:** Implemented and deployed to the authorized project `kbauwsoufijgmcuuxcvg` as `admin-gateway` version 2. **Phase 3 provider work is not enabled.**

## Purpose

The gateway is the only application-facing boundary for privileged financial operations. It accepts a user session JWT, resolves the authenticated user server-side, authorizes the requested operation through the service-role-only database authorizer, applies a server-side fixed-window rate limit, invokes the corresponding service-role RPC, and records a correlation-bearing audit event. The browser never receives or imports a service-role secret.

Supabase's guidance recommends keeping Edge Function JWT verification enabled for authenticated user calls and enforcing authorization in the database or API layer [1]. PAXI therefore keeps `verify_jwt: true` on the deployed function and performs a second explicit user lookup inside the handler.

## Runtime trust boundaries

| Layer | Credential | Authority | Notes |
|---|---|---|---|
| Browser | Supabase publishable key and user session JWT | User-scoped reads and ordinary user RPCs | Never trusted for roles, balances, status, or privileged writes. |
| Edge Function platform | `verify_jwt: true` | Rejects requests without a valid bearer token before handler execution | Verified in the live unauthenticated smoke test with HTTP 401. |
| Gateway user client | Publishable/anon key plus forwarded user JWT | Confirms the current authenticated user | Does not bypass RLS or hold service-role authority. |
| Gateway service client | `SUPABASE_SERVICE_ROLE_KEY` | Privileged RPC invocation and append-only audit insertion | Exists only in the Edge Function environment; never shipped to the browser. |
| Database authorizer | `paxi_admin_authorize` | Maps enabled roles to named operations | Execute privilege is service-role-only. |
| Financial RPCs | Service role | Adjustments, holds, captures, releases, reversals, reconciliation | Direct anonymous/authenticated execution is revoked. |

## Role matrix

The database role assignments are explicit and are not seeded by migration. A separate controlled service-role operation must assign an enabled role in `paxi_admin_roles`.

| Role | Permitted operation names |
|---|---|
| `ADMIN` | `freeze_account`, `view_financial`, `view_audit` |
| `FINANCE_ADMIN` | `manual_adjustment`, `create_hold`, `release_hold`, `capture_hold`, `reverse_transaction`, `reconcile_wallet`, `view_financial`, `view_audit` |
| `SUPPORT` | `view_financial`, `view_audit` |
| `COMPLIANCE` | `freeze_account`, `view_financial`, `view_audit`, `reconcile_wallet` |

The HTTP operation `set_account_status` is intentionally mapped to the database authorizer's `freeze_account` policy name, then calls the dedicated `paxi_admin_set_account_status` RPC. This mapping is covered by static regression tests and is present in the deployed version 2.

## Supported request operations

The currently implemented gateway operation allowlist is `manual_adjustment`, `create_hold`, `release_hold`, `capture_hold`, `reverse_transaction`, `reconcile_wallet`, and `set_account_status`. Every request receives or generates a UUID correlation ID. Text fields, UUIDs, amounts, statuses, and approval references are validated and length-bounded before RPC invocation.

The gateway returns sanitized error messages and the correlation ID. It does not return database error text, provider responses, service-role credentials, PIN hashes, or raw internal objects. Successful responses include the operation name, correlation ID, and the RPC result required by the controlled administrative caller; any future administrative UI must apply least-privilege display and approval rules on top of this boundary.

## Rate limiting and audit

Each authenticated administrator is limited to 10 requests per operation per 60-second fixed window by the database function `paxi_rate_limit_consume`. The gateway writes an audit record for both successful and failed operation execution, with `actor_user_id`, operation, target entity, correlation ID, and outcome. `paxi_audit_logs` is append-only: update and delete are rejected by a database trigger, and ordinary client insert/update/delete privileges are revoked.

This database limit does not replace edge/WAF throttling, administrator account protection, or monitoring. Login, password reset, and MFA endpoint abuse remain managed by Supabase Auth and deployment infrastructure and are documented as manual follow-up controls.

## Deployment configuration

The live function is active with `verify_jwt: true`. `SUPABASE_URL`, a publishable/anon key, and `SUPABASE_SERVICE_ROLE_KEY` are platform-provided runtime values. `PAXI_ADMIN_ORIGIN` is currently **not configured**. Consequently, the handler does not grant an application origin CORS permission. Before connecting a browser-based administrative console, set `PAXI_ADMIN_ORIGIN` to the exact HTTPS origin of the approved admin console; do not use `*`, and do not accept arbitrary origins. Re-test a preflight and an authenticated request after configuring it.

The function should be deployed only through a reviewed release process. A provider webhook must not be deployed under this gateway or any other function during Phase 2.2. The repository's local `paystack-webhook` source is hard-quarantined and returns HTTP 410 until a separately approved Phase 3 implementation exists.

## Required operational controls before administrator use

Before granting a real operator a role, establish named operator identities, dual approval for monetary adjustments and reversals, approval-reference requirements, alerting on denied and successful privileged calls, daily reconciliation ownership, incident response, and an auditable backup/restore drill. The gateway is a security boundary, not a complete administrative product or a production-readiness declaration.

## References

[1]: https://supabase.com/docs/guides/functions/auth "Supabase: Securing Edge Functions"
[2]: https://supabase.com/docs/guides/auth/auth-mfa "Supabase: Multi-Factor Authentication"
