create table public.paxi_notification_reads (
 user_id uuid not null references auth.users(id) on delete cascade,
 source text not null check (source in ('security','savings','utility','transaction')),
 notification_id text not null check (length(notification_id) between 1 and 160),
 read_at timestamptz not null default now(),
 primary key (user_id, source, notification_id)
);
alter table public.paxi_notification_reads enable row level security;
revoke all on public.paxi_notification_reads from public, anon, authenticated;
grant select on public.paxi_notification_reads to authenticated;
grant all on public.paxi_notification_reads to service_role;
create policy paxi_notification_reads_select_own on public.paxi_notification_reads
 for select to authenticated using (user_id = (select auth.uid()));
comment on table public.paxi_notification_reads is 'Customer inbox read receipts. Notification content and accounting records remain in their source tables.';

-- Retired provider funding remains in the audit ledger, outside customer activity.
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
    AND NOT (t.transaction_type='deposit' AND (lower(coalesce(t.metadata->>'provider',''))='paystack' OR t.metadata ? 'paystack_reference' OR coalesce(t.metadata->>'source','') ILIKE '%paystack%'))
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
$function$
