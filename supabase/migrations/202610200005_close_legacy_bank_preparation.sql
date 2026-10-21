-- Close the legacy Paystack bank preparation path while preserving its history.
REVOKE EXECUTE ON FUNCTION public.paxi_prepare_bank_transfer(uuid,bigint,uuid) FROM PUBLIC,anon,authenticated;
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
 if transfer_row.provider is distinct from 'flutterwave' then return jsonb_build_object('ok',false,'status','provider_disabled','error_code','provider_disabled','message','This payment provider is disabled. Start a new Flutterwave bank transfer.'); end if;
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
