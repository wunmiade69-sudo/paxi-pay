-- Run only as a database maintainer. Synthetic data and every change roll back.
-- No payment provider or Auth email endpoint is called.
BEGIN;
DO $$
DECLARE actor uuid:=gen_random_uuid(); test_session uuid:=gen_random_uuid(); goal uuid; locked_goal uuid; op uuid:=gen_random_uuid();
 result jsonb; again jsonb; quote jsonb; config uuid; n bigint; expected_fee bigint; locked_op uuid:=gen_random_uuid();
BEGIN
 INSERT INTO auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
 VALUES(actor,'savings-rollback-'||actor::text||'@example.invalid',now(),'{"provider":"email"}','{}');
 INSERT INTO auth.sessions(id,user_id,aal,created_at,updated_at) VALUES(test_session,actor,'aal1',now(),now());
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated','aal','aal1','session_id',test_session)::text,true);
 PERFORM set_config('request.jwt.claim.sub',actor::text,true);
 UPDATE public.paxi_security SET pin_hash=extensions.crypt('1234',extensions.gen_salt('bf')) WHERE user_id=actor;
 UPDATE public.paxi_wallets SET available_balance_minor=1000000 WHERE user_id=actor;
 goal:=(public.paxi_savings_create_goal('Rollback flexible goal',100000)->>'goal_id')::uuid;
 result:=public.paxi_savings_transfer_reviewed(goal,'deposit',10000,op,'1234',0);
 IF NOT (result->>'ok')::boolean THEN RAISE EXCEPTION 'Deposit failed'; END IF;
 again:=public.paxi_savings_transfer_reviewed(goal,'deposit',10000,op,'1234',0);
 IF result->>'reference' IS DISTINCT FROM again->>'reference' THEN RAISE EXCEPTION 'Retry was not idempotent'; END IF;
 IF (SELECT balance_minor FROM public.paxi_savings_goals WHERE id=goal)<>10000 THEN RAISE EXCEPTION 'Duplicate deposit'; END IF;
 BEGIN PERFORM public.paxi_savings_transfer_reviewed(goal,'deposit',10001,op,'1234',0); RAISE EXCEPTION 'Mismatched retry accepted'; EXCEPTION WHEN SQLSTATE '22023' THEN NULL; END;
 result:=public.paxi_savings_transfer_reviewed(goal,'deposit',1000,gen_random_uuid(),'0000',0);
 IF (result->>'ok')::boolean THEN RAISE EXCEPTION 'Wrong PIN accepted'; END IF;
 IF (SELECT failed_pin_attempts FROM public.paxi_security WHERE user_id=actor)<>1 THEN RAISE EXCEPTION 'PIN failure did not persist'; END IF;
 result:=public.paxi_savings_transfer_reviewed(goal,'withdrawal',4000,gen_random_uuid(),'1234',0);
 IF (SELECT balance_minor FROM public.paxi_savings_goals WHERE id=goal)<>6000 THEN RAISE EXCEPTION 'Withdrawal balance wrong'; END IF;
 BEGIN PERFORM public.paxi_savings_transfer_reviewed(gen_random_uuid(),'withdrawal',1000,gen_random_uuid(),'1234',0); RAISE EXCEPTION 'Unowned goal accepted'; EXCEPTION WHEN SQLSTATE 'P0002' THEN NULL; END;
 locked_goal:=(public.paxi_savings_create_goal('Rollback locked goal',100000,null,'locked',now()+interval '1 day')->>'goal_id')::uuid;
 PERFORM public.paxi_savings_transfer_reviewed(locked_goal,'deposit',10000,gen_random_uuid(),'1234',0);
 BEGIN PERFORM public.paxi_savings_transfer_reviewed(locked_goal,'withdrawal',1000,gen_random_uuid(),'1234',0); RAISE EXCEPTION 'Locked withdrawal accepted'; EXCEPTION WHEN SQLSTATE 'P0001' THEN IF SQLERRM='Locked withdrawal accepted' THEN RAISE; END IF; END;
 UPDATE public.paxi_savings_product_configs SET break_enabled=true,break_fee_bps=100 WHERE id=true;
 quote:=public.paxi_savings_break_quote(locked_goal);expected_fee:=(quote->>'fee_minor')::bigint;
 IF expected_fee<>100 THEN RAISE EXCEPTION 'Break quote incorrect'; END IF;
 BEGIN PERFORM public.paxi_savings_transfer_reviewed(locked_goal,'break',10000,gen_random_uuid(),'1234',0); RAISE EXCEPTION 'Changed fee accepted'; EXCEPTION WHEN SQLSTATE '22023' THEN NULL; END;
 result:=public.paxi_savings_transfer_reviewed(locked_goal,'break',10000,locked_op,'1234',expected_fee);
 IF (result->>'net_amount_minor')::bigint<>9900 THEN RAISE EXCEPTION 'Break net amount incorrect'; END IF;
 again:=public.paxi_savings_transfer_reviewed(locked_goal,'break',10000,locked_op,'1234',expected_fee);
 IF result->>'reference' IS DISTINCT FROM again->>'reference' THEN RAISE EXCEPTION 'Break recovery failed'; END IF;
 config:=(public.paxi_savings_create_auto_save(goal,1000,'daily')->>'auto_save_id')::uuid;
 PERFORM public.paxi_savings_set_auto_save_status(config,'paused');
 UPDATE public.paxi_savings_auto_save SET next_run_at=now()-interval '3 days' WHERE id=config;
 PERFORM public.paxi_savings_set_auto_save_status(config,'active');
 IF (SELECT next_run_at<=now() FROM public.paxi_savings_auto_save WHERE id=config) THEN RAISE EXCEPTION 'Resume retained overdue date'; END IF;
 BEGIN PERFORM public.paxi_savings_update_auto_save(config,0,'daily'); RAISE EXCEPTION 'Zero auto-save accepted'; EXCEPTION WHEN SQLSTATE '22023' THEN NULL; END;
 PERFORM public.paxi_savings_set_auto_save_status(config,'cancelled');
 BEGIN PERFORM public.paxi_savings_set_auto_save_status(config,'active'); RAISE EXCEPTION 'Cancelled schedule resumed'; EXCEPTION WHEN SQLSTATE '22023' THEN NULL; END;
 IF public.paxi_savings_next_run('monthly',null,31::smallint,'Africa/Lagos','2026-01-31T09:00:00+01:00')<>'2026-02-28T09:00:00+01:00'::timestamptz THEN RAISE EXCEPTION 'Month-end schedule wrong'; END IF;
 IF EXISTS(SELECT 1 FROM public.paxi_ledger_entries l JOIN public.paxi_transactions t ON t.id=l.transaction_id WHERE t.actor_user_id=actor GROUP BY l.transaction_id HAVING sum(l.amount_minor)<>0) THEN RAISE EXCEPTION 'Savings ledger not balanced'; END IF;
 IF (SELECT count(*) FROM public.paxi_savings_recent_activity(50))<>4 THEN RAISE EXCEPTION 'Recent activity incomplete'; END IF;
 PERFORM public.paxi_savings_transfer_reviewed(goal,'withdrawal',6000,gen_random_uuid(),'1234',0);
 PERFORM public.paxi_savings_close_goal(goal);
 IF (SELECT count(*) FROM public.paxi_savings_recent_activity(50))<>5 THEN RAISE EXCEPTION 'Closed-goal history missing'; END IF;
END $$;
ROLLBACK;
SELECT 'PASS: rollback-only deposits, withdrawals, retry recovery, mismatched retries, PIN persistence, locked breaks/fees, resume/cancellation, month-end schedule, ledger balance and closed-goal history' AS result;
