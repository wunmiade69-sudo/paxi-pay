-- Read-only schema inspection before staging the proposed change. No customer identity data.
select column_name,data_type,is_nullable from information_schema.columns where table_schema='public' and table_name in ('kyc_submissions','paxi_kyc_identity_secrets') order by table_name,ordinal_position;
select proname,pg_get_function_identity_arguments(oid) arguments,pg_get_function_result(oid) result,prosecdef security_definer from pg_proc where pronamespace='public'::regnamespace and proname in ('fn_submit_kyc','paxi_admin_decide_kyc','paxi_get_latest_kyc_submission','paxi_admin_authorize');
select id,public,file_size_limit,allowed_mime_types from storage.buckets;
select policyname,cmd,permissive,roles,qual,with_check from pg_policies where schemaname='storage' and tablename='objects';
select has_table_privilege('authenticated','public.paxi_kyc_identity_secrets','SELECT') customer_can_read_identity_secrets;
