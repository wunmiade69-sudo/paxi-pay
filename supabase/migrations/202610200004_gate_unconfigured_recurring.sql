-- No active recurring-payment scheduler exists. Do not accept new mandates until
-- a reviewed worker, run idempotency, fees, limits and consent rollout are deployed.
CREATE OR REPLACE FUNCTION public.paxi_recurring_create(p_schedule_type text,p_destination jsonb,p_amount_minor bigint,p_frequency text,p_first_run timestamptz,p_pin text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public,pg_temp AS $function$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION USING ERRCODE='28000',MESSAGE='Authentication required'; END IF;
 RETURN jsonb_build_object('ok',false,'error_code','scheduler_unavailable','message','Scheduled payments are currently unavailable. Send a transfer from the Pay screen instead.');
END;
$function$;
