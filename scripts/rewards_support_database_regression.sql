-- Maintainer-only synthetic fixtures. Every change rolls back; no messages go to real people.
BEGIN;
DO $$
DECLARE actor uuid:=gen_random_uuid(); inviter uuid:=gen_random_uuid(); outsider uuid:=gen_random_uuid(); key uuid:=gen_random_uuid(); reply_key uuid:=gen_random_uuid(); result jsonb; again jsonb; code text; count_before bigint;
BEGIN
 INSERT INTO auth.users(id,email,created_at,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
 SELECT u,'rewards-rollback-'||u::text||'@example.invalid',now(),now(),'{"provider":"email"}'::jsonb,'{}'::jsonb FROM unnest(array[actor,inviter,outsider]) u;
 UPDATE public.profiles SET account_status='active',kyc_status='verified' WHERE id in(actor,inviter);
 INSERT INTO public.kyc_submissions(user_id,legal_name,dob,residential_address,id_type,id_number_last4,id_number_hash,identity_fingerprint,status,identity_check_status,face_authenticity_status,kyc_verification_method)
 SELECT u,'Synthetic rollback fixture','1990-01-01','Rollback fixture only','NIN','0000',u::text,'test-'||u::text,'approved','verified','verified','manual_review' FROM unnest(array[actor,inviter]) u;
 PERFORM set_config('request.jwt.claim.sub',inviter::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',inviter,'role','authenticated')::text,true);
 result:=public.paxi_rewards_summary();code:=result->>'referral_code';
 PERFORM set_config('request.jwt.claim.sub',actor::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated')::text,true);
 PERFORM public.paxi_rewards_summary();
 PERFORM public.paxi_rewards_attach_referral(code);
 INSERT INTO public.paxi_transactions(actor_user_id,sender_user_id,recipient_user_id,transaction_type,status,amount_minor,public_reference,idempotency_key)
 VALUES(actor,actor,inviter,'p2p_transfer','completed',greatest(1,(select active_transfer_min_minor from paxi_reward_settings where id=true)),'ROLLBACK-'||actor::text,gen_random_uuid());
 result:=public.paxi_rewards_qualify_referral();
 IF result->>'qualified' IS DISTINCT FROM 'true' OR result->>'already'='true' THEN RAISE EXCEPTION 'New referral qualification failed: %',result; END IF;
 again:=public.paxi_rewards_qualify_referral();
 IF again->>'already' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'Referral retry not deduplicated'; END IF;
 IF (SELECT count(*) FROM paxi_reward_ledger WHERE user_id=actor AND reason='referral_bonus')<>1 THEN RAISE EXCEPTION 'Duplicate referral reward'; END IF;
 BEGIN PERFORM public.paxi_rewards_nin_eligible(inviter); RAISE EXCEPTION 'Cross-user eligibility exposed'; EXCEPTION WHEN SQLSTATE '42501' THEN NULL; END;
 UPDATE paxi_reward_accounts SET streak_days=(select checkin_streak_days-1 from paxi_reward_settings where id=true),last_checkin_date=current_date-1 WHERE user_id=actor;
 result:=public.paxi_rewards_daily_checkin();
 IF result->>'coupon_id' IS NULL OR (result->>'streak_days')::int<>0 THEN RAISE EXCEPTION 'Streak coupon/reset failed: %',result; END IF;
 again:=public.paxi_rewards_daily_checkin();
 IF again->>'duplicate' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'Check-in retry failed'; END IF;
 IF (SELECT count(*) FROM paxi_reward_coupons WHERE user_id=actor)<>1 THEN RAISE EXCEPTION 'Duplicate streak coupon'; END IF;
 result:=public.paxi_rewards_summary();
 IF result->>'checked_in_today' IS DISTINCT FROM 'true' OR result->'terms'->>'referrer_points' IS NULL THEN RAISE EXCEPTION 'Reward summary missing server terms'; END IF;
 result:=public.paxi_create_support_case_once('other','Rollback case','Synthetic message only, fully rolled back.',key);
 again:=public.paxi_create_support_case_once('other','Rollback case','Synthetic message only, fully rolled back.',key);
 IF result->>'id' IS DISTINCT FROM again->>'id' THEN RAISE EXCEPTION 'Case creation retry duplicated'; END IF;
 BEGIN PERFORM public.paxi_create_support_case_once('other','Changed case','Synthetic message only, fully rolled back.',key); RAISE EXCEPTION 'Case retry mutation allowed'; EXCEPTION WHEN SQLSTATE '22023' THEN NULL; END;
 code:=result->>'reference';
 result:=public.paxi_customer_reply_support_case(code,'Synthetic reply only',reply_key);
 again:=public.paxi_customer_reply_support_case(code,'Synthetic reply only',reply_key);
 IF result->>'event_id' IS DISTINCT FROM again->>'event_id' OR again->>'duplicate' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'Reply retry duplicated'; END IF;
 BEGIN PERFORM public.paxi_customer_reply_support_case(code,'Changed reply',reply_key); RAISE EXCEPTION 'Reply retry mutation allowed'; EXCEPTION WHEN SQLSTATE '22023' THEN NULL; END;
 INSERT INTO paxi_case_events(case_type,case_id,user_id,event_type,message,visibility,actor_role)
 SELECT 'support',id,actor,'staff_message','Internal-only note','staff','staff' FROM paxi_support_cases WHERE reference=code;
 result:=public.paxi_get_support_case(code);
 IF jsonb_array_length(result->'events')<>1 THEN RAISE EXCEPTION 'Internal event leaked to customer'; END IF;
 UPDATE paxi_support_cases SET status='resolved' WHERE reference=code;
 PERFORM public.paxi_customer_reply_support_case(code,'Synthetic reply only',reply_key);
 BEGIN PERFORM public.paxi_customer_reply_support_case(code,'A new reply',gen_random_uuid()); RAISE EXCEPTION 'Closed case accepted new reply'; EXCEPTION WHEN SQLSTATE '40900' THEN NULL; END;
 PERFORM set_config('request.jwt.claim.sub',outsider::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',outsider,'role','authenticated')::text,true);
 BEGIN PERFORM public.paxi_get_support_case(code); RAISE EXCEPTION 'Other-user case exposed'; EXCEPTION WHEN SQLSTATE 'P0002' THEN NULL; END;
 BEGIN PERFORM public.paxi_customer_reply_support_case(code,'Other-user message',gen_random_uuid()); RAISE EXCEPTION 'Other-user reply accepted'; EXCEPTION WHEN SQLSTATE 'P0002' THEN NULL; END;
 IF has_function_privilege('anon','public.paxi_create_support_case_once(text,text,text,uuid)','execute') THEN RAISE EXCEPTION 'Anonymous case creation exposed'; END IF;
END $$;
ROLLBACK;
SELECT 'PASS: synthetic referrals, duplicate rewards/check-ins, streak coupons, support creation/reply retries, ownership and internal-note visibility; all rolled back' result;
