begin;

do $preflight$
declare
  project_url text;
  cron_secret text;
begin
  if to_regnamespace('cron') is null or to_regnamespace('net') is null or to_regnamespace('vault') is null then
    raise exception 'Required Supabase extensions/schemas are missing: cron, net, and vault must be enabled';
  end if;
  if to_regprocedure('public.paxi_mark_bank_transfer_submission_unknown(uuid,text,jsonb)') is null
     or to_regprocedure('public.paxi_mark_utility_submission_unknown(uuid,text,jsonb)') is null then
    raise exception 'Required submission recovery functions are missing';
  end if;

  select decrypted_secret into project_url
  from vault.decrypted_secrets
  where name='project_url';
  select decrypted_secret into cron_secret
  from vault.decrypted_secrets
  where name='paxi_cron_secret';

  if project_url is null or project_url !~ '^https://[^/]+/?$' then
    raise exception 'Vault secret project_url must contain the HTTPS origin of this Supabase project';
  end if;
  if cron_secret is null or btrim(cron_secret)='' then
    raise exception 'Vault secret paxi_cron_secret is required before scheduling reconciliation';
  end if;
end;
$preflight$;

create or replace function public.paxi_mark_stale_submissions_unknown(p_limit integer default 100)
returns jsonb
language plpgsql
security definer
set search_path=public,pg_temp
as $$
declare
  v_limit integer := greatest(1, least(coalesce(p_limit,100),500));
  bank_count integer := 0;
  utility_count integer := 0;
  row_rec record;
  result jsonb;
begin
  if coalesce(auth.role(),'') <> 'service_role' then
    raise exception using errcode='42501', message='Service authorization required';
  end if;

  for row_rec in
    select id from public.paxi_bank_transfer_attempts
    where status='submitting'
      and submitted_at is not null
      and submitted_at < now() - interval '15 minutes'
    order by submitted_at asc
    limit v_limit
  loop
    begin
      result := public.paxi_mark_bank_transfer_submission_unknown(row_rec.id,'cron_stale_submission_recovery',jsonb_build_object('source','cron_stale_submission_recovery'));
      if coalesce(result->>'status','') = 'submission_unknown' then bank_count := bank_count + 1; end if;
    exception when others then
      insert into public.paxi_audit_logs(actor_user_id,action,entity_type,entity_id,metadata)
      values(null,'stale_bank_submission_recovery_error','paxi_bank_transfer_attempt',row_rec.id,jsonb_build_object('error',left(sqlerrm,180)));
    end;
  end loop;

  for row_rec in
    select id from public.paxi_utility_purchases
    where status='submitting'
      and submitted_at is not null
      and submitted_at < now() - interval '15 minutes'
    order by submitted_at asc
    limit v_limit
  loop
    begin
      result := public.paxi_mark_utility_submission_unknown(row_rec.id,'cron_stale_submission_recovery',jsonb_build_object('source','cron_stale_submission_recovery'));
      if coalesce(result->>'status','') = 'submission_unknown' then utility_count := utility_count + 1; end if;
    exception when others then
      insert into public.paxi_audit_logs(actor_user_id,action,entity_type,entity_id,metadata)
      values(null,'stale_utility_submission_recovery_error','paxi_utility_purchase',row_rec.id,jsonb_build_object('error',left(sqlerrm,180)));
    end;
  end loop;

  insert into public.paxi_audit_logs(actor_user_id,action,entity_type,metadata)
  values(null,'stale_submission_recovery_sweep','operations',jsonb_build_object('bank_recovered',bank_count,'utility_recovered',utility_count,'limit',v_limit,'generated_at',now()));

  return jsonb_build_object('ok',true,'bank_recovered',bank_count,'utility_recovered',utility_count);
end;
$$;

revoke all on function public.paxi_mark_stale_submissions_unknown(integer) from public,anon,authenticated;
grant execute on function public.paxi_mark_stale_submissions_unknown(integer) to service_role;

select cron.unschedule('paxi-utility-reconciliation-sweep')
where exists (select 1 from cron.job where jobname='paxi-utility-reconciliation-sweep');

select cron.schedule(
  'paxi-utility-reconciliation-sweep',
  '*/10 * * * *',
  $job$
  with due as (
    select id
    from public.paxi_utility_purchases
    where status in ('submitting','submission_unknown','processing')
      and (last_reconciliation_at is null or last_reconciliation_at < now() - interval '15 minutes')
    order by coalesce(last_reconciliation_at, updated_at) asc
    limit 50
  )
  select net.http_post(
      url:=(select rtrim(decrypted_secret,'/') from vault.decrypted_secrets where name='project_url')||'/functions/v1/utilities-status',
    headers:=jsonb_build_object(
      'Content-Type','application/json',
      'x-paxi-cron-secret',(select decrypted_secret from vault.decrypted_secrets where name='paxi_cron_secret')
    ),
    body:=jsonb_build_object('purchase_id',id)
  ) as request_id
  from due;
  $job$
);

select cron.unschedule('paxi-stale-submission-recovery')
where exists (select 1 from cron.job where jobname='paxi-stale-submission-recovery');

select cron.schedule(
  'paxi-stale-submission-recovery',
  '*/5 * * * *',
  $$ select public.paxi_mark_stale_submissions_unknown(100); $$
);

commit;
