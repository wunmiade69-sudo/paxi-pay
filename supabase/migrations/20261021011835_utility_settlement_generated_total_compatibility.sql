-- total_minor is generated from amount and fee. Net utility debit is derived from the immutable purchase snapshot.
CREATE OR REPLACE FUNCTION public.paxi_complete_utility_purchase(p_purchase_id uuid, p_provider_status text, p_provider_reference text, p_provider_id text, p_provider_event_id text, p_amount_minor bigint, p_currency text, p_provider_metadata jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
declare purchase_row public.paxi_utility_purchases%rowtype; hold_row public.paxi_holds%rowtype; wallet_row public.paxi_wallets%rowtype;
 reward_row public.paxi_reward_redemptions%rowtype; wallet_account_id uuid; clearing_account_id uuid; fee_account_id uuid; reward_account_id uuid; promotion_account_id uuid;
 clean_reference text:=left(trim(coalesce(p_provider_reference,'')),50); clean_provider_id text:=left(trim(coalesce(p_provider_id,'')),160); clean_event text:=left(trim(coalesce(p_provider_event_id,'')),160);
 status_name text:=lower(trim(coalesce(p_provider_status,''))); charge_minor bigint;
begin
 if auth.role()<>'service_role' then raise exception using errcode='42501',message='Service authorization required'; end if;
 if status_name in('successful','completed','delivered') then status_name:='success'; end if;
 if status_name<>'success' or clean_reference='' or clean_provider_id='' or clean_event='' or p_amount_minor is null or p_amount_minor<=0 or upper(trim(coalesce(p_currency,'')))<>'NGN' then
   raise exception using errcode='P0001',message='Verified utility provider evidence is required';
 end if;
 select * into purchase_row from public.paxi_utility_purchases where id=p_purchase_id for update;
 if purchase_row.id is null then raise exception using errcode='P0002',message='Utility purchase not found'; end if;
 if clean_reference<>purchase_row.provider_reference or p_amount_minor<>purchase_row.amount_minor then raise exception using errcode='P0001',message='Utility provider evidence does not match purchase'; end if;
 if purchase_row.status='completed' then return jsonb_build_object('ok',true,'duplicate',true,'status','completed','paxi_reference',purchase_row.paxi_reference,'transaction_id',purchase_row.transaction_id); end if;
 if purchase_row.status in('failed','failed_pending_release','reversed','cancelled') then return jsonb_build_object('ok',true,'duplicate',true,'status',purchase_row.status,'paxi_reference',purchase_row.paxi_reference); end if;
 if purchase_row.hold_id is null then raise exception using errcode='P0001',message='Utility purchase hold is missing'; end if;
 select * into hold_row from public.paxi_holds where id=purchase_row.hold_id for update;
 select * into wallet_row from public.paxi_wallets where id=hold_row.wallet_id for update;
 select id into wallet_account_id from public.paxi_ledger_accounts where wallet_id=wallet_row.id limit 1;
 select id into clearing_account_id from public.paxi_ledger_accounts where account_code='CLEARING:NGN';
 select id into fee_account_id from public.paxi_ledger_accounts where account_code='FEES:NGN';
 if purchase_row.reward_type<>'none' then select id into reward_account_id from public.paxi_ledger_accounts where account_code='REWARDS:NGN'; end if;
 if purchase_row.discount_minor>0 then select id into promotion_account_id from public.paxi_ledger_accounts where account_code='PROMOTIONS:NGN'; end if;
 if purchase_row.reward_type<>'none' then
   select * into reward_row from public.paxi_reward_redemptions where purchase_id=purchase_row.id for update;
 end if;
 if hold_row.status<>'held' or wallet_account_id is null or clearing_account_id is null or fee_account_id is null
    or (purchase_row.reward_type<>'none' and (reward_account_id is null or reward_row.id is null or reward_row.status<>'reserved'))
    or (purchase_row.discount_minor>0 and promotion_account_id is null) then
   raise exception using errcode='P0001',message='Utility settlement ledger is not available';
 end if;
 charge_minor:=purchase_row.amount_minor+purchase_row.fee_minor-purchase_row.reward_amount_minor-purchase_row.discount_minor;
 if charge_minor<=0 or hold_row.amount_minor<>charge_minor then raise exception using errcode='P0001',message='Utility hold amount no longer matches payable amount'; end if;

 insert into public.paxi_ledger_entries(transaction_id,ledger_account_id,amount_minor)
 values
   (purchase_row.transaction_id,wallet_account_id,-hold_row.amount_minor),
   (purchase_row.transaction_id,clearing_account_id,purchase_row.amount_minor);
 if purchase_row.fee_minor>0 then
   insert into public.paxi_ledger_entries(transaction_id,ledger_account_id,amount_minor)
   values(purchase_row.transaction_id,fee_account_id,purchase_row.fee_minor);
 end if;
 if purchase_row.reward_type<>'none' and purchase_row.reward_amount_minor>0 then
   insert into public.paxi_ledger_entries(transaction_id,ledger_account_id,amount_minor)
   values(purchase_row.transaction_id,reward_account_id,-purchase_row.reward_amount_minor);
 end if;
 if purchase_row.discount_minor>0 then
   insert into public.paxi_ledger_entries(transaction_id,ledger_account_id,amount_minor)
   values(purchase_row.transaction_id,promotion_account_id,-purchase_row.discount_minor);
 end if;

 update public.paxi_wallets set held_balance_minor=held_balance_minor-hold_row.amount_minor,updated_at=now() where id=wallet_row.id;
 update public.paxi_holds set status='captured',transaction_id=purchase_row.transaction_id,captured_at=now(),updated_at=now() where id=hold_row.id;
 update public.paxi_utility_purchases set status='completed',provider_status='success',provider_transaction_id=clean_provider_id,provider_event_id=clean_event,
   provider_metadata=coalesce(provider_metadata,'{}'::jsonb)||coalesce(p_provider_metadata,'{}'::jsonb)||jsonb_build_object('provider_verified',true,'provider_reference',purchase_row.provider_reference,'amount_minor',purchase_row.amount_minor,'currency','NGN'),
   completed_at=now(),updated_at=now() where id=p_purchase_id;
 update public.paxi_transactions set status='completed',completed_at=now(),updated_at=now(),
   metadata=coalesce(metadata,'{}'::jsonb)||jsonb_build_object('provider_verified',true,'provider_reference',purchase_row.provider_reference,'provider_id',clean_provider_id,'amount_minor',purchase_row.amount_minor,
   'currency','NGN','reward_type',purchase_row.reward_type,'reward_amount_minor',purchase_row.reward_amount_minor,'coupon_id',purchase_row.coupon_id,'coupon_code',purchase_row.coupon_code,'discount_minor',purchase_row.discount_minor)
   where id=purchase_row.transaction_id;
 if purchase_row.reward_type<>'none' then
   update public.paxi_reward_redemptions set status='redeemed',redeemed_at=now(),updated_at=now() where id=reward_row.id;
   if purchase_row.reward_type='coupon' then
     update public.paxi_reward_coupons set status='redeemed',redeemed_at=now(),redeemed_transaction_id=purchase_row.transaction_id,metadata=metadata-'reserved_purchase_id',updated_at=now()
      where id=reward_row.coupon_id and status='reserved';
     if not found then raise exception using errcode='P0001',message='Airtime coupon settlement could not be finalized'; end if;
   end if;
 end if;
 if purchase_row.coupon_id is not null then
   update public.paxi_coupon_redemptions set status='redeemed',redeemed_at=now(),updated_at=now(),metadata=metadata||jsonb_build_object('settled_at',now())
    where transaction_id=purchase_row.transaction_id and status='reserved';
 end if;
 insert into public.paxi_utility_notifications(user_id,purchase_id,notification_type,dedupe_key,metadata)
 values(purchase_row.user_id,purchase_row.id,'purchase_successful','utility:'||purchase_row.id::text||':completed',
   jsonb_build_object('paxi_reference',purchase_row.paxi_reference)) on conflict(dedupe_key) do nothing;
 insert into public.paxi_audit_logs(actor_user_id,action,entity_type,entity_id,metadata)
 values(purchase_row.user_id,'utility_purchase_completed','paxi_utility_purchase',purchase_row.id,
   jsonb_build_object('paxi_reference',purchase_row.paxi_reference,'provider_reference',purchase_row.provider_reference,'transaction_id',purchase_row.transaction_id,'hold_id',hold_row.id,
   'reward_type',purchase_row.reward_type,'reward_amount_minor',purchase_row.reward_amount_minor,'coupon_id',purchase_row.coupon_id,'discount_minor',purchase_row.discount_minor,'promotion_funding_minor',purchase_row.discount_minor));
 return jsonb_build_object('ok',true,'duplicate',false,'status','completed','paxi_reference',purchase_row.paxi_reference,'transaction_id',purchase_row.transaction_id,
   'reward_type',purchase_row.reward_type,'reward_amount_minor',purchase_row.reward_amount_minor,'coupon_id',purchase_row.coupon_id,'discount_minor',purchase_row.discount_minor);
end;
$function$;
