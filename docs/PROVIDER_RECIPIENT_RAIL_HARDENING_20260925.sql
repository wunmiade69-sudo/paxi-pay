-- PAXI production-safe provider separation: active bank recipients are Flutterwave-only.
-- This migration is documentation for the live function change; no customer rows are modified.
create or replace function public.paxi_list_bank_recipients()
returns table(id uuid, bank_id uuid, bank_code text, bank_name text, verified_account_name text, account_number_last4 text, last_verified_at timestamp with time zone)
language sql stable security definer set search_path=public,pg_temp
as $$
  select r.id,r.bank_id,r.bank_code,r.bank_name,r.verified_account_name,r.account_number_last4,r.last_verified_at
  from public.paxi_bank_recipients r
  where r.user_id=auth.uid()
    and r.active
    and lower(coalesce(r.provider,'flutterwave'))='flutterwave'
  order by r.updated_at desc
  limit 20;
$$;
