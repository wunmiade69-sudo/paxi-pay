begin;

do $preflight$
declare
  project_url text;
  cron_secret text;
begin
  if to_regnamespace('cron') is null or to_regnamespace('net') is null or to_regnamespace('vault') is null then
    raise exception 'Required Supabase extensions/schemas are missing: cron, net, and vault must be enabled';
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
  if to_regprocedure('public.paxi_savings_process_due_automation(integer)') is null then
    raise exception 'Required function public.paxi_savings_process_due_automation(integer) is missing';
  end if;
end;
$preflight$;

select cron.unschedule('paxi-bank-reconciliation-sweep')
where exists (select 1 from cron.job where jobname='paxi-bank-reconciliation-sweep');

select cron.unschedule('paxi-bank-reconciliation-worker')
where exists (select 1 from cron.job where jobname='paxi-bank-reconciliation-worker');

select cron.schedule(
  'paxi-bank-reconciliation-sweep',
  '*/15 * * * *',
  $bank$
  select net.http_post(
        url:=(select rtrim(decrypted_secret,'/') from vault.decrypted_secrets where name='project_url')||'/functions/v1/paystack-bank-reconciliation',
    headers:=jsonb_build_object(
      'Content-Type','application/json',
      'x-paxi-cron-secret',(select decrypted_secret from vault.decrypted_secrets where name='paxi_cron_secret')
    ),
    body:=jsonb_build_object('limit',100)
  ) as request_id;
  $bank$
);

select cron.unschedule('paxi-savings-auto-save-sweep')
where exists (select 1 from cron.job where jobname='paxi-savings-auto-save-sweep');

select cron.unschedule('paxi-savings-automation')
where exists (select 1 from cron.job where jobname='paxi-savings-automation');

select cron.schedule(
  'paxi-savings-auto-save-sweep',
  '*/15 * * * *',
  $$ select public.paxi_savings_process_due_automation(50); $$
);

commit;
