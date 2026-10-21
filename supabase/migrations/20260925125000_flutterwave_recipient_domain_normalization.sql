begin;

create or replace function public.paxi_record_flutterwave_bank_recipient(
  p_user_id uuid,
  p_bank_id uuid,
  p_bank_code text,
  p_bank_name text,
  p_account_number_hash text,
  p_account_number_last4 text,
  p_verified_account_name text,
  p_provider_recipient_code text,
  p_provider_domain text,
  p_provider_metadata jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path=public,pg_temp
as $function$
declare
  recipient_id uuid;
  clean_name text:=left(trim(coalesce(p_verified_account_name,'')),200);
  clean_code text:=left(trim(coalesce(p_provider_recipient_code,'')),100);
  domain_name text:=lower(trim(coalesce(p_provider_domain,'')));
begin
  if coalesce(nullif(current_setting('request.jwt.claim.role',true),''),'')<>'service_role' then
    raise exception using errcode='42501',message='Service authorization required';
  end if;
  domain_name:=case domain_name when 'sandbox' then 'test' else domain_name end;
  if p_user_id is null or p_bank_id is null or length(trim(coalesce(p_bank_code,'')))=0
     or trim(coalesce(p_account_number_hash,'')) !~ '^[0-9a-fA-F]{64}$'
     or coalesce(p_account_number_last4,'') !~ '^[0-9]{4}$'
     or clean_name='' or clean_code='' or domain_name not in('test','live')
     or jsonb_typeof(coalesce(p_provider_metadata,'{}'::jsonb))<>'object' then
    raise exception using errcode='22023',message='Invalid Flutterwave recipient';
  end if;

  insert into public.paxi_bank_recipients(
    user_id,bank_id,bank_code,bank_name,account_number_hash,account_number_last4,
    verified_account_name,provider,provider_recipient_id,provider_recipient_code,
    provider_domain,metadata,last_verified_at,updated_at
  ) values(
    p_user_id,p_bank_id,left(trim(p_bank_code),40),left(trim(p_bank_name),160),
    lower(trim(p_account_number_hash)),p_account_number_last4,clean_name,'flutterwave',
    null,clean_code,domain_name,coalesce(p_provider_metadata,'{}'::jsonb),now(),now()
  )
  on conflict(user_id,bank_id,account_number_hash) do update set
    bank_code=excluded.bank_code,bank_name=excluded.bank_name,
    account_number_last4=excluded.account_number_last4,
    verified_account_name=excluded.verified_account_name,provider='flutterwave',
    provider_recipient_code=excluded.provider_recipient_code,
    provider_domain=excluded.provider_domain,active=true,last_verified_at=now(),
    metadata=coalesce(public.paxi_bank_recipients.metadata,'{}'::jsonb)||excluded.metadata,updated_at=now()
  returning id into recipient_id;

  return recipient_id;
end;
$function$;

revoke all on function public.paxi_record_flutterwave_bank_recipient(
  uuid,uuid,text,text,text,text,text,text,text,jsonb
) from public,anon,authenticated;
grant execute on function public.paxi_record_flutterwave_bank_recipient(
  uuid,uuid,text,text,text,text,text,text,text,jsonb
) to service_role;

commit;
