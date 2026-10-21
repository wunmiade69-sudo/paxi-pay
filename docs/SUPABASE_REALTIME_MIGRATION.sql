-- Applied to production project xbhfducgxdzpertcjdpy on 2026-09-24.
-- Keep this SQL in the source repository so future environments reproduce
-- the required Realtime publication membership.
alter publication supabase_realtime add table public.paxi_transactions, public.paxi_wallets, public.paxi_deposits, public.paxi_utility_purchases, public.paxi_bank_transfer_attempts;
