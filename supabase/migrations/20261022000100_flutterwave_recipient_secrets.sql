begin;

create table if not exists public.paxi_bank_recipient_secrets (
    recipient_id uuid primary key
        references public.paxi_bank_recipients(id)
        on delete cascade,

    user_id uuid not null
        references auth.users(id)
        on delete cascade,

    ciphertext text not null,
    iv text not null,
    key_version text not null default 'v1',
    updated_at timestamptz not null default now(),

    constraint paxi_bank_recipient_secrets_ciphertext_nonempty
        check (length(ciphertext) > 0),

    constraint paxi_bank_recipient_secrets_iv_nonempty
        check (length(iv) > 0)
);

create index if not exists
    paxi_bank_recipient_secrets_user_id_idx
on public.paxi_bank_recipient_secrets(user_id);

alter table public.paxi_bank_recipient_secrets
    enable row level security;

revoke all on table public.paxi_bank_recipient_secrets
    from public, anon, authenticated;

grant all on table public.paxi_bank_recipient_secrets
    to service_role;

commit;
