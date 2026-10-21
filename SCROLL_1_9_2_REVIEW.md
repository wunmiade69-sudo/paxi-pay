# PAXI Pay 1.9.2 — scrolling and compact bottom navigation

21 October 2026. Complete source update. Android versionCode 13.

The user reported that touch scrolling was blocked on registration, login and every authenticated tab in the Android APK, and that bottom navigation was too large. Earlier checks only checked layout/overflow, not actual touch scrolling.

## Changes

- HTML owns the document's vertical scroll. Body uses visible vertical overflow and horizontal clipping without creating a second scrolling container. Body overscroll suppression is removed. Root height remains content-driven; vertical touches can reach the document scroller.
- Bottom navigation reduces from about 72 to 56 CSS pixels at ordinary mobile safe-area settings, retaining 44-pixel minimum link hit areas. Page bottom padding leaves content clear of navigation. Actual safe-area padding is preserved.
- Bank search and savings dialogs use a shared, reference-counted document scroll lock. Closing, unmounting or navigating away releases the lock. Repeated cleanup cannot release another dialog's lock.
- The Android WebView uses normal scroll/edge behavior, enables its vertical scrollbar and nested scrolling, and explicitly configures viewport/overview handling. No touch-intercepting event handler was added.
- All JavaScript chunks and stylesheet cache versions advance to r192/v192 so the previous release cannot be mistaken for this one.

The existing Paystack/Ninja disabled state, customer balances, transactions, manual email codes and backend KYC logic remain as in 1.9.1. No database or backend change was needed.

## Evidence and limits

A first test using synthetic scroll-gesture commands produced a misleading no-scroll result. Testing with actual touchStart/touchMove/touchEnd events showed that the old package can scroll in desktop Chromium. The phone-specific failure was not reproduced in that engine, and its exact Android/WebView cause is not proven. These changes remove scroll-containment conflicts and restore standard native settings; they are not a claim that a real-phone result has already been observed.

Final validation: all 22 non-browser regression suites and both browser suites pass. 81 frontend modules parse/link; source, asset and credential checks pass.

The new regression uses mobile/touch emulation at a 360 × 560 viewport. It swipes to the bottom of registration, login, password recovery, Home, Pay, Grow, Me, History, Savings and Account Limits when content exceeds the viewport. Rewards/KYC empty-state fixtures fit without scrolling. It verifies a compact fixed navigation bar, no horizontal overflow, scroll-lock release after closing/navigating away from bank search, and correct cleanup of overlapping locks. Responses and identities are synthetic. It does not log in or move money in production.

Run the existing mobile browser suite for bank/tier behavior and 320–800 px layouts. Run check_scroll_browser.cjs for real touch events and dialog cleanup (developer environment with Playwright/Chromium). Phone import/preparation checks and the Android application build still do not require Node.js.

No new APK was compiled in this environment. Build/lint 1.9.2 in GitHub Actions, install it and verify scrolling on the affected Android phone. Confirm version 1.9.2 before testing; the existing installed APK cannot pick up bundled source changes automatically. Test with keyboard open/closed, larger font size, portrait/landscape, long forms, long lists and dialog close/navigation. Record Android System WebView version if scrolling remains blocked.

Public launch remains uncleared pending the owner/device/provider/signing/SMTP checks already documented in MOBILE_1_9_1_REVIEW.md and MANUAL_SETUP_CHECKLIST.md. No balances or transaction history were deleted.
