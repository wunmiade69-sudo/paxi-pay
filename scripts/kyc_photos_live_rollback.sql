-- Fully rolled-back synthetic integration test. No provider/Auth/email APIs.
DO $$
DECLARE actor uuid:=gen_random_uuid(); reviewer uuid:=gen_random_uuid(); req uuid:=gen_random_uuid(); sid uuid; again uuid; docs jsonb:='{}'; kind text; sha text; p text; result jsonb;
 checks jsonb:='{"images_clear":true,"face_compared":true,"details_match":true,"document_reviewed":true}';
BEGIN
 INSERT INTO auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
 SELECT u,'kyc-photo-rollback-'||u::text||'@example.invalid',now(),'{"provider":"email"}'::jsonb,'{}'::jsonb FROM unnest(array[actor,reviewer]) u;
 INSERT INTO public.paxi_admin_roles(user_id,role,enabled) VALUES(reviewer,'KYC_REVIEWER',true);
 PERFORM set_config('request.jwt.claim.role','service_role',true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('role','service_role')::text,true);
 FOREACH kind IN ARRAY array['selfie','nin_front','nin_back'] LOOP
  sha:=encode(extensions.digest(kind||req::text,'sha256'),'hex');
  p:=actor::text||'/manual/'||req::text||'/'||kind||'-'||sha||'.jpg';
  INSERT INTO storage.objects(bucket_id,name) VALUES('paxi-kyc-photos',p);
  docs:=docs||jsonb_build_object(kind,jsonb_build_object('path',p,'sha256',sha,'mime','image/jpeg','size',1024));
 END LOOP;
 sid:=public.paxi_submit_kyc_photos(actor,req,repeat('a',64),'Synthetic Photo Applicant','1990-01-01','Synthetic rollback address','NIN','00000000001',docs,repeat('c',40),repeat('i',16),'paxi-kyc-photo:'||actor::text||':'||req::text||':NIN');
 IF NOT EXISTS(SELECT 1 FROM public.kyc_submissions WHERE id=sid AND user_id=actor AND photo_evidence_required AND status='pending') THEN RAISE EXCEPTION 'Atomic KYC record missing';END IF;
 IF NOT EXISTS(SELECT 1 FROM public.paxi_kyc_identity_secrets WHERE submission_id=sid AND encryption_context IS NOT NULL) THEN RAISE EXCEPTION 'Protected context missing';END IF;
 again:=public.paxi_submit_kyc_photos(actor,req,repeat('a',64),'Synthetic Photo Applicant','1990-01-01','Synthetic rollback address','NIN','00000000001',docs,repeat('c',40),repeat('i',16),'paxi-kyc-photo:'||actor::text||':'||req::text||':NIN');
 IF again<>sid THEN RAISE EXCEPTION 'Retry created another submission';END IF;
 BEGIN
  PERFORM public.paxi_submit_kyc_photos(actor,req,repeat('b',64),'Synthetic Photo Applicant','1990-01-01','Synthetic rollback address','NIN','00000000001',docs,repeat('c',40),repeat('i',16),'paxi-kyc-photo:'||actor::text||':'||req::text||':NIN');
  RAISE EXCEPTION 'TEST FAILURE changed retry accepted';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM LIKE 'TEST FAILURE%' THEN RAISE;END IF;END;
 BEGIN
  PERFORM public.paxi_admin_decide_kyc(reviewer,sid,'approve','Synthetic rollback approval',gen_random_uuid());
  RAISE EXCEPTION 'TEST FAILURE missing checklist approved';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM LIKE 'TEST FAILURE%' THEN RAISE;END IF;IF SQLERRM NOT LIKE '%photos have not been reviewed%' THEN RAISE;END IF;END;
 UPDATE public.paxi_kyc_photo_evidence SET viewed_by=reviewer,viewed_at=now() WHERE submission_id=sid;
 BEGIN
  PERFORM public.paxi_record_kyc_photo_review(reviewer,sid,'{}');RAISE EXCEPTION 'TEST FAILURE incomplete checks accepted';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM LIKE 'TEST FAILURE%' THEN RAISE;END IF;END;
 PERFORM public.paxi_record_kyc_photo_review(reviewer,sid,checks);
 result:=public.paxi_admin_decide_kyc(reviewer,sid,'approve','Synthetic rollback approval',gen_random_uuid());
 IF result->>'ok' IS DISTINCT FROM 'true' OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=actor AND kyc_status='verified') THEN RAISE EXCEPTION 'Reviewed approval failed';END IF;
 IF has_function_privilege('authenticated','public.paxi_submit_kyc_photos(uuid,uuid,text,text,date,text,text,text,jsonb,text,text,text)','EXECUTE') THEN RAISE EXCEPTION 'Customer can stage server evidence';END IF;
 IF has_table_privilege('authenticated','public.paxi_kyc_photo_evidence','SELECT') OR has_table_privilege('authenticated','public.paxi_kyc_identity_secrets','SELECT') THEN RAISE EXCEPTION 'Private KYC table exposed';END IF;
END $$;
