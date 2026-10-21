# Supabase MFA requirements

Verified from Supabase’s official TOTP MFA guide on 23 August 2026: enrollment uses `supabase.auth.mfa.enroll()`, followed by `challenge()` and `verify()`; active factors can be removed with the supported unenrollment API. After first-factor sign-in, the application should call `getAuthenticatorAssuranceLevel()` and require a challenge when the current level is `aal1` while the next level is `aal2`.

The Phase 1 implementation must use these APIs rather than accepting arbitrary six-digit codes. MFA secrets and factor state remain owned by Supabase Auth; the application should only manage the enrollment/challenge UI and session routing.

Source: https://supabase.com/docs/guides/auth/auth-mfa/totp
