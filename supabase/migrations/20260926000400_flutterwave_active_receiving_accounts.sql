-- Enforce one owner per provider-issued account and one active static account
-- per Flutterwave customer. The reviewed live data contained no collisions.
begin;

create unique index if not exists paxi_virtual_accounts_flutterwave_provider_account_id_uq
  on public.paxi_virtual_accounts(provider, provider_account_id)
  where provider = 'flutterwave' and provider_account_id is not null;

create unique index if not exists paxi_virtual_accounts_flutterwave_active_customer_uq
  on public.paxi_virtual_accounts(provider, provider_customer_id)
  where provider = 'flutterwave' and provider_customer_id is not null and status = 'active';

create or replace function public.paxi_list_flutterwave_virtual_accounts()
returns table(
  id uuid,
  provider text,
  bank_name text,
  bank_slug text,
  account_name text,
  account_number text,
  currency text,
  status text,
  assigned_at timestamptz
)
language sql
stable
security definer
set search_path = public, pg_temp
as $function$
  select id, provider, bank_name, bank_slug, account_name, account_number,
         currency, status, assigned_at
  from public.paxi_virtual_accounts
  where user_id = auth.uid()
    and provider = 'flutterwave'
    and currency = 'NGN'
    and status = 'active'
  order by created_at desc;
$function$;

revoke all on function public.paxi_list_flutterwave_virtual_accounts() from public, anon;
grant execute on function public.paxi_list_flutterwave_virtual_accounts() to authenticated, service_role;

commit;
