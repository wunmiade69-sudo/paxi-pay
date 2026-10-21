-- Maintainer-only synthetic provider evidence, never sent to a real provider. All changes roll back.
BEGIN;
DO $$
DECLARE actor uuid:=gen_random_uuid(); tx uuid:=gen_random_uuid(); hold uuid:=gen_random_uuid(); purchase uuid:=gen_random_uuid(); ref text:='PAXI-TEST-'||replace(gen_random_uuid()::text,'-',''); wallet uuid; result jsonb; again jsonb; receipt jsonb;
BEGIN
 INSERT INTO auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data) VALUES(actor,'settlement-rollback-'||actor::text||'@example.invalid',now(),'{"provider":"email"}','{}');
 PERFORM set_config('request.jwt.claim.sub',actor::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated')::text,true);
 SELECT id INTO wallet FROM paxi_wallets WHERE user_id=actor;
 UPDATE paxi_wallets SET available_balance_minor=50000,held_balance_minor=10200 WHERE id=wallet;
 INSERT INTO paxi_transactions(id,actor_user_id,sender_user_id,transaction_type,status,amount_minor,fee_minor,public_reference,idempotency_key) VALUES(tx,actor,actor,'airtime','processing',10000,200,ref,gen_random_uuid());
 INSERT INTO paxi_holds(id,wallet_id,transaction_id,amount_minor,reason) VALUES(hold,wallet,tx,10200,'Synthetic receipt settlement test');
 INSERT INTO paxi_utility_purchases(id,user_id,transaction_id,category,provider,paxi_reference,provider_reference,idempotency_key,recipient_kind,recipient_last4,recipient_digest,amount_minor,fee_minor,status,hold_id) VALUES(purchase,actor,tx,'airtime','test_provider',ref,ref,gen_random_uuid(),'phone','0000',repeat('0',64),10000,200,'processing',hold);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','service_role')::text,true);
 result:=paxi_complete_utility_purchase(purchase,'success',ref,'synthetic-provider-id','synthetic-event',10000,'NGN','{}');
 IF result->>'status'<>'completed' THEN RAISE EXCEPTION 'Utility did not settle: %',result; END IF;
 again:=paxi_complete_utility_purchase(purchase,'success',ref,'synthetic-provider-id','synthetic-event',10000,'NGN','{}');
 IF again->>'duplicate'<>'true' THEN RAISE EXCEPTION 'Settlement retry not idempotent'; END IF;
 IF (SELECT sum(amount_minor) FROM paxi_ledger_entries WHERE transaction_id=tx)<>0 THEN RAISE EXCEPTION 'Settlement ledger not balanced'; END IF;
 IF (SELECT held_balance_minor FROM paxi_wallets WHERE id=wallet)<>0 OR (SELECT status FROM paxi_holds WHERE id=hold)<>'captured' THEN RAISE EXCEPTION 'Hold not captured exactly once'; END IF;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated')::text,true);
 receipt:=paxi_get_server_receipt(ref);
 IF receipt->>'status'<>'completed' OR (receipt->>'total_minor')::bigint<>10200 THEN RAISE EXCEPTION 'Settled receipt incorrect'; END IF;
END $$;
ROLLBACK;
SELECT 'PASS: synthetic utility settlement, captured hold, balanced ledger, duplicate completion and completed receipt; all rolled back' result;
