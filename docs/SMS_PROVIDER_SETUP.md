# PAXI Pay SMS Provider Setup

PAXI now supports phone OTP login, phone-number change verification, and Phone MFA for both the customer and admin surfaces. These flows use Supabase Auth.

The hosted Supabase project still needs a real SMS/messaging provider configured under Auth > Providers / Phone. Supported native providers include Twilio, MessageBird, and Vonage. Phone MFA uses the same messaging configuration as phone sign-in.

Do not put provider secrets in the frontend or commit them to the repository. Configure them in the Supabase dashboard/provider settings.

After the provider is connected:

1. Link a verified Nigerian mobile number to each admin account that should use phone OTP/MFA.
2. Link a verified mobile number to customer accounts that should use phone login/MFA.
3. Use `Use SMS code` on the login screen for phone sign-in.
4. Use Profile > mobile number to start phone-change verification.
5. Use Security > SMS security to enroll Phone MFA.

The app also keeps email/password login available, so an account is not locked out simply because an SMS provider is temporarily unavailable.
