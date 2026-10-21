CREATE OR REPLACE FUNCTION public.paxi_admin_authorize(p_admin_user_id uuid, p_operation text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  assigned_role text;
  operation_name text := lower(trim(coalesce(p_operation, '')));
  normalized_operation text;
begin
  if auth.role() <> 'service_role' or p_admin_user_id is null or operation_name = '' then
    return false;
  end if;

  normalized_operation := case
    when operation_name in ('ops_queue_snapshot','ops_list_cases','ops_transition_case','ops_add_case_note','ops_mark_evidence','ops_reply_customer','ops_assign_case','ops_assign_case_to_user') then 'manage_cases'
    when operation_name in ('risk_list_cases','risk_transition_case') then 'manage_risk'
    when operation_name in ('reconciliation_snapshot','reconciliation_list') then 'manage_reconciliation'
    when operation_name in ('admin_team_list','admin_team_set_role') then 'manage_staff'
    when operation_name in ('reward_settings_get','reward_settings_update','reward_coupon_issue','coupon_list','coupon_redemptions','coupon_create','coupon_update') then 'manage_rewards'
    else operation_name
  end;

  select ar.role into assigned_role
  from public.paxi_admin_roles ar
  where ar.user_id = p_admin_user_id and ar.enabled
  order by case ar.role
    when 'SUPER_ADMIN' then 0 when 'ADMIN' then 1 when 'FINANCE' then 2 when 'FINANCE_ADMIN' then 3
    when 'COMPLIANCE' then 4 when 'OPERATIONS' then 5 when 'KYC_REVIEWER' then 6
    when 'TECHNICAL_ADMIN' then 7 when 'CUSTOMER_CARE' then 8 when 'SUPPORT' then 9
    when 'ANALYST' then 10 else 99 end
  limit 1;

  return case assigned_role
    when 'SUPER_ADMIN' then true
    when 'ADMIN' then normalized_operation in ('view_admin_context','freeze_account','review_kyc','manage_cases','manage_risk','manage_reconciliation','view_financial','view_audit','reconcile_wallet','manage_rewards')
    when 'OPERATIONS' then normalized_operation in ('view_admin_context','freeze_account','manage_cases','manage_risk','manage_reconciliation','view_financial','view_audit','reconcile_wallet')
    when 'FINANCE' then normalized_operation in ('view_admin_context','manual_adjustment','create_hold','release_hold','capture_hold','reverse_transaction','reconcile_wallet','manage_reconciliation','view_financial','view_audit')
    when 'FINANCE_ADMIN' then normalized_operation in ('view_admin_context','manual_adjustment','create_hold','release_hold','capture_hold','reverse_transaction','reconcile_wallet','manage_reconciliation','manage_risk','view_financial','view_audit','manage_cases','review_kyc','manage_rewards')
    when 'COMPLIANCE' then normalized_operation in ('view_admin_context','freeze_account','review_kyc','manage_risk','manage_reconciliation','view_financial','view_audit','reconcile_wallet')
    when 'KYC_REVIEWER' then normalized_operation in ('view_admin_context','review_kyc')
    when 'CUSTOMER_CARE' then normalized_operation in ('view_admin_context','manage_cases')
    when 'SUPPORT' then normalized_operation in ('view_admin_context','manage_cases')
    when 'ANALYST' then normalized_operation in ('view_admin_context','view_financial','view_audit')
    when 'TECHNICAL_ADMIN' then normalized_operation in ('view_admin_context','view_audit','manage_reconciliation')
    else false
  end;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.paxi_admin_set_team_role(p_admin_user_id uuid, p_target_user_id uuid, p_role text, p_enabled boolean, p_correlation_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare clean_role text:=upper(trim(coalesce(p_role,''))); existing_role text;
begin
 if auth.role()<>'service_role' or p_admin_user_id is null or p_target_user_id is null or p_correlation_id is null
    or not public.paxi_admin_authorize(p_admin_user_id,'manage_staff') then
   raise exception using errcode='42501',message='Administrative authorization required';
 end if;
 perform pg_advisory_xact_lock(hashtextextended('paxi-admin-team-changes',0));
 if not public.paxi_admin_authorize(p_admin_user_id,'manage_staff') then raise exception using errcode='42501',message='Administrative authorization required'; end if;
 if p_enabled is null then raise exception using errcode='22023',message='Role enabled status is required'; end if;
 if clean_role not in('SUPER_ADMIN','ADMIN','FINANCE_ADMIN','SUPPORT','COMPLIANCE','OPERATIONS','FINANCE','CUSTOMER_CARE','KYC_REVIEWER','ANALYST','TECHNICAL_ADMIN') then
   raise exception using errcode='22023',message='Invalid admin role';
 end if;
 -- Serialize all team changes, including demotions that disable another role.
 if exists(select 1 from public.paxi_admin_roles where user_id=p_target_user_id and role='SUPER_ADMIN' and enabled)
    and ((p_enabled and clean_role<>'SUPER_ADMIN') or (not p_enabled and clean_role='SUPER_ADMIN'))
    and not exists(select 1 from public.paxi_admin_roles where role='SUPER_ADMIN' and enabled and user_id<>p_target_user_id) then
   raise exception using errcode='22023',message='At least one enabled Super Admin is required';
 end if;
 if p_enabled then
   update public.paxi_admin_roles set enabled=false,updated_at=now() where user_id=p_target_user_id and role<>clean_role and enabled;
 end if;
 select role into existing_role from public.paxi_admin_roles where user_id=p_target_user_id and role=clean_role limit 1;
 if existing_role is null then
   insert into public.paxi_admin_roles(user_id,role,enabled,created_by,updated_at) values(p_target_user_id,clean_role,p_enabled,p_admin_user_id,now());
 else
   update public.paxi_admin_roles set enabled=p_enabled,updated_at=now() where user_id=p_target_user_id and role=clean_role;
 end if;
 insert into public.paxi_audit_logs(actor_user_id,action,entity_type,entity_id,metadata)
 values(p_admin_user_id,'admin_team_role_changed','paxi_admin_roles',p_target_user_id,jsonb_build_object('target_user_id',p_target_user_id,'role',clean_role,'enabled',p_enabled,'correlation_id',p_correlation_id));
 return jsonb_build_object('ok',true,'user_id',p_target_user_id,'role',clean_role,'enabled',p_enabled);
end; $function$
;

CREATE OR REPLACE FUNCTION public.paxi_admin_context(p_admin_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare r text; e boolean; capabilities jsonb;
begin
  if auth.role()<>'service_role' or p_admin_user_id is null or not public.paxi_admin_authorize(p_admin_user_id,'view_admin_context') then
    raise exception using errcode='42501',message='Administrative authorization required';
  end if;
  select role,enabled into r,e
  from public.paxi_admin_roles
  where user_id=p_admin_user_id and enabled
  order by case role when 'SUPER_ADMIN' then 0 when 'ADMIN' then 1 when 'FINANCE' then 2 when 'FINANCE_ADMIN' then 3 when 'COMPLIANCE' then 4 when 'OPERATIONS' then 5 when 'KYC_REVIEWER' then 6 when 'TECHNICAL_ADMIN' then 7 when 'CUSTOMER_CARE' then 8 when 'SUPPORT' then 9 when 'ANALYST' then 10 else 99 end
  limit 1;
  select coalesce(jsonb_agg(op order by op),'[]'::jsonb) into capabilities
  from unnest(array['view_admin_context','manage_staff','manage_cases','review_kyc','manage_risk','manage_reconciliation','view_financial','view_audit','manage_rewards','freeze_account','manual_adjustment','create_hold','release_hold','capture_hold','reverse_transaction','reconcile_wallet']) op
  where public.paxi_admin_authorize(p_admin_user_id,op);
  return jsonb_build_object('user_id',p_admin_user_id,'role',r,'enabled',coalesce(e,false),'permissions',capabilities);

end; $function$
;

CREATE OR REPLACE FUNCTION public.paxi_admin_list_cases(p_admin_user_id uuid, p_case_type text DEFAULT 'all'::text, p_status text DEFAULT 'all'::text, p_limit integer DEFAULT 50)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare payload jsonb;
begin
 if auth.role()<>'service_role' or not public.paxi_admin_authorize(p_admin_user_id,'manage_cases') then
  raise exception using errcode='42501',message='Administrative authorization required';
 end if;
 select jsonb_build_object(
  'disputes',case when p_case_type in('all','dispute') then coalesce((
   select jsonb_agg(to_jsonb(q) order by q.created_at desc) from (
    select d.*,case
     when t.transaction_type='bank_transfer' then coalesce(bta.provider,'flutterwave')
     when t.transaction_type in('airtime','data','electricity','cable') then 'rizpay'
     when t.transaction_type='deposit' then coalesce(t.metadata->>'provider','paystack')
     when t.transaction_type in('p2p_transfer','savings','reversal','adjustment','fee') then 'internal'
     else 'unknown' end as provider
    from public.paxi_transaction_disputes d
    left join public.paxi_transactions t on t.id=d.transaction_id
    left join public.paxi_bank_transfer_attempts bta on bta.id=d.transaction_id and t.transaction_type='bank_transfer'
    where(p_status='all' or d.status=p_status)
    order by d.created_at desc
    limit greatest(1,least(coalesce(p_limit,50),100))
   ) q),'[]'::jsonb) else '[]'::jsonb end,
  'support',case when p_case_type in('all','support') then coalesce((select jsonb_agg(to_jsonb(q) order by q.created_at desc) from (select * from public.paxi_support_cases s where(p_status='all' or s.status=p_status) order by s.created_at desc limit greatest(1,least(coalesce(p_limit,50),100))) q),'[]'::jsonb) else '[]'::jsonb end,
  'kyc',case when public.paxi_admin_authorize(p_admin_user_id,'review_kyc') then coalesce((
   select jsonb_agg(to_jsonb(q) order by q.created_at desc,q.id desc) from (
    select id,user_id,legal_name,id_type,id_number_last4,status,kyc_verification_method,created_at,updated_at
    from public.kyc_submissions where status in('pending','face_submitted')
    order by created_at desc,id desc limit greatest(1,least(coalesce(p_limit,50),100))
   ) q),'[]'::jsonb) else '[]'::jsonb end

 ) into payload;
 return payload;
end; $function$
;

CREATE OR REPLACE FUNCTION public.paxi_admin_validate_session(p_admin_user_id uuid,p_session_id uuid)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path TO public,pg_temp AS $function$
 select coalesce(auth.role()='service_role' and p_admin_user_id is not null and p_session_id is not null
  and exists(select 1 from auth.sessions s where s.id=p_session_id and s.user_id=p_admin_user_id and (s.not_after is null or s.not_after>now()))
  and exists(select 1 from public.profiles p where p.id=p_admin_user_id and p.account_status='active'),false);
$function$;
REVOKE ALL ON FUNCTION public.paxi_admin_validate_session(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.paxi_admin_validate_session(uuid,uuid) TO service_role;


CREATE OR REPLACE FUNCTION public.paxi_admin_transaction_queue(p_admin_user_id uuid,p_status text DEFAULT 'all',p_type text DEFAULT 'all',p_limit integer DEFAULT 50)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public,pg_temp AS $function$
DECLARE result jsonb;
BEGIN
 IF auth.role()<>'service_role' OR NOT public.paxi_admin_authorize(p_admin_user_id,'view_financial') THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Financial authorization required';
 END IF;
 WITH records AS (
  SELECT t.id,t.actor_user_id,t.sender_user_id,t.recipient_user_id,t.transaction_type,t.status,t.amount_minor,t.fee_minor,t.total_minor,t.currency,t.public_reference,t.provider_reference,t.note,t.description,t.failure_reason,t.created_at,t.completed_at,t.updated_at,
   CASE WHEN t.transaction_type='p2p_transfer' AND t.status='completed' THEN true ELSE false END AS ledger_reversal_supported
  FROM public.paxi_transactions t
  UNION ALL
  SELECT b.id,b.user_id,b.user_id,null::uuid,'bank_transfer',b.status,b.amount_minor,b.fee_minor,b.total_minor,b.currency,b.paxi_reference,b.provider_reference,null::text,'Bank transfer to '||coalesce(b.recipient_account_name,'recipient'),b.failure_reason,b.created_at,b.completed_at,b.updated_at,false
  FROM public.paxi_bank_transfer_attempts b
  WHERE b.status<>'created' AND NOT EXISTS(SELECT 1 FROM public.paxi_transactions t WHERE t.public_reference=b.paxi_reference)
 )
 SELECT coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc,q.id desc),'[]'::jsonb) INTO result
 FROM (SELECT * FROM records WHERE (p_status='all' OR status=p_status) AND (p_type='all' OR transaction_type=p_type)
       ORDER BY created_at DESC,id DESC LIMIT greatest(1,least(coalesce(p_limit,50),100))) q;
 RETURN result;
END;
$function$;
REVOKE ALL ON FUNCTION public.paxi_admin_transaction_queue(uuid,text,text,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.paxi_admin_transaction_queue(uuid,text,text,integer) TO service_role;


CREATE OR REPLACE FUNCTION public.paxi_admin_request_refund(p_admin_user_id uuid, p_transaction_id uuid, p_amount_minor bigint, p_reason text, p_correlation_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare tx public.paxi_transactions%rowtype; rid uuid;
begin
 if auth.role()<>'service_role' or not public.paxi_admin_authorize(p_admin_user_id,'manage_cases') then
   raise exception using errcode='42501',message='Administrative authorization required';
 end if;
 if p_transaction_id is null or p_amount_minor is null or p_amount_minor<=0 or length(trim(coalesce(p_reason,'')))<5 then
   raise exception using errcode='22023',message='Valid refund reason and amount are required';
 end if;
 select * into tx from public.paxi_transactions where id=p_transaction_id for update;
 if tx.id is null or tx.status<>'completed' then raise exception using errcode='P0001',message='Only completed transactions can be refunded'; end if;
 if tx.transaction_type is distinct from 'p2p_transfer' then raise exception using errcode='22023',message='External payments and savings require their verified provider or savings reversal workflow'; end if;
 if p_amount_minor<>tx.amount_minor+tx.fee_minor then raise exception using errcode='22023',message='Refund amount must equal the completed transaction total'; end if;
 if exists(select 1 from public.paxi_refund_requests where transaction_id=p_transaction_id and status in('pending','approved','completed')) then
   raise exception using errcode='23505',message='A refund request already exists for this transaction';
 end if;
 insert into public.paxi_refund_requests(transaction_id,requested_by,reason,amount_minor,metadata)
 values(p_transaction_id,p_admin_user_id,left(trim(p_reason),240),p_amount_minor,jsonb_build_object('correlation_id',p_correlation_id))
 returning id into rid;
 insert into public.paxi_audit_logs(actor_user_id,action,entity_type,entity_id,metadata)
 values(p_admin_user_id,'admin_refund_requested','paxi_refund_request',rid,jsonb_build_object('transaction_id',p_transaction_id,'amount_minor',p_amount_minor,'reason',left(trim(p_reason),240),'correlation_id',p_correlation_id));
 return jsonb_build_object('ok',true,'refund_request_id',rid,'status','pending');
end; $function$
;

CREATE OR REPLACE FUNCTION public.paxi_admin_execute_refund(p_admin_user_id uuid, p_refund_request_id uuid, p_correlation_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare r public.paxi_refund_requests%rowtype; tx public.paxi_transactions%rowtype; reversal uuid;
begin
 if auth.role()<>'service_role' or not public.paxi_admin_authorize(p_admin_user_id,'reverse_transaction') then
   raise exception using errcode='42501',message='Finance authorization required';
 end if;
 select * into r from public.paxi_refund_requests where id=p_refund_request_id for update;
 if r.id is null then raise exception using errcode='P0002',message='Refund request not found'; end if;
 if r.status='completed' then return jsonb_build_object('ok',true,'status','completed','reversal_transaction_id',r.reversal_transaction_id,'duplicate',true); end if;
 if r.status not in('pending','approved') then raise exception using errcode='P0001',message='Refund request is not executable'; end if;
 select * into tx from public.paxi_transactions where id=r.transaction_id for update;
 if tx.transaction_type is distinct from 'p2p_transfer' then raise exception using errcode='22023',message='External payments and savings require their verified provider or savings reversal workflow'; end if;
 if tx.status<>'completed' then raise exception using errcode='P0001',message='Original transaction is no longer refundable'; end if;
 reversal:=public.paxi_reverse_transaction(tx.id,left('Refund: '||r.reason,160),gen_random_uuid());
 update public.paxi_refund_requests set status='completed',approved_by=p_admin_user_id,approved_at=coalesce(approved_at,now()),reversal_transaction_id=reversal,updated_at=now(),
 metadata=metadata||jsonb_build_object('executed_by',p_admin_user_id,'correlation_id',p_correlation_id)
 where id=r.id;
 insert into public.paxi_audit_logs(actor_user_id,action,entity_type,entity_id,metadata)
 values(p_admin_user_id,'admin_refund_completed','paxi_refund_request',r.id,jsonb_build_object('original_transaction_id',tx.id,'reversal_transaction_id',reversal,'correlation_id',p_correlation_id));
 return jsonb_build_object('ok',true,'status','completed','reversal_transaction_id',reversal,'duplicate',false);
end; $function$
;