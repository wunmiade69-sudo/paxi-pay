-- Synthetic security fixtures. Everything is rolled back; no Auth email/MFA API is called.
BEGIN;
DO $$
DECLARE actor uuid:=gen_random_uuid(); session_key uuid:=gen_random_uuid(); result jsonb; n integer;
BEGIN
 INSERT INTO auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
 VALUES(actor,'security-rollback-'||actor::text||'@example.invalid',now(),'{"provider":"email"}','{}');
 INSERT INTO auth.sessions(id,user_id,aal,created_at,updated_at) VALUES(session_key,actor,'aal1',now(),now());
 PERFORM set_config('request.jwt.claim.sub',actor::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated','aal','aal1','session_id',session_key)::text,true);
 result:=public.paxi_set_transaction_pin('1234',null);
 IF NOT (result->>'ok')::boolean THEN RAISE EXCEPTION 'Initial PIN creation failed'; END IF;
 -- Keep repeated synthetic brute-force checks fast; production setter remains bcrypt cost 12.
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated','aal','aal2','session_id',session_key)::text,true);
 UPDATE public.paxi_security SET pin_hash=extensions.crypt('1234',extensions.gen_salt('bf',4)) WHERE user_id=actor;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated','aal','aal1','session_id',session_key)::text,true);
 FOR n IN 1..5 LOOP
  IF public.paxi_try_verify_transaction_pin(actor,'0000') THEN RAISE EXCEPTION 'Wrong PIN accepted'; END IF;
 END LOOP;
 IF NOT (SELECT failed_pin_attempts=5 AND locked_until>now() FROM public.paxi_security WHERE user_id=actor) THEN RAISE EXCEPTION 'PIN did not lock'; END IF;
 IF public.paxi_try_verify_transaction_pin(actor,'1234') THEN RAISE EXCEPTION 'Locked PIN accepted'; END IF;
 UPDATE public.paxi_security SET locked_until=now()-interval '1 minute' WHERE user_id=actor;
 PERFORM public.paxi_try_verify_transaction_pin(actor,'0000');
 IF NOT (SELECT failed_pin_attempts=1 AND locked_until IS NULL FROM public.paxi_security WHERE user_id=actor) THEN RAISE EXCEPTION 'Expired lock did not start a fresh attempt window'; END IF;
 BEGIN PERFORM public.paxi_set_transaction_pin('5678',null); RAISE EXCEPTION 'AAL1 PIN reset allowed'; EXCEPTION WHEN SQLSTATE '42501' THEN NULL; END;
 BEGIN PERFORM public.paxi_set_transaction_pin('5678','1234'); RAISE EXCEPTION 'AAL1 PIN change allowed'; EXCEPTION WHEN SQLSTATE '42501' THEN NULL; END;
 INSERT INTO auth.mfa_factors(id,user_id,friendly_name,factor_type,status,created_at,updated_at,secret)
 VALUES(gen_random_uuid(),actor,'Rollback-only factor','totp','verified',now(),now(),'synthetic-never-used');
 IF public.paxi_try_verify_transaction_pin(actor,'1234') THEN RAISE EXCEPTION 'Enrolled MFA bypassed at AAL1'; END IF;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated','aal','aal2','session_id',session_key)::text,true);
 UPDATE auth.sessions SET aal='aal2' WHERE id=session_key;
 result:=public.paxi_set_transaction_pin('5678',null);
 IF NOT (result->>'ok')::boolean OR NOT public.paxi_try_verify_transaction_pin(actor,'5678') THEN RAISE EXCEPTION 'AAL2 PIN recovery failed'; END IF;
 IF public.paxi_try_verify_transaction_pin(gen_random_uuid(),'5678') THEN RAISE EXCEPTION 'Other-user PIN allowed'; END IF;
 UPDATE public.profiles SET account_status='suspended' WHERE id=actor;
 IF public.paxi_try_verify_transaction_pin(actor,'5678') THEN RAISE EXCEPTION 'Suspended account PIN accepted'; END IF;
 BEGIN PERFORM public.paxi_set_transaction_pin('9012',null); RAISE EXCEPTION 'Suspended account reset allowed'; EXCEPTION WHEN SQLSTATE '42501' THEN NULL; END;
 UPDATE public.profiles SET account_status='active' WHERE id=actor;
 DELETE FROM auth.sessions WHERE id=session_key;
 IF public.paxi_try_verify_transaction_pin(actor,'5678') THEN RAISE EXCEPTION 'Revoked session accepted'; END IF;
 BEGIN PERFORM public.paxi_set_transaction_pin('9012',null); RAISE EXCEPTION 'Revoked-session reset allowed'; EXCEPTION WHEN SQLSTATE '42501' THEN NULL; END;
 IF has_function_privilege('authenticated','public.paxi_set_pin(text,text)','execute') OR has_function_privilege('authenticated','public.paxi_generate_recovery_codes()','execute') THEN RAISE EXCEPTION 'Legacy unsafe security function exposed'; END IF;
END $$;
ROLLBACK;
SELECT 'PASS: rollback-only PIN setup, five-attempt lockout, cooldown reset, MFA-gated changes/recovery, ownership, suspended accounts and revoked sessions' AS result;
