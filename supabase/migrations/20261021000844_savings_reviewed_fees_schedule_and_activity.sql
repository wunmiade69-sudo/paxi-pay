-- Preserve the old API for flexible deposits/withdrawals; early breaks must carry reviewed fees.
CREATE OR REPLACE FUNCTION public.paxi_savings_transfer(p_goal_id uuid,p_operation_type text,p_amount_minor bigint,p_operation_id uuid DEFAULT gen_random_uuid(),p_pin text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 IF p_operation_type IS NULL OR p_operation_type NOT IN ('deposit','withdrawal','break') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Invalid savings operation'; END IF;
 IF p_operation_type='break' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Update PAXI and review the early-break fee before continuing'; END IF;
 RETURN public.paxi_savings_transfer_internal(auth.uid(),p_goal_id,p_operation_type,p_amount_minor,p_operation_id,p_pin,true);
END; $$;
CREATE OR REPLACE FUNCTION public.paxi_savings_transfer_reviewed(p_goal_id uuid,p_operation_type text,p_amount_minor bigint,p_operation_id uuid,p_pin text,p_expected_fee_minor bigint)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE actor_id uuid:=auth.uid(); quote jsonb; existing_fee bigint;
BEGIN
 IF actor_id IS NULL THEN RAISE EXCEPTION USING ERRCODE='28000',MESSAGE='Authentication required'; END IF;
 IF p_operation_type IS NULL OR p_operation_type NOT IN ('deposit','withdrawal','break') OR p_operation_id IS NULL OR p_expected_fee_minor IS NULL OR p_expected_fee_minor<0 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Invalid savings request';
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('paxi-savings-operation:'||p_operation_id::text,0));
 SELECT fee_minor INTO existing_fee FROM public.paxi_savings_transactions WHERE operation_id=p_operation_id AND user_id=actor_id;
 IF FOUND THEN
  IF existing_fee IS DISTINCT FROM p_expected_fee_minor THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='This request reference was used with different savings fees'; END IF;
  RETURN public.paxi_savings_transfer_internal(actor_id,p_goal_id,p_operation_type,p_amount_minor,p_operation_id,p_pin,true);
 END IF;
 IF p_operation_type IS NULL OR p_operation_type NOT IN ('deposit','withdrawal','break') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Invalid savings operation'; END IF;
 IF p_operation_type='break' THEN
  -- Follow the transfer engine's wallet-before-goal order; fee configuration cannot change during execution.
  PERFORM 1 FROM public.paxi_wallets WHERE user_id=actor_id FOR UPDATE;
  PERFORM 1 FROM public.paxi_savings_goals WHERE id=p_goal_id AND user_id=actor_id FOR UPDATE;
  PERFORM 1 FROM public.paxi_savings_product_configs WHERE id=true FOR SHARE;
  quote:=public.paxi_savings_break_quote(p_goal_id);
  IF (quote->>'amount_minor')::bigint IS DISTINCT FROM p_amount_minor OR (quote->>'fee_minor')::bigint IS DISTINCT FROM p_expected_fee_minor THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Savings balance or early-break fee changed. Review the updated terms before continuing';
  END IF;
 ELSIF p_expected_fee_minor<>0 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='This savings movement has no fee';
 END IF;
 RETURN public.paxi_savings_transfer_internal(actor_id,p_goal_id,p_operation_type,p_amount_minor,p_operation_id,p_pin,true);
END; $$;
REVOKE ALL ON FUNCTION public.paxi_savings_transfer_reviewed(uuid,text,bigint,uuid,text,bigint) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.paxi_savings_transfer_reviewed(uuid,text,bigint,uuid,text,bigint) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.paxi_savings_recent_activity(p_limit integer DEFAULT 50)
RETURNS TABLE(id uuid,goal_id uuid,operation_type text,status text,amount_minor bigint,fee_minor bigint,net_amount_minor bigint,public_reference text,created_at timestamptz,completed_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT st.id,st.goal_id,st.operation_type,st.status,st.amount_minor,st.fee_minor,st.net_amount_minor,st.public_reference,st.created_at,st.completed_at
 FROM public.paxi_savings_transactions st WHERE st.user_id=auth.uid()
 ORDER BY st.created_at DESC,st.id DESC LIMIT greatest(1,least(coalesce(p_limit,50),100));
$$;
REVOKE ALL ON FUNCTION public.paxi_savings_recent_activity(integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.paxi_savings_recent_activity(integer) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.paxi_savings_create_auto_save(p_goal_id uuid, p_amount_minor bigint, p_frequency text, p_weekday smallint DEFAULT NULL::smallint, p_day_of_month smallint DEFAULT NULL::smallint, p_timezone text DEFAULT 'Africa/Lagos'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare actor_id uuid := auth.uid(); goal_row public.paxi_savings_goals%rowtype; config_id uuid := gen_random_uuid(); next_run timestamptz;
begin
  if actor_id is null then raise exception using errcode = '28000', message = 'Authentication required'; end if;
  if not exists(select 1 from public.profiles where id=actor_id and account_status='active') then raise exception using errcode='42501',message='Account is not active'; end if;
  if p_amount_minor is null or p_amount_minor <= 0 then raise exception using errcode = '22023', message = 'Enter a valid auto-save amount'; end if;
  select * into goal_row from public.paxi_savings_goals where id = p_goal_id and user_id = actor_id;
  if goal_row.id is null or goal_row.status = 'closed' then raise exception using errcode = 'P0002', message = 'Savings goal is not available'; end if;
  next_run := public.paxi_savings_next_run(p_frequency, p_weekday, p_day_of_month, p_timezone, now());
  insert into public.paxi_savings_auto_save (id, user_id, goal_id, amount_minor, frequency, weekday, day_of_month, timezone, next_run_at)
  values (config_id, actor_id, p_goal_id, p_amount_minor, p_frequency, p_weekday, p_day_of_month, p_timezone, next_run);
  insert into public.paxi_audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
  values (actor_id, 'auto_save_created', 'paxi_savings_auto_save', config_id, jsonb_build_object('goal_id', p_goal_id, 'amount_minor', p_amount_minor, 'frequency', p_frequency));
  return jsonb_build_object('ok', true, 'auto_save_id', config_id, 'next_run_at', next_run);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.paxi_savings_update_auto_save(p_auto_save_id uuid, p_amount_minor bigint, p_frequency text, p_weekday smallint DEFAULT NULL::smallint, p_day_of_month smallint DEFAULT NULL::smallint, p_timezone text DEFAULT 'Africa/Lagos'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare actor_id uuid := auth.uid(); config_row public.paxi_savings_auto_save%rowtype; next_run timestamptz;
begin
  if actor_id is null then raise exception using errcode = '28000', message = 'Authentication required'; end if;
  if not exists(select 1 from public.profiles where id=actor_id and account_status='active') then raise exception using errcode='42501',message='Account is not active'; end if;
  if p_amount_minor is null or p_amount_minor<=0 then raise exception using errcode='22023',message='Enter a valid auto-save amount'; end if;
  select * into config_row from public.paxi_savings_auto_save where id = p_auto_save_id and user_id = actor_id for update;
  if config_row.id is null or config_row.status = 'cancelled' then raise exception using errcode = 'P0002', message = 'Auto-Save is not available'; end if;
  next_run := public.paxi_savings_next_run(p_frequency, p_weekday, p_day_of_month, p_timezone, now());
  update public.paxi_savings_auto_save set amount_minor = p_amount_minor, frequency = p_frequency, weekday = p_weekday,
    day_of_month = p_day_of_month, timezone = p_timezone, next_run_at = next_run, updated_at = now() where id = p_auto_save_id;
  return jsonb_build_object('ok', true, 'auto_save_id', p_auto_save_id, 'next_run_at', next_run);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.paxi_savings_set_auto_save_status(p_auto_save_id uuid, p_status text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare actor_id uuid := auth.uid();
begin
  if actor_id is null then raise exception using errcode = '28000', message = 'Authentication required'; end if;
  if not exists(select 1 from public.profiles where id=actor_id and account_status='active') then raise exception using errcode='42501',message='Account is not active'; end if;
  if p_status is null or p_status not in ('active', 'paused', 'cancelled') then raise exception using errcode = '22023', message = 'Invalid auto-save status'; end if;
  if p_status='active' and not exists(select 1 from public.paxi_savings_auto_save a join public.paxi_savings_goals g on g.id=a.goal_id and g.user_id=a.user_id where a.id=p_auto_save_id and a.user_id=actor_id and a.status<>'cancelled' and g.status<>'closed') then raise exception using errcode='22023',message='This Auto-Save cannot be resumed'; end if;
  update public.paxi_savings_auto_save set status = p_status, next_run_at=case when p_status='active' and status<>'active' then public.paxi_savings_next_run(frequency,weekday,day_of_month,timezone,now()) else next_run_at end, updated_at = now()
  where id = p_auto_save_id and user_id = actor_id;
  if not found then raise exception using errcode = 'P0002', message = 'Auto-Save is not available'; end if;
  insert into public.paxi_audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
  values (actor_id, 'auto_save_status_changed', 'paxi_savings_auto_save', p_auto_save_id, jsonb_build_object('status', p_status));
  return jsonb_build_object('ok', true, 'auto_save_id', p_auto_save_id, 'status', p_status);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.paxi_savings_create_goal(p_name text, p_target_amount_minor bigint, p_target_date timestamp with time zone DEFAULT NULL::timestamp with time zone, p_goal_type text DEFAULT 'normal'::text, p_maturity_at timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  actor_id uuid := auth.uid();
  actor_status text;
  clean_name text := nullif(left(regexp_replace(trim(coalesce(p_name, '')), '[[:space:]]+', ' ', 'g'), 80), '');
  goal_id uuid := gen_random_uuid();
  ledger_id uuid := gen_random_uuid();
  goal_status text;
begin
  if actor_id is null then raise exception using errcode = '28000', message = 'Authentication required'; end if;
  if not exists(select 1 from public.profiles where id=actor_id and account_status='active') then raise exception using errcode='42501',message='Account is not active'; end if;
  select account_status into actor_status from public.profiles where id = actor_id;
  if coalesce(actor_status, 'active') <> 'active' then raise exception using errcode = '42501', message = 'Account is not active'; end if;
  if clean_name is null or p_target_amount_minor is null or p_target_amount_minor <= 0 then
    raise exception using errcode = '22023', message = 'Enter a valid savings goal';
  end if;
  if p_goal_type is null or p_goal_type not in ('normal', 'locked') then raise exception using errcode = '22023', message = 'Invalid savings type'; end if;
  if p_goal_type = 'normal' and p_maturity_at is not null then raise exception using errcode = '22023', message = 'Normal savings cannot be locked'; end if;
  if p_goal_type = 'locked' and (p_maturity_at is null or p_maturity_at <= now()) then raise exception using errcode = '22023', message = 'Locked savings needs a future maturity date'; end if;
  if p_target_date is not null and p_target_date<=now() then raise exception using errcode='22023',message='Choose a future target date'; end if;
  goal_status := case when p_goal_type = 'locked' then 'locked' else 'active' end;

  insert into public.paxi_ledger_accounts (id, wallet_id, account_code, account_type)
  values (ledger_id, null, 'SAVINGS:' || goal_id::text, 'savings');
  insert into public.paxi_savings_goals (
    id, user_id, name, goal_type, target_amount_minor, target_date,
    lock_start_at, maturity_at, status, ledger_account_id
  ) values (
    goal_id, actor_id, clean_name, p_goal_type, p_target_amount_minor, p_target_date,
    case when p_goal_type = 'locked' then now() else null end,
    p_maturity_at, goal_status, ledger_id
  );
  insert into public.paxi_audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
  values (actor_id, 'savings_goal_created', 'paxi_savings_goal', goal_id,
          jsonb_build_object('goal_type', p_goal_type, 'target_amount_minor', p_target_amount_minor));
  return jsonb_build_object('ok', true, 'goal_id', goal_id, 'status', goal_status);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.paxi_savings_configure_spend_save(p_goal_id uuid, p_percentage numeric, p_minimum_spend_minor bigint DEFAULT 0, p_maximum_save_per_transaction_minor bigint DEFAULT 100000, p_daily_save_limit_minor bigint DEFAULT 100000, p_monthly_save_limit_minor bigint DEFAULT 1000000)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare actor_id uuid := auth.uid(); goal_row public.paxi_savings_goals%rowtype; rule_id uuid;
begin
  if actor_id is null then raise exception using errcode = '28000', message = 'Authentication required'; end if;
  if not exists(select 1 from public.profiles where id=actor_id and account_status='active') then raise exception using errcode='42501',message='Account is not active'; end if;
  select * into goal_row from public.paxi_savings_goals where id = p_goal_id and user_id = actor_id and status <> 'closed';
  if goal_row.id is null then raise exception using errcode = 'P0002', message = 'Savings goal is not available'; end if;
  if p_maximum_save_per_transaction_minor is null or p_daily_save_limit_minor is null or p_monthly_save_limit_minor is null or p_minimum_spend_minor is null or p_minimum_spend_minor<0 or p_percentage is null or p_percentage <= 0 or p_percentage > 100 or p_maximum_save_per_transaction_minor <= 0 or p_daily_save_limit_minor <= 0 or p_monthly_save_limit_minor <= 0 then
    raise exception using errcode = '22023', message = 'Invalid Spend & Save limits';
  end if;
  insert into public.paxi_spend_save_rules (user_id, goal_id, percentage, minimum_spend_minor, maximum_save_per_transaction_minor, daily_save_limit_minor, monthly_save_limit_minor)
  values (actor_id, p_goal_id, p_percentage, greatest(0, p_minimum_spend_minor), p_maximum_save_per_transaction_minor, p_daily_save_limit_minor, p_monthly_save_limit_minor)
  on conflict (user_id) do update set goal_id = excluded.goal_id, percentage = excluded.percentage,
    minimum_spend_minor = excluded.minimum_spend_minor, maximum_save_per_transaction_minor = excluded.maximum_save_per_transaction_minor,
    daily_save_limit_minor = excluded.daily_save_limit_minor, monthly_save_limit_minor = excluded.monthly_save_limit_minor,
    status = 'active', updated_at = now()
  returning id into rule_id;
  return jsonb_build_object('ok', true, 'rule_id', rule_id, 'status', 'active');
end;
$function$
;

CREATE OR REPLACE FUNCTION public.paxi_savings_process_due_automation(p_limit integer DEFAULT 50)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  config_row public.paxi_savings_auto_save%rowtype;
  run_id uuid;
  op_id uuid;
  outcome jsonb;
  processed integer := 0;
  completed_count integer := 0;
  skipped_count integer := 0;
  failed_count integer := 0;
  scheduled_at timestamptz;
  next_run timestamptz;
  reason_text text;
begin
  if auth.role() <> 'service_role' then raise exception using errcode = '42501', message = 'Service authorization required'; end if;
  for config_row in
    select * from public.paxi_savings_auto_save
    where status = 'active' and next_run_at <= now()
    order by next_run_at
    limit greatest(1, least(coalesce(p_limit, 50), 200))
    for update skip locked
  loop
    processed := processed + 1;
    scheduled_at := config_row.next_run_at;
    next_run := public.paxi_savings_next_run(config_row.frequency, config_row.weekday, config_row.day_of_month, config_row.timezone, greatest(scheduled_at,now()));
    update public.paxi_savings_auto_save set last_run_at = now(), next_run_at = next_run, updated_at = now() where id = config_row.id;
    insert into public.paxi_savings_automation_runs (auto_save_id, user_id, goal_id, scheduled_for, operation_id, status, reason)
    values (config_row.id, config_row.user_id, config_row.goal_id, scheduled_at, gen_random_uuid(), 'failed', null)
    on conflict (auto_save_id, scheduled_for) do nothing
    returning id, operation_id into run_id, op_id;
    if run_id is null then continue; end if;
    begin
      outcome := public.paxi_savings_transfer_internal(config_row.user_id, config_row.goal_id, 'auto_save', config_row.amount_minor, op_id, null, false);
      if coalesce((outcome->>'ok')::boolean, false) then
        update public.paxi_savings_automation_runs set status = 'completed', savings_transaction_id = (outcome->>'savings_transaction_id')::uuid where id = run_id;
        update public.paxi_savings_auto_save set last_result = 'completed' where id = config_row.id;
        completed_count := completed_count + 1;
      else
        reason_text := coalesce(outcome->>'status', 'auto_save_not_completed');
        update public.paxi_savings_automation_runs set status = 'skipped', reason = reason_text where id = run_id;
        update public.paxi_savings_auto_save set last_result = 'skipped' where id = config_row.id;
        skipped_count := skipped_count + 1;
      end if;
    exception when others then
      reason_text := case when position('Insufficient available balance' in sqlerrm) > 0 then 'insufficient_wallet_balance' else 'auto_save_unavailable' end;
      update public.paxi_savings_automation_runs set status = 'skipped', reason = reason_text where id = run_id;
      update public.paxi_savings_auto_save set last_result = 'skipped' where id = config_row.id;
      insert into public.paxi_savings_notifications (user_id, notification_type, goal_id, title, body, dedupe_key, metadata)
      values (config_row.user_id, 'auto_save_skipped', config_row.goal_id, 'Auto-Save skipped', 'Auto-Save was not completed. No money was deducted.', 'auto-save-skip:' || run_id::text, jsonb_build_object('reason', reason_text));
      skipped_count := skipped_count + 1;
    end;
  end loop;
  return jsonb_build_object('ok', true, 'processed', processed, 'completed', completed_count, 'skipped', skipped_count, 'failed', failed_count);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.paxi_savings_break_quote(p_goal_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  actor_id uuid := auth.uid();
  goal_row public.paxi_savings_goals%rowtype;
  break_enabled_value boolean;
  fee_bps_value integer;
  fee_minor_value bigint;
begin
  if actor_id is null then raise exception using errcode = '28000', message = 'Authentication required'; end if;
  perform public.paxi_savings_refresh_maturity_for_user(actor_id);
  select * into goal_row from public.paxi_savings_goals where id = p_goal_id and user_id = actor_id;
  if goal_row.id is null then raise exception using errcode = 'P0002', message = 'Savings goal is not available'; end if;
  select break_enabled, break_fee_bps into break_enabled_value, fee_bps_value from public.paxi_savings_product_configs where id = true;
  if goal_row.goal_type <> 'locked' or goal_row.status <> 'locked' then raise exception using errcode = 'P0001', message = 'This locked savings goal is not available for breaking'; end if;
  if not coalesce(break_enabled_value, false) then raise exception using errcode = 'P0001', message = 'Early savings break is unavailable'; end if;
  fee_minor_value := floor((goal_row.balance_minor::numeric * coalesce(fee_bps_value, 0))::numeric / 10000)::bigint;
  return jsonb_build_object('ok', true, 'amount_minor', goal_row.balance_minor, 'fee_minor', fee_minor_value,
    'net_amount_minor', goal_row.balance_minor - fee_minor_value, 'fee_bps', coalesce(fee_bps_value, 0), 'status', goal_row.status);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.paxi_savings_transfer_internal(p_actor_id uuid, p_goal_id uuid, p_operation_type text, p_amount_minor bigint, p_operation_id uuid, p_pin text DEFAULT NULL::text, p_require_pin boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  actor_status text;
  goal_row public.paxi_savings_goals%rowtype;
  wallet_row public.paxi_wallets%rowtype;
  wallet_account_id uuid;
  fee_account_id uuid;
  tx_id uuid := gen_random_uuid();
  savings_tx_id uuid := gen_random_uuid();
  reference text := 'PAX-SAV-' || to_char(current_date, 'YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
  fee_bps integer := 0;
  fee_minor bigint := 0;
  net_minor bigint;
  existing_row public.paxi_savings_transactions%rowtype;
  break_enabled boolean;
begin
  if p_actor_id is null then raise exception using errcode = '28000', message = 'Authentication required'; end if;
  if p_operation_type not in ('deposit', 'withdrawal', 'break', 'auto_save', 'spend_save') then raise exception using errcode = '22023', message = 'Invalid savings operation'; end if;
  if p_amount_minor is null or p_amount_minor <= 0 or p_operation_id is null then raise exception using errcode = '22023', message = 'Invalid savings request'; end if;
  perform pg_advisory_xact_lock(hashtextextended('paxi-savings-operation:' || p_operation_id::text, 0));
  select * into existing_row from public.paxi_savings_transactions where operation_id = p_operation_id for update;
  if existing_row.id is not null then
    if existing_row.user_id is distinct from p_actor_id or existing_row.goal_id is distinct from p_goal_id
       or existing_row.operation_type is distinct from p_operation_type or existing_row.amount_minor is distinct from p_amount_minor then
      raise exception using errcode='22023', message='This request reference was already used for different savings details';
    end if;
    return jsonb_build_object('ok', existing_row.status = 'completed', 'savings_transaction_id', existing_row.id,
      'financial_transaction_id', existing_row.financial_transaction_id, 'goal_id', existing_row.goal_id,
      'reference', existing_row.public_reference, 'status', existing_row.status,
      'amount_minor', existing_row.amount_minor, 'fee_minor', existing_row.fee_minor,
      'net_amount_minor', existing_row.net_amount_minor);
  end if;

  select account_status into actor_status from public.profiles where id = p_actor_id;
  if coalesce(actor_status, 'active') <> 'active' then raise exception using errcode = '42501', message = 'Account is not active'; end if;
  if p_require_pin and not public.paxi_try_verify_transaction_pin(p_actor_id, p_pin) then
    return jsonb_build_object('ok',false,'status','authorization_failed','error_code','invalid_pin','message','Your transaction PIN was not accepted. Check it and try again, or wait if it is locked.');
  end if;

  -- All savings operations lock the wallet before the goal, serializing wallet
  -- competition and preventing wallet↔goal deadlocks.
  select * into wallet_row from public.paxi_wallets where user_id = p_actor_id for update;
  select * into goal_row from public.paxi_savings_goals where id = p_goal_id and user_id = p_actor_id for update;
  if wallet_row.id is null or wallet_row.status <> 'active' then raise exception using errcode = 'P0001', message = 'Wallet is not available'; end if;
  if goal_row.id is null then raise exception using errcode = 'P0002', message = 'Savings goal is not available'; end if;
  if goal_row.status = 'closed' then raise exception using errcode = 'P0001', message = 'Savings goal is closed'; end if;
  if goal_row.status = 'locked' and goal_row.maturity_at <= now() then
    update public.paxi_savings_goals set status = 'matured', updated_at = now() where id = goal_row.id;
    goal_row.status := 'matured';
    insert into public.paxi_savings_notifications (user_id, notification_type, goal_id, title, body, dedupe_key)
    values (p_actor_id, 'savings_maturity', goal_row.id, 'Savings matured', goal_row.name || ' is now available after maturity.', 'savings-maturity:' || goal_row.id::text)
    on conflict (dedupe_key) do nothing;
  end if;

  if p_operation_type = 'deposit' or p_operation_type = 'auto_save' or p_operation_type = 'spend_save' then
    if wallet_row.available_balance_minor < p_amount_minor then raise exception using errcode = 'P0001', message = 'Insufficient available balance'; end if;
    net_minor := p_amount_minor;
  else
    if goal_row.goal_type = 'locked' and goal_row.status = 'locked' then
      if p_operation_type <> 'break' then raise exception using errcode = 'P0001', message = 'Locked savings has not matured'; end if;
      select cfg.break_enabled, cfg.break_fee_bps into break_enabled, fee_bps from public.paxi_savings_product_configs cfg where cfg.id = true;
      if not coalesce(break_enabled, false) then raise exception using errcode = 'P0001', message = 'Early savings break is unavailable'; end if;
      fee_minor := floor((p_amount_minor::numeric * fee_bps)::numeric / 10000)::bigint;
    elsif p_operation_type = 'break' then
      raise exception using errcode = 'P0001', message = 'Break is only available for locked savings';
    end if;
    if goal_row.balance_minor < p_amount_minor then raise exception using errcode = 'P0001', message = 'Insufficient savings balance'; end if;
    net_minor := p_amount_minor - fee_minor;
  end if;
  if net_minor < 0 then raise exception using errcode = 'P0001', message = 'Invalid savings net amount'; end if;

  select id into wallet_account_id from public.paxi_ledger_accounts where wallet_id = wallet_row.id and account_type = 'wallet';
  if wallet_account_id is null then raise exception using errcode = 'P0001', message = 'Wallet ledger is not available'; end if;
  if fee_minor > 0 then
    select id into fee_account_id from public.paxi_ledger_accounts where account_code = 'FEES:NGN';
    if fee_account_id is null then raise exception using errcode = 'P0001', message = 'Fee ledger is not available'; end if;
  end if;

  insert into public.paxi_transactions (
    id, actor_user_id, sender_user_id, recipient_user_id, transaction_type, status,
    amount_minor, fee_minor, public_reference, idempotency_key, description, metadata
  ) values (
    tx_id, p_actor_id, p_actor_id, p_actor_id, 'savings', 'processing', p_amount_minor,
    fee_minor, reference, p_operation_id, initcap(replace(p_operation_type, '_', ' ')),
    jsonb_build_object('savings_goal_id', p_goal_id, 'operation_type', p_operation_type)
  );

  if p_operation_type in ('deposit', 'auto_save', 'spend_save') then
    update public.paxi_wallets set available_balance_minor = available_balance_minor - p_amount_minor, updated_at = now() where id = wallet_row.id;
    update public.paxi_savings_goals set balance_minor = balance_minor + p_amount_minor, updated_at = now() where id = goal_row.id;
    insert into public.paxi_ledger_entries (transaction_id, ledger_account_id, amount_minor)
    values (tx_id, wallet_account_id, -p_amount_minor), (tx_id, goal_row.ledger_account_id, p_amount_minor);
  else
    update public.paxi_savings_goals set balance_minor = balance_minor - p_amount_minor, updated_at = now() where id = goal_row.id;
    update public.paxi_wallets set available_balance_minor = available_balance_minor + net_minor, updated_at = now() where id = wallet_row.id;
    insert into public.paxi_ledger_entries (transaction_id, ledger_account_id, amount_minor)
    values (tx_id, goal_row.ledger_account_id, -p_amount_minor), (tx_id, wallet_account_id, net_minor);
    if fee_minor > 0 then
      insert into public.paxi_ledger_entries (transaction_id, ledger_account_id, amount_minor)
      values (tx_id, fee_account_id, fee_minor);
    end if;
  end if;

  insert into public.paxi_savings_transactions (
    id, user_id, goal_id, financial_transaction_id, operation_type, status,
    amount_minor, fee_minor, net_amount_minor, public_reference, operation_id, metadata, completed_at
  ) values (
    savings_tx_id, p_actor_id, p_goal_id, tx_id,
    p_operation_type, 'completed', p_amount_minor, fee_minor, net_minor, reference, p_operation_id,
    jsonb_build_object('break_fee_bps', fee_bps), now()
  ) on conflict (operation_id) do nothing;
  if not exists (select 1 from public.paxi_savings_transactions where id = savings_tx_id) then
    select * into existing_row from public.paxi_savings_transactions where operation_id = p_operation_id;
    return jsonb_build_object('ok', existing_row.status = 'completed', 'savings_transaction_id', existing_row.id,
      'financial_transaction_id', existing_row.financial_transaction_id, 'goal_id', existing_row.goal_id,
      'reference', existing_row.public_reference, 'status', existing_row.status,
      'amount_minor', existing_row.amount_minor, 'fee_minor', existing_row.fee_minor,
      'net_amount_minor', existing_row.net_amount_minor);
  end if;

  update public.paxi_transactions set status = 'completed', completed_at = now(), updated_at = now() where id = tx_id;
  insert into public.paxi_audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
  values (p_actor_id, 'savings_' || p_operation_type || '_completed', 'paxi_savings_transaction', savings_tx_id,
          jsonb_build_object('goal_id', p_goal_id, 'amount_minor', p_amount_minor, 'fee_minor', fee_minor, 'net_amount_minor', net_minor, 'operation_id', p_operation_id));
  insert into public.paxi_savings_notifications (
    user_id, notification_type, goal_id, savings_transaction_id, title, body, dedupe_key, metadata
  ) values (
    p_actor_id,
    case when p_operation_type = 'deposit' then 'savings_deposit_successful'
         when p_operation_type = 'break' then 'savings_break_successful'
         when p_operation_type in ('auto_save') then 'auto_save_successful'
         when p_operation_type = 'spend_save' then 'spend_save_successful'
         else 'savings_withdrawal_successful' end,
    p_goal_id, savings_tx_id,
    case when p_operation_type = 'deposit' then 'Savings added'
         when p_operation_type = 'break' then 'Savings broken early'
         when p_operation_type = 'auto_save' then 'Auto-Save completed'
         when p_operation_type = 'spend_save' then 'Spend & Save completed'
         else 'Savings withdrawn' end,
    goal_row.name || ' · ₦' || to_char(net_minor / 100.0, 'FM999G999G990D00'),
    'savings-notification:' || savings_tx_id::text,
    jsonb_build_object('amount_minor', p_amount_minor, 'fee_minor', fee_minor, 'net_amount_minor', net_minor)
  ) on conflict (dedupe_key) do nothing;
  return jsonb_build_object('ok', true, 'savings_transaction_id', savings_tx_id, 'financial_transaction_id', tx_id,
    'goal_id', p_goal_id, 'reference', reference, 'status', 'completed', 'amount_minor', p_amount_minor,
    'fee_minor', fee_minor, 'net_amount_minor', net_minor, 'goal_balance_minor',
    (select balance_minor from public.paxi_savings_goals where id = p_goal_id));
end;
$function$
;
