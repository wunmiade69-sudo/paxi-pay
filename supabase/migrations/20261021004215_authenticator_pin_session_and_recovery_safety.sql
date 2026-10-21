CREATE OR REPLACE FUNCTION public.paxi_customer_security_session_valid(p_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT coalesce(p_user_id IS NOT NULL AND p_user_id=auth.uid() AND coalesce(auth.jwt()->>'is_anonymous','false')<>'true'
 AND EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=p_user_id AND p.account_status='active')
 AND EXISTS(SELECT 1 FROM auth.sessions s WHERE s.user_id=p_user_id AND s.id::text=auth.jwt()->>'session_id' AND (s.not_after IS NULL OR s.not_after>now()))
 AND (NOT EXISTS(SELECT 1 FROM auth.mfa_factors f WHERE f.user_id=p_user_id AND f.status='verified') OR auth.jwt()->>'aal'='aal2'),false);
$$;
REVOKE ALL ON FUNCTION public.paxi_customer_security_session_valid(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.paxi_customer_security_session_valid(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.paxi_try_verify_transaction_pin(p_user_id uuid, p_pin text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  security_row public.paxi_security%rowtype;
  next_failures integer;
begin
  if p_user_id is null or p_user_id <> auth.uid() or p_pin is null or p_pin !~ '^[0-9]{4}$' then
    return false;
  end if;
  if not public.paxi_customer_security_session_valid(p_user_id) then return false; end if;
  select * into security_row from public.paxi_security where user_id = p_user_id for update;
  if security_row.user_id is null or security_row.pin_hash is null then
    return false;
  end if;
  if security_row.locked_until is not null and security_row.locked_until > now() then
    return false;
  end if;
  if extensions.crypt(p_pin, security_row.pin_hash) <> security_row.pin_hash then
    next_failures := case when security_row.locked_until is not null and security_row.locked_until <= now() then 1 else security_row.failed_pin_attempts + 1 end;
    update public.paxi_security
    set failed_pin_attempts = next_failures,
        locked_until = case when next_failures >= 5 then now() + interval '15 minutes' else null end,
        updated_at = now()
    where user_id = p_user_id;
    insert into public.paxi_audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
    values (p_user_id, case when next_failures >= 5 then 'pin_locked' else 'pin_failed' end, 'security', p_user_id,
            jsonb_build_object('failed_attempts', next_failures));
    return false;
  end if;
  update public.paxi_security
  set failed_pin_attempts = 0, locked_until = null, updated_at = now()
  where user_id = p_user_id;
  return true;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.paxi_set_transaction_pin(p_new_pin text, p_current_pin text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE actor uuid:=auth.uid(); existing_hash text;
BEGIN
 IF actor IS NULL THEN RAISE EXCEPTION USING ERRCODE='28000',MESSAGE='Authentication required'; END IF;
 IF NOT public.paxi_customer_security_session_valid(actor) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Sign in with an active account and complete any authenticator challenge before changing your PIN'; END IF;
 IF p_new_pin IS NULL OR p_new_pin !~ '^[0-9]{4}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PIN must be exactly 4 digits'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('paxi-pin-change:'||actor::text,0));
 SELECT pin_hash INTO existing_hash FROM public.paxi_security WHERE user_id=actor FOR UPDATE;
 IF existing_hash IS NOT NULL AND coalesce(auth.jwt()->>'aal','aal1')<>'aal2' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='A verified authenticator challenge is required to change or recover your PIN'; END IF;
 IF existing_hash IS NOT NULL AND p_current_pin IS NOT NULL THEN
  IF NOT public.paxi_try_verify_transaction_pin(actor,p_current_pin) THEN
   RETURN jsonb_build_object('ok',false,'error_code','invalid_pin','message','Your current transaction PIN was not accepted. Check it and try again, or wait if it is locked.');
  END IF;
 END IF;
 PERFORM public.paxi_set_pin(p_new_pin,p_current_pin);
 RETURN jsonb_build_object('ok',true);
END;
$function$
;
-- The custom database codes cannot upgrade an Auth session to AAL2; stop issuing unusable codes.
REVOKE EXECUTE ON FUNCTION public.paxi_generate_recovery_codes() FROM PUBLIC,anon,authenticated;
-- The throwing legacy verifier rolls back failed-attempt counters. All clients use the boolean verifier.
REVOKE EXECUTE ON FUNCTION public.paxi_verify_transaction_pin(uuid,text) FROM PUBLIC,anon,authenticated;
