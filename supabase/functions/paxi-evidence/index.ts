import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const ALLOWED = new Set(["application/pdf","image/jpeg","image/png","image/webp","text/plain"]);
const MAX = 10 * 1024 * 1024;
const jsonHeaders = { "Content-Type":"application/json", "Cache-Control":"no-store" };
function cors(request: Request) {
  const origin = request.headers.get("origin") ?? "";
  const configured = (Deno.env.get("PAXI_APP_URL") ?? "").replace(/\/$/, "");
  const allowed = ["https://localhost","capacitor://localhost"].includes(origin) || origin === "http://localhost:5173" || (configured && origin === configured) ? origin : "";
  return { ...jsonHeaders, ...(allowed ? {"Access-Control-Allow-Origin":allowed,"Vary":"Origin"} : {}), "Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods":"POST, OPTIONS" };
}
function reply(req: Request, body: Record<string,unknown>, status=200){ return new Response(JSON.stringify(body),{status,headers:{...cors(req)}}); }
async function sha256Hex(bytes: ArrayBuffer){ const d=await crypto.subtle.digest("SHA-256",bytes); return Array.from(new Uint8Array(d)).map(x=>x.toString(16).padStart(2,"0")).join(""); }
function cleanSegment(v: string){ return v.replace(/[^A-Za-z0-9_-]/g, "").slice(0,80); }

Deno.serve(async (req)=>{
  if(req.method==="OPTIONS") return new Response(null,{status:204,headers:cors(req)});
  if(req.method!=="POST") return reply(req,{error:"Method not allowed"},405);
  const auth=req.headers.get("Authorization");
  const url=Deno.env.get("SUPABASE_URL") ?? "";
  const pub=Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? "";
  const secret=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if(!auth?.startsWith("Bearer ") || !url || !pub || !secret) return reply(req,{error:"Authentication required"},401);
  const userClient=createClient(url,pub,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:auth}}});
  const {data:userData,error:userError}=await userClient.auth.getUser();
  if(userError || !userData.user) return reply(req,{error:"Authentication required"},401);
  const admin=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}});
  const contentType = req.headers.get("content-type") ?? "";
  const isMultipart = contentType.toLowerCase().includes("multipart/form-data");
  let body: Record<string,unknown> = {};
  let action = "";
  let disputeId = "";
  let multipartFile: File | null = null;
  if (isMultipart) {
    try {
      const form = await req.formData();
      action = String(form.get("action") ?? "").trim();
      disputeId = String(form.get("dispute_id") ?? "").trim();
      const candidate = form.get("file");
      multipartFile = candidate instanceof File ? candidate : null;
    } catch {
      return reply(req,{error:"Invalid multipart request"},400);
    }
  } else {
    try { body=await req.json(); } catch { return reply(req,{error:"Invalid request"},400); }
    action=typeof body.action==="string"?body.action.trim():"";
    disputeId=typeof body.dispute_id==="string"?body.dispute_id.trim():"";
  }
  if(action==="upload"){
    if(!isMultipart || !/^[0-9a-f-]{36}$/i.test(disputeId)) return reply(req,{error:"Invalid dispute"},400);
    const {count}=await admin.from("paxi_dispute_evidence").select("id",{count:"exact",head:true}).eq("dispute_id",disputeId).eq("user_id",userData.user.id);
    if((count ?? 0)>=10) return reply(req,{error:"Evidence limit reached for this investigation"},422);
    const file=multipartFile;
    if(!(file instanceof File)) return reply(req,{error:"Evidence file is required"},400);
    if(file.size<=0 || file.size>MAX) return reply(req,{error:"Evidence must be between 1 byte and 10 MB"},422);
    if(!ALLOWED.has(file.type)) return reply(req,{error:"Unsupported evidence file type"},422);
    const bytes=await file.arrayBuffer();
    const digest=await sha256Hex(bytes);
    const ext=(file.name.split(".").pop() ?? "bin").toLowerCase().replace(/[^a-z0-9]/g,"").slice(0,8) || "bin";
    const path=`${userData.user.id}/${disputeId}/${crypto.randomUUID()}.${ext}`;
    const {error:uploadError}=await admin.storage.from("paxi-dispute-evidence").upload(path,bytes,{contentType:file.type,upsert:false});
    if(uploadError) return reply(req,{error:"Could not securely store the evidence"},500);
    const {data:evidenceId,error:recordError}=await admin.rpc("paxi_record_dispute_evidence",{p_user_id:userData.user.id,p_dispute_id:disputeId,p_file_name:file.name.slice(0,180),p_content_type:file.type,p_storage_path:path,p_size_bytes:file.size,p_sha256:digest});
    if(recordError || !evidenceId){ await admin.storage.from("paxi-dispute-evidence").remove([path]); return reply(req,{error:"Could not record the evidence"},500); }
    return reply(req,{ok:true,evidence_id:evidenceId,file_name:file.name,size_bytes:file.size,scan_status:"not_scanned"});
  }
  if(action==="signed-url"){
    const evidenceId=typeof body.evidence_id==="string"?body.evidence_id.trim():"";
    if(!/^[0-9a-f-]{36}$/i.test(evidenceId)) return reply(req,{error:"Invalid evidence"},400);
    const {data:e,error:eErr}=await admin.from("paxi_dispute_evidence").select("id,storage_path,file_name,user_id,retention_until,scan_status").eq("id",evidenceId).eq("user_id",userData.user.id).maybeSingle();
    if(eErr || !e) return reply(req,{error:"Evidence not found"},404);
    if(e.retention_until && new Date(e.retention_until)<new Date()) return reply(req,{error:"Evidence is no longer available"},410);
    if(e.scan_status==='rejected') return reply(req,{error:"This evidence file is unavailable"},410);
    const {data:s,error:sErr}=await admin.storage.from("paxi-dispute-evidence").createSignedUrl(e.storage_path,600);
    if(sErr || !s?.signedUrl) return reply(req,{error:"Could not prepare a secure download"},500);
    return reply(req,{ok:true,signed_url:s.signedUrl,file_name:e.file_name,expires_in:600});
  }
  return reply(req,{error:"Unsupported action"},400);
});