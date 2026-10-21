-- Align Flutterwave v4 charge webhooks with customer-backed static virtual
-- accounts. This is forward-only; it does not touch wallet balances or rows.
-- Apply after 202609260002_normalize_reconciliation_cron_jobs.sql.
begin;

-- The added final argument is required by the deployed Flutterwave webhook.
-- Drop the old signature first to avoid PostgREST ambiguity between overloads.
drop function if exists public.paxi_credit_flutterwave_dva_payment(
  text, text, text, text, text, bigint, text, text, text, jsonb
);

create function public.paxi_credit_flutterwave_dva_payment(
  p_provider_event_id text,
  p_provider_transaction_code text,
  p_provider_reference text,
  p_virtual_account_id text default null,
  p_virtual_account_reference text default null,
  p_amount_minor bigint default null,
  p_currency text default 'NGN',
  p_sender_bank text default null,
  p_sender_name text default null,
  p_provider_metadata jsonb default '{}'::jsonb,
  p_provider_customer_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $function$
declare
  event_row public.paxi_virtual_account_events%rowtype;
  account_row public.paxi_virtual_accounts%rowtype;
  new_deposit_id uuid;
  paxi_ref text;
  actor uuid;
  clean_event text := left(trim(coalesce(p_provider_event_id, '')), 160);
  tx_code text := left(trim(coalesce(p_provider_transaction_code, '')), 100);
  provider_ref text := left(trim(coalesce(p_provider_reference, '')), 100);
  account_id text := left(trim(coalesce(p_virtual_account_id, '')), 120);
  account_ref text := left(trim(coalesce(p_virtual_account_reference, '')), 42);
  customer_id text := left(trim(coalesce(p_provider_customer_id, '')), 160);
  clean_currency text := upper(trim(coalesce(p_currency, '')));
  clean_sender_bank text := left(nullif(trim(coalesce(p_sender_bank, '')), ''), 160);
  clean_sender_name text := left(nullif(trim(coalesce(p_sender_name, '')), ''), 200);
  event_match_count integer;
  credit_result jsonb;
  event_metadata jsonb := coalesce(p_provider_metadata, '{}'::jsonb);
begin
  if coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), '') <> 'service_role' then
    raise exception using errcode = '42501', message = 'Service authorization required';
  end if;

  if clean_event = '' or tx_code = '' or provider_ref = ''
     or p_amount_minor is null or p_amount_minor <= 0
     or clean_currency <> 'NGN'
     or jsonb_typeof(event_metadata) <> 'object'
     or coalesce(event_metadata->>'verified_from_provider', 'false') <> 'true' then
    raise exception using errcode = '22023', message = 'Invalid or unverified Flutterwave DVA payment';
  end if;

  -- Serialize webhook/requery races for the same provider charge. The charge
  -- transaction code is the stable idempotency key across both paths.
  perform pg_advisory_xact_lock(hashtextextended('flutterwave-dva:' || tx_code, 0));

  select count(distinct id)::integer into event_match_count
  from public.paxi_virtual_account_events
  where provider = 'flutterwave'
    and (provider_event_id = clean_event
      or provider_transaction_code = tx_code
      or provider_reference = provider_ref);

  if event_match_count > 1 then
    raise exception using errcode = '23505', message = 'Flutterwave charge identifiers conflict';
  end if;

  select * into event_row
  from public.paxi_virtual_account_events
  where provider = 'flutterwave'
    and (provider_event_id = clean_event
      or provider_transaction_code = tx_code
      or provider_reference = provider_ref)
  order by case
    when provider_transaction_code = tx_code then 1
    when provider_reference = provider_ref then 2
    else 3
  end
  limit 1
  for update;

  if event_row.id is not null then
    if event_row.provider_transaction_code is distinct from tx_code
       or event_row.provider_reference is distinct from provider_ref
       or event_row.amount_minor is distinct from p_amount_minor
       or event_row.currency is distinct from clean_currency then
      raise exception using errcode = '23505', message = 'Flutterwave event ID is already bound to another charge';
    end if;
    if event_row.status = 'credited' then
      return jsonb_build_object(
        'ok', true, 'duplicate', true, 'status', event_row.status,
        'user_id', event_row.user_id, 'deposit_id', event_row.deposit_id
      );
    end if;
  end if;

  -- Prefer explicit account identifiers. Flutterwave v4's documented charge
  -- payload does not guarantee a virtual-account ID, so fall back to its
  -- verified customer.id and the persisted account/customer association.
  if account_id <> '' then
    select * into account_row
    from public.paxi_virtual_accounts
    where provider = 'flutterwave'
      and provider_account_id = account_id
      and status = 'active'
    limit 1;
  end if;

  if account_row.id is null and account_ref <> '' then
    select * into account_row
    from public.paxi_virtual_accounts
    where provider = 'flutterwave'
      and provider_reference = account_ref
      and status = 'active'
    limit 1;
  end if;

  if account_row.id is null and customer_id <> '' then
    select * into account_row
    from public.paxi_virtual_accounts
    where provider = 'flutterwave'
      and provider_customer_id = customer_id
      and status = 'active'
    order by assigned_at desc nulls last, created_at desc
    limit 1;
  end if;

  -- If supplied identity hints disagree, do not credit either account.
  if account_row.id is not null and customer_id <> ''
     and account_row.provider_customer_id is not null
     and account_row.provider_customer_id <> customer_id then
    raise exception using errcode = 'P0001', message = 'Flutterwave customer does not match receiving account';
  end if;
  if account_row.id is not null and account_id <> ''
     and account_row.provider_account_id is not null
     and account_row.provider_account_id <> account_id then
    raise exception using errcode = 'P0001', message = 'Flutterwave account ID does not match receiving account';
  end if;

  if account_row.id is null then
    if event_row.id is null then
      insert into public.paxi_virtual_account_events(
        provider, provider_event_id, provider_transaction_code, provider_reference,
        virtual_account_reference, amount_minor, currency, status, metadata
      ) values (
        'flutterwave', clean_event, tx_code, provider_ref, nullif(account_ref, ''),
        p_amount_minor, 'NGN', 'ignored',
        event_metadata || jsonb_build_object(
          'reason', 'virtual_account_mapping_not_found',
          'provider_customer_id', nullif(customer_id, ''),
          'provider_account_id', nullif(account_id, '')
        )
      );
    else
      -- Keep the ignored event retryable: a subsequent signed webhook or
      -- authenticated requery can resolve it after account mapping recovers.
      update public.paxi_virtual_account_events
      set provider_event_id = clean_event,
          virtual_account_reference = coalesce(nullif(account_ref, ''), virtual_account_reference),
          amount_minor = p_amount_minor,
          currency = 'NGN',
          metadata = coalesce(metadata, '{}'::jsonb) || event_metadata || jsonb_build_object(
            'reason', 'virtual_account_mapping_not_found',
            'provider_customer_id', nullif(customer_id, ''),
            'provider_account_id', nullif(account_id, '')
          ),
          updated_at = now()
      where id = event_row.id;
    end if;
    return jsonb_build_object('ok', true, 'ignored', true, 'duplicate', false, 'reason', 'virtual_account_mapping_not_found');
  end if;

  actor := account_row.user_id;
  if not exists (
    select 1 from public.profiles
    where id = actor and account_status = 'active'
  ) then
    if event_row.id is null then
      insert into public.paxi_virtual_account_events(
        provider, provider_event_id, provider_transaction_code, provider_reference,
        virtual_account_reference, account_number_last4, amount_minor, currency,
        user_id, status, metadata
      ) values (
        'flutterwave', clean_event, tx_code, provider_ref,
        nullif(account_ref, ''), right(account_row.account_number, 4),
        p_amount_minor, 'NGN', actor, 'ignored',
        event_metadata || jsonb_build_object('reason', 'user_account_not_active',
          'provider_customer_id', nullif(customer_id, ''))
      );
    else
      update public.paxi_virtual_account_events
      set provider_event_id = clean_event,
          virtual_account_reference = coalesce(nullif(account_ref, ''), virtual_account_reference),
          account_number_last4 = right(account_row.account_number, 4),
          user_id = actor,
          amount_minor = p_amount_minor,
          currency = 'NGN',
          metadata = coalesce(metadata, '{}'::jsonb) || event_metadata || jsonb_build_object(
            'reason', 'user_account_not_active',
            'provider_customer_id', nullif(customer_id, '')
          ),
          updated_at = now()
      where id = event_row.id;
    end if;
    return jsonb_build_object('ok', true, 'ignored', true, 'duplicate', false, 'reason', 'user_account_not_active');
  end if;

  paxi_ref := 'PAXI-FLW-DEP-' || substr(
    encode(digest(('flutterwave:' || tx_code || ':' || provider_ref), 'sha256'), 'hex'), 1, 32
  );

  if event_row.id is null then
    insert into public.paxi_deposits(
      user_id, reference, amount_minor, fee_minor, currency, status,
      provider_reference, metadata
    ) values (
      actor, paxi_ref, p_amount_minor, 0, 'NGN', 'pending', provider_ref,
      event_metadata || jsonb_build_object(
        'provider', 'flutterwave',
        'provider_transaction_code', tx_code,
        'provider_customer_id', nullif(customer_id, ''),
        'virtual_account_id', nullif(account_id, ''),
        'virtual_account_reference', nullif(account_ref, '')
      )
    ) returning id into new_deposit_id;

    insert into public.paxi_virtual_account_events(
      provider, provider_event_id, provider_transaction_code, provider_reference,
      virtual_account_reference, account_number_last4, sender_bank, sender_name,
      amount_minor, currency, user_id, deposit_id, status, metadata
    ) values (
      'flutterwave', clean_event, tx_code, provider_ref, nullif(account_ref, ''),
      right(account_row.account_number, 4), clean_sender_bank, clean_sender_name,
      p_amount_minor, 'NGN', actor, new_deposit_id, 'received',
      event_metadata || jsonb_build_object(
        'provider', 'flutterwave',
        'provider_account_id', account_row.provider_account_id,
        'provider_customer_id', nullif(customer_id, '')
      )
    ) returning * into event_row;
  else
    -- An earlier event may have been ignored before customer/account mapping
    -- was available. Reuse it instead of creating a second event/deposit.
    insert into public.paxi_deposits(
      user_id, reference, amount_minor, fee_minor, currency, status,
      provider_reference, metadata
    ) values (
      actor, paxi_ref, p_amount_minor, 0, 'NGN', 'pending', provider_ref,
      event_metadata || jsonb_build_object(
        'provider', 'flutterwave',
        'provider_transaction_code', tx_code,
        'provider_customer_id', nullif(customer_id, ''),
        'virtual_account_id', nullif(account_id, ''),
        'virtual_account_reference', nullif(account_ref, '')
      )
    ) returning id into new_deposit_id;

    update public.paxi_virtual_account_events
    set provider_event_id = clean_event,
        virtual_account_reference = coalesce(nullif(account_ref, ''), virtual_account_reference),
        account_number_last4 = right(account_row.account_number, 4),
        sender_bank = coalesce(clean_sender_bank, paxi_virtual_account_events.sender_bank),
        sender_name = coalesce(clean_sender_name, paxi_virtual_account_events.sender_name),
        amount_minor = p_amount_minor,
        currency = 'NGN',
        user_id = actor,
        deposit_id = new_deposit_id,
        status = 'received',
        metadata = coalesce(metadata, '{}'::jsonb) || event_metadata || jsonb_build_object(
          'provider', 'flutterwave',
          'provider_account_id', account_row.provider_account_id,
          'provider_customer_id', nullif(customer_id, '')
        ),
        updated_at = now()
    where id = event_row.id;
  end if;

  credit_result := public.paxi_credit_flutterwave_dva_deposit(
    new_deposit_id, tx_code, provider_ref, p_amount_minor, 'NGN',
    jsonb_build_object(
      'provider', 'flutterwave',
      'provider_transaction_code', tx_code,
      'provider_customer_id', nullif(customer_id, ''),
      'virtual_account_id', account_row.provider_account_id,
      'sender_bank', clean_sender_bank,
      'sender_name', clean_sender_name,
      'verified_from_provider', true
    )
  );

  if coalesce(credit_result->>'ok', 'false') <> 'true' then
    raise exception using errcode = 'P0001', message = 'Flutterwave DVA ledger credit failed';
  end if;

  update public.paxi_virtual_account_events
  set status = 'credited', updated_at = now()
  where id = event_row.id;

  return jsonb_build_object(
    'ok', true,
    'duplicate', false,
    'status', 'credited',
    'user_id', actor,
    'deposit_id', new_deposit_id,
    'reference', paxi_ref
  );
end;
$function$;

revoke all on function public.paxi_credit_flutterwave_dva_payment(
  text, text, text, text, text, bigint, text, text, text, jsonb, text
) from public, anon, authenticated;
grant execute on function public.paxi_credit_flutterwave_dva_payment(
  text, text, text, text, text, bigint, text, text, text, jsonb, text
) to service_role;

-- Return the provider customer mapping to the authenticated requery function so
-- its charge list can resolve v4 charges that omit a virtual-account ID.
create or replace function public.paxi_claim_flutterwave_dva_requery(p_account_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  actor uuid := auth.uid();
  account_row public.paxi_virtual_accounts%rowtype;
  requested_at timestamptz := now();
begin
  if actor is null then
    raise exception using errcode = '28000', message = 'Authentication required';
  end if;

  select * into account_row
  from public.paxi_virtual_accounts
  where id = p_account_id
    and user_id = actor
    and provider = 'flutterwave'
    and currency = 'NGN'
    and status = 'active'
  for update;

  if account_row.id is null then
    raise exception using errcode = 'P0002', message = 'Receiving account not found';
  end if;

  if account_row.last_requery_at is not null
     and account_row.last_requery_at > now() - interval '10 minutes' then
    return jsonb_build_object(
      'ok', false,
      'rate_limited', true,
      'retry_after', account_row.last_requery_at + interval '10 minutes'
    );
  end if;

  update public.paxi_virtual_accounts
  set last_requery_at = now(), updated_at = now()
  where id = account_row.id;

  insert into public.paxi_audit_logs(actor_user_id, action, entity_type, entity_id, metadata)
  values (
    actor, 'dva_requery_requested', 'paxi_virtual_account', account_row.id,
    jsonb_build_object(
      'provider', 'flutterwave',
      'account_last4', right(account_row.account_number, 4),
      'requested_at', requested_at
    )
  );

  return jsonb_build_object(
    'ok', true,
    'rate_limited', false,
    'provider_account_id', account_row.provider_account_id,
    'provider_reference', account_row.provider_reference,
    'provider_customer_id', account_row.provider_customer_id,
    'account_id', account_row.id,
    'requested_at', requested_at
  );
end;
$function$;

revoke all on function public.paxi_claim_flutterwave_dva_requery(uuid) from public, anon;
grant execute on function public.paxi_claim_flutterwave_dva_requery(uuid) to authenticated, service_role;

commit;
