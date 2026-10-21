CREATE OR REPLACE FUNCTION public.paxi_get_server_receipt(p_transaction_reference text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select jsonb_build_object(
    'reference', t.public_reference,
    'type', t.transaction_type,
    'amount_minor', t.amount_minor,
    'fee_minor', case when st.id is not null then st.fee_minor when t.recipient_user_id=auth.uid() and t.sender_user_id is distinct from auth.uid() then 0 else coalesce(u.fee_minor,t.fee_minor) end,
    'total_minor', case when st.id is not null then case when st.operation_type in ('withdrawal','break') then st.net_amount_minor else st.amount_minor end
      when u.id is not null then u.amount_minor+u.fee_minor-u.reward_amount_minor-u.discount_minor
      when t.recipient_user_id=auth.uid() and t.sender_user_id is distinct from auth.uid() then t.amount_minor else coalesce(t.total_minor,t.amount_minor+t.fee_minor) end,
    'completed_at', t.completed_at,
    'currency', t.currency,
    'status', t.status,
    'description', coalesce(t.description, t.note),
    'created_at', t.created_at,
    'counterparty_name', case
      when st.id is not null then g.name
      when t.sender_user_id = auth.uid() then rp.name
      when t.recipient_user_id = auth.uid() then sp.name
      else null
    end,
    'direction', case
      when st.id is not null then case when st.operation_type in ('withdrawal','break') then 'incoming' else 'outgoing' end
      when t.sender_user_id = auth.uid() then 'outgoing'
      when t.recipient_user_id = auth.uid() then 'incoming'
      when t.actor_user_id = auth.uid() and t.transaction_type in ('deposit','reversal') then 'incoming'
      when t.actor_user_id = auth.uid() then 'outgoing'
      else 'system'
    end,
    'metadata',
      coalesce(u.provider_metadata, '{}'::jsonb) || coalesce(u.recipient_metadata, '{}'::jsonb) || coalesce(t.metadata, '{}'::jsonb)
      || case when u.id is not null then jsonb_build_object('discount_minor',u.discount_minor,'reward_amount_minor',u.reward_amount_minor,'fee_waived_minor',u.fee_waived_minor,'base_fee_minor',u.fee_minor+u.fee_waived_minor) else '{}'::jsonb end
      || case when st.id is not null then jsonb_build_object('operation_type',st.operation_type,'goal_name',g.name,'net_amount_minor',st.net_amount_minor) else '{}'::jsonb end,
    'utility', case
      when u.id is null then '{}'::jsonb
      else jsonb_build_object(
        'category', u.category,
        'provider', u.provider,
        'biller_name', b.name,
        'provider_biller_code', b.provider_biller_code,
        'product_name', p.product_name,
        'description', p.description,
        'volume', p.volume,
        'duration_days', p.duration_days,
        'provider_product_code', p.provider_product_code,
        'product_metadata', coalesce(p.metadata, '{}'::jsonb),
        'recipient_metadata', coalesce(u.recipient_metadata, '{}'::jsonb),
        'provider_metadata', coalesce(u.provider_metadata, '{}'::jsonb),
        'provider_reference', u.provider_reference
      )
    end
  )
  from public.paxi_transactions t
  left join public.profiles sp on sp.id = t.sender_user_id
  left join public.profiles rp on rp.id = t.recipient_user_id
  left join public.paxi_utility_purchases u on u.transaction_id = t.id
  left join public.paxi_savings_transactions st on st.financial_transaction_id=t.id and st.user_id=auth.uid()
  left join public.paxi_savings_goals g on g.id=st.goal_id and g.user_id=auth.uid()
  left join public.paxi_utility_billers b on b.id = u.biller_id
  left join public.paxi_utility_products p on p.id = u.product_id
  where t.public_reference = trim(p_transaction_reference)
    and not exists(select 1 from public.paxi_utility_purchases draft where draft.transaction_id=t.id and draft.status='created' and draft.hold_id is null)
    and (
      t.actor_user_id = auth.uid()
      or t.sender_user_id = auth.uid()
      or t.recipient_user_id = auth.uid()
    )
  UNION ALL
  SELECT jsonb_build_object('reference',b.paxi_reference,'type','bank_transfer','amount_minor',b.amount_minor,
    'fee_minor',b.fee_minor,'total_minor',b.total_minor,'currency',b.currency,'status',b.status,
    'description','Bank transfer to '||b.recipient_account_name,'created_at',b.created_at,
    'counterparty_name',b.recipient_account_name,'direction','outgoing',
    'metadata',jsonb_build_object('provider',b.provider,'bank_name',b.recipient_bank_name,
      'account_last4',b.recipient_account_last4,'failure_reason',b.failure_reason,'fee_waived_minor',coalesce(b.metadata->'fee_waived_minor','0'::jsonb)), 'utility','{}'::jsonb)
  FROM public.paxi_bank_transfer_attempts b
  WHERE b.paxi_reference=trim(p_transaction_reference) AND b.user_id=auth.uid()
    AND (b.hold_id IS NOT NULL OR b.authorized_at IS NOT NULL)
    AND NOT EXISTS(SELECT 1 FROM public.paxi_transactions t WHERE t.id=b.id OR t.public_reference=b.paxi_reference)
  LIMIT 1;
$function$;

CREATE OR REPLACE FUNCTION public.paxi_transaction_history(p_limit integer DEFAULT 50, p_offset integer DEFAULT 0)
 RETURNS TABLE(id uuid, public_reference text, transaction_type text, status text, amount_minor bigint, fee_minor bigint, total_minor bigint, currency text, description text, created_at timestamp with time zone, completed_at timestamp with time zone, sender_user_id uuid, recipient_user_id uuid, direction text, counterparty_name text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
 WITH history AS (
  SELECT t.id,t.public_reference,t.transaction_type,t.status,t.amount_minor,case when st.id is not null then st.fee_minor when t.recipient_user_id=auth.uid() and t.sender_user_id is distinct from auth.uid() then 0 else coalesce(u.fee_minor,t.fee_minor) end,
    case when st.id is not null then case when st.operation_type in ('withdrawal','break') then st.net_amount_minor else st.amount_minor end
      when u.id is not null then u.amount_minor+u.fee_minor-u.reward_amount_minor-u.discount_minor
      when t.recipient_user_id=auth.uid() and t.sender_user_id is distinct from auth.uid() then t.amount_minor else coalesce(t.total_minor,t.amount_minor+t.fee_minor) end AS total_minor,t.currency,coalesce(t.description,t.note) AS description,
    t.created_at,t.completed_at,t.sender_user_id,t.recipient_user_id,
    CASE WHEN st.id is not null THEN case when st.operation_type in ('withdrawal','break') then 'incoming' else 'outgoing' end WHEN t.sender_user_id=auth.uid() THEN 'outgoing'
         WHEN t.recipient_user_id=auth.uid() OR t.transaction_type IN ('deposit','reversal') THEN 'incoming'
         WHEN t.actor_user_id=auth.uid() THEN 'outgoing' ELSE 'system' END AS direction,
    CASE WHEN st.id is not null THEN g.name WHEN t.sender_user_id=auth.uid() THEN rp.name WHEN t.recipient_user_id=auth.uid() THEN sp.name ELSE NULL END AS counterparty_name
  FROM public.paxi_transactions t
  LEFT JOIN public.paxi_utility_purchases u on u.transaction_id=t.id
  LEFT JOIN public.paxi_savings_transactions st on st.financial_transaction_id=t.id and st.user_id=auth.uid()
  LEFT JOIN public.paxi_savings_goals g on g.id=st.goal_id and g.user_id=auth.uid()
  LEFT JOIN public.profiles sp ON sp.id=t.sender_user_id
  LEFT JOIN public.profiles rp ON rp.id=t.recipient_user_id
  WHERE (t.actor_user_id=auth.uid() OR t.sender_user_id=auth.uid() OR t.recipient_user_id=auth.uid())
    AND NOT EXISTS (SELECT 1 FROM public.paxi_utility_purchases u WHERE u.transaction_id=t.id AND u.status='created' AND u.hold_id IS NULL)
  UNION ALL
  SELECT b.id,b.paxi_reference,'bank_transfer',b.status,b.amount_minor,b.fee_minor,b.total_minor,b.currency,
    'Bank transfer to '||b.recipient_account_name,b.created_at,b.completed_at,b.user_id,NULL::uuid,'outgoing',b.recipient_account_name
  FROM public.paxi_bank_transfer_attempts b
  WHERE b.user_id=auth.uid() AND (b.hold_id IS NOT NULL OR b.authorized_at IS NOT NULL)
    AND NOT EXISTS(SELECT 1 FROM public.paxi_transactions t WHERE t.id=b.id OR t.public_reference=b.paxi_reference)
 )
 SELECT * FROM history ORDER BY created_at DESC,id DESC
 LIMIT greatest(1,least(coalesce(p_limit,50),100)) OFFSET greatest(coalesce(p_offset,0),0);
$function$;