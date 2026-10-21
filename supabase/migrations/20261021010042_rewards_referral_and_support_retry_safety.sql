-- Rewards and support review: preserve manual KYC and existing reward amounts.;

CREATE OR REPLACE FUNCTION public.paxi_rewards_qualify_referral()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare actor uuid:=auth.uid(); r public.paxi_referrals%rowtype; ref_fp text; actor_fp text; ref_account public.paxi_reward_accounts%rowtype; actor_account public.paxi_reward_accounts%rowtype; ref_qualified_30d integer:=0; referred_age_days integer; cfg public.paxi_reward_settings%rowtype;
begin
 if actor is null then raise exception using errcode='28000',message='Authentication required'; end if;
 select * into cfg from public.paxi_reward_settings where id=true;
 if not cfg.enabled then return jsonb_build_object('qualified',false,'reason','rewards_disabled'); end if;
 perform public.paxi_rewards_attach_referral(null);
 select * into r from public.paxi_referrals where referred_user_id=actor for update;
 if r.id is null then return jsonb_build_object('qualified',false,'reason','no_referral'); end if;
 if r.status='rejected' then return jsonb_build_object('qualified',false,'reason','referral_rejected'); end if;
 if r.status='qualified' then return jsonb_build_object('qualified',true,'already',true); end if;
 if not public.paxi_rewards_nin_eligible(actor) then
  insert into public.paxi_reward_fraud_events(user_id,referral_id,event_type,severity,reason) values(actor,r.id,'referral_blocked_kyc','medium','Verified NIN KYC is required before referral reward');
  return jsonb_build_object('qualified',false,'reason','nin_verification_required');
 end if;
 if not exists (select 1 from public.profiles p join lateral (
 select s.status,s.id_type,s.identity_check_status,s.kyc_verification_method from public.kyc_submissions s
 where s.user_id=p.id order by s.created_at desc limit 1
) k on true where p.id=r.referrer_user_id and p.account_status='active' and p.kyc_status='verified'
and k.status='approved' and k.id_type in ('NIN','BVN') and k.identity_check_status='verified'
and coalesce(k.kyc_verification_method,'manual_review')='manual_review') then
  insert into public.paxi_reward_fraud_events(user_id,referral_id,event_type,severity,reason) values(actor,r.id,'referral_blocked_referrer_kyc','medium','Referrer is not reward eligible');
  return jsonb_build_object('qualified',false,'reason','referrer_not_eligible');
 end if;
 select s.identity_fingerprint into actor_fp from public.kyc_submissions s where s.user_id=actor and s.id_type='NIN' and s.status='approved' order by s.created_at desc limit 1;
 select s.identity_fingerprint into ref_fp from public.kyc_submissions s where s.user_id=r.referrer_user_id and s.id_type='NIN' and s.status='approved' order by s.created_at desc limit 1;
 if actor_fp is null or ref_fp is null then return jsonb_build_object('qualified',false,'reason','identity_fingerprint_missing'); end if;
 if actor_fp=ref_fp then
  insert into public.paxi_reward_fraud_events(user_id,referral_id,event_type,severity,reason,metadata) values(actor,r.id,'referral_same_identity','critical','Referrer and referred account share the same verified NIN identity',jsonb_build_object('referrer_user_id',r.referrer_user_id));
  update public.paxi_referrals set status='rejected' where id=r.id;
  return jsonb_build_object('qualified',false,'reason','same_verified_identity');
 end if;
 select extract(day from now()-u.created_at)::integer into referred_age_days from auth.users u where u.id=actor;
 if referred_age_days is null or referred_age_days>cfg.referral_window_days then return jsonb_build_object('qualified',false,'reason','referral_window_expired'); end if;
 if not public.paxi_rewards_active_day(actor,current_date) then return jsonb_build_object('qualified',false,'reason','active_transaction_required'); end if;
 if not public.paxi_rate_limit_consume(actor,'referral_qualification',cfg.referral_attempts_per_day,86400) then
  insert into public.paxi_reward_fraud_events(user_id,referral_id,event_type,severity,reason) values(actor,r.id,'referral_velocity','high','Referral qualification attempts exceeded daily limit');
  return jsonb_build_object('qualified',false,'reason','rate_limited');
 end if;
 perform 1 from public.paxi_reward_accounts where user_id in (actor,r.referrer_user_id) order by user_id for update;
 select count(*) into ref_qualified_30d from public.paxi_referrals where referrer_user_id=r.referrer_user_id and status='qualified' and qualified_at>=now()-make_interval(days=>cfg.referral_window_days);
 if ref_qualified_30d>=cfg.referral_max_per_30d then return jsonb_build_object('qualified',false,'reason','referrer_limit_reached'); end if;
 select * into ref_account from public.paxi_reward_accounts where user_id=r.referrer_user_id for update;
 select * into actor_account from public.paxi_reward_accounts where user_id=actor for update;
 if ref_account.user_id is null or actor_account.user_id is null then return jsonb_build_object('qualified',false,'reason','reward_account_missing'); end if;
 update public.paxi_reward_accounts set points=points+r.referrer_reward_points,updated_at=now() where user_id=r.referrer_user_id;
 update public.paxi_reward_accounts set points=points+r.referred_reward_points,updated_at=now() where user_id=actor;
 insert into public.paxi_reward_ledger(user_id,points,reason,idempotency_key,metadata) values(r.referrer_user_id,r.referrer_reward_points,'referral_bonus',r.id,jsonb_build_object('referred_user_id',actor,'referral_id',r.id));
 insert into public.paxi_reward_ledger(user_id,points,reason,idempotency_key,metadata) values(actor,r.referred_reward_points,'referral_bonus',r.id,jsonb_build_object('referrer_user_id',r.referrer_user_id,'referral_id',r.id));
 update public.paxi_referrals set status='qualified',qualified_at=now() where id=r.id;
 return jsonb_build_object('qualified',true,'referrer_reward_points',r.referrer_reward_points,'referred_reward_points',r.referred_reward_points);
exception when unique_violation then return jsonb_build_object('qualified',false,'reason','reward_conflict');
end $function$;

CREATE OR REPLACE FUNCTION public.paxi_rewards_summary()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare actor uuid:=auth.uid(); code text; current_points bigint; streak integer; active boolean; refs integer; qualified_refs integer; coupons bigint; eligible boolean; cfg public.paxi_reward_settings%rowtype;
begin
 if actor is null then raise exception using errcode='28000',message='Authentication required'; end if;
 select * into cfg from public.paxi_reward_settings where id=true;
 select referral_code,points,streak_days into code,current_points,streak from public.paxi_reward_accounts where user_id=actor;
 if code is null then
   code:=upper(substr(regexp_replace(coalesce((select name from public.profiles where id=actor),'PAXI'),'[^A-Za-z]','','g'),1,4)||replace(actor::text,'-',''));
   insert into public.paxi_reward_accounts(user_id,referral_code) values(actor,code) on conflict(user_id) do nothing;
   select referral_code,points,streak_days into code,current_points,streak from public.paxi_reward_accounts where user_id=actor;
 end if;
 perform public.paxi_rewards_attach_referral(null);
 eligible:=public.paxi_rewards_nin_eligible(actor);
 active:=public.paxi_rewards_active_day(actor,current_date);
 select count(*) into refs from public.paxi_referrals where referrer_user_id=actor;
 select count(*) into qualified_refs from public.paxi_referrals where referrer_user_id=actor and status='qualified';
 select coalesce(sum(amount_minor),0) into coupons from public.paxi_reward_coupons where user_id=actor and status='available' and (expires_at is null or expires_at>now());
 return jsonb_build_object('enabled',coalesce(cfg.enabled,false),'server_date',current_date,'checked_in_today',coalesce((select last_checkin_date=current_date from public.paxi_reward_accounts where user_id=actor),false),'terms',jsonb_build_object('daily_points',cfg.daily_checkin_points,'streak_days',cfg.checkin_streak_days,'coupon_minor',cfg.checkin_coupon_amount_minor,'coupon_expiry_days',cfg.coupon_expiry_days,'referrer_points',cfg.referrer_reward_points,'referred_points',cfg.referred_reward_points,'referral_window_days',cfg.referral_window_days,'referral_limit',cfg.referral_max_per_30d,'transfer_min_minor',cfg.active_transfer_min_minor,'utility_min_minor',cfg.active_utility_min_minor),'points',coalesce(current_points,0),'streak_days',case when (select last_checkin_date>=current_date-1 from public.paxi_reward_accounts where user_id=actor) then coalesce(streak,0) else 0 end,'referral_code',code,'last_checkin_date',(select last_checkin_date from public.paxi_reward_accounts where user_id=actor),'active_today',active,'reward_eligible',eligible,'referral_count',refs,'qualified_referral_count',qualified_refs,'available_coupon_minor',coupons);
end;
$function$;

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
 if not public.paxi_rewards_nin_eligible(actor) then return jsonb_build_object('ok',false,'eligible',false,'reason','nin_verification_required','message','Complete approved manual NIN or BVN verification before earning rewards.'); end if;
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
     values(actor,'airtime_coupon',cfg.checkin_coupon_amount_minor,'7_day_checkin',now()+make_interval(days=>cfg.coupon_expiry_days),jsonb_build_object('streak_days',cfg.checkin_streak_days)) returning id into coupon_id;

   end if;
   update public.paxi_reward_accounts set streak_days=0,updated_at=now() where user_id=actor returning * into r;
 end if;
 return jsonb_build_object('ok',true,'duplicate',false,'eligible',true,'awarded_points',cfg.daily_checkin_points,'points',r.points,'streak_days',r.streak_days,'coupon_id',coupon_id,'coupon_amount_minor',coalesce(cfg.checkin_coupon_amount_minor,0));
end $function$;

alter table public.paxi_support_cases add column if not exists client_request_id uuid;
create unique index if not exists paxi_support_cases_request_uq on public.paxi_support_cases(user_id,client_request_id) where client_request_id is not null;
create or replace function public.paxi_create_support_case_once(p_category text,p_subject text,p_message text,p_request_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare actor uuid:=auth.uid(); existing public.paxi_support_cases%rowtype; made record; clean_subject text:=regexp_replace(trim(coalesce(p_subject,'')),'[[:space:]]+',' ','g'); clean_message text:=trim(coalesce(p_message,''));
begin
 if actor is null then raise exception using errcode='42501',message='Authentication required'; end if;
 if p_request_id is null or length(clean_subject)>160 or length(clean_message)>4000 then raise exception using errcode='22023',message='Invalid support case'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text||p_request_id::text,0));
 select * into existing from public.paxi_support_cases where user_id=actor and client_request_id=p_request_id;
 if existing.id is not null then
  if existing.category is distinct from lower(trim(p_category)) or existing.subject is distinct from clean_subject or existing.message is distinct from clean_message then raise exception using errcode='22023',message='This request ID belongs to a different support case'; end if;
  return to_jsonb(existing);
 end if;
 select * into made from public.paxi_create_support_case(p_category,p_subject,p_message);
 update public.paxi_support_cases set client_request_id=p_request_id where id=made.id returning * into existing;
 return to_jsonb(existing);
end $$;
revoke all on function public.paxi_create_support_case_once(text,text,text,uuid) from public,anon;
grant execute on function public.paxi_create_support_case_once(text,text,text,uuid) to authenticated;

CREATE OR REPLACE FUNCTION public.paxi_customer_reply_support_case(p_reference text, p_message text, p_correlation_id uuid DEFAULT gen_random_uuid())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare actor uuid := auth.uid(); target_case_id uuid; clean_message text:=nullif(left(trim(coalesce(p_message,'')),2000),''); event_id uuid:=gen_random_uuid(); current_status text; prior public.paxi_case_events%rowtype;
begin
 if actor is null then raise exception using errcode='42501',message='Authentication required'; end if;
 if length(trim(coalesce(p_message,'')))>2000 then raise exception using errcode='22023',message='Support replies are limited to 2000 characters'; end if;
 if clean_message is null or length(clean_message)<2 or p_correlation_id is null then raise exception using errcode='22023',message='Invalid support reply'; end if;
 select id,status into target_case_id,current_status from public.paxi_support_cases where reference=trim(p_reference) and user_id=actor for update;
 if target_case_id is null then raise exception using errcode='P0002',message='Support case not found'; end if;
 select * into prior from public.paxi_case_events where case_type='support' and case_id=target_case_id and user_id=actor and event_type='customer_message' and metadata->>'correlation_id'=p_correlation_id::text order by created_at limit 1;
 if prior.id is not null then
  if prior.message is distinct from clean_message then raise exception using errcode='22023',message='This request ID belongs to a different message'; end if;
  return jsonb_build_object('ok',true,'duplicate',true,'event_id',prior.id,'status',current_status);
 end if;
 if current_status in('resolved','closed') then raise exception using errcode='40900',message='This support case is closed. Open a new case to continue.'; end if;
 insert into public.paxi_case_events(id,case_type,case_id,user_id,event_type,message,metadata,visibility,actor_role) values(event_id,'support',target_case_id,actor,'customer_message',clean_message,jsonb_build_object('correlation_id',p_correlation_id),'customer','customer');
 update public.paxi_support_cases set status='in_review',updated_at=now(),next_customer_update_at=now()+interval '72 hours' where id=target_case_id;
 return jsonb_build_object('ok',true,'event_id',event_id,'status','in_review');
end; $function$;