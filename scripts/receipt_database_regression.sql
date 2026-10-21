-- Maintainer-only synthetic fixtures. No provider calls; every change is rolled back.
BEGIN;
DO $$
DECLARE actor uuid:=gen_random_uuid(); other_user uuid:=gen_random_uuid(); tx uuid:=gen_random_uuid(); utility_tx uuid:=gen_random_uuid(); request_key uuid:=gen_random_uuid(); reference text:='PAXI-TEST-'||replace(gen_random_uuid()::text,'-',''); receipt jsonb; history record; goal uuid; result jsonb; session_key uuid:=gen_random_uuid();
BEGIN
 INSERT INTO auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
 SELECT u,'receipt-rollback-'||u::text||'@example.invalid',now(),'{"provider":"email"}'::jsonb,'{}'::jsonb FROM unnest(array[actor,other_user])u;
 INSERT INTO auth.sessions(id,user_id,aal,created_at,updated_at) VALUES(session_key,actor,'aal1',now(),now());
 PERFORM set_config('request.jwt.claim.sub',actor::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated','aal','aal1','session_id',session_key)::text,true);
 PERFORM set_config('request.jwt.claim.sub',other_user::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',other_user,'role','authenticated')::text,true);
 INSERT INTO paxi_transactions(id,actor_user_id,sender_user_id,recipient_user_id,transaction_type,status,amount_minor,fee_minor,public_reference,idempotency_key)
 VALUES(tx,other_user,other_user,actor,'p2p_transfer','completed',10000,100,reference,gen_random_uuid());
 PERFORM set_config('request.jwt.claim.sub',actor::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated','aal','aal1','session_id',session_key)::text,true);
 receipt:=paxi_get_server_receipt(reference);
 IF receipt->>'direction'<>'incoming' OR (receipt->>'fee_minor')::bigint<>0 OR (receipt->>'total_minor')::bigint<>10000 THEN RAISE EXCEPTION 'Recipient was charged sender fee: %',receipt; END IF;
 SELECT * INTO history FROM paxi_transaction_history() WHERE public_reference=reference;
 IF history.direction<>'incoming' OR history.fee_minor<>0 OR history.total_minor<>10000 THEN RAISE EXCEPTION 'Recipient history disagrees with receipt'; END IF;
 reference:='PAXI-TEST-'||replace(gen_random_uuid()::text,'-','');
 INSERT INTO paxi_transactions(id,actor_user_id,sender_user_id,transaction_type,status,amount_minor,fee_minor,public_reference,idempotency_key)
 VALUES(utility_tx,actor,actor,'airtime','processing',10000,200,reference,gen_random_uuid());
 INSERT INTO paxi_utility_purchases(user_id,transaction_id,category,provider,paxi_reference,provider_reference,idempotency_key,recipient_kind,recipient_last4,recipient_digest,amount_minor,fee_minor,reward_type,reward_amount_minor,discount_minor,fee_waived_minor,status,provider_metadata)
 VALUES(actor,utility_tx,'airtime','test_provider',reference,reference,gen_random_uuid(),'phone','0000',repeat('0',64),10000,200,'points',1000,500,100,'processing','{"discount_minor":9999999,"reward_amount_minor":9999999,"phone":"00000000000"}');
 receipt:=paxi_get_server_receipt(reference);
 IF (receipt->>'total_minor')::bigint<>8700 OR (receipt->'metadata'->>'discount_minor')::bigint<>500 OR (receipt->'metadata'->>'reward_amount_minor')::bigint<>1000 THEN RAISE EXCEPTION 'Receipt ignores canonical promo/reward prices: %',receipt; END IF;
 SELECT * INTO history FROM paxi_transaction_history() WHERE public_reference=reference;
 IF history.total_minor<>8700 THEN RAISE EXCEPTION 'Utility history disagrees with receipt'; END IF;
 UPDATE paxi_utility_purchases SET status='created' WHERE transaction_id=utility_tx;
 IF paxi_get_server_receipt(reference) IS NOT NULL THEN RAISE EXCEPTION 'Unfunded draft exposed as receipt'; END IF;
 UPDATE paxi_security SET pin_hash=extensions.crypt('1234',extensions.gen_salt('bf',4)) WHERE user_id=actor;
 UPDATE paxi_wallets SET available_balance_minor=100000 WHERE user_id=actor;
 goal:=(paxi_savings_create_goal('Receipt rollback goal',100000)->>'goal_id')::uuid;
 PERFORM paxi_savings_transfer_reviewed(goal,'deposit',10000,gen_random_uuid(),'1234',0);
 result:=paxi_savings_transfer_reviewed(goal,'withdrawal',4000,gen_random_uuid(),'1234',0);
 receipt:=paxi_get_server_receipt(result->>'reference');
 IF receipt->>'direction'<>'incoming' OR (receipt->>'total_minor')::bigint<>4000 OR receipt->'metadata'->>'goal_name'<>'Receipt rollback goal' THEN RAISE EXCEPTION 'Savings credit incorrectly represented: %',receipt; END IF;
 SELECT * INTO history FROM paxi_transaction_history() WHERE public_reference=result->>'reference';
 IF history.direction<>'incoming' OR history.total_minor<>4000 THEN RAISE EXCEPTION 'Savings history disagrees with receipt'; END IF;
 PERFORM set_config('request.jwt.claim.sub',other_user::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',other_user,'role','authenticated')::text,true);
 IF paxi_get_server_receipt(result->>'reference') IS NOT NULL THEN RAISE EXCEPTION 'Other user can read savings receipt'; END IF;
 IF paxi_get_server_receipt(reference) IS NOT NULL THEN RAISE EXCEPTION 'Other user can read utility receipt'; END IF;
END $$;
ROLLBACK;
SELECT 'PASS: incoming fee isolation, utility discounts/rewards/waivers, canonical financial metadata, draft exclusion, savings wallet credit, history consistency and ownership; all rolled back' result;
