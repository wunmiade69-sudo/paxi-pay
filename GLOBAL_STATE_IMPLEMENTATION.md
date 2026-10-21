# PAXI Pay Global State System

PAXI Pay now exposes a reusable state vocabulary through `src/components/states.js`: loading, skeleton, empty, error, retry, success, pending, and offline states. Each state uses semantic live-region behavior, visible text, keyboard-operable actions, and reduced-motion support. Existing `EmptyState` imports remain compatible through a forwarding export.

The notification centre is backed by `ToastContext`. Notifications are categorized as Transactions, Security, Savings, Rewards, or System; transaction notifications additionally distinguish Successful, Pending, Failed, and Action required outcomes. Duplicate messages with the same category, type, status, and copy are suppressed for five seconds. Toasts are limited to four visible items, remain dismissible, and use `role="alert"` only for errors.

Error copy is normalized by `userFacingError`. Known network and authentication failures receive actionable guidance, while messages containing internal service, database, token, or request details fall back to safe user-facing copy. No balances, tokens, identifiers, or provider internals are inserted into notifications.

The authenticated Dashboard now demonstrates the full loading, empty, error, offline, and success paths. Protected routes use the shared loading state during session hydration, and the notification centre is available from the home bell. Public routes continue to be governed by the existing authentication redirect and configuration-required screen.

Validation performed: `pnpm run test:global-state`, `pnpm run lint`, and `pnpm run build` all pass. The existing page-level tests remain available through `pnpm test` and should be run against configured Supabase credentials for live authenticated flows.
