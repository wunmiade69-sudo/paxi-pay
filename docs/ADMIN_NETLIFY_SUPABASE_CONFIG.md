# PAXI Admin Netlify + Supabase Configuration

## What the browser reads

The Vite frontend reads these build-time variables:

```text
VITE_SUPABASE_URL=https://xbhfducgxdzpertcjdpy.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<SUPABASE_PUBLISHABLE_KEY>
VITE_PAXI_APP_SURFACE=admin
VITE_ADMIN_HOSTNAME=admin.netlify.app
```

`VITE_*` values are compiled into the browser bundle by Vite. Changing them in Netlify requires a new build/deploy to take effect. They are not Supabase admin secrets.

## What Supabase Edge Functions read

`admin-gateway` uses server-side environment values including:

```text
PAXI_ADMIN_ORIGIN=https://admin.netlify.app
SUPABASE_URL=<platform-provided>
SUPABASE_ANON_KEY=<platform-provided or publishable equivalent>
SUPABASE_SERVICE_ROLE_KEY=<server-side secret>
```

`PAXI_ADMIN_ORIGIN` is only an exact CORS allow-list value. It is not how Supabase decides who is an administrator.

## How administrator access is decided

1. The browser signs in with Supabase Auth.
2. The browser sends the resulting user JWT in the `Authorization: Bearer ...` header to `admin-gateway`.
3. `admin-gateway` resolves the JWT user.
4. The database checks `paxi_admin_roles` for that user ID and `enabled=true`.
5. `SUPER_ADMIN` is allowed by `paxi_admin_authorize`.

The current live admin user is `paxisupport@gmail.com`, with `SUPER_ADMIN` and `enabled=true`.

## Customer KYC origin

Do not set the admin site as the customer KYC origin. `kyc-submit` uses `PAXI_APP_URL` for the customer application origin. The admin site should only review KYC through `admin-gateway`.

## Supabase Auth redirect URLs

Because the frontend uses `window.location.origin` for OAuth/passwordless flows, allow the admin callback URL in Supabase Auth URL Configuration if those admin auth methods are enabled:

```text
https://admin.netlify.app/auth/callback
```

Password login itself does not require an OAuth redirect. The dedicated admin build intentionally keeps the admin sign-in surface password-based to avoid customer registration/passwordless flows on the admin domain.


## Admin gateway browser CORS requirement

The admin frontend calls `admin-gateway` with a signed-in user JWT. Current `supabase-js` browser clients also send `apikey` and `x-client-info` and may add retry/trace headers. The gateway preflight must allow those headers. Supabase's current CORS guidance lists `authorization, x-client-info, apikey, content-type` and the current SDK can also send retry/trace headers.

Use this exact allow-list in the gateway: `authorization, apikey, x-client-info, content-type, x-retry-count, traceparent, tracestate, baggage`. Keep `Access-Control-Allow-Origin` restricted to the normalized `PAXI_ADMIN_ORIGIN`; do not use `*` for the private admin surface.

## Netlify deployment note for the packaged build

This archive contains the production build under `dist/`. The root `netlify.toml` publishes `dist` directly and uses SPA fallback routing, so Netlify does not need to run a source build for this archive. A direct upload can also be made from the contents of `dist/`; `dist/_redirects` provides the same SPA fallback for manual deployment.
