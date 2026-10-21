import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { encryptText } from "./_shared/paxiCrypto.ts";
import { corsHeaders, corsJson } from "./_shared/cors.ts";

const GOV = ["INTERNATIONAL_PASSPORT", "DRIVERS_LICENSE", "VOTERS_CARD"];
const ADDR = ["UTILITY_BILL", "BANK_STATEMENT", "TENANCY_AGREEMENT"];
const SOF = ["salary", "business", "savings", "investments", "family_support", "other"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(req, "POST, OPTIONS") });
  if (req.method !== "POST") return corsJson(req, { error: "Method not allowed" }, 405, "POST, OPTIONS");
  const auth = req.headers.get("Authorization");
  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const pub = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? "";
  const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!auth?.startsWith("Bearer ") || !url || !pub || !secret) return corsJson(req, { error: "Authentication required" }, 401, "POST, OPTIONS");
  const userClient = createClient(url, pub, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: auth } } });
  const { data: u, error: ue } = await userClient.auth.getUser();
  if (ue || !u.user) return corsJson(req, { error: "Authentication required" }, 401, "POST, OPTIONS");
  let body: Record<string, any>;
  try { body = await req.json(); } catch { return corsJson(req, { error: "Invalid request" }, 400, "POST, OPTIONS"); }

  const tier = Number(body.targetTier);
  const idType = String(body.idType ?? "").toUpperCase().trim();
  const idNumber = String(body.idNumber ?? "").replace(/[\s-]+/g, "").toUpperCase();
  const docs = (body.documents && typeof body.documents === "object") ? body.documents : {};
  const own = (p: unknown) => typeof p === "string" && p.startsWith(`${u.user.id}/tier${tier}/`) && !p.includes("..") && p.length < 200;
  const documents: Record<string, string> = {};
  let addressDocType: string | null = null, sourceOfFunds: string | null = null;

  if (tier === 2) {
    if (!["BVN", "NIN"].includes(idType) || !/^\d{11}$/.test(idNumber)) return corsJson(req, { error: "Enter a valid 11-digit BVN or NIN" }, 400, "POST, OPTIONS");
    if (!own(docs.selfie)) return corsJson(req, { error: "A selfie is required" }, 400, "POST, OPTIONS");
    documents.selfie = docs.selfie;
  } else if (tier === 3) {
    if (!GOV.includes(idType) || !/^[A-Z0-9]{6,20}$/.test(idNumber)) return corsJson(req, { error: "Enter a valid government ID number" }, 400, "POST, OPTIONS");
    if (!own(docs.id_front) || !own(docs.proof_of_address)) return corsJson(req, { error: "ID photo and proof of address are required" }, 400, "POST, OPTIONS");
    addressDocType = String(body.addressDocumentType ?? "").toUpperCase();
    sourceOfFunds = String(body.sourceOfFunds ?? "").toLowerCase();
    if (!ADDR.includes(addressDocType) || !SOF.includes(sourceOfFunds)) return corsJson(req, { error: "Choose an address document type and source of funds" }, 400, "POST, OPTIONS");
    documents.id_front = docs.id_front; documents.proof_of_address = docs.proof_of_address;
  } else return corsJson(req, { error: "Unsupported tier" }, 400, "POST, OPTIONS");

  const svc = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  for (const path of Object.values(documents)) {
    const uploaded = await svc.storage.from("paxi-kyc-documents").download(path);
    if (uploaded.error || !uploaded.data || uploaded.data.size < 512 || uploaded.data.size > 5 * 1024 * 1024) {
      return corsJson(req, { error: "A required document is unavailable. Upload it again." }, 400, "POST, OPTIONS");
    }
    const header = new Uint8Array(await uploaded.data.slice(0, 8).arrayBuffer());
    const jpeg = header[0] === 255 && header[1] === 216 && header[2] === 255;
    const png = header[0] === 137 && header[1] === 80 && header[2] === 78 && header[3] === 71;
    const pdf = header[0] === 37 && header[1] === 80 && header[2] === 68 && header[3] === 70;
    const webp = header[0] === 82 && header[1] === 73 && header[2] === 70 && header[3] === 70 && uploaded.data.type === "image/webp";
    if (!jpeg && !png && !pdf && !webp) return corsJson(req, { error: "Use a readable photo or PDF document." }, 400, "POST, OPTIONS");
    if (tier === 2 && pdf) return corsJson(req, { error: "Upload a portrait photo, not a PDF." }, 400, "POST, OPTIONS");
  }
  const key = await svc.rpc("paxi_get_kyc_encryption_key");
  const encKey = String(key.data || "").trim();
  if (key.error || !encKey) return corsJson(req, { error: "KYC provisioning security is not configured" }, 503, "POST, OPTIONS");

  const submissionId = crypto.randomUUID();
  let enc;
  try { enc = await encryptText(idNumber, encKey, `paxi-kyc-tier:${submissionId}:${idType}`); }
  catch { return corsJson(req, { error: "Submission could not be secured" }, 500, "POST, OPTIONS"); }

  const { error } = await svc.rpc("paxi_stage_kyc_tier_submission", {
    p_submission_id: submissionId, p_user_id: u.user.id, p_target_tier: tier, p_id_type: idType, p_id_last4: idNumber.slice(-4),
    p_documents: documents, p_address_document_type: addressDocType, p_source_of_funds: sourceOfFunds,
    p_ciphertext: enc.ciphertext, p_iv: enc.iv, p_key_version: "v1",
  });
  if (error) {
    const m = String(error.message ?? "");
    if (/already in progress/i.test(m)) return corsJson(req, { error: "A submission is already in progress" }, 409, "POST, OPTIONS");
    if (/rate limit/i.test(m)) return corsJson(req, { error: "Too many attempts. Try again later." }, 429, "POST, OPTIONS");
    if (error.code === "22023" || error.code === "P0001") return corsJson(req, { error: m.slice(0, 160) }, 400, "POST, OPTIONS");
    console.error("kyc_tier_submit_failed", { code: error.code ?? "unknown" });
    return corsJson(req, { error: "Submission could not be recorded" }, 500, "POST, OPTIONS");
  }
  return corsJson(req, { ok: true, submission_id: submissionId, status: "pending" }, 200, "POST, OPTIONS");
});