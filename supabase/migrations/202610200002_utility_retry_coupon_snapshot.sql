-- Keep a utility retry bound to the original recipient, product, rewards and promo snapshot.
CREATE OR REPLACE FUNCTION public.paxi_prepare_utility_purchase(p_category text, p_biller_id uuid, p_product_id uuid, p_amount_minor bigint, p_recipient jsonb, p_idempotency_key uuid DEFAULT gen_random_uuid(), p_reward_type text DEFAULT 'none'::text, p_reward_id uuid DEFAULT NULL::uuid, p_reward_amount_minor bigint DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
declare
 actor_id uuid:=auth.uid(); category_name text:=lower(trim(coalesce(p_category,'')));
 reward_type_name text:=lower(trim(coalesce(p_reward_type,'none')));
 biller_row public.paxi_utility_billers%rowtype; product_row public.paxi_utility_products%rowtype;
 coupon_row public.paxi_reward_coupons%rowtype; reward_account public.paxi_reward_accounts%rowtype;
 fee_minor bigint; amount_minor bigint; reward_minor bigint:=coalesce(p_reward_amount_minor,0);
 tx_id uuid; purchase_id uuid; paxi_ref text; provider_ref text; target text;
 recipient_kind_name text; recipient_last4_value text; recipient_meta jsonb:='{}'::jsonb;
 recipient_digest_value text; existing public.paxi_utility_purchases%rowtype;
begin
 if actor_id is null or p_idempotency_key is null or category_name not in ('airtime','data','electricity','cable') then
  raise exception using errcode='22023',message='Invalid utility purchase request'; end if;
 if reward_type_name not in ('none','points','coupon') then raise exception using errcode='22023',message='Invalid Airtime reward selection'; end if;
 if reward_type_name<>'none' and category_name<>'airtime' then raise exception using errcode='22023',message='Rewards can only be used for Airtime'; end if;
 if reward_type_name='none' and (p_reward_id is not null or reward_minor<>0) then raise exception using errcode='22023',message='Invalid reward parameters'; end if;
 if reward_type_name='points' and (p_reward_id is not null or reward_minor<=0 or reward_minor%100<>0) then raise exception using errcode='22023',message='Enter Airtime points in whole naira units'; end if;
 if reward_type_name='coupon' and (p_reward_id is null or reward_minor<=0) then raise exception using errcode='22023',message='Select a valid Airtime coupon'; end if;

 if p_recipient is null or jsonb_typeof(p_recipient)<>'object' then raise exception using errcode='22023',message='Recipient details are required'; end if;
 if category_name in ('airtime','data') then target:=public.paxi_normalize_nigerian_phone(p_recipient->>'phone');
 elsif category_name='electricity' then target:=regexp_replace(coalesce(p_recipient->>'meter_number',''),'[^0-9]+','','g');
 else target:=regexp_replace(coalesce(p_recipient->>'smartcard_number',''),'[^0-9]+','','g'); end if;
 recipient_digest_value:=encode(digest(coalesce(target,''),'sha256'),'hex');
 perform pg_advisory_xact_lock(hashtextextended('paxi-utility-operation:' || actor_id::text || ':' || p_idempotency_key::text, 0));
 select * into existing from public.paxi_utility_purchases where user_id=actor_id and idempotency_key=p_idempotency_key for update;
 if existing.id is not null then
  if existing.category is distinct from category_name or existing.biller_id is distinct from p_biller_id
    or existing.product_id is distinct from nullif(p_product_id,'00000000-0000-0000-0000-000000000000'::uuid)
    or existing.recipient_digest is distinct from recipient_digest_value
    or existing.reward_type is distinct from reward_type_name or existing.reward_id is distinct from p_reward_id
    or existing.reward_amount_minor is distinct from reward_minor
    or (category_name in ('airtime','electricity') and existing.amount_minor is distinct from p_amount_minor)
    or (category_name='electricity' and coalesce(existing.recipient_metadata->>'meter_type','prepaid') is distinct from lower(trim(coalesce(p_recipient->>'meter_type','prepaid')))) then
   raise exception using errcode='22023',message='This request reference was already used for different utility details';
  end if;
  return jsonb_build_object('ok',true,'duplicate',true,'purchase_id',existing.id,'transaction_id',existing.transaction_id,
   'paxi_reference',existing.paxi_reference,'provider_reference',existing.provider_reference,'status',existing.status,
   'amount_minor',existing.amount_minor,'fee_minor',existing.fee_minor,'reward_type',existing.reward_type,
   'reward_amount_minor',existing.reward_amount_minor,'discount_minor',existing.discount_minor,'fee_waived_minor',existing.fee_waived_minor,'coupon_id',existing.coupon_id,'coupon_code',existing.coupon_code,'total_minor',existing.amount_minor+existing.fee_minor-coalesce(existing.reward_amount_minor,0)-coalesce(existing.discount_minor,0));
 end if;

 if p_recipient is null or jsonb_typeof(p_recipient)<>'object' then raise exception using errcode='22023',message='Recipient details are required'; end if;
 select * into biller_row from public.paxi_utility_billers where id=p_biller_id and category=category_name and status='active';
 if biller_row.id is null then raise exception using errcode='P0002',message='Utility biller is not available'; end if;
 if lower(coalesce(biller_row.provider,''))<>'rizpay' then raise exception using errcode='P0001',message='Selected utility provider is not available for this purchase'; end if;

 if category_name in ('data','cable') then
  select * into product_row from public.paxi_utility_products
   where id=p_product_id and biller_id=biller_row.id and category=category_name and status='active'
   and lower(coalesce(provider,''))='rizpay';
  if product_row.id is null then raise exception using errcode='P0002',message='Utility product is not available'; end if;
  amount_minor:=product_row.price_minor;
 else
  if p_amount_minor is null or p_amount_minor<=0 then raise exception using errcode='22023',message='Amount must be greater than zero'; end if;
  amount_minor:=p_amount_minor;
 end if;
 fee_minor:=coalesce(public.paxi_utility_fee(category_name),0);

 if reward_type_name='points' then
  select * into reward_account from public.paxi_reward_accounts where user_id=actor_id;
  if reward_account.user_id is null or reward_account.points<reward_minor/100 then raise exception using errcode='P0001',message='You do not have enough Airtime reward points'; end if;
  if reward_minor>amount_minor or reward_minor>=amount_minor+fee_minor then raise exception using errcode='22023',message='Airtime points cannot cover the fee or exceed the Airtime value'; end if;
 elsif reward_type_name='coupon' then
  select * into coupon_row from public.paxi_reward_coupons
   where id=p_reward_id and user_id=actor_id and coupon_type='airtime_coupon' and status='available'
   and (expires_at is null or expires_at>now());
  if coupon_row.id is null then raise exception using errcode='P0002',message='Airtime coupon is not available'; end if;
  if reward_minor<>coupon_row.amount_minor then raise exception using errcode='22023',message='Airtime coupon value cannot be changed'; end if;
  if reward_minor>amount_minor or reward_minor>=amount_minor+fee_minor then raise exception using errcode='22023',message='Airtime coupon cannot cover the fee or exceed the Airtime value'; end if;
 end if;
 if reward_minor>=amount_minor+fee_minor then raise exception using errcode='22023',message='Reward exceeds the payable amount'; end if;

 if category_name in ('airtime','data') then
  target:=public.paxi_normalize_nigerian_phone(p_recipient->>'phone'); recipient_kind_name:='phone';
  recipient_meta:=jsonb_build_object('network_or_biller',biller_row.name);
 elsif category_name='electricity' then
  target:=regexp_replace(coalesce(p_recipient->>'meter_number',''),'[^0-9]+','','g'); recipient_kind_name:='meter';
  recipient_meta:=jsonb_build_object('meter_type',lower(trim(coalesce(p_recipient->>'meter_type','prepaid'))),'biller_name',biller_row.name);
  if length(target)<8 or length(target)>13 then target:=null; end if;
 elsif category_name='cable' then
  target:=regexp_replace(coalesce(p_recipient->>'smartcard_number',''),'[^0-9]+','','g'); recipient_kind_name:='smartcard';
  recipient_meta:=jsonb_build_object('biller_name',biller_row.name);
  if length(target)<6 or length(target)>14 then target:=null; end if;
 end if;
 if target is null or target='' then raise exception using errcode='22023',message='Recipient details are invalid'; end if;

 recipient_last4_value:=right(target,4); recipient_digest_value:=encode(digest(target,'sha256'),'hex');
 paxi_ref:='PAXI-UTIL-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,24));
 provider_ref:=(floor(extract(epoch from clock_timestamp()))::bigint)::text||upper(substr(encode(gen_random_bytes(6),'hex'),1,6));

 insert into public.paxi_transactions(actor_user_id,sender_user_id,transaction_type,status,amount_minor,fee_minor,currency,public_reference,idempotency_key,provider_reference,note,metadata)
 values(actor_id,actor_id,category_name,'pending',amount_minor,fee_minor,'NGN',paxi_ref,p_idempotency_key,provider_ref,
  category_name||' utility purchase',jsonb_build_object('phase','9.7','provider',biller_row.provider,'category',category_name,
  'biller_id',biller_row.id,'provider_biller_code',biller_row.provider_biller_code,'reward_type',reward_type_name,'reward_amount_minor',reward_minor))
 returning id into tx_id;

 insert into public.paxi_utility_purchases(user_id,transaction_id,biller_id,product_id,category,provider,paxi_reference,provider_reference,idempotency_key,
 recipient_kind,recipient_last4,recipient_digest,recipient_metadata,amount_minor,fee_minor,reward_type,reward_amount_minor,reward_id)
 values(actor_id,tx_id,biller_row.id,nullif(p_product_id,'00000000-0000-0000-0000-000000000000'::uuid),category_name,biller_row.provider,paxi_ref,provider_ref,
 p_idempotency_key,recipient_kind_name,recipient_last4_value,recipient_digest_value,
 recipient_meta||jsonb_build_object('provider_biller_code',biller_row.provider_biller_code),amount_minor,fee_minor,reward_type_name,reward_minor,
 case when reward_type_name='coupon' then coupon_row.id else null end) returning id into purchase_id;

 insert into public.paxi_audit_logs(actor_user_id,action,entity_type,entity_id,metadata)
 values(actor_id,'utility_purchase_created','paxi_utility_purchase',purchase_id,
 jsonb_build_object('category',category_name,'provider',biller_row.provider,'paxi_reference',paxi_ref,'amount_minor',amount_minor,
 'fee_minor',fee_minor,'reward_type',reward_type_name,'reward_amount_minor',reward_minor,'reward_id',case when reward_type_name='coupon' then coupon_row.id else null end,
 'recipient_last4',recipient_last4_value));

 return jsonb_build_object('ok',true,'duplicate',false,'purchase_id',purchase_id,'transaction_id',tx_id,'paxi_reference',paxi_ref,
 'provider_reference',provider_ref,'category',category_name,'provider',biller_row.provider,'amount_minor',amount_minor,'fee_minor',fee_minor,
 'reward_type',reward_type_name,'reward_amount_minor',reward_minor,'reward_id',case when reward_type_name='coupon' then coupon_row.id else null end,
 'total_minor',amount_minor+fee_minor-reward_minor,'recipient_last4',recipient_last4_value,'status','created');
end; $function$
;
CREATE OR REPLACE FUNCTION public.paxi_prepare_utility_purchase_with_coupon(p_category text, p_biller_id uuid, p_product_id uuid, p_amount_minor bigint, p_recipient jsonb, p_idempotency_key uuid DEFAULT gen_random_uuid(), p_coupon_code text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
declare
  actor_id uuid := auth.uid();
  prepared jsonb;
  check_result jsonb;
  coupon_obj jsonb;
  c public.paxi_coupons%rowtype;
  purchase_id uuid;
  tx_id uuid;
  amount_minor bigint;
  base_fee bigint;
  waiver bigint;
  discount bigint;
  total_minor bigint;
  code text:=nullif(trim(coalesce(p_coupon_code,'')),'');
begin
  if actor_id is null then
    raise exception using errcode='42501', message='Authentication required';
  end if;

  prepared:=public.paxi_prepare_utility_purchase(
    p_category,p_biller_id,p_product_id,p_amount_minor,p_recipient,
    p_idempotency_key,'none',null,0
  );

  -- A retry must never re-price or change a purchase whose funds may already be held.
  if coalesce((prepared->>'duplicate')::boolean,false) then
    if upper(code) is distinct from upper(nullif(trim(prepared->>'coupon_code'),'')) then
      raise exception using errcode='22023',message='This request reference was already used with a different promo code';
    end if;
    return prepared;
  end if;
  if code is null then return prepared; end if;

  purchase_id:=(prepared->>'purchase_id')::uuid;
  tx_id:=(prepared->>'transaction_id')::uuid;
  amount_minor:=(prepared->>'amount_minor')::bigint;
  base_fee:=(prepared->>'fee_minor')::bigint;

  check_result:=public.paxi_validate_coupon(code,lower(trim(p_category)),amount_minor,base_fee);
  if not coalesce((check_result->>'eligible')::boolean,false) then
    raise exception using errcode='P0001',message='Promo code is not eligible for this purchase';
  end if;

  coupon_obj:=check_result->'coupon';
  select * into c from public.paxi_coupons
  where id=(coupon_obj->>'coupon_id')::uuid
  for update;

  if c.id is null then
    raise exception using errcode='P0002',message='Promo code is no longer available';
  end if;

  discount:=coalesce((coupon_obj->>'discount_minor')::bigint,0);
  waiver:=least(base_fee,coalesce((coupon_obj->>'fee_waived_minor')::bigint,0));

  if discount+waiver>=amount_minor+base_fee then
    raise exception using errcode='P0001',message='Promo code must leave an amount payable';
  end if;

  total_minor:=amount_minor+greatest(0,base_fee-waiver)-discount;

  update public.paxi_utility_purchases
     set coupon_id=c.id,
         coupon_code=c.code,
         discount_minor=discount,
         fee_waived_minor=waiver,
         fee_minor=greatest(0,base_fee-waiver),
         recipient_metadata=coalesce(recipient_metadata,'{}'::jsonb)||jsonb_build_object('coupon_code',c.code)
   where id=purchase_id
     and user_id=actor_id;

  update public.paxi_transactions
     set fee_minor=greatest(0,base_fee-waiver),
         total_minor=total_minor,
         metadata=coalesce(metadata,'{}'::jsonb)||jsonb_build_object(
           'coupon_id',c.id,'coupon_code',c.code,'discount_minor',discount,'fee_waived_minor',waiver
         )
   where id=tx_id
     and actor_user_id=actor_id;

  return prepared||jsonb_build_object(
    'coupon_id',c.id,
    'coupon_code',c.code,
    'discount_minor',discount,
    'fee_waived_minor',waiver,
    'fee_minor',greatest(0,base_fee-waiver),
    'total_minor',total_minor
  );
end;
$function$
;
