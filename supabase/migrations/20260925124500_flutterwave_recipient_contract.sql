begin;

create or replace function public.paxi_list_flutterwave_bank_recipients()
returns table(
  id uuid,
  recipient_id uuid,
  bank_id uuid,
  bank_code text,
  bank_name text,
  account_name text,
  verified_account_name text,
  account_number_last4 text,
  last_verified_at timestamptz,
  provider text,
  provider_domain text
)
language sql
stable
security definer
set search_path=public,pg_temp
as $$
  select
    r.id,
    r.id as recipient_id,
    r.bank_id,
    r.bank_code,
    r.bank_name,
    r.verified_account_name as account_name,
    r.verified_account_name,
    r.account_number_last4,
    r.last_verified_at,
    'flutterwave'::text as provider,
    r.provider_domain
  from public.paxi_bank_recipients r
  where r.user_id=auth.uid()
    and r.active
    and lower(coalesce(r.provider,'flutterwave'))='flutterwave'
  order by r.updated_at desc
  limit 20;
$$;

revoke all on function public.paxi_list_flutterwave_bank_recipients() from public,anon;
grant execute on function public.paxi_list_flutterwave_bank_recipients() to authenticated;

create or replace function public.paxi_update_profile_contact(p_phone text, p_address text)
returns jsonb
language plpgsql
security definer
set search_path=public,pg_temp
as $function$
declare
  actor_id uuid := auth.uid();
  clean_phone text := nullif(trim(coalesce(p_phone,'')),'');
  clean_address text := nullif(left(trim(coalesce(p_address,'')),500),'');
  normalized_phone text;
  updated_row public.profiles%rowtype;
begin
  if actor_id is null then
    raise exception using errcode='28000', message='Authentication required';
  end if;

  if clean_phone is not null then
    normalized_phone := regexp_replace(clean_phone, '[^0-9+]', '', 'g');
    if normalized_phone ~ '^0(70|80|81|90|91)[0-9]{8}$' then
      normalized_phone := '+234' || substr(normalized_phone,2);
    elsif normalized_phone ~ '^234(70|80|81|90|91)[0-9]{8}$' then
      normalized_phone := '+' || normalized_phone;
    elsif normalized_phone ~ '^(70|80|81|90|91)[0-9]{8}$' then
      normalized_phone := '+234' || normalized_phone;
    end if;

    if normalized_phone !~ '^\+234(70|80|81|90|91)[0-9]{8}$' then
      raise exception using errcode='22023', message='Enter a valid Nigerian mobile number';
    end if;
  end if;

  update public.profiles
  set phone=normalized_phone,
      address=clean_address,
      updated_at=now()
  where id=actor_id
  returning * into updated_row;

  if updated_row.id is null then
    raise exception using errcode='P0001', message='Profile is not available';
  end if;

  return jsonb_build_object(
    'id',updated_row.id,
    'phone',coalesce(updated_row.phone,''),
    'address',coalesce(updated_row.address,''),
    'updated_at',updated_row.updated_at
  );
exception when unique_violation then
  raise exception using errcode='23505', message='That mobile number is already linked to another account';
end;
$function$;

revoke all on function public.paxi_update_profile_contact(text,text) from public,anon;
grant execute on function public.paxi_update_profile_contact(text,text) to authenticated;

commit;
