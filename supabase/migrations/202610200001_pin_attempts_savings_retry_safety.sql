-- Preserve failed PIN attempts and bind retries to their original request.

CREATE OR REPLACE FUNCTION public.paxi_authorize_bank_transfer(p_transfer_id uuid, p_pin text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare actor_id uuid:=auth.uid(); transfer_row public.paxi_bank_transfer_attempts%rowtype; wallet_row public.paxi_wallets%rowtype; coupon_row public.paxi_coupons%rowtype; redemption_row public.paxi_coupon_redemptions%rowtype;
 base_fee_minor bigint; expected_fee bigint; recalculated_waiver bigint:=0; new_hold_id uuid; new_redemption_id uuid; calc jsonb; risk jsonb; total_coupon_uses bigint:=0; user_coupon_uses bigint:=0;
begin
 if actor_id is null or p_transfer_id is null then raise exception using errcode='28000',message='Authentication required'; end if;
 select * into transfer_row from public.paxi_bank_transfer_attempts where id=p_transfer_id and user_id=actor_id for update;
 if transfer_row.id is null then raise exception using errcode='P0002',message='Transfer not found'; end if;
 if transfer_row.status in('funds_held','submitting','processing','completed','failed','failed_pending_release','reversed','submission_unknown') then
  return jsonb_build_object('ok',true,'duplicate',true,'transfer_id',transfer_row.id,'paxi_reference',transfer_row.paxi_reference,'status',transfer_row.status,'amount_minor',transfer_row.amount_minor,'fee_minor',transfer_row.fee_minor,'total_minor',transfer_row.total_minor);
 end if;
 if transfer_row.status<>'created' then raise exception using errcode='P0001',message='Transfer is not awaiting authorization'; end if;
 risk:=public.paxi_evaluate_transfer_risk(actor_id,'bank_transfer',transfer_row.amount_minor,null,transfer_row.recipient_id);
 if risk->>'decision'='decline' then return jsonb_build_object('ok',false,'status','declined','error_code','risk_declined','message','This transfer could not be completed for security reasons','risk_decision_id',risk->>'decision_id'); end if;
 if risk->>'decision'='manual_review' then return jsonb_build_object('ok',false,'status','manual_review','error_code','risk_manual_review','message','This transfer needs a security review before it can be completed','risk_case_id',risk->>'risk_case_id'); end if;
 if risk->>'decision'='step_up' and coalesce(auth.jwt()->>'aal','aal1')<>'aal2' then return jsonb_build_object('ok',false,'status','requires_step_up','error_code','risk_step_up_required','message','Additional authentication is required before this transfer','risk_decision_id',risk->>'decision_id'); end if;
 if not public.paxi_try_verify_transaction_pin(actor_id,p_pin) then return jsonb_build_object('ok',false,'status','authorization_failed','error_code','invalid_pin','message','Your transaction PIN was not accepted. Check it and try again, or wait if it is locked.'); end if;
 select * into wallet_row from public.paxi_wallets where user_id=actor_id for update;
 if wallet_row.id is null or wallet_row.status<>'active' then raise exception using errcode='P0001',message='Transfer is unavailable'; end if;
 base_fee_minor:=public.paxi_bank_transfer_fee(transfer_row.amount_minor);
 if transfer_row.coupon_id is not null then
  select * into coupon_row from public.paxi_coupons where id=transfer_row.coupon_id for update;
  if coupon_row.id is null or upper(coalesce(transfer_row.coupon_code,''))<>upper(coalesce(coupon_row.code,'')) then raise exception using errcode='P0001',message='Promo reservation could not be verified; restart the transfer'; end if;
  if not coupon_row.enabled or coupon_row.starts_at>now() or (coupon_row.ends_at is not null and coupon_row.ends_at<=now()) then raise exception using errcode='P0001',message='Promo code is no longer available; restart the transfer'; end if;
  if lower(coupon_row.benefit_type)<>'fee_waiver' then raise exception using errcode='P0001',message='Promo code is not a bank-transfer fee waiver'; end if;
  if coupon_row.service_category is not null and lower(coupon_row.service_category) not in('all','bank_transfer') then raise exception using errcode='P0001',message='This coupon is not valid for bank transfer'; end if;
  if transfer_row.amount_minor<coalesce(coupon_row.min_amount_minor,0) then raise exception using errcode='P0001',message='This coupon requires a higher transaction amount'; end if;
  if coupon_row.max_amount_minor is not null and transfer_row.amount_minor>coupon_row.max_amount_minor then raise exception using errcode='P0001',message='This coupon is not valid above the allowed transaction amount'; end if;
  if coupon_row.max_redemptions is not null then select count(*) into total_coupon_uses from public.paxi_coupon_redemptions where coupon_id=coupon_row.id and status in('reserved','redeemed'); if total_coupon_uses>=coupon_row.max_redemptions then raise exception using errcode='P0001',message='This promo code has reached its usage limit'; end if; end if;
  if coupon_row.max_redemptions_per_user is not null then select count(*) into user_coupon_uses from public.paxi_coupon_redemptions where coupon_id=coupon_row.id and user_id=actor_id and status in('reserved','redeemed'); if user_coupon_uses>=coupon_row.max_redemptions_per_user then raise exception using errcode='P0001',message='You have already used this promo code the maximum number of times'; end if; end if;
  calc:=public.paxi_coupon_calculate_discount(coupon_row,'bank_transfer',transfer_row.amount_minor,base_fee_minor);
  recalculated_waiver:=greatest(0,least(base_fee_minor,coalesce((calc->>'fee_waived_minor')::bigint,0)));
  if recalculated_waiver<>transfer_row.fee_waived_minor then raise exception using errcode='P0001',message='Promo code changed; restart the transfer'; end if;
  if transfer_row.coupon_redemption_id is not null then
   select * into redemption_row from public.paxi_coupon_redemptions where id=transfer_row.coupon_redemption_id for update;
   if redemption_row.id is null or redemption_row.coupon_id<>coupon_row.id or redemption_row.user_id<>actor_id or redemption_row.status<>'reserved' or redemption_row.fee_waived_minor<>transfer_row.fee_waived_minor then raise exception using errcode='P0001',message='Promo reservation is no longer valid; restart the transfer'; end if;
   new_redemption_id:=redemption_row.id;
  else
   insert into public.paxi_coupon_redemptions(user_id,coupon_id,transaction_id,benefit_amount_minor,fee_waived_minor,metadata)
   values(actor_id,coupon_row.id,null,0,transfer_row.fee_waived_minor,jsonb_build_object('code',coupon_row.code,'service','bank_transfer','paxi_reference',transfer_row.paxi_reference,'transfer_id',transfer_row.id,'reserved_after_pin',true))
   returning id into new_redemption_id;
   update public.paxi_bank_transfer_attempts set coupon_redemption_id=new_redemption_id,metadata=coalesce(metadata,'{}'::jsonb)||jsonb_build_object('coupon_reserved',true),updated_at=now() where id=transfer_row.id;
  end if;
 end if;
 expected_fee:=greatest(0,base_fee_minor-coalesce(transfer_row.fee_waived_minor,0));
 if transfer_row.fee_minor<>expected_fee then raise exception using errcode='P0001',message='Transfer fee changed; restart the transfer'; end if;
 if wallet_row.available_balance_minor<transfer_row.total_minor then raise exception using errcode='P0001',message='Insufficient available balance'; end if;
 new_hold_id:=public.paxi_create_hold(wallet_row.id,transfer_row.total_minor,'bank_transfer:'||transfer_row.paxi_reference,transfer_row.idempotency_key);
 update public.paxi_bank_transfer_attempts set status='funds_held',hold_id=new_hold_id,authorized_at=now(),held_at=now(),updated_at=now() where id=transfer_row.id;
 insert into public.paxi_audit_logs(actor_user_id,action,entity_type,entity_id,metadata)
 values(actor_id,'bank_transfer_funds_held','paxi_bank_transfer_attempt',transfer_row.id,jsonb_build_object('paxi_reference',transfer_row.paxi_reference,'hold_id',new_hold_id,'total_minor',transfer_row.total_minor,'base_fee_minor',base_fee_minor,'fee_waived_minor',transfer_row.fee_waived_minor,'coupon_id',transfer_row.coupon_id,'coupon_redemption_id',coalesce(new_redemption_id,transfer_row.coupon_redemption_id),'risk_decision_id',risk->>'decision_id'));
 return jsonb_build_object('ok',true,'duplicate',false,'transfer_id',transfer_row.id,'paxi_reference',transfer_row.paxi_reference,'status','funds_held','hold_id',new_hold_id,'amount_minor',transfer_row.amount_minor,'fee_minor',transfer_row.fee_minor,'total_minor',transfer_row.total_minor,'coupon_id',transfer_row.coupon_id,'coupon_redemption_id',coalesce(new_redemption_id,transfer_row.coupon_redemption_id));
end;
$function$
;

CREATE OR REPLACE FUNCTION public.paxi_authorize_utility_purchase_core(p_purchase_id uuid, p_pin text, p_recipient jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
declare actor_id uuid:=auth.uid(); purchase_row public.paxi_utility_purchases%rowtype; wallet_row public.paxi_wallets%rowtype;
 biller_row public.paxi_utility_billers%rowtype; product_row public.paxi_utility_products%rowtype;
 reward_account public.paxi_reward_accounts%rowtype; coupon_row public.paxi_reward_coupons%rowtype; generic_coupon public.paxi_coupons%rowtype;
 reward_redemption_id uuid; generic_redemption_id uuid; hold_id_value uuid; charge_minor bigint; target text; digest_value text;
 generic_calc jsonb; total_coupon_uses bigint; user_coupon_uses bigint;
 base_fee_minor bigint; recalculated_discount_minor bigint; recalculated_fee_waived_minor bigint; expected_fee_minor bigint;
begin
 if actor_id is null or p_purchase_id is null then raise exception using errcode='28000',message='Authentication required'; end if;
 select * into purchase_row from public.paxi_utility_purchases where id=p_purchase_id and user_id=actor_id for update;
 if purchase_row.id is null then raise exception using errcode='P0002',message='Utility purchase not found'; end if;
 if purchase_row.status in ('funds_held','submitting','processing','submission_unknown','completed','failed_pending_release','failed','reversed','cancelled') then
  return jsonb_build_object('ok',true,'duplicate',true,'purchase_id',purchase_row.id,'transaction_id',purchase_row.transaction_id,'paxi_reference',purchase_row.paxi_reference,'provider_reference',purchase_row.provider_reference,'status',purchase_row.status,'amount_minor',purchase_row.amount_minor,'fee_minor',purchase_row.fee_minor,'fee_waived_minor',coalesce(purchase_row.fee_waived_minor,0),'reward_type',purchase_row.reward_type,'reward_amount_minor',purchase_row.reward_amount_minor,'discount_minor',purchase_row.discount_minor,'total_minor',purchase_row.amount_minor+purchase_row.fee_minor-purchase_row.reward_amount_minor-purchase_row.discount_minor);
 end if;
 if purchase_row.status<>'created' then raise exception using errcode='P0001',message='Utility purchase is not awaiting authorization'; end if;
 if not public.paxi_try_verify_transaction_pin(actor_id,p_pin) then return jsonb_build_object('ok',false,'status','authorization_failed','error_code','invalid_pin','message','Your transaction PIN was not accepted. Check it and try again, or wait if it is locked.'); end if;
 if p_recipient is null or jsonb_typeof(p_recipient)<>'object' then raise exception using errcode='22023',message='Recipient details are required'; end if;
 if purchase_row.recipient_kind='phone' then target:=public.paxi_normalize_nigerian_phone(p_recipient->>'phone');
 elsif purchase_row.recipient_kind='meter' then target:=regexp_replace(coalesce(p_recipient->>'meter_number',''),'[^0-9]+','','g');
 elsif purchase_row.recipient_kind='smartcard' then target:=regexp_replace(coalesce(p_recipient->>'smartcard_number',''),'[^0-9]+','','g');
 else target:=left(trim(coalesce(p_recipient->>'internet_account','')),120); end if;
 digest_value:=encode(digest(coalesce(target,''),'sha256'),'hex');
 if target is null or target='' or digest_value<>purchase_row.recipient_digest then raise exception using errcode='22023',message='Recipient details changed; restart the purchase'; end if;

 select * into biller_row
 from public.paxi_utility_billers
 where id=purchase_row.biller_id
   and category=purchase_row.category
   and status='active'
   and lower(coalesce(provider,''))='rizpay';
 if biller_row.id is null then
   raise exception using errcode='P0001',message='Utility provider is no longer available; restart the purchase';
 end if;
 if purchase_row.category in ('data','cable') then
   select * into product_row
   from public.paxi_utility_products
   where id=purchase_row.product_id
     and biller_id=biller_row.id
     and category=purchase_row.category
     and status='active'
     and lower(coalesce(provider,''))='rizpay';
   if product_row.id is null then
     raise exception using errcode='P0002',message='Utility product is no longer available; restart the purchase';
   end if;
   if product_row.price_minor<>purchase_row.amount_minor then
     raise exception using errcode='P0001',message='Utility product price changed; restart the purchase';
   end if;
 end if;

 base_fee_minor:=coalesce(public.paxi_utility_fee(purchase_row.category),0);
 if coalesce(purchase_row.fee_waived_minor,0)<0 or purchase_row.fee_waived_minor>base_fee_minor or base_fee_minor<>(purchase_row.fee_minor+coalesce(purchase_row.fee_waived_minor,0)) then
   raise exception using errcode='P0001',message='Utility pricing changed; restart the purchase';
 end if;
 if purchase_row.coupon_id is null and coalesce(purchase_row.fee_waived_minor,0)<>0 then
   raise exception using errcode='P0001',message='Utility promotion state changed; restart the purchase';
 end if;
 charge_minor:=purchase_row.amount_minor+purchase_row.fee_minor-purchase_row.reward_amount_minor-purchase_row.discount_minor;
 if charge_minor<=0 then raise exception using errcode='22023',message='Promotion must leave an amount payable from your wallet'; end if;
 select * into wallet_row from public.paxi_wallets where user_id=actor_id for update;
 if wallet_row.id is null or wallet_row.status<>'active' then raise exception using errcode='P0001',message='Wallet is not active'; end if;
 if wallet_row.available_balance_minor<charge_minor then raise exception using errcode='P0001',message='Insufficient available balance'; end if;

 if purchase_row.reward_type='points' then
  select * into reward_account from public.paxi_reward_accounts where user_id=actor_id for update;
  if reward_account.user_id is null or reward_account.points<purchase_row.reward_amount_minor/100 then raise exception using errcode='P0001',message='You do not have enough Airtime reward points'; end if;
  update public.paxi_reward_accounts set points=points-(purchase_row.reward_amount_minor/100),updated_at=now() where user_id=actor_id;
  insert into public.paxi_reward_ledger(user_id,points,reason,idempotency_key,metadata) values(actor_id,-(purchase_row.reward_amount_minor/100),'airtime_points_redeemed',gen_random_uuid(),jsonb_build_object('purchase_id',purchase_row.id,'amount_minor',purchase_row.reward_amount_minor));
 elsif purchase_row.reward_type='coupon' then
  select * into coupon_row from public.paxi_reward_coupons where id=purchase_row.reward_id and user_id=actor_id and coupon_type='airtime_coupon' and status='available' and (expires_at is null or expires_at>now()) for update;
  if coupon_row.id is null then raise exception using errcode='P0002',message='Airtime coupon is not available'; end if;
  if coupon_row.amount_minor<>purchase_row.reward_amount_minor then
    raise exception using errcode='P0001',message='Airtime coupon value changed; restart the purchase';
  end if;
  if purchase_row.reward_amount_minor<=0 or purchase_row.reward_amount_minor>purchase_row.amount_minor or purchase_row.reward_amount_minor>=purchase_row.amount_minor+base_fee_minor then
    raise exception using errcode='22023',message='Airtime coupon is no longer eligible for this purchase';
  end if;
 end if;

 if purchase_row.coupon_id is not null then
   select * into generic_coupon from public.paxi_coupons where id=purchase_row.coupon_id for update;
   if generic_coupon.id is null or not generic_coupon.enabled or generic_coupon.starts_at>now() or (generic_coupon.ends_at is not null and generic_coupon.ends_at<=now()) then raise exception using errcode='P0002',message='Promo code is no longer available'; end if;
   if generic_coupon.service_category is not null and generic_coupon.service_category<>'all' and generic_coupon.service_category<>lower(purchase_row.category) then raise exception using errcode='P0001',message='Promo code is not valid for this service'; end if;
   if generic_coupon.max_redemptions is not null then
     select count(*) into total_coupon_uses from public.paxi_coupon_redemptions where coupon_id=generic_coupon.id and status in('reserved','redeemed');
     if total_coupon_uses>=generic_coupon.max_redemptions then raise exception using errcode='P0001',message='This promo code has reached its usage limit'; end if;
   end if;
   if generic_coupon.max_redemptions_per_user is not null then
     select count(*) into user_coupon_uses from public.paxi_coupon_redemptions where coupon_id=generic_coupon.id and user_id=actor_id and status in('reserved','redeemed');
     if user_coupon_uses>=generic_coupon.max_redemptions_per_user then raise exception using errcode='P0001',message='You have already used this promo code the maximum number of times'; end if;
   end if;
   generic_calc:=public.paxi_coupon_calculate_discount(generic_coupon,purchase_row.category,purchase_row.amount_minor,base_fee_minor);
   recalculated_discount_minor:=coalesce((generic_calc->>'discount_minor')::bigint,0);
   recalculated_fee_waived_minor:=coalesce((generic_calc->>'fee_waived_minor')::bigint,0);
   expected_fee_minor:=greatest(0,base_fee_minor-recalculated_fee_waived_minor);
   if recalculated_discount_minor<>purchase_row.discount_minor or recalculated_fee_waived_minor<>coalesce(purchase_row.fee_waived_minor,0) or expected_fee_minor<>purchase_row.fee_minor then
     raise exception using errcode='P0001',message='Promo code changed; restart the purchase';
   end if;
 end if;

 hold_id_value:=public.paxi_create_hold(wallet_row.id,charge_minor,'utility:'||purchase_row.paxi_reference,purchase_row.idempotency_key);
 if purchase_row.reward_type<>'none' then
  insert into public.paxi_reward_redemptions(user_id,purchase_id,redemption_type,points,amount_minor,coupon_id)
  values(actor_id,purchase_row.id,purchase_row.reward_type,case when purchase_row.reward_type='points' then purchase_row.reward_amount_minor/100 else 0 end,purchase_row.reward_amount_minor,case when purchase_row.reward_type='coupon' then coupon_row.id else null end) returning id into reward_redemption_id;
 end if;
 if purchase_row.reward_type='coupon' then
  update public.paxi_reward_coupons set status='reserved',metadata=metadata||jsonb_build_object('reserved_purchase_id',purchase_row.id),updated_at=now() where id=coupon_row.id and status='available';
  if not found then raise exception using errcode='40001',message='Airtime coupon was already reserved'; end if;
 end if;
 if purchase_row.coupon_id is not null then
   insert into public.paxi_coupon_redemptions(user_id,coupon_id,transaction_id,benefit_amount_minor,fee_waived_minor,metadata)
   values(actor_id,purchase_row.coupon_id,purchase_row.transaction_id,purchase_row.discount_minor,coalesce(purchase_row.fee_waived_minor,0),jsonb_build_object('code',purchase_row.coupon_code,'category',purchase_row.category,'paxi_reference',purchase_row.paxi_reference))
   on conflict (coupon_id,transaction_id) do nothing returning id into generic_redemption_id;
   if generic_redemption_id is null then select id into generic_redemption_id from public.paxi_coupon_redemptions where coupon_id=purchase_row.coupon_id and transaction_id=purchase_row.transaction_id; end if;
 end if;
 update public.paxi_utility_purchases set status='funds_held',hold_id=hold_id_value,authorized_at=now(),held_at=now(),updated_at=now() where id=purchase_row.id;
 update public.paxi_transactions set status='processing',total_minor=charge_minor,updated_at=now(),metadata=metadata||jsonb_build_object('reward_type',purchase_row.reward_type,'reward_amount_minor',purchase_row.reward_amount_minor,'coupon_id',purchase_row.coupon_id,'coupon_code',purchase_row.coupon_code,'discount_minor',purchase_row.discount_minor,'fee_waived_minor',coalesce(purchase_row.fee_waived_minor,0)) where id=purchase_row.transaction_id;
 insert into public.paxi_audit_logs(actor_user_id,action,entity_type,entity_id,metadata)
 values(actor_id,'utility_purchase_funds_held','paxi_utility_purchase',purchase_row.id,jsonb_build_object('paxi_reference',purchase_row.paxi_reference,'hold_id',hold_id_value,'total_minor',charge_minor,'gross_amount_minor',purchase_row.amount_minor+purchase_row.fee_minor,'reward_type',purchase_row.reward_type,'reward_amount_minor',purchase_row.reward_amount_minor,'discount_minor',purchase_row.discount_minor,'fee_waived_minor',coalesce(purchase_row.fee_waived_minor,0),'coupon_id',purchase_row.coupon_id,'reward_redemption_id',reward_redemption_id,'coupon_redemption_id',generic_redemption_id));
 return jsonb_build_object('ok',true,'duplicate',false,'purchase_id',purchase_row.id,'transaction_id',purchase_row.transaction_id,'paxi_reference',purchase_row.paxi_reference,'provider_reference',purchase_row.provider_reference,'status','funds_held','hold_id',hold_id_value,'amount_minor',purchase_row.amount_minor,'fee_minor',purchase_row.fee_minor,'fee_waived_minor',coalesce(purchase_row.fee_waived_minor,0),'reward_type',purchase_row.reward_type,'reward_amount_minor',purchase_row.reward_amount_minor,'coupon_id',purchase_row.coupon_id,'coupon_code',purchase_row.coupon_code,'discount_minor',purchase_row.discount_minor,'total_minor',charge_minor);
end; $function$
;

CREATE OR REPLACE FUNCTION public.paxi_savings_transfer_internal(p_actor_id uuid, p_goal_id uuid, p_operation_type text, p_amount_minor bigint, p_operation_id uuid, p_pin text DEFAULT NULL::text, p_require_pin boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  actor_status text;
  goal_row public.paxi_savings_goals%rowtype;
  wallet_row public.paxi_wallets%rowtype;
  wallet_account_id uuid;
  fee_account_id uuid;
  tx_id uuid := gen_random_uuid();
  savings_tx_id uuid := gen_random_uuid();
  reference text := 'PAX-SAV-' || to_char(current_date, 'YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
  fee_bps integer := 0;
  fee_minor bigint := 0;
  net_minor bigint;
  existing_row public.paxi_savings_transactions%rowtype;
  break_enabled boolean;
begin
  if p_actor_id is null then raise exception using errcode = '28000', message = 'Authentication required'; end if;
  if p_operation_type not in ('deposit', 'withdrawal', 'break', 'auto_save', 'spend_save') then raise exception using errcode = '22023', message = 'Invalid savings operation'; end if;
  if p_amount_minor is null or p_amount_minor <= 0 or p_operation_id is null then raise exception using errcode = '22023', message = 'Invalid savings request'; end if;
  perform pg_advisory_xact_lock(hashtextextended('paxi-savings-operation:' || p_operation_id::text, 0));
  select * into existing_row from public.paxi_savings_transactions where operation_id = p_operation_id for update;
  if existing_row.id is not null then
    if existing_row.user_id is distinct from p_actor_id or existing_row.goal_id is distinct from p_goal_id
       or existing_row.operation_type is distinct from p_operation_type or existing_row.amount_minor is distinct from p_amount_minor then
      raise exception using errcode='22023', message='This request reference was already used for different savings details';
    end if;
    return jsonb_build_object('ok', existing_row.status = 'completed', 'savings_transaction_id', existing_row.id,
      'financial_transaction_id', existing_row.financial_transaction_id, 'goal_id', existing_row.goal_id,
      'reference', existing_row.public_reference, 'status', existing_row.status,
      'amount_minor', existing_row.amount_minor, 'fee_minor', existing_row.fee_minor,
      'net_amount_minor', existing_row.net_amount_minor);
  end if;

  select account_status into actor_status from public.profiles where id = p_actor_id;
  if coalesce(actor_status, 'active') <> 'active' then raise exception using errcode = '42501', message = 'Account is not active'; end if;
  if p_require_pin and not public.paxi_try_verify_transaction_pin(p_actor_id, p_pin) then
    return jsonb_build_object('ok',false,'status','authorization_failed','error_code','invalid_pin','message','Your transaction PIN was not accepted. Check it and try again, or wait if it is locked.');
  end if;

  -- All savings operations lock the wallet before the goal, serializing wallet
  -- competition and preventing wallet↔goal deadlocks.
  select * into wallet_row from public.paxi_wallets where user_id = p_actor_id for update;
  select * into goal_row from public.paxi_savings_goals where id = p_goal_id and user_id = p_actor_id for update;
  if wallet_row.id is null or wallet_row.status <> 'active' then raise exception using errcode = 'P0001', message = 'Wallet is not available'; end if;
  if goal_row.id is null then raise exception using errcode = 'P0002', message = 'Savings goal is not available'; end if;
  if goal_row.status = 'closed' then raise exception using errcode = 'P0001', message = 'Savings goal is closed'; end if;
  if goal_row.status = 'locked' and goal_row.maturity_at <= now() then
    update public.paxi_savings_goals set status = 'matured', updated_at = now() where id = goal_row.id;
    goal_row.status := 'matured';
    insert into public.paxi_savings_notifications (user_id, notification_type, goal_id, title, body, dedupe_key)
    values (p_actor_id, 'savings_maturity', goal_row.id, 'Savings matured', goal_row.name || ' is now available after maturity.', 'savings-maturity:' || goal_row.id::text)
    on conflict (dedupe_key) do nothing;
  end if;

  if p_operation_type = 'deposit' or p_operation_type = 'auto_save' or p_operation_type = 'spend_save' then
    if wallet_row.available_balance_minor < p_amount_minor then raise exception using errcode = 'P0001', message = 'Insufficient available balance'; end if;
    net_minor := p_amount_minor;
  else
    if goal_row.goal_type = 'locked' and goal_row.status = 'locked' then
      if p_operation_type <> 'break' then raise exception using errcode = 'P0001', message = 'Locked savings has not matured'; end if;
      select cfg.break_enabled, cfg.break_fee_bps into break_enabled, fee_bps from public.paxi_savings_product_configs cfg where cfg.id = true;
      if not coalesce(break_enabled, false) then raise exception using errcode = 'P0001', message = 'Early savings break is unavailable'; end if;
      fee_minor := floor((p_amount_minor * fee_bps)::numeric / 10000)::bigint;
    elsif p_operation_type = 'break' then
      raise exception using errcode = 'P0001', message = 'Break is only available for locked savings';
    end if;
    if goal_row.balance_minor < p_amount_minor then raise exception using errcode = 'P0001', message = 'Insufficient savings balance'; end if;
    net_minor := p_amount_minor - fee_minor;
  end if;
  if net_minor < 0 then raise exception using errcode = 'P0001', message = 'Invalid savings net amount'; end if;

  select id into wallet_account_id from public.paxi_ledger_accounts where wallet_id = wallet_row.id and account_type = 'wallet';
  if wallet_account_id is null then raise exception using errcode = 'P0001', message = 'Wallet ledger is not available'; end if;
  if fee_minor > 0 then
    select id into fee_account_id from public.paxi_ledger_accounts where account_code = 'FEES:NGN';
    if fee_account_id is null then raise exception using errcode = 'P0001', message = 'Fee ledger is not available'; end if;
  end if;

  insert into public.paxi_transactions (
    id, actor_user_id, sender_user_id, recipient_user_id, transaction_type, status,
    amount_minor, fee_minor, public_reference, idempotency_key, description, metadata
  ) values (
    tx_id, p_actor_id, p_actor_id, p_actor_id, 'savings', 'processing', p_amount_minor,
    fee_minor, reference, p_operation_id, initcap(replace(p_operation_type, '_', ' ')),
    jsonb_build_object('savings_goal_id', p_goal_id, 'operation_type', p_operation_type)
  );

  if p_operation_type in ('deposit', 'auto_save', 'spend_save') then
    update public.paxi_wallets set available_balance_minor = available_balance_minor - p_amount_minor, updated_at = now() where id = wallet_row.id;
    update public.paxi_savings_goals set balance_minor = balance_minor + p_amount_minor, updated_at = now() where id = goal_row.id;
    insert into public.paxi_ledger_entries (transaction_id, ledger_account_id, amount_minor)
    values (tx_id, wallet_account_id, -p_amount_minor), (tx_id, goal_row.ledger_account_id, p_amount_minor);
  else
    update public.paxi_savings_goals set balance_minor = balance_minor - p_amount_minor, updated_at = now() where id = goal_row.id;
    update public.paxi_wallets set available_balance_minor = available_balance_minor + net_minor, updated_at = now() where id = wallet_row.id;
    insert into public.paxi_ledger_entries (transaction_id, ledger_account_id, amount_minor)
    values (tx_id, goal_row.ledger_account_id, -p_amount_minor), (tx_id, wallet_account_id, net_minor);
    if fee_minor > 0 then
      insert into public.paxi_ledger_entries (transaction_id, ledger_account_id, amount_minor)
      values (tx_id, fee_account_id, fee_minor);
    end if;
  end if;

  insert into public.paxi_savings_transactions (
    id, user_id, goal_id, financial_transaction_id, operation_type, status,
    amount_minor, fee_minor, net_amount_minor, public_reference, operation_id, metadata, completed_at
  ) values (
    savings_tx_id, p_actor_id, p_goal_id, tx_id,
    p_operation_type, 'completed', p_amount_minor, fee_minor, net_minor, reference, p_operation_id,
    jsonb_build_object('break_fee_bps', fee_bps), now()
  ) on conflict (operation_id) do nothing;
  if not exists (select 1 from public.paxi_savings_transactions where id = savings_tx_id) then
    select * into existing_row from public.paxi_savings_transactions where operation_id = p_operation_id;
    return jsonb_build_object('ok', existing_row.status = 'completed', 'savings_transaction_id', existing_row.id,
      'financial_transaction_id', existing_row.financial_transaction_id, 'goal_id', existing_row.goal_id,
      'reference', existing_row.public_reference, 'status', existing_row.status,
      'amount_minor', existing_row.amount_minor, 'fee_minor', existing_row.fee_minor,
      'net_amount_minor', existing_row.net_amount_minor);
  end if;

  update public.paxi_transactions set status = 'completed', completed_at = now(), updated_at = now() where id = tx_id;
  insert into public.paxi_audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
  values (p_actor_id, 'savings_' || p_operation_type || '_completed', 'paxi_savings_transaction', savings_tx_id,
          jsonb_build_object('goal_id', p_goal_id, 'amount_minor', p_amount_minor, 'fee_minor', fee_minor, 'net_amount_minor', net_minor, 'operation_id', p_operation_id));
  insert into public.paxi_savings_notifications (
    user_id, notification_type, goal_id, savings_transaction_id, title, body, dedupe_key, metadata
  ) values (
    p_actor_id,
    case when p_operation_type = 'deposit' then 'savings_deposit_successful'
         when p_operation_type = 'break' then 'savings_break_successful'
         when p_operation_type in ('auto_save') then 'auto_save_successful'
         when p_operation_type = 'spend_save' then 'spend_save_successful'
         else 'savings_withdrawal_successful' end,
    p_goal_id, savings_tx_id,
    case when p_operation_type = 'deposit' then 'Savings added'
         when p_operation_type = 'break' then 'Savings broken early'
         when p_operation_type = 'auto_save' then 'Auto-Save completed'
         when p_operation_type = 'spend_save' then 'Spend & Save completed'
         else 'Savings withdrawn' end,
    goal_row.name || ' · ₦' || to_char(net_minor / 100.0, 'FM999G999G990D00'),
    'savings-notification:' || savings_tx_id::text,
    jsonb_build_object('amount_minor', p_amount_minor, 'fee_minor', fee_minor, 'net_amount_minor', net_minor)
  ) on conflict (dedupe_key) do nothing;
  return jsonb_build_object('ok', true, 'savings_transaction_id', savings_tx_id, 'financial_transaction_id', tx_id,
    'goal_id', p_goal_id, 'reference', reference, 'status', 'completed', 'amount_minor', p_amount_minor,
    'fee_minor', fee_minor, 'net_amount_minor', net_minor, 'goal_balance_minor',
    (select balance_minor from public.paxi_savings_goals where id = p_goal_id));
end;
$function$
;

CREATE OR REPLACE FUNCTION public.paxi_transfer(p_recipient_user_id uuid, p_amount_minor bigint, p_note text DEFAULT NULL::text, p_idempotency_key uuid DEFAULT gen_random_uuid(), p_pin text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare actor_id uuid:=auth.uid(); minimum_minor bigint:=public.paxi_minimum_amount_minor('p2p_transfer','NGN'); sender_wallet public.paxi_wallets%rowtype; recipient_wallet public.paxi_wallets%rowtype; tx public.paxi_transactions%rowtype; transfer_fee_minor bigint; fee_account_id uuid; sender_account_id uuid; recipient_account_id uuid; sender_status text; recipient_status text; sender_tier integer; limit_row public.paxi_transaction_limits%rowtype; daily_total bigint; weekly_total bigint; monthly_total bigint; risk jsonb; clean_note text:=nullif(left(trim(coalesce(p_note,'')),160),'');
begin
 if actor_id is null then raise exception using errcode='28000',message='Authentication required'; end if;
 if p_recipient_user_id is null or p_recipient_user_id=actor_id then raise exception using errcode='22023',message='Invalid recipient'; end if;
 if p_amount_minor is null or p_amount_minor<=0 then raise exception using errcode='22023',message='Amount must be greater than zero'; end if;
 if minimum_minor is not null and p_amount_minor<minimum_minor then raise exception using errcode='22003',message='Transfer amount is below the minimum'; end if;
 if p_idempotency_key is null then raise exception using errcode='22023',message='Idempotency key is required'; end if;
 perform pg_advisory_xact_lock(hashtextextended('paxi-p2p-operation:' || actor_id::text || ':' || p_idempotency_key::text, 0));
 select * into tx from public.paxi_transactions where coalesce(actor_user_id,'00000000-0000-0000-0000-000000000000'::uuid)=actor_id and idempotency_key=p_idempotency_key;
 if tx.id is not null then if tx.transaction_type is distinct from 'p2p_transfer' or tx.recipient_user_id is distinct from p_recipient_user_id or tx.amount_minor is distinct from p_amount_minor or tx.note is distinct from clean_note then raise exception using errcode='22023',message='This request reference was already used for different transfer details'; end if; return jsonb_build_object('ok',tx.status='completed','transaction_id',tx.id,'reference',tx.public_reference,'status',tx.status,'amount_minor',tx.amount_minor,'fee_minor',tx.fee_minor,'created_at',tx.created_at); end if;
 select coalesce(account_status,'active'),coalesce(tier,1) into sender_status,sender_tier from public.profiles where id=actor_id; if sender_status is null or sender_status<>'active' then raise exception using errcode='42501',message='Sender account is not active'; end if;
 select coalesce(account_status,'active') into recipient_status from public.profiles where id=p_recipient_user_id; if recipient_status is null or recipient_status<>'active' then raise exception using errcode='P0002',message='Recipient is not available'; end if;
 select * into limit_row from public.paxi_transaction_limits l where l.transaction_type='p2p_transfer' and l.currency='NGN' and l.enabled and l.effective_from<=now() and (l.effective_to is null or l.effective_to>now()) and (l.account_tier is null or l.account_tier=sender_tier) order by (l.account_tier is not null) desc,l.account_tier desc nulls last,l.effective_from desc limit 1;
 if limit_row.id is not null and limit_row.per_transaction_minor is not null and p_amount_minor>limit_row.per_transaction_minor then raise exception using errcode='22003',message='Transfer exceeds the per-transaction limit'; end if;
 risk:=public.paxi_evaluate_transfer_risk(actor_id,'p2p_transfer',p_amount_minor,p_recipient_user_id,null);
 if risk->>'decision'='decline' then return jsonb_build_object('ok',false,'status','declined','error_code','risk_declined','message','This transfer could not be completed for security reasons'); elsif risk->>'decision'='manual_review' then return jsonb_build_object('ok',false,'status','manual_review','error_code','risk_manual_review','message','This transfer needs a security review before it can be completed'); elsif risk->>'decision'='step_up' and coalesce(auth.jwt()->>'aal','aal1')<>'aal2' then return jsonb_build_object('ok',false,'status','requires_step_up','error_code','risk_step_up_required','message','Additional authentication is required before this transfer'); end if;
 if not public.paxi_try_verify_transaction_pin(actor_id,p_pin) then return jsonb_build_object('ok',false,'status','failed','error_code','invalid_pin'); end if;
 insert into public.paxi_transactions(actor_user_id,sender_user_id,recipient_user_id,transaction_type,status,amount_minor,fee_minor,public_reference,idempotency_key,note,description) values(actor_id,actor_id,p_recipient_user_id,'p2p_transfer','processing',p_amount_minor,0,'PAX-'||to_char(current_date,'YYYYMMDD')||'-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)),p_idempotency_key,clean_note,clean_note) on conflict(actor_user_id,idempotency_key) do nothing returning * into tx;
 if tx.id is null then select * into tx from public.paxi_transactions where actor_user_id=actor_id and idempotency_key=p_idempotency_key; if tx.id is null then raise exception using errcode='40001',message='Transfer is being retried; please try again'; end if; if tx.transaction_type is distinct from 'p2p_transfer' or tx.recipient_user_id is distinct from p_recipient_user_id or tx.amount_minor is distinct from p_amount_minor or tx.note is distinct from clean_note then raise exception using errcode='22023',message='This request reference was already used for different transfer details'; end if; return jsonb_build_object('ok',tx.status='completed','transaction_id',tx.id,'reference',tx.public_reference,'status',tx.status,'amount_minor',tx.amount_minor,'fee_minor',tx.fee_minor,'created_at',tx.created_at); end if;
 select coalesce(amount_minor,0) into transfer_fee_minor from public.paxi_fee_configs where fee_code='paxi_to_paxi' and enabled=true; transfer_fee_minor:=coalesce(transfer_fee_minor,0);
 if transfer_fee_minor>0 then select id into fee_account_id from public.paxi_ledger_accounts where account_code='FEES:NGN'; if fee_account_id is null then raise exception using errcode='P0001',message='Fee ledger account is not available'; end if; end if;
 update public.paxi_transactions set fee_minor=transfer_fee_minor where id=tx.id;
 if actor_id<p_recipient_user_id then perform 1 from public.paxi_wallets where user_id=actor_id for update; perform 1 from public.paxi_wallets where user_id=p_recipient_user_id for update; else perform 1 from public.paxi_wallets where user_id=p_recipient_user_id for update; perform 1 from public.paxi_wallets where user_id=actor_id for update; end if;
 select * into sender_wallet from public.paxi_wallets where user_id=actor_id; select * into recipient_wallet from public.paxi_wallets where user_id=p_recipient_user_id; if sender_wallet.id is null or recipient_wallet.id is null then raise exception using errcode='P0001',message='Wallet is not available'; end if; if sender_wallet.status<>'active' or recipient_wallet.status<>'active' then raise exception using errcode='P0001',message='Wallet is not active'; end if;
 select coalesce(sum(amount_minor),0) into daily_total from public.paxi_transactions where actor_user_id=actor_id and transaction_type='p2p_transfer' and status='completed' and created_at>=date_trunc('day',now());
 select coalesce(sum(amount_minor),0) into weekly_total from public.paxi_transactions where actor_user_id=actor_id and transaction_type='p2p_transfer' and status='completed' and created_at>=date_trunc('week',now());
 select coalesce(sum(amount_minor),0) into monthly_total from public.paxi_transactions where actor_user_id=actor_id and transaction_type='p2p_transfer' and status='completed' and created_at>=date_trunc('month',now());
 if limit_row.id is not null and limit_row.daily_minor is not null and daily_total+p_amount_minor>limit_row.daily_minor then raise exception using errcode='22003',message='Transfer exceeds the daily limit'; end if;
 if limit_row.id is not null and limit_row.weekly_minor is not null and weekly_total+p_amount_minor>limit_row.weekly_minor then raise exception using errcode='22003',message='Transfer exceeds the weekly limit'; end if;
 if limit_row.id is not null and limit_row.monthly_minor is not null and monthly_total+p_amount_minor>limit_row.monthly_minor then raise exception using errcode='22003',message='Transfer exceeds the monthly limit'; end if;
 if sender_wallet.available_balance_minor<p_amount_minor+transfer_fee_minor then raise exception using errcode='P0001',message='Insufficient available balance'; end if;
 update public.paxi_wallets set available_balance_minor=available_balance_minor-p_amount_minor-transfer_fee_minor,updated_at=now() where id=sender_wallet.id; update public.paxi_wallets set available_balance_minor=available_balance_minor+p_amount_minor,updated_at=now() where id=recipient_wallet.id;
 select id into sender_account_id from public.paxi_ledger_accounts where wallet_id=sender_wallet.id; select id into recipient_account_id from public.paxi_ledger_accounts where wallet_id=recipient_wallet.id; if sender_account_id is null or recipient_account_id is null then raise exception using errcode='P0001',message='Wallet ledger is not available'; end if;
 insert into public.paxi_ledger_entries(transaction_id,ledger_account_id,amount_minor) values(tx.id,sender_account_id,-(p_amount_minor+transfer_fee_minor)),(tx.id,recipient_account_id,p_amount_minor); if transfer_fee_minor>0 then insert into public.paxi_ledger_entries(transaction_id,ledger_account_id,amount_minor) values(tx.id,fee_account_id,transfer_fee_minor); end if;
 update public.paxi_transactions set status='completed',completed_at=now(),updated_at=now() where id=tx.id;
 insert into public.paxi_audit_logs(actor_user_id,action,entity_type,entity_id,metadata) values(actor_id,'p2p_transfer_completed','paxi_transaction',tx.id,jsonb_build_object('recipient_user_id',p_recipient_user_id,'amount_minor',p_amount_minor,'fee_minor',transfer_fee_minor));
 return jsonb_build_object('ok',true,'transaction_id',tx.id,'reference',tx.public_reference,'status','completed','amount_minor',p_amount_minor,'fee_minor',transfer_fee_minor,'created_at',tx.created_at);
exception when others then if tx.id is not null and tx.status='processing' then update public.paxi_transactions set status='failed',failure_reason=left(sqlerrm,160),updated_at=now() where id=tx.id and status='processing'; end if; raise; end;
$function$
;