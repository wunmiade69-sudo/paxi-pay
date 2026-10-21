# PAXI 1.4.0 — savings and interface review

Updated 21 October 2026. SMTP setup is deferred at your request. Paystack and Ninja KYC stay disabled; KYC stays manual. The supplied APK is a debug test build, not a signed production release.

## What changed

- Savings now has clearer balance and goal cards, progress indicators, touch targets, activity rows, fee reviews, mobile sheets and dark-mode styles. Forms retain readable text sizes; keyboard focus remains inside savings dialogs and returns to the opening control. Escape closes an idle dialog. Transfers disable dismissal while awaiting a response.
- Currency inputs use exact decimal parsing: `1,234.56` means 123456 kobo. Negative, scientific-notation, malformed-grouping and sub-kobo inputs are rejected. Amount previews agree with submitted values.
- Retries keep a request ID tied to the signed-in account, goal, movement, amount and reviewed fee in session storage. A rejected PIN or uncertain response retains the ID; a confirmed success clears it. No PIN is stored. Retrying the same details recovers the original outcome without a second debit. After an uncertain outcome, check activity before choosing different details.
- PIN submission is guarded against double taps. The completion screen stays visible with its reference while the goal refreshes.
- Early breaks now include the reviewed fee in the request. The backend locks the wallet, goal and fee configuration and rejects changed amounts/fees before execution. The old savings API remains usable for flexible deposits/withdrawals, but early breaks require the updated app.
- Activity loads the latest 50 movements across every owned goal, including closed goals. It previously sampled only eight goals. Individual goal activity retains pagination. The overview filter applies to that recent window.
- Goal creation uses Nigeria time for maturity and target dates and rejects invalid/past dates. A closed goal has its correct label and cannot expose an active Add money button.
- Auto-Save resume computes a new future date; cancelled/closed-goal schedules cannot be resumed. Overdue worker runs advance to the next future date instead of repeatedly catching up old dates. Invalid amounts and inactive-account configuration changes are rejected. Configuring Spend & Save validates all limit fields.
- Large break-fee arithmetic uses numeric multiplication before conversion back to integer kobo to avoid bigint multiplication overflow.

## Live checks

The existing Auto-Save job is active every 15 minutes. Its latest 96 runs in the reviewed 24-hour window succeeded. Scheduled dates are calculated for 9:00 am Africa/Lagos (UTC is also supported by the API). This confirms worker execution, not that every scheduled customer contribution succeeded; inadequate balances can skip contributions. No existing schedule was manually executed during this review.

A synthetic database regression ran in one explicit transaction and was fully rolled back. It covered deposit, withdrawal, idempotent recovery, mismatched retry rejection, persistent wrong-PIN attempts, unowned-goal rejection, locked withdrawals, exact break fees, changed-fee rejection, break retry recovery, pause/resume/cancellation, zero-amount rejection, February month-end clamping, balanced savings ledger entries and closed-goal history. No synthetic users, balances or financial records were retained, and no external provider or email endpoint was called. The reusable check is `scripts/savings_database_regression.sql`.

Frontend regressions cover decimal inputs, grouped previews, retry ID retention, account isolation, double-submission prevention, busy-dialog dismissal and completed references. Existing auth/admin/card safety checks pass. All 72 frontend modules parse and link; 76 literal RPC names match the reviewed live authenticated grants, and 12 Edge calls have recovered source. These are targeted checks, not a complete audit of every application function.

Migration `20261021000844_savings_reviewed_fees_schedule_and_activity.sql` is applied to the connected project. Internal savings execution and spend-save application remain unavailable for direct customer execution. The new reviewed transfer and recent-activity functions are authenticated-only; their bodies enforce ownership/current-user scope.

## Remaining launch work

Publish `site/` on the existing host and use the 1.4.0 APK; the frontend was not published here. Complete physical Android acceptance for light/dark modes, small screens, keyboard, screen reader/focus, real account sessions and receipt saving. Layout changes were implemented in maintained modules/styles; no physical-device or rendered-browser visual QA was completed. Recover the original frontend source repository for long-term maintenance.

SMTP and inbox testing remain deferred. Bank/Rizpay real fulfilment and the previously uncertain utility purchase still require reconciliation. New card issuance/funding, investment purchases, credit and recurring-payment creation retain their existing availability restrictions. Savings interest is displayed only from product configuration; no new interest product or accrual worker was enabled. Release signing and the remaining launch gates in VERIFICATION.md still apply.
