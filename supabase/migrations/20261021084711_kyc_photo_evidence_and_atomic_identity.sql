-- Applied to connected project xbhfducgxdzpertcjdpy on 21 October 2026.
-- Remote migration version 20261021084711. Do not replay against the same database.
begin;
create table public.paxi_kyc_photo_evidence (
 submission_id uuid primary key references public.kyc_submissions(id) on delete cascade,
 user_id uuid not null references auth.users(id), request_id uuid not null unique,
 request_fingerprint text not null check (request_fingerprint ~ '^[a-f0-9]{64}$'),
 documents jsonb not null, consent_version text not null default 'manual-photos-v1',
 created_at timestamptz not null default now(), viewed_by uuid references auth.users(id), viewed_at timestamptz,
 review_checks jsonb, reviewed_by uuid references auth.users(id), reviewed_at timestamptz
);
create index on public.paxi_kyc_photo_evidence(user_id);
alter table public.paxi_kyc_photo_evidence enable row level security;
revoke all on public.paxi_kyc_photo_evidence from public,anon,authenticated;
grant select,insert,update,delete on public.paxi_kyc_photo_evidence to service_role;
create table public.paxi_kyc_photo_access_log (
 id uuid primary key default gen_random_uuid(), submission_id uuid not null references public.kyc_submissions(id),
 actor_user_id uuid not null references auth.users(id), viewed_at timestamptz not null default now()
);
create index on public.paxi_kyc_photo_access_log(submission_id,viewed_at);
create index on public.paxi_kyc_photo_access_log(actor_user_id);
alter table public.paxi_kyc_photo_access_log enable row level security;
revoke all on public.paxi_kyc_photo_access_log from public,anon,authenticated;
grant select,insert on public.paxi_kyc_photo_access_log to service_role;
alter table public.kyc_submissions add column photo_evidence_required boolean not null default false;
-- The new photo submission endpoint marks its records as requiring evidence.
-- Historical submissions and the separate tier-upgrade workflow retain their existing rules.
revoke insert,update,delete on public.kyc_submissions from anon,authenticated;
alter table public.paxi_kyc_identity_secrets add column encryption_context text;
revoke all on public.paxi_kyc_identity_secrets from public,anon,authenticated;
grant select,insert,update on public.paxi_kyc_identity_secrets to service_role;
do $block$ declare fn record;begin
 for fn in select oid::regprocedure signature from pg_proc where pronamespace='public'::regnamespace and proname='fn_submit_kyc' loop
  execute format('revoke all on function %s from public,anon,authenticated',fn.signature);
  execute format('grant execute on function %s to service_role',fn.signature);
 end loop;
end $block$;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('paxi-kyc-photos','paxi-kyc-photos',false,4194304,array['image/jpeg']);
-- A restrictive policy prevents permissive policies on other buckets granting access.
-- Upload/read/sign/delete goes through authenticated and authorised server operations.
create policy paxi_kyc_photos_server_only on storage.objects as restrictive
 for all to anon,authenticated using(bucket_id <> 'paxi-kyc-photos') with check(bucket_id <> 'paxi-kyc-photos');

-- Repair the existing atomic overload's ambiguous PL/pgSQL conflict target.
-- Its validation, fingerprint, permissions and review behaviour are retained.
do $repair$ declare definition text; primary_key_name text;begin
 select conname into primary_key_name from pg_constraint where conrelid='public.paxi_kyc_identity_secrets'::regclass and contype='p';
 if primary_key_name is null then raise exception 'Identity-secret primary key is required';end if;
 definition:=pg_get_functiondef('public.fn_submit_kyc(uuid,text,date,text,text,text,text,text,text)'::regprocedure);
 if strpos(definition,'on conflict(submission_id)')>0 then
  execute replace(definition,'on conflict(submission_id)',format('on conflict on constraint %I',primary_key_name));
 end if;
end $repair$;

create function public.paxi_submit_kyc_photos(
 p_user_id uuid,p_request_id uuid,p_request_fingerprint text,p_legal_name text,p_dob date,p_address text,p_id_type text,p_id_number text,
 p_documents jsonb,p_ciphertext text,p_iv text,p_encryption_context text
) returns uuid language plpgsql security invoker set search_path=public,pg_temp as $$
declare existing public.paxi_kyc_photo_evidence; sid uuid; kind text; doc jsonb; expected_path text;
begin
 if auth.role() is distinct from 'service_role' then raise exception 'Server operation required';end if;
 if p_request_id is null or p_user_id is null or p_request_fingerprint !~ '^[a-f0-9]{64}$' then raise exception 'Invalid request';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_user_id::text,19));
 select * into existing from public.paxi_kyc_photo_evidence where request_id=p_request_id;
 if found then
  if existing.user_id<>p_user_id or existing.request_fingerprint<>p_request_fingerprint then raise exception 'Reference has different submission details';end if;
  return existing.submission_id;
 end if;
 if p_id_type not in ('NIN','BVN') or p_id_number !~ '^[0-9]{11}$' or p_ciphertext is null or length(p_ciphertext)<16 or p_iv is null or length(p_iv)<8
 or p_encryption_context is distinct from 'paxi-kyc-photo:'||p_user_id::text||':'||p_request_id::text||':'||p_id_type then raise exception 'Invalid protected identity';end if;
 if jsonb_typeof(p_documents) is distinct from 'object' or (select count(*) from jsonb_object_keys(p_documents))<>3 then raise exception 'Three photos required';end if;
 foreach kind in array array['selfie','nin_front','nin_back'] loop
  doc:=p_documents->kind;
  expected_path:=p_user_id::text||'/manual/'||p_request_id::text||'/'||kind||'-'||(doc->>'sha256')||'.jpg';
  if doc is null or doc->>'sha256' !~ '^[a-f0-9]{64}$' or doc->>'path' is distinct from expected_path or doc->>'mime' is distinct from 'image/jpeg'
   or coalesce((doc->>'size')::integer,0) not between 512 and 4194304
   or not exists(select 1 from storage.objects where bucket_id='paxi-kyc-photos' and name=expected_path) then raise exception 'Invalid or missing photo';end if;
 end loop;
 if (select count(distinct value->>'sha256') from jsonb_each(p_documents))<>3 then raise exception 'Three different photos required';end if;
 sid:=public.fn_submit_kyc(p_user_id=>p_user_id,p_legal_name=>p_legal_name,p_dob=>p_dob,p_address=>p_address,p_id_type=>p_id_type,p_id_number=>p_id_number,p_ciphertext=>p_ciphertext,p_iv=>p_iv,p_key_version=>'v1');
 insert into public.paxi_kyc_identity_secrets(submission_id,user_id,id_type,ciphertext,iv,key_version,encryption_context,updated_at)
  values(sid,p_user_id,p_id_type,p_ciphertext,p_iv,'v1',p_encryption_context,now())
  on conflict(submission_id) do update set ciphertext=excluded.ciphertext,iv=excluded.iv,id_type=excluded.id_type,encryption_context=excluded.encryption_context,updated_at=now();
 insert into public.paxi_kyc_photo_evidence(submission_id,user_id,request_id,request_fingerprint,documents) values(sid,p_user_id,p_request_id,p_request_fingerprint,p_documents);
 update public.kyc_submissions set photo_evidence_required=true where id=sid;
 return sid;
end $$;
revoke all on function public.paxi_submit_kyc_photos(uuid,uuid,text,text,date,text,text,text,jsonb,text,text,text) from public,anon,authenticated;
grant execute on function public.paxi_submit_kyc_photos(uuid,uuid,text,text,date,text,text,text,jsonb,text,text,text) to service_role;

create function public.paxi_record_kyc_photo_review(p_admin_user_id uuid,p_submission_id uuid,p_checks jsonb)
 returns boolean language plpgsql security invoker set search_path=public,pg_temp as $$
begin
 if auth.role() is distinct from 'service_role' or not coalesce(public.paxi_admin_authorize(p_admin_user_id,'review_kyc'),false) then raise exception 'Administrative authorization required';end if;
 if p_checks->'images_clear' is distinct from 'true'::jsonb or p_checks->'face_compared' is distinct from 'true'::jsonb
  or p_checks->'details_match' is distinct from 'true'::jsonb or p_checks->'document_reviewed' is distinct from 'true'::jsonb then raise exception 'Complete all manual photo checks';end if;
 update public.paxi_kyc_photo_evidence set review_checks=p_checks,reviewed_by=p_admin_user_id,reviewed_at=now()
 where submission_id=p_submission_id and viewed_by=p_admin_user_id and viewed_at>now()-interval '3 minutes';
 if not found then raise exception 'Open the current photo evidence before approving';end if;
 return true;
end $$;
revoke all on function public.paxi_record_kyc_photo_review(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.paxi_record_kyc_photo_review(uuid,uuid,jsonb) to service_role;

create function public.paxi_guard_kyc_photo_approval() returns trigger language plpgsql security invoker set search_path=public,pg_temp as $$
declare evidence public.paxi_kyc_photo_evidence; doc jsonb;
begin
 if new.photo_evidence_required and new.status='approved' and old.status is distinct from 'approved' then
  select * into evidence from public.paxi_kyc_photo_evidence where submission_id=new.id and user_id=new.user_id;
  if not found or evidence.reviewed_by is null or evidence.reviewed_at is null or evidence.review_checks->'images_clear' is distinct from 'true'::jsonb
   or evidence.review_checks->'face_compared' is distinct from 'true'::jsonb or evidence.review_checks->'details_match' is distinct from 'true'::jsonb
   or evidence.review_checks->'document_reviewed' is distinct from 'true'::jsonb then raise exception 'Required KYC photos have not been reviewed';end if;
  for doc in select value from jsonb_each(evidence.documents) loop
   if not exists(select 1 from storage.objects where bucket_id='paxi-kyc-photos' and name=doc->>'path') then raise exception 'Required KYC photo is missing';end if;
  end loop;
  if not exists(select 1 from public.paxi_kyc_identity_secrets where submission_id=new.id and user_id=new.user_id and id_type=new.id_type) then raise exception 'Protected identity is missing';end if;
 end if;
 return new;
end $$;
revoke all on function public.paxi_guard_kyc_photo_approval() from public,anon,authenticated;
create trigger paxi_guard_kyc_photo_approval before update of status on public.kyc_submissions for each row execute function public.paxi_guard_kyc_photo_approval();
commit;
