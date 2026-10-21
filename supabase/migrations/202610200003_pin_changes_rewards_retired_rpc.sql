CREATE OR REPLACE FUNCTION public.paxi_recurring_create(p_schedule_type text, p_destination jsonb, p_amount_minor bigint, p_frequency text, p_first_run timestamp with time zone, p_pin text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare actor uuid:=auth.uid(); rid uuid;
begin
 if actor is null then raise exception using errcode='28000',message='Authentication required'; end if;
 if lower(trim(p_schedule_type)) not in ('paxi_transfer','bank_transfer','airtime','data','electricity','cable') then raise exception using errcode='22023',message='Unsupported recurring payment'; end if;
 if p_destination is null or jsonb_typeof(p_destination)<>'object' or p_amount_minor is null or p_amount_minor<=0 then raise exception using errcode='22023',message='Invalid recurring payment'; end if;
 if lower(trim(p_frequency)) not in ('daily','weekly','monthly') or p_first_run is null or p_first_run<=now() then raise exception using errcode='22023',message='Invalid recurring schedule'; end if;
 if not public.paxi_try_verify_transaction_pin(actor,p_pin) then return jsonb_build_object('ok',false,'error_code','invalid_pin','message','Your transaction PIN was not accepted. Check it and try again, or wait if it is locked.'); end if;
 insert into public.paxi_recurring_payments(user_id,schedule_type,destination,amount_minor,frequency,next_run_at) values(actor,lower(trim(p_schedule_type)),p_destination,p_amount_minor,lower(trim(p_frequency)),p_first_run) returning id into rid;
 return jsonb_build_object('ok',true,'recurring_id',rid,'status','active');
end;$function$
;

CREATE OR REPLACE FUNCTION public.paxi_rewards_daily_checkin(p_today date DEFAULT CURRENT_DATE)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare actor uuid:=auth.uid(); r public.paxi_reward_accounts%rowtype; cfg public.paxi_reward_settings%rowtype; coupon_id uuid;
begin
 if actor is null then raise exception using errcode='28000',message='Authentication required'; end if;
 if p_today is distinct from current_date then raise exception using errcode='22023',message='Check-in is only available for today'; end if;
 select * into cfg from public.paxi_reward_settings where id=true;
 if not cfg.enabled then return jsonb_build_object('ok',false,'eligible',false,'reason','rewards_disabled'); end if;
 if not public.paxi_rewards_nin_eligible(actor) then return jsonb_build_object('ok',false,'eligible',false,'reason','nin_verification_required','message','Verify your NIN before earning rewards.'); end if;
 select * into r from public.paxi_reward_accounts where user_id=actor for update;
 if r.user_id is null then perform public.paxi_rewards_summary(); select * into r from public.paxi_reward_accounts where user_id=actor for update; end if;
 if not public.paxi_rewards_active_day(actor,p_today) then return jsonb_build_object('ok',false,'eligible',false,'reason','active_transaction_required','message','Make an eligible PAXI transaction today to check in.'); end if;
 if r.last_checkin_date=p_today then return jsonb_build_object('ok',true,'duplicate',true,'points',r.points,'streak_days',r.streak_days,'eligible',true); end if;
 if r.last_checkin_date=p_today-1 then r.streak_days:=least(r.streak_days+1,cfg.checkin_streak_days); else r.streak_days:=1; end if;
 update public.paxi_reward_accounts set points=points+cfg.daily_checkin_points,streak_days=r.streak_days,last_checkin_date=p_today,updated_at=now() where user_id=actor returning * into r;
 insert into public.paxi_reward_ledger(user_id,points,reason,idempotency_key,metadata) values(actor,cfg.daily_checkin_points,'daily_checkin',gen_random_uuid(),jsonb_build_object('streak_days',r.streak_days));
 if r.streak_days=cfg.checkin_streak_days then
   if cfg.checkin_coupon_amount_minor > 0 then
     insert into public.paxi_reward_coupons(user_id,coupon_type,amount_minor,source,expires_at,metadata)
     values(actor,'airtime_coupon',cfg.checkin_coupon_amount_minor,'7_day_checkin',now()+make_interval(days=>cfg.coupon_expiry_days),jsonb_build_object('streak_days',cfg.checkin_streak_days));
     update public.paxi_reward_accounts set streak_days=0,updated_at=now() where user_id=actor returning user_id into actor;
     select id into coupon_id from public.paxi_reward_coupons where user_id=actor and source='7_day_checkin' order by created_at desc limit 1;
   end if;
 end if;
 return jsonb_build_object('ok',true,'duplicate',false,'eligible',true,'awarded_points',cfg.daily_checkin_points,'points',r.points,'streak_days',r.streak_days,'coupon_id',coupon_id,'coupon_amount_minor',coalesce(cfg.checkin_coupon_amount_minor,0));
end $function$
;

-- The old void-returning setter cannot report a failed PIN without rolling back its counter.
-- Route new clients through a JSON result and keep the old setter owner-only.
CREATE OR REPLACE FUNCTION public.paxi_set_transaction_pin(p_new_pin text,p_current_pin text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public,pg_temp AS $function$
DECLARE actor uuid:=auth.uid(); existing_hash text;
BEGIN
 IF actor IS NULL THEN RAISE EXCEPTION USING ERRCODE='28000',MESSAGE='Authentication required'; END IF;
 IF p_new_pin IS NULL OR p_new_pin !~ '^[0-9]{4}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PIN must be exactly 4 digits'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('paxi-pin-change:'||actor::text,0));
 SELECT pin_hash INTO existing_hash FROM public.paxi_security WHERE user_id=actor FOR UPDATE;
 IF existing_hash IS NOT NULL AND p_current_pin IS NOT NULL THEN
  IF NOT public.paxi_try_verify_transaction_pin(actor,p_current_pin) THEN
   RETURN jsonb_build_object('ok',false,'error_code','invalid_pin','message','Your current transaction PIN was not accepted. Check it and try again, or wait if it is locked.');
  END IF;
 END IF;
 PERFORM public.paxi_set_pin(p_new_pin,p_current_pin);
 RETURN jsonb_build_object('ok',true);
END;
$function$;
REVOKE ALL ON FUNCTION public.paxi_set_pin(text,text) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.paxi_set_transaction_pin(text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.paxi_set_transaction_pin(text,text) TO authenticated;
-- No new Paystack funding or automated KYC submissions may be prepared through a direct RPC.
REVOKE EXECUTE ON FUNCTION public.paxi_prepare_paystack_funding(bigint,text,uuid) FROM PUBLIC,anon,authenticated;
REVOKE EXECUTE ON FUNCTION public.paxi_ninja_prepare_submission() FROM PUBLIC,anon,authenticated;
