# Rewards, coupons and customer care — 1.6.0

The reviewed backend migration is applied to connected Supabase project `xbhfducgxdzpertcjdpy`. Deploy the bundled `site/` frontend with this backend. The supplied APK contains this frontend; an existing hosted web deployment has not been published by this review.

## Rewards and referrals

- Fixed legitimate referral qualification failing because an owner-only eligibility helper was called against the inviter. The inviter is checked inside the authorized qualification operation; direct cross-user eligibility access remains denied.
- Rejected referrals cannot be requalified. Reward accounts lock in a stable order before testing the shared inviter cap. Duplicate qualifications do not award a second bonus.
- Summary exposes current reward settings, server date and today's check-in state. The screen uses server settings instead of fixed advertised amounts. Stale streaks display as restarted; completed cycles reset even when a future configuration sets the streak coupon to zero. Coupon creation returns its own ID directly.
- Current configured rules are 10 points per daily check-in, a 7-day streak coupon of ₦200, 14-day coupon expiry, 50 points to each party in a qualified referral, a 30-day signup qualification window, and up to 20 qualifying referrals in the configured rolling window. Eligible activity requires a completed transfer of at least ₦1,000 or eligible utility purchase of at least ₦300. These settings were read, not changed.
- Check-in accepts approved manual NIN or BVN verification. Referral bonuses additionally retain the existing approved NIN fingerprint checks for both parties. An account verified with BVN alone may check in but cannot qualify for a referral bonus without that NIN check. No automatic KYC provider was activated and no customer KYC decision was made.
- The screen separates points, vouchers and invitation status; adds a selectable/copyable referral code, qualification explanations, empty/error states, recent reward history and coupon use links. Promo codes belong in supported payment forms; the screen does not expose an unrestricted list of private campaign codes.

## Coupons

- Async validation is bound to the current code, service, amount, fee, recipient, biller, product and selected voucher. An older request cannot overwrite a changed payment's coupon state or announce stale success.
- Immediate submission guards prevent repeated validation clicks. Failures display inline. Benefits use the server's actual discount/fee-waiver fields; checkout still revalidates eligibility and redemption limits.
- Existing provider/authorization retry protections remain in place. These changes do not enable cashback campaigns or new card funding.

## Customer service

- Case creation has a customer-owned request ID and deduplicating RPC. Replies deduplicate under the case row lock using a retained correlation ID; reusing an ID with different text is rejected. A retry after the case closes can confirm a previously accepted message without adding another.
- The customer UI retains the draft and request ID after a failed send, prevents duplicate submissions and opens the new conversation after case creation. Retry IDs persist for the mounted form/conversation, not across app restarts.
- Refreshes do not overlap, pause in the background, ignore results after unmount and preserve the loaded conversation/draft during a transient failure. The route reference is used without decoding it a second time. The chat stays near the latest message when the customer is already at the bottom; otherwise it offers a new-message button.
- No human online/presence or instant-response claim is made. Staff replies are fetched from the authenticated case history. The reviewed staff reply RPC already requires service-role administrative authorization, the manage-cases capability and case assignment; customer detail reads filter customer visibility and ownership.
- Support landing sections fail independently. A monitoring failure does not imply empty case history, and unknown/disabled component states do not make the overall status operational.
- Added explicit warnings against sharing PINs, passwords or codes. No real support case, staff message, email or customer notification was sent as a test.

## Interface and validation

New scoped styles add a reward hero, coupon tickets, check-in circles, restrained entry/stagger transitions, button feedback, chat bubbles and loading states. Motion is disabled under the reduced-motion preference. Touch targets and keyboard focus styles are included.

`check_rewards_support.cjs` exercises actual coupon handlers and chat handlers with mocked services: stale validation, duplicate clicks, retained correlation IDs, draft preservation on send/poll failures, retry confirmation and safe references. `rewards_support_database_regression.sql` passed against the connected backend with fully rolled-back synthetic users, approved identity records, transaction records and support cases. It verifies qualification and repeat protection, streak coupons/reset, case/reply retries, changed-payload rejection, ownership, closed-case behavior and hidden internal staff notes. Fixtures make no provider or Auth email calls and are not end-to-end phone tests.

Android installation, real screen rendering/keyboard behavior, clipboard permission, two-party customer/staff chat, actual account reward redemption and concurrent load testing remain acceptance checks. The debug APK is for device testing. SMTP remains deferred; production signing and provider reconciliation still apply. Paystack and Ninja KYC remain disabled.
