# PAXI Private Beta Preview Validation

This temporary preview uses the current React/Vite source and the canonical Supabase project only. No service-role key, user credential, PIN, access token, fake balance, fake transaction, provider confirmation, or manual financial mutation is included.

## Checkpoint 1

The preview loaded at the temporary proxy URL and displayed `PRIVATE BETA / TEST · Real backend · No live provider integrations`. The persisted real Supabase session reached `/wallet`. Wallet displayed an authoritative `₦0.00` available balance and an empty recent-activity state. No local pseudo-balance or demo transaction was shown during this checkpoint.

## Checkpoint 2

The authenticated `/savings` route loaded from the canonical backend. It displayed two existing zero-balance goals, one locked and one active, with no Savings activity and no Savings notifications. It also displayed the previously configured weekly Auto-Save rule and Spend & Save configuration state. No movement control was submitted and no financial record was changed.

## Checkpoint 3

The authenticated preview displayed the real account-center logout control. After confirmation, it returned to `/login` and displayed the real email/password form, forgot-password link, and secondary sign-in options. This verified logout navigation and the protected-entry boundary without changing financial data. The browser account identifier was intentionally not retained in these notes.

## Checkpoint 4

After logout, requesting `/wallet` redirected to `/login`, confirming protected-route enforcement. The live preview also returned `robots` metadata of `noindex,nofollow,noarchive` and a `robots.txt` rule of `Disallow: /`. No session token, credential, PIN, or account identifier was retained in the validation notes.

## Checkpoint 5

The canonical Supabase Authentication URL Configuration page was inspected. The current Site URL was `http://localhost:3000`, and the Redirect URLs list was empty. The user approved using the existing temporary preview origin for this temporary correction. No financial or provider configuration will be changed.

## Checkpoint 6

The approved temporary preview origin was entered into the canonical Supabase Auth Site URL field. The redirect allowlist still had no entries, so the callback and password-reset paths are being added before saving. No other Supabase settings are being changed.

## Checkpoint 7

The Supabase redirect-entry modal accepts a single URL per input row. A multi-line paste was not accepted as separate rows and was not saved. No invalid redirect configuration was submitted. The entry will be corrected into separate callback and password-reset rows before saving.

## Checkpoint 8

After the stale-element recovery, the canonical dashboard shows one redirect entry for the temporary `/auth/callback` path. The Site URL is still `http://localhost:3000`, so it must be changed and explicitly saved. The password-reset redirect remains to be added.

## Checkpoint 9

The temporary preview origin is again present in the pending Site URL field, and the redirect modal is open for the second separate entry. The callback entry remains listed. The next operation will add only the temporary `/forgot-password` path and save the redirect list.

## Checkpoint 10

The redirect modal now shows the entered URL as a separate row and has opened a new blank row for any additional entry. The second row is blank, so it will not be saved. The redirect list will be saved only after confirming the intended password-reset path is present.

## Checkpoint 11

The open Supabase dialog was inspected directly: the Site URL field contains the approved temporary preview origin; the first redirect row contains the temporary `/forgot-password` path; and the second row is empty. The existing `/auth/callback` entry remains on the page behind the dialog. Only the intended redirect row will be saved.

## Checkpoint 12

The dashboard rejected the modal only because an empty extra row was present. That blank row was removed. The modal now contains only the intended temporary `/forgot-password` redirect entry and is ready for saving.

## Checkpoint 13

Supabase confirmed `Successfully added 1 URL`. The canonical redirect allowlist now visibly contains exactly two temporary preview entries: `/auth/callback` and `/forgot-password`. The Site URL still visibly shows `http://localhost:3000` and remains the only pending Auth URL change.

## Checkpoint 14

The temporary origin was re-entered and the Supabase Site URL save action completed. The page now displays the temporary origin in the Site URL field, the Save button is inactive, and the redirect allowlist displays the two intended temporary entries. A reload will be used for final persistence verification.

## Checkpoint 15

After reloading the canonical Supabase dashboard, the saved configuration persisted exactly as intended: the Site URL is the temporary preview origin, and the Redirect URLs list contains the temporary `/auth/callback` and `/forgot-password` entries. No localhost URL is displayed in the final configuration.
