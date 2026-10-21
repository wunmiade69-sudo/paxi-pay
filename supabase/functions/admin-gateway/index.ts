import { createClient as $ } from "npm:@supabase/supabase-js@2";
import { corsHeaders as X } from "npm:@supabase/supabase-js@2/cors";
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const Z = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store"
}, Q = new Set([
    "manual_adjustment",
    "create_hold",
    "release_hold",
    "capture_hold",
    "reverse_transaction",
    "reconcile_wallet",
    "set_account_status",
    "review_kyc",
    "admin_context",
    "admin_kyc_tier_queue",
    "admin_kyc_tier_detail",
    "review_kyc_tier",
    "admin_kyc_queue",
    "admin_kyc_detail",
    "admin_support_inbox",
    "admin_support_conversation",
    "ops_queue_snapshot",
    "ops_list_cases",
    "ops_transition_case",
    "ops_add_case_note",
    "ops_reply_customer",
    "ops_mark_evidence",
    "ops_assign_case",
    "ops_assign_case_to_user",
    "admin_team_list",
    "admin_team_set_role",
    "reward_settings_get",
    "reward_settings_update",
    "reward_coupon_issue",
    "risk_list_cases",
    "risk_tr\
ansition_case",
    "reconciliation_snapshot",
    "reconciliation_list",
    "founder_overview",
    "founder_customer_search",
    "founder_customer_detail",
    "founder_transaction_search",
    "founder_audit_feed",
    "admin_console_snapshot",
    "admin_virtual_accounts_list",
    "admin_transaction_queue",
    "admin_webhook_health",
    "admin_notification_feed",
    "coupon_list",
    "coupon_create",
    "coupon_update",
    "coupon_redemptions",
    "refund_list",
    "refund_request",
    "refund_execute"
]);
function U(s) {
    return String(s ?? "").trim().replace(/\/+$/, "");
}
function ee() {
    return U(Deno.env.get("PAXI_ADMIN_ORIGIN"));
}
const te = new Set([
    "https://i-pay1.netlify.app",
    "https://paxi-pay1.netlify.app",
    "https://inpaxi.netlify.app",
    "https://adminpaxi.netlify.app",
    "https://admin.netlify.app",
    "capacitor://localhost",
    "https://localhost"
]);
function re(s) {
    const p = U(s);
    if (!p) return "";
    const _ = ee();
    const app = U(Deno.env.get("PAXI_APP_URL"));
    return (_ && p === _) || (app && p === app) || p === "https://xi-pay.netlify.app" || te.has(p) ? p : "";
}
const ae = "authorization, apikey, x-client-info, content-type, x-retry-count, traceparent, tracestate, baggage";
function B(s = "") {
    return {
        ...X,
        ...s ? {
            "Access-Control-Allow-Origin": s
        } : {
            "Access-Control-Allow-Origin": "null"
        },
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": ae,
        "Access-Control-Max-Age": "600",
        Vary: "Origin"
    };
}
function m(s, p = 200, _ = "") {
    return new Response(JSON.stringify(s), {
        status: p,
        headers: {
            ...B(_),
            ...Z
        }
    });
}
function f(s) {
    if (typeof s != "string") return null;
    const p = s.trim();
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(p) ? p : null;
}
function k(s, p = 160) {
    if (typeof s != "string") return null;
    const _ = s.trim().replace(/\s+/g, " ");
    return _.length >= 5 && _.length <= p ? _ : null;
}
function K(s) {
    return typeof s != "number" || !Number.isSafeInteger(s) || s <= 0 ? null : s;
}
function D(s, p = 120) {
    if (typeof s != "string") return null;
    const _ = s.trim().replace(/\s+/g, " ");
    return _.length >= 2 && _.length <= p ? _ : null;
}
function P(s) {
    return s.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_");
}
function F(s) {
    return !!f(s);
}
function Y() {
    return "disabled";
}
function retiredLegacyPaystackMode() {
    const s = Deno.env.get("PAYSTACK_SECRET_KEY") ?? "";
    return s.startsWith("sk_live_") ? "live" : s.startsWith("sk_test_") ? "test" : "unconfigured";
}
async function ie(s, p) {
    const [_, v, b, x, w, S, l, q, e, i, d] = await Promise.all([
        s.from("profiles").select("id", {
            count: "exact",
            head: !0
        }),
        s.from("profiles").select("id", {
            count: "exact",
            head: !0
        }).eq("account_status", "active"),
        s.from("kyc_submissions").select("id", {
            count: "exact",
            head: !0
        }).in("status", [
            "pending",
            "face_submitted"
        ]),
        s.from("paxi_support_cases").select("id", {
            count: "exact",
            head: !0
        }).in("status", [
            "open",
            "in_review",
            "waiting_on_customer"
        ]),
        s.from("paxi_transaction_disputes").select("id", {
            count: "exact",
            head: !0
        }).in("status", [
            "open",
            "in_review",
            "waiting_on_customer"
        ]),
        s.from("paxi_risk_cases").select("id", {
            count: "exact",
            head: !0
        }).in("status", [
            "open",
            "in_review"
        ]),
        s.from("paxi_bank_transfer_attempts").select("id", {
            count: "exact",
            head: !0
        }).eq("status", "submission_unknown"),
        s.from("paxi_reconciliation_alerts").select("id", {
            count: "exact",
            head: !0
        }).in("status", [
            "open",
            "investigating"
        ]),
        s.from("paxi_savings_goals").select("id", {
            count: "exact",
            head: !0
        }).in("status", [
            "active",
            "locked",
            "matured"
        ]),
        s.from("paxi_savings_auto_save").select("id", {
            count: "exact",
            head: !0
        }).eq("status", "active"),
        s.from("paxi_service_status").select("component,display_name,status,message,checked_at,updated_at").order("display_name")
    ]);
    for (const I of [
        _,
        v,
        b,
        x,
        w,
        S,
        l,
        q,
        e,
        i,
        d
    ])if (I.error) throw I.error;
    const {data:c,error:R}=await s.rpc("paxi_admin_context",{p_admin_user_id:p});
    if (R) throw R;
    return {
        admin: {
            user_id: p,
            role: c?.role ?? null,
            enabled: !!c?.enabled
        },
        system: {
            total_customers: _.count ?? 0,
            active_customers: v.count ?? 0,
            kyc_pending: b.count ?? 0,
            support_open: x.count ?? 0,
            disputes_open: w.count ?? 0,
            risk_open: S.count ?? 0,
            unknown_bank_submissions: l.count ?? 0,
            reconciliation_alerts: q.count ?? 0,
            savings_goals_active: e.count ?? 0,
            autosave_active: i.count ?? 0
        },
        paystack: {
            mode: Y(),
            secret_configured: false,
            live_activation_requires_provider_webhook_check: !0
        },
        services: (d.data ?? []).map(service => /paystack|ninja/i.test(String(service.component)) ? {...service,status:"disabled",message:/ninja/i.test(String(service.component)) ? "Manual KYC review is active. Ninja KYC is disabled." : "Paystack is disabled."} : service),
        generated_at: new Date().toISOString()
    };
}
async function ne(s, p) {
    const v = `%${P(p)}%`, b = await Promise.all([
        s.from("profiles").select("id,name,email,paxi_account_number,tier,account_status,kyc_status,created_at,updated_at").ilike("name", v).limit(10),
        s.from("profiles").select("id,name,email,paxi_account_number,tier,account_status,kyc_status,created_at,updated_at").ilike("email", v).limit(10),
        s.from("profiles").select("id,name,email,paxi_account_number,tier,account_status,kyc_status,created_at,updated_at").ilike("paxi_account_number", v).limit(10)
    ]);
    for (const w of b)if (w.error) throw w.error;
    const x = new Map;
    for (const w of b)for (const S of w.data ?? [])x.set(String(S.id), S);
    return {
        query: p,
        customers: Array.from(x.values()).slice(0, 20)
    };
}
async function se(s, p, adminId) {
    const {data:kycAccess,error:kycAccessError}=await s.rpc("paxi_admin_authorize",{p_admin_user_id:adminId,p_operation:"review_kyc"});
    if(kycAccessError)throw kycAccessError;
    const [_, v, b, x, w, S, l, q, e, i, d, c] = await Promise.all([
        s.from("profiles").select("id,name,email,paxi_account_number,tier,account_status,kyc_status,kyc_submitted_at,kyc_verified_at,created_at,updated_at").eq("id", p).maybeSingle(),
        s.from("paxi_wallets").select("id,currency,available_balance_minor,held_balance_minor,status,created_at,updated_at").eq("user_id", p).eq("currency", "NGN").limit(5),
        s.from("paxi_transactions").select("id,actor_user_id,sender_user_id,recipient_user_id,transaction_type,status,amount_minor,fee_minor,total_minor,currency,public_reference,provider_reference,note,description,failure_reason,created_at,completed_at,updated_at").or(`actor_user_id.eq.${p},sender_user_id.eq.${p},recipient_user_id.eq.${p}`).order("created_at", {
            ascending: !1
        }).limit(30),
        s.from("paxi_support_cases").select("id,reference,category,subject,status,priority,assigned_to,response_due_at,next_customer_update_at,created_at,updated_at,resolved_at,resolution_code").eq("user_id", p).order("created_at", {
            ascending: !1
        }).limit(12),
        s.from("paxi_transaction_disputes").select("id,complaint_reference,transaction_reference,claim_type,status,priority,assigned_to,response_due_at,investigation_due_at,next_customer_update_at,created_at,updated_at,resolved_at,resolution_code,provisional_credit_status,risk_score,risk_decision").eq("user_id", p).order("created_at", {
            ascending: !1
        }).limit(12),
        s.from("paxi_risk_cases").select("id,risk_decision_id,operation,status,priority,reason_codes,assigned_to,resolution_code,created_at,updated_at,resolved_at").eq("user_id", p).order("created_at", {
            ascending: !1
        }).limit(12),
        s.from("paxi_savings_goals").select("id,name,goal_type,target_amount_minor,target_date,lock_start_at,maturity_at,balance_minor,status,created_at,updated_at,closed_at").eq("user_id", p).order("created_at", {
            ascending: !1
        }).limit(20),
        s.from("paxi_savings_auto_save").select("id,goal_id,amount_minor,frequency,weekday,day_of_month,timezone,status,next_run_at,last_run_at,last_result,created_at,updated_at").eq("user_id", p).order("created_at", {
            ascending: !1
        }).limit(20),
        s.from("paxi_spend_save_rules").select("id,goal_id,percentage,minimum_spend_minor,maximum_save_per_transaction_minor,daily_save_limit_minor,monthly_save_limit_minor,status,created_at,updated_at").eq("user_id", p).maybeSingle(),
        kycAccess===true ? s.from("kyc_submissions").select("id,legal_name,dob,residential_address,id_type,id_number_last4,kyc_verification_method,face_submitted_at,face_authenticity_status,face_checked_at,identity_check_status,identity_provider,identity_provider_reference,identity_checked_at,status,rejection_reason,created_at,updated_at,reviewed_by,reviewed_at").eq("user_id", p).order("created_at", {
            ascending: !1
        }).limit(5) : {data:[],error:null},
        s.from("paxi_audit_logs").select("id,actor_user_id,action,entity_type,entity_id,metadata,created_at").eq("actor_user_id", p).order("created_at", {
            ascending: !1
        }).limit(30),
        s.from("paxi_audit_logs").select("id,actor_user_id,action,entity_type,entity_id,metadata,created_at").eq("entity_id", p).order("created_at", {
            ascending: !1
        }).limit(30)
    ]);
    for (const I of [
        _,
        v,
        b,
        x,
        w,
        S,
        l,
        q,
        e,
        i,
        d,
        c
    ])if (I.error) throw I.error;
    const R = new Map;
    for (const I of [
        ...d.data ?? [],
        ...c.data ?? []
    ])R.set(String(I.id), I);
    return {
        profile: _.data ?? null,
        wallet: v.data?.[0] ?? null,
        transactions: b.data ?? [],
        support_cases: x.data ?? [],
        disputes: w.data ?? [],
        risk_cases: S.data ?? [],
        savings_goals: l.data ?? [],
        auto_save: q.data ?? [],
        spend_save: e.data ?? null,
        kyc_submissions: i.data ?? [],
        audit: Array.from(R.values()).sort((I, C)=>String(C.created_at).localeCompare(String(I.created_at))).slice(0, 50)
    };
}
async function oe(s, p) {
    const v = `%${P(p)}%`, b = F(p) ? [
        await s.from("paxi_transactions").select("id,actor_user_id,sender_user_id,recipient_user_id,transaction_type,status,amount_minor,fee_minor,total_minor,currency,public_reference,provider_reference,note,description,failure_reason,created_at,completed_at,updated_at").eq("id", p).limit(10)
    ] : await Promise.all([
        s.from("paxi_transactions").select("id,actor_user_id,sender_user_id,recipient_user_id,transaction_type,status,amount_minor,fee_minor,total_minor,currency,public_reference,provider_reference,note,description,failure_reason,created_at,completed_at,updated_at").ilike("public_reference", v).order("created_at", {
            ascending: !1
        }).limit(10),
        s.from("paxi_transactions").select("id,actor_user_id,sender_user_id,recipient_user_id,transaction_type,status,amount_minor,fee_minor,total_minor,currency,public_reference,provider_reference,note,description,failure_reason,created_at,completed_at,updated_at").ilike("provider_reference", v).order("created_at", {
            ascending: !1
        }).limit(10),
        s.from("paxi_transactions").select("id,actor_user_id,sender_user_id,recipient_user_id,transaction_type,status,amount_minor,fee_minor,total_minor,currency,public_reference,provider_reference,note,description,failure_reason,created_at,completed_at,updated_at").ilike("description", v).order("created_at", {
            ascending: !1
        }).limit(10)
    ]);
    for (const e of b)if (e.error) throw e.error;
    const x = new Map;
    for (const e of b)for (const i of e.data ?? [])x.set(String(i.id), i);
    const w = Array.from(x.values()).sort((e, i)=>String(i.created_at).localeCompare(String(e.created_at))).slice(0, 25), S = Array.from(new Set(w.flatMap((e)=>[
            e.actor_user_id,
            e.sender_user_id,
            e.recipient_user_id
        ]).filter(Boolean).map(String))), l = S.length ? await s.from("profiles").select("id,name,email,paxi_account_number").in("id", S) : {
        data: [],
        error: null
    };
    if (l.error) throw l.error;
    const q = w.length ? await s.from("paxi_bank_transfer_attempts").select("id,user_id,paxi_reference,provider_reference,provider_transfer_id,amount_minor,fee_minor,total_minor,currency,recipient_bank_name,recipient_account_name,recipient_account_last4,status,provider_status,failure_reason,created_at,submitted_at,completed_at,submission_unknown_at,last_reconciliation_at,last_reconciliation_reason").in("paxi_reference", w.map((e)=>String(e.public_reference)).filter(Boolean)).limit(25) : {
        data: [],
        error: null
    };
    if (q.error) throw q.error;
    return {
        query: p,
        transactions: w,
        profiles: l.data ?? [],
        bank_transfer_attempts: q.data ?? []
    };
}
async function _e(s) {
    const { data: p, error: _ } = await s.from("paxi_audit_logs").select("id,actor_user_id,action,entity_type,entity_id,metadata,created_at").order("created_at", {
        ascending: !1
    }).limit(80);
    if (_) throw _;
    const v = Array.from(new Set((p ?? []).map((w)=>w.actor_user_id).filter(Boolean).map(String))), b = v.length ? await s.from("profiles").select("id,name,email").in("id", v) : {
        data: [],
        error: null
    };
    if (b.error) throw b.error;
    const x = new Map((b.data ?? []).map((w)=>[
            String(w.id),
            w
        ]));
    return {
        events: (p ?? []).map((w)=>({
                ...w,
                actor: x.get(String(w.actor_user_id)) ?? null
            }))
    };
}
Deno.serve(async (s)=>{
    const p = U(s.headers.get("origin")), _ = re(p);
    if (s.method === "OPTIONS") return p && !_ ? m({
        error: "Origin not allowed"
    }, 403) : new Response(null, {
        status: 204,
        headers: B(_)
    });
    if (s.method !== "POST") return m({
        error: "Method not allowed"
    }, 405, _);
    const v = Deno.env.get("SUPABASE_URL"), b = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY"), x = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!v || !b || !x) return console.error("admin_gateway_not_configured"), m({
        error: "Administrative service unavailable"
    }, 503, _);
    if (p && !_) return m({
        error: "Origin not allowed"
    }, 403, _);
    const w = s.headers.get("authorization");
    if (!w?.startsWith("Bearer ")) return m({
        error: "Authentication required"
    }, 401, _);
    const S = $(v, b, {
        global: {
            headers: {
                Authorization: w
            }
        },
        auth: {
            persistSession: !1,
            autoRefreshToken: !1,
            detectSessionInUrl: !1
        }
    }), { data: l, error: q } = await S.auth.getUser();
    if (q || !l.user) return m({
        error: "Authentication required"
    }, 401, _);
    let e;
    try {
        const t = await s.json();
        if (!t || typeof t != "object" || Array.isArray(t)) return m({
            error: "Invalid request"
        }, 400, _);
        e = t;
    } catch  {
        return m({
            error: "Invalid request"
        }, 400, _);
    }
    const i = typeof e.operation === "string" ? e.operation.trim() : "";
    if (!Q.has(i)) return m({
        error: "Unsupported administrative operation"
    }, 400, _);
    let claims = {};
    try { claims=JSON.parse(atob(w.slice(7).split(".")[1].replace(/-/g,"+").replace(/_/g,"/"))); } catch {}
    if (l.user.is_anonymous || !f(claims.session_id)) return m({error:"Sign in again to use the admin panel",code:"SESSION_EXPIRED"},401,_);
    if (i !== "admin_context" && claims.aal !== "aal2") return m({error:"Complete two-factor verification before opening the admin panel",code:"MFA_REQUIRED"},403,_);
    const d = f(e.correlation_id) ?? crypto.randomUUID(), c = $(v, x, {
        auth: {
            persistSession: !1,
            autoRefreshToken: !1,
            detectSessionInUrl: !1
        }
    }), R = new Set([
        "founder_overview",
        "founder_customer_search",
        "founder_customer_detail",
        "founder_transaction_search",
        "founder_audit_feed"
    ]), I = [
        "admin_team_list",
        "admin_team_set_role",
        "ops_assign_case_to_user"
    ].includes(i) ? "manage_staff" : [
        "reward_settings_get",
        "reward_settings_update",
        "reward_coupon_issue",
        "coupon_list",
        "coupon_create",
        "coupon_update",
        "coupon_redemptions"
    ].includes(i) ? "manage_rewards" : ["reconciliation_snapshot","reconciliation_list"].includes(i) ? "manage_reconciliation" : ["risk_list_cases","risk_transition_case"].includes(i) ? "manage_risk" : i === "refund_request" ? "manage_cases" : i === "refund_execute" ? "reverse_transaction" : i === "refund_list" ? "view_financial" : i === "set_account_status" ? "freeze_account" : [
        "admin_context"
    ].includes(i) ? "view_admin_context" : [
        "admin_kyc_tier_queue",
        "admin_kyc_tier_detail",
        "review_kyc_tier",
        "admin_kyc_queue",
        "admin_kyc_detail"
    ].includes(i) ? "review_kyc" : [
        "admin_support_inbox",
        "admin_support_conversation"
    ].includes(i) ? "manage_cases" : R.has(i) ? i === "founder_audit_feed" ? "view_audit" : "view_financial" : [
        "admin_console_snapshot",
        "admin_virtual_accounts_list",
        "admin_transaction_queue"
    ].includes(i) ? "view_financial" : [
        "admin_webhook_health",
        "admin_notification_feed"
    ].includes(i) ? "view_audit" : i, { data: C, error: H } = await c.rpc("paxi_admin_authorize", {
        p_admin_user_id: l.user.id,
        p_operation: I
    });
    if (H || C !== !0) return console.warn("admin_gateway_denied", {
        operation: i,
        correlation_id: d
    }), m({
        error: "Administrative authorization required",
        correlation_id: d
    }, 403, _);
    const {data:sessionValid,error:sessionError}=await c.rpc("paxi_admin_validate_session",{p_admin_user_id:l.user.id,p_session_id:f(claims.session_id)});
    if(sessionError)return m({error:"Administrative session could not be verified",code:"SESSION_CHECK_FAILED",correlation_id:d},503,_);
    if(sessionValid!==true)return m({error:"Your admin session expired or the account is unavailable. Sign in again.",code:"SESSION_EXPIRED",correlation_id:d},401,_);
    const { data: W, error: V } = await c.rpc("paxi_rate_limit_consume", {
        p_subject_user_id: l.user.id,
        p_operation: `admin:${i}`,
        p_limit: 10,
        p_window_seconds: 60
    });
    if (V || W !== !0) return m({
        error: "Too many administrative requests",
        correlation_id: d
    }, 429, _);
    let u = null, N = f(e.target_user_id), O = null, M = f(e.wallet_id), T = K(e.amount_minor), h = k(e.reason), L = "success";
    try {
        if (i === "ops_queue_snapshot") u = await c.rpc("paxi_admin_queue_snapshot", {
            p_admin_user_id: l.user.id
        }).then(({ data: t, error: r })=>{
            if (r) throw r;
            return t;
        });
        else if (i === "ops_list_cases") {
            const t = typeof e.case_type === "string" ? e.case_type.trim().toLowerCase() : "all", r = typeof e.status === "string" ? e.status.trim().toLowerCase() : "all", a = typeof e.limit === "number" && Number.isSafeInteger(e.limit) ? Math.max(1, Math.min(100, e.limit)) : 50, { data: o, error: n } = await c.rpc("paxi_admin_list_cases", {
                p_admin_user_id: l.user.id,
                p_case_type: t,
                p_status: r,
                p_limit: a
            });
            if (n) throw n;
            u = o;
        } else if (i === "ops_transition_case") {
            const t = typeof e.case_type === "string" ? e.case_type.trim().toLowerCase() : "", r = f(e.case_id), a = typeof e.status === "string" ? e.status.trim().toLowerCase() : "";
            if (!r || !N || !h || ![
                "support",
                "dispute"
            ].includes(t) || ![
                "open",
                "in_review",
                "waiting_on_customer",
                "resolved",
                "closed"
            ].includes(a)) return m({
                error: "Invalid case transition",
                correlation_id: d
            }, 400, _);
            const { data: o, error: n } = await c.rpc("paxi_admin_transition_case", {
                p_admin_user_id: l.user.id,
                p_case_type: t,
                p_case_id: r,
                p_new_status: a,
                p_reason: h,
                p_correlation_id: d
            });
            if (n) throw n;
            u = o;
        } else if (i === "ops_add_case_note") {
            const t = typeof e.case_type === "string" ? e.case_type.trim().toLowerCase() : "", r = f(e.case_id), a = f(e.user_id), o = k(e.message, 2e3);
            if (!r || !a || !o || ![
                "support",
                "dispute"
            ].includes(t)) return m({
                error: "Invalid case note",
                correlation_id: d
            }, 400, _);
            const { data: n, error: y } = await c.rpc("paxi_admin_add_case_note", {
                p_admin_user_id: l.user.id,
                p_case_type: t,
                p_case_id: r,
                p_user_id: a,
                p_message: o,
                p_correlation_id: d
            });
            if (y) throw y;
            u = n;
        } else if (i === "ops_reply_customer") {
            const t = f(e.case_id), r = f(e.user_id), a = k(e.message, 2e3);
            if (!t || !r || !a) return m({
                error: "Invalid customer reply",
                correlation_id: d
            }, 400, _);
            const { data: o, error: n } = await c.rpc("paxi_admin_reply_support_case", {
                p_admin_user_id: l.user.id,
                p_case_id: t,
                p_user_id: r,
                p_message: a,
                p_correlation_id: d
            });
            if (n) throw n;
            u = o;
        } else if (i === "ops_mark_evidence") {
            const t = f(e.evidence_id), r = typeof e.status === "string" ? e.status.trim().toLowerCase() : "";
            if (!t || !h || ![
                "clean",
                "rejected"
            ].includes(r)) return m({
                error: "Invalid evidence review",
                correlation_id: d
            }, 400, _);
            const { data: a, error: o } = await c.rpc("paxi_admin_mark_evidence_scan", {
                p_admin_user_id: l.user.id,
                p_evidence_id: t,
                p_status: r,
                p_reason: h,
                p_correlation_id: d
            });
            if (o) throw o;
            u = a;
        } else if (i === "ops_assign_case") {
            const t = typeof e.case_type === "string" ? e.case_type.trim().toLowerCase() : "", r = f(e.case_id), a = e.assign_to_self === !0;
            if (!r || ![
                "support",
                "dispute",
                "risk"
            ].includes(t)) return m({
                error: "Invalid case assignment",
                correlation_id: d
            }, 400, _);
            const { data: o, error: n } = await c.rpc("paxi_admin_assign_case", {
                p_admin_user_id: l.user.id,
                p_case_type: t,
                p_case_id: r,
                p_assign_to_self: a,
                p_correlation_id: d
            });
            if (n) throw n;
            u = o;
        } else if (i === "ops_assign_case_to_user") {
            const t = typeof e.case_type === "string" ? e.case_type.trim().toLowerCase() : "", r = f(e.case_id), a = f(e.target_admin_user_id);
            if (!r || !a || t !== "support") return m({
                error: "Invalid support assignment",
                correlation_id: d
            }, 400, _);
            const { data: o, error: n } = await c.rpc("paxi_admin_assign_case_to_user", {
                p_admin_user_id: l.user.id,
                p_case_type: t,
                p_case_id: r,
                p_target_admin_user_id: a,
                p_correlation_id: d
            });
            if (n) throw n;
            u = o;
        } else if (i === "admin_team_list") {
            const { data: t, error: r } = await c.rpc("paxi_admin_list_team", {
                p_admin_user_id: l.user.id
            });
            if (r) throw r;
            u = {
                team: t || []
            };
        } else if (i === "admin_team_set_role") {
            const t = f(e.target_user_id), r = typeof e.role === "string" ? e.role.trim().toUpperCase() : "", a = e.enabled === !0;
            if (!t || ![
                "SUPER_ADMIN",
                "ADMIN",
                "FINANCE_ADMIN",
                "SUPPORT",
                "COMPLIANCE",
                "OPERATIONS",
                "FINANCE",
                "CUSTOMER_CARE",
                "KYC_REVIEWER",
                "ANALYST",
                "TECHNICAL_ADMIN"
            ].includes(r)) return m({
                error: "Invalid admin role change",
                correlation_id: d
            }, 400, _);
            const { data: o, error: n } = await c.rpc("paxi_admin_set_team_role", {
                p_admin_user_id: l.user.id,
                p_target_user_id: t,
                p_role: r,
                p_enabled: a,
                p_correlation_id: d
            });
            if (n) throw n;
            u = o;
        } else if (i === "reward_settings_get") {
            const { data: t, error: r } = await c.rpc("paxi_admin_get_reward_settings", {
                p_admin_user_id: l.user.id
            });
            if (r) throw r;
            u = t;
        } else if (i === "reward_settings_update") {
            if (!e.settings || typeof e.settings !== "object" || Array.isArray(e.settings)) return m({
                error: "Invalid reward settings",
                correlation_id: d
            }, 400, _);
            const { data: t, error: r } = await c.rpc("paxi_admin_update_reward_settings", {
                p_admin_user_id: l.user.id,
                p_settings: e.settings,
                p_correlation_id: d
            });
            if (r) throw r;
            u = t;
        } else if (i === "reward_coupon_issue") {
            const t = f(e.target_user_id), r = K(e.amount_minor), a = typeof e.expiry_days === "number" && Number.isSafeInteger(e.expiry_days) ? e.expiry_days : null, o = k(e.reason, 500);
            if (!t || !r || !a || !o || a < 1 || a > 365) return m({
                error: "Invalid reward coupon request",
                correlation_id: d
            }, 400, _);
            const { data: n, error: y } = await c.rpc("paxi_admin_issue_reward_coupon", {
                p_admin_user_id: l.user.id,
                p_target_user_id: t,
                p_amount_minor: r,
                p_expiry_days: a,
                p_reason: o,
                p_correlation_id: d
            });
            if (y) throw y;
            u = n, N = t;
        } else if (i === "risk_list_cases") {
            const t = typeof e.status === "string" ? e.status.trim().toLowerCase() : "all", r = typeof e.limit === "number" && Number.isSafeInteger(e.limit) ? Math.max(1, Math.min(200, e.limit)) : 100, { data: a, error: o } = await c.rpc("paxi_admin_list_risk_cases", {
                p_admin_user_id: l.user.id,
                p_status: t,
                p_limit: r
            });
            if (o) throw o;
            u = a;
        } else if (i === "risk_transition_case") {
            const t = f(e.case_id), r = typeof e.status === "string" ? e.status.trim().toLowerCase() : "";
            if (!t || !h || ![
                "open",
                "in_review",
                "resolved",
                "closed"
            ].includes(r)) return m({
                error: "Invalid risk-case transition",
                correlation_id: d
            }, 400, _);
            const { data: a, error: o } = await c.rpc("paxi_admin_transition_risk_case", {
                p_admin_user_id: l.user.id,
                p_case_id: t,
                p_new_status: r,
                p_reason: h,
                p_correlation_id: d
            });
            if (o) throw o;
            u = a;
        } else if (i === "reconciliation_snapshot") {
            const { data: t, error: r } = await c.rpc("paxi_admin_reconciliation_snapshot", {
                p_admin_user_id: l.user.id
            });
            if (r) throw r;
            u = t;
        } else if (i === "reconciliation_list") {
            const t = typeof e.status === "string" ? e.status.trim().toLowerCase() : "all", r = typeof e.limit === "number" && Number.isSafeInteger(e.limit) ? Math.max(1, Math.min(200, e.limit)) : 100, { data: a, error: o } = await c.rpc("paxi_admin_list_reconciliation", {
                p_admin_user_id: l.user.id,
                p_status: t,
                p_limit: r
            });
            if (o) throw o;
            u = a;
        } else if (i === "founder_overview") u = await ie(c, l.user.id);
        else if (i === "founder_customer_search") {
            const t = D(e.query);
            if (!t) return m({
                error: "Enter at least 2 characters to search customers",
                correlation_id: d
            }, 400, _);
            u = await ne(c, t);
        } else if (i === "founder_customer_detail") {
            const t = f(e.target_user_id);
            if (!t) return m({
                error: "Invalid customer",
                correlation_id: d
            }, 400, _);
            u = await se(c, t, l.user.id);
        } else if (i === "founder_transaction_search") {
            const t = D(e.query);
            if (!t) return m({
                error: "Enter at least 2 characters to search transactions",
                correlation_id: d
            }, 400, _);
            u = await oe(c, t);
        } else if (i === "founder_audit_feed") u = await _e(c);
        else if (i === "admin_context") {
            const { data: t, error: r } = await c.rpc("paxi_admin_context", {
                p_admin_user_id: l.user.id
            });
            if (r) throw r;
            u = t;
        } else if (i === "admin_kyc_tier_queue") {
            const rows=await c.from("kyc_tier_submissions").select("id,user_id,target_tier,id_type,id_number_last4,status,rejection_reason,created_at").eq("status","pending").order("created_at").limit(100);
            if(rows.error)throw rows.error;
            u={items:rows.data??[]};
        } else if (i === "admin_kyc_tier_detail" || i === "review_kyc_tier") {
            const id=f(e.submission_id);
            if(!id)return m({error:"Invalid tier submission",correlation_id:d},400,_);
            const row=await c.from("kyc_tier_submissions").select("id,user_id,target_tier,id_type,id_number_last4,documents,address_document_type,source_of_funds,status,rejection_reason,created_at").eq("id",id).maybeSingle();
            if(row.error)throw row.error;if(!row.data)return m({error:"Tier submission not found",correlation_id:d},404,_);
            const record=row.data;
            const kinds=record.target_tier===2?["selfie"]:["id_front","proof_of_address"];
            const documents=[];
            for(const kind of kinds){
                const path=String(record.documents?.[kind]||"");
                if(!path.startsWith(`${record.user_id}/tier${record.target_tier}/`)||path.includes(".."))throw new Error("Invalid tier document reference");
                const file=await c.storage.from("paxi-kyc-documents").download(path);
                if(file.error||!file.data||file.data.size<512||file.data.size>5242880)throw new Error("Tier document unavailable");
                if(i==="admin_kyc_tier_detail"){
                    const signed=await c.storage.from("paxi-kyc-documents").createSignedUrl(path,180);
                    if(signed.error||!signed.data?.signedUrl)throw new Error("Tier document unavailable");
                    documents.push({kind,url:signed.data.signedUrl});
                }
            }
            N=record.user_id;
            if(i==="admin_kyc_tier_detail"){
                const {documents:privatePaths,...summary}=record;
                u={...summary,documents,expires_at:new Date(Date.now()+170000).toISOString()};
            }else{
                const decision=String(e.decision||"").trim().toLowerCase();
                const reason=typeof e.reason==="string"?e.reason.trim().slice(0,240):"";
                if(!["approve","reject","resubmit"].includes(decision)||((decision!=="approve")&&reason.length<5))return m({error:"Choose a decision and provide a reason",correlation_id:d},400,_);
                if(decision==="approve"&&(!e.checks||e.checks.identity_matches!==true||e.checks.documents_readable!==true||e.checks.requirements_met!==true))return m({error:"Complete every tier review check before approval",correlation_id:d},409,_);
                const result=await c.rpc("paxi_admin_decide_kyc_tier",{p_admin_user_id:l.user.id,p_submission_id:id,p_decision:decision,p_reason:reason||"Approved after manual tier review",p_correlation_id:d});
                if(result.error)throw result.error;u=result.data;
            }
        } else if (i === "admin_kyc_queue") {
            const t = typeof e.limit === "number" && Number.isSafeInteger(e.limit) ? Math.max(1, Math.min(200, e.limit)) : 100, { data: r, error: a } = await c.rpc("paxi_admin_list_kyc_queue", {
                p_admin_user_id: l.user.id,
                p_limit: t
            });
            if (a) throw a;
            u = r;
        } else if (i === "admin_kyc_detail") {
            const t = f(e.submission_id);
            if (!t) return m({
                error: "Invalid KYC submission",
                correlation_id: d
            }, 400, _);
            const { data: r, error: a } = await c.rpc("paxi_admin_get_kyc_detail", {
                p_admin_user_id: l.user.id,
                p_submission_id: t
            });
            if (a) throw a;
            const flags=await c.from("kyc_submissions").select("photo_evidence_required,user_id").eq("id",t).maybeSingle();
            if(flags.error)throw flags.error;
            const evidence=await c.from("paxi_kyc_photo_evidence").select("user_id,documents,created_at").eq("submission_id",t).maybeSingle();
            if(evidence.error)throw evidence.error;
            let photoEvidence=null;
            if(evidence.data){
                if(evidence.data.user_id!==flags.data?.user_id)throw new Error("Photo owner mismatch");
                const labels={selfie:"Applicant portrait",nin_front:"NIN document front",nin_back:"NIN document back"};
                const photos=[];
                for(const kind of ["selfie","nin_front","nin_back"]){
                    const path=String(evidence.data.documents?.[kind]?.path||"");
                    if(!path.startsWith(`${evidence.data.user_id}/manual/`)||path.includes("..")||!path.endsWith(".jpg"))throw new Error("Invalid photo evidence");
                    const signed=await c.storage.from("paxi-kyc-photos").createSignedUrl(path,180);
                    if(signed.error||!signed.data?.signedUrl)throw new Error("Photo evidence unavailable");
                    photos.push({kind,label:labels[kind],url:signed.data.signedUrl});
                }
                const access=await c.from("paxi_kyc_photo_access_log").insert({submission_id:t,actor_user_id:l.user.id});
                if(access.error)throw access.error;
                const viewedAt=new Date().toISOString();
                const viewed=await c.from("paxi_kyc_photo_evidence").update({viewed_by:l.user.id,viewed_at:viewedAt}).eq("submission_id",t);
                if(viewed.error)throw viewed.error;
                photoEvidence={photos,expires_at:new Date(Date.now()+170000).toISOString()};
            }
            u = {...r,photo_evidence_required:flags.data?.photo_evidence_required===true,photo_evidence:photoEvidence};
        } else if (i === "admin_support_inbox") {
            const t = typeof e.status === "string" ? e.status.trim().toLowerCase() : "all", r = typeof e.assignee === "string" ? e.assignee.trim().toLowerCase() : "all", a = typeof e.limit === "number" && Number.isSafeInteger(e.limit) ? Math.max(1, Math.min(200, e.limit)) : 100, { data: o, error: n } = await c.rpc("paxi_admin_list_support_inbox", {
                p_admin_user_id: l.user.id,
                p_status: t,
                p_assignee: r,
                p_limit: a
            });
            if (n) throw n;
            u = o;
        } else if (i === "admin_support_conversation") {
            const t = f(e.case_id);
            if (!t) return m({
                error: "Invalid support case",
                correlation_id: d
            }, 400, _);
            const { data: r, error: a } = await c.rpc("paxi_admin_get_support_conversation", {
                p_admin_user_id: l.user.id,
                p_case_id: t
            });
            if (a) throw a;
            u = r, N = r && typeof r === "object" && "case" in r && r.case && typeof r.case === "object" && "user_id" in r.case ? f(r.case.user_id) : null;
        } else if (i === "coupon_list") {
            const t = typeof e.status === "string" ? e.status.trim().toLowerCase() : "all", r = typeof e.limit === "number" && Number.isSafeInteger(e.limit) ? Math.max(1, Math.min(200, e.limit)) : 100, { data: a, error: o } = await c.rpc("paxi_admin_list_coupons", {
                p_admin_user_id: l.user.id,
                p_status: t,
                p_limit: r
            });
            if (o) throw o;
            u = a;
        } else if (i === "coupon_create") {
            const t = k(e.code, 40)?.toUpperCase() ?? null, r = k(e.name, 120), a = typeof e.coupon_type === "string" ? e.coupon_type.trim().toLowerCase() : "", o = typeof e.benefit_minor === "number" && Number.isSafeInteger(e.benefit_minor) ? e.benefit_minor : null, n = typeof e.percentage_bps === "number" && Number.isSafeInteger(e.percentage_bps) ? e.percentage_bps : null, y = typeof e.max_discount_minor === "number" && Number.isSafeInteger(e.max_discount_minor) ? e.max_discount_minor : null, g = typeof e.min_transaction_minor === "number" && Number.isSafeInteger(e.min_transaction_minor) ? e.min_transaction_minor : 0, A = typeof e.max_redemptions === "number" && Number.isSafeInteger(e.max_redemptions) ? e.max_redemptions : null, j = typeof e.max_redemptions_per_user === "number" && Number.isSafeInteger(e.max_redemptions_per_user) ? e.max_redemptions_per_user : 1, E = typeof e.starts_at === "string" && e.starts_at ? e.starts_at : new Date().toISOString(), G = typeof e.expires_at === "string" && e.expires_at ? e.expires_at : null;
            if (!t || !r || ![
                "fixed_discount",
                "percentage_discount",
                "service_discount",
                "fee_waiver",
                "new_user",
                "referral",
                "campaign",
                "first_transaction",
                "limited_use"
            ].includes(a) || o === null && n === null && a !== "fee_waiver") return m({
                error: "Invalid coupon request",
                correlation_id: d
            }, 400, _);
            const { data: J, error: z } = await c.rpc("paxi_admin_create_coupon", {
                p_admin_user_id: l.user.id,
                p_code: t,
                p_name: r,
                p_coupon_type: a,
                p_benefit_minor: o,
                p_percentage_bps: n,
                p_max_discount_minor: y,
                p_service_category: typeof e.service_category === "string" ? e.service_category : null,
                p_min_transaction_minor: g,
                p_max_redemptions: A,
                p_max_redemptions_per_user: j,
                p_starts_at: E,
                p_expires_at: G,
                p_first_transaction_only: e.first_transaction_only === !0,
                p_new_user_only: e.new_user_only === !0,
                p_correlation_id: d
            });
            if (z) throw z;
            u = J;
        } else if (i === "coupon_update") {
            const t = f(e.coupon_id);
            if (!t) return m({
                error: "Invalid coupon",
                correlation_id: d
            }, 400, _);
            const r = typeof e.starts_at === "string" && e.starts_at ? e.starts_at : null, a = typeof e.expires_at === "string" && e.expires_at ? e.expires_at : null, { data: o, error: n } = await c.rpc("paxi_admin_update_coupon", {
                p_admin_user_id: l.user.id,
                p_coupon_id: t,
                p_name: k(e.name, 120) ?? "Coupon",
                p_description: typeof e.description === "string" ? e.description : null,
                p_benefit_minor: typeof e.benefit_minor === "number" && Number.isSafeInteger(e.benefit_minor) ? e.benefit_minor : null,
                p_percentage_bps: typeof e.percentage_bps === "number" && Number.isSafeInteger(e.percentage_bps) ? e.percentage_bps : null,
                p_max_discount_minor: typeof e.max_discount_minor === "number" && Number.isSafeInteger(e.max_discount_minor) ? e.max_discount_minor : null,
                p_service_category: typeof e.service_category === "string" ? e.service_category : null,
                p_min_transaction_minor: typeof e.min_transaction_minor === "number" && Number.isSafeInteger(e.min_transaction_minor) ? e.min_transaction_minor : 0,
                p_max_redemptions: typeof e.max_redemptions === "number" && Number.isSafeInteger(e.max_redemptions) ? e.max_redemptions : null,
                p_max_redemptions_per_user: typeof e.max_redemptions_per_user === "number" && Number.isSafeInteger(e.max_redemptions_per_user) ? e.max_redemptions_per_user : 1,
                p_starts_at: r,
                p_expires_at: a,
                p_status: typeof e.status === "string" ? e.status : "active",
                p_first_transaction_only: e.first_transaction_only === !0,
                p_new_user_only: e.new_user_only === !0,
                p_correlation_id: d
            });
            if (n) throw n;
            u = o;
        } else if (i === "coupon_redemptions") {
            const t = e.coupon_id ? f(e.coupon_id) : null, r = typeof e.status === "string" ? e.status.trim().toLowerCase() : "all", a = typeof e.limit === "number" && Number.isSafeInteger(e.limit) ? Math.max(1, Math.min(200, e.limit)) : 100, { data: o, error: n } = await c.rpc("paxi_admin_list_coupon_redemptions", {
                p_admin_user_id: l.user.id,
                p_coupon_id: t,
                p_status: r,
                p_limit: a
            });
            if (n) throw n;
            u = o;
        } else if (i === "paystack_reconciliation_enrich") {
            const t = k(e.provider_reference, 100), r = k(e.event_type, 80), a = k(e.paxi_reference, 80), o = typeof e.provider_fee_minor === "number" && Number.isSafeInteger(e.provider_fee_minor) ? e.provider_fee_minor : null, n = typeof e.actual_settlement_minor === "number" && Number.isSafeInteger(e.actual_settlement_minor) ? e.actual_settlement_minor : null, y = k(e.evidence_source, 120);
            if (!t) return m({
                error: "Provider reference is required",
                correlation_id: d
            }, 400, _);
            const { data: g, error: A } = await c.rpc("paxi_enrich_paystack_reconciliation", {
                p_provider_reference: t,
                p_event_type: r,
                p_paxi_reference: a,
                p_actual_settlement_minor: n,
                p_provider_fee_minor: o,
                p_evidence_source: y || "finance_settlement_import"
            });
            if (A) throw A;
            u = g;
        } else if (i === "refund_list") {
            const t = typeof e.status === "string" ? e.status.trim().toLowerCase() : "all", r = typeof e.limit === "number" && Number.isSafeInteger(e.limit) ? Math.max(1, Math.min(200, e.limit)) : 100, { data: a, error: o } = await c.rpc("paxi_admin_list_refund_requests", {
                p_admin_user_id: l.user.id,
                p_status: t,
                p_limit: r
            });
            if (o) throw o;
            u = a;
        } else if (i === "refund_request") {
            const t = f(e.transaction_id), r = typeof e.amount_minor === "number" && Number.isSafeInteger(e.amount_minor) ? e.amount_minor : null;
            if (!t || !r || !h) return m({
                error: "Invalid refund request",
                correlation_id: d
            }, 400, _);
            const { data: a, error: o } = await c.rpc("paxi_admin_request_refund", {
                p_admin_user_id: l.user.id,
                p_transaction_id: t,
                p_amount_minor: r,
                p_reason: h,
                p_correlation_id: d
            });
            if (o) throw o;
            u = a, O = t;
        } else if (i === "refund_execute") {
            const t = f(e.refund_request_id);
            if (!t) return m({
                error: "Invalid refund request",
                correlation_id: d
            }, 400, _);
            const { data: r, error: a } = await c.rpc("paxi_admin_execute_refund", {
                p_admin_user_id: l.user.id,
                p_refund_request_id: t,
                p_correlation_id: d
            });
            if (a) throw a;
            u = r;
        } else if (i === "admin_console_snapshot") {
            const { data: t, error: r } = await c.rpc("paxi_admin_operations_snapshot", {
                p_admin_user_id: l.user.id
            });
            if (r) throw r;
            u = t;
        } else if (i === "admin_virtual_accounts_list") {
            const t = typeof e.limit === "number" && Number.isSafeInteger(e.limit) ? Math.max(1, Math.min(100, e.limit)) : 50, r = D(e.query, 100);
            let a = c.from("paxi_virtual_accounts").select("id,user_id,provider,provider_customer_id,provider_account_id,bank_name,bank_slug,account_name,account_number,currency,status,created_at,updated_at").order("created_at", {
                ascending: !1
            }).limit(t);
            if (r) {
                const y = P(r);
                a = a.or(`user_id.eq.${F(r) ? r : "00000000-0000-0000-0000-000000000000"},account_name.ilike.%${y}%,bank_name.ilike.%${y}%`);
            }
            const { data: o, error: n } = await a;
            if (n) throw n;
            u = (o ?? []).map((y)=>{
                const g = typeof y.account_number === "string" ? y.account_number : "", A = g.length >= 4 ? `••••••${g.slice(-4)}` : "••••", { account_number: j, ...E } = y;
                return {
                    ...E,
                    account_number_masked: A
                };
            });
        } else if (i === "admin_transaction_queue") {
            const status=typeof e.status==="string"?e.status.trim().toLowerCase():"all";
            const kind=typeof e.transaction_type==="string"?e.transaction_type.trim().toLowerCase():"all";
            if(!["all","pending","processing","completed","failed","failed_pending_release","reversed","abandoned","authorized","funds_held","submitting","submission_unknown"].includes(status)||!["all","p2p_transfer","deposit","bank_transfer","savings","airtime","data","electricity","cable","adjustment","reversal","fee","card_funding"].includes(kind))return m({error:"Invalid transaction queue filter",correlation_id:d},400,_);
            const {data:queue,error:queueError}=await c.rpc("paxi_admin_transaction_queue",{p_admin_user_id:l.user.id,p_status:status,p_type:kind,p_limit:typeof e.limit==="number"&&Number.isSafeInteger(e.limit)?Math.max(1,Math.min(e.limit,100)):50});
            if(queueError)throw queueError;
            u=queue??[];
        } else if (i === "admin_webhook_health") {
            const t = new Date(Date.now() - 864e5).toISOString(), [r, a, o, n, y] = await Promise.all([
                c.from("paxi_rizpay_webhook_events").select("event_id,event_type,merchant_reference,provider_transaction_id,signature_verified,processing_status,error_message,received_at,processed_at").gte("received_at", t).order("received_at", {
                    ascending: !1
                }).limit(40),
                c.from("paxi_paystack_reconciliation_items").select("id,reconciliation_status,provider_transaction_id,provider_reference,created_at,updated_at,provider_fee_minor,expected_net_settlement_minor,actual_settlement_minor,settlement_variance_minor").order("updated_at", {
                    ascending: !1
                }).limit(40),
                c.from("paxi_virtual_account_events").select("id,provider,provider_event_id,provider_transaction_id,provider_transaction_code,provider_reference,virtual_account_reference,amount_minor,currency,user_id,deposit_id,status,created_at,updated_at").eq("provider", "flutterwave").gte("created_at", t).order("created_at", {
                    ascending: !1
                }).limit(60),
                c.from("paxi_card_funding_attempts").select("id,status,reconciliation_status,submission_unknown_reason,last_reconciliation_reason,provider_reference,provider_status,amount_minor,created_at,updated_at").in("status", [
                    "submission_unknown",
                    "processing",
                    "submitting"
                ]).order("updated_at", {
                    ascending: !1
                }).limit(40),
                c.from("kyc_submissions").select("id,user_id,status,kyc_verification_method,identity_check_status,created_at,updated_at,reviewed_at,rejection_reason").eq("kyc_verification_method", "manual_review").order("updated_at", {
                    ascending: !1
                }).limit(40)
            ]);
            for (const g of [
                r,
                a,
                o,
                n,
                y
            ])if (g.error) throw g.error;
            u = {
                since: t,
                rizpay: {
                    events: r.data ?? [],
                    received: r.data?.length ?? 0,
                    processed: (r.data ?? []).filter((g)=>g.processing_status === "processed").length,
                    failed: (r.data ?? []).filter((g)=>g.processing_status === "failed").length,
                    signature_failures: (r.data ?? []).filter((g)=>g.signature_verified === !1).length
                },
                manual_kyc: {
                    submissions: y.data ?? [],
                    received: y.data?.length ?? 0,
                    pending: (y.data ?? []).filter((g)=>[
                            "pending",
                            "face_submitted"
                        ].includes(String(g.status))).length,
                    approved: (y.data ?? []).filter((g)=>g.status === "approved").length,
                    rejected: (y.data ?? []).filter((g)=>g.status === "rejected").length
                },
                paystack: {
                    reconciliation_items: a.data ?? []
                },
                card_funding: {
                    unresolved: n.data ?? [],
                    submission_unknown: (n.data ?? []).filter((g)=>g.status === "submission_unknown").length,
                    processing: (n.data ?? []).filter((g)=>[
                            "processing",
                            "submitting"
                        ].includes(g.status)).length
                },
                flutterwave_virtual_accounts: {
                    events: o.data ?? [],
                    received: o.data?.length ?? 0,
                    completed: (o.data ?? []).filter((g)=>String(g.status).toLowerCase() === "credited").length,
                    pending: (o.data ?? []).filter((g)=>[
                            "received",
                            "pending",
                            "processing"
                        ].includes(String(g.status).toLowerCase())).length,
                    failed: (o.data ?? []).filter((g)=>[
                            "failed",
                            "rejected"
                        ].includes(String(g.status).toLowerCase())).length
                }
            };
        } else if (i === "admin_notification_feed") {
            const t = typeof e.limit === "number" && Number.isSafeInteger(e.limit) ? Math.max(1, Math.min(100, e.limit)) : 50, [r, a, o] = await Promise.all([
                c.from("paxi_security_notifications").select("id,user_id,kind,title,message,read_at,created_at").order("created_at", {
                    ascending: !1
                }).limit(t),
                c.from("paxi_utility_notifications").select("id,user_id,notification_type,metadata,created_at").order("created_at", {
                    ascending: !1
                }).limit(t),
                c.from("paxi_savings_notifications").select("id,user_id,notification_type,title,body,read_at,created_at").order("created_at", {
                    ascending: !1
                }).limit(t)
            ]);
            for (const n of [
                r,
                a,
                o
            ])if (n.error) throw n.error;
            u = {
                items: [
                    ...(r.data ?? []).map((n)=>({
                            id: n.id,
                            user_id: n.user_id,
                            channel: "security",
                            type: n.kind,
                            title: n.title,
                            message: n.message,
                            read_at: n.read_at,
                            created_at: n.created_at
                        })),
                    ...(a.data ?? []).map((n)=>({
                            id: n.id,
                            user_id: n.user_id,
                            channel: "utility",
                            type: n.notification_type,
                            title: "Utility service notification",
                            message: String(n.notification_type || "").replaceAll("_", " "),
                            read_at: null,
                            created_at: n.created_at,
                            metadata: n.metadata ?? {}
                        })),
                    ...(o.data ?? []).map((n)=>({
                            id: n.id,
                            user_id: n.user_id,
                            channel: "savings",
                            type: n.notification_type,
                            title: n.title,
                            message: n.body,
                            read_at: n.read_at,
                            created_at: n.created_at
                        }))
                ].sort((n, y)=>new Date(y.created_at).getTime() - new Date(n.created_at).getTime()).slice(0, t)
            };
        } else if (i === "review_kyc") {
            const t = f(e.submission_id), r = typeof e.decision === "string" ? e.decision.trim().toLowerCase() : "", a = r === "approve" ? typeof e.reason === "string" ? e.reason.trim().replace(/\s+/g, " ").slice(0, 240) : "" : h;
            if (!t || ![
                "approve",
                "reject",
                "resubmit"
            ].includes(r) || (r === "reject" || r === "resubmit") && !a) return m({
                error: "Invalid KYC review request",
                correlation_id: d
            }, 400, _);
            if(r==="approve"){
                const required=await c.from("kyc_submissions").select("photo_evidence_required").eq("id",t).maybeSingle();
                if(required.error||!required.data)throw new Error("KYC evidence requirements unavailable");
                if(required.data.photo_evidence_required){
                    const checked=await c.rpc("paxi_record_kyc_photo_review",{p_admin_user_id:l.user.id,p_submission_id:t,p_checks:e.photo_checks||{}});
                    if(checked.error)return m({error:"Open the photo evidence and complete every manual review check before approval",correlation_id:d},409,_);
                }
            }
            const { data: o, error: n } = await c.rpc("paxi_admin_decide_kyc", {
                p_admin_user_id: l.user.id,
                p_submission_id: t,
                p_decision: r,
                p_reason: a || null,
                p_correlation_id: d
            });
            if (n) throw n;
            u = o, N = f(e.target_user_id) ?? (o && typeof o === "object" && "target_user_id" in o ? f(o.target_user_id) : null);
        } else if (i === "set_account_status") {
            const t = typeof e.status === "string" ? e.status.trim().toLowerCase() : "";
            if (!N || !h || !f(e.correlation_id) && e.correlation_id !== void 0 || ![
                "active",
                "restricted",
                "frozen",
                "suspended",
                "closed"
            ].includes(t)) return m({
                error: "Invalid account-status request",
                correlation_id: d
            }, 400, _);
            const { data: r, error: a } = await c.rpc("paxi_admin_set_account_status", {
                p_admin_user_id: l.user.id,
                p_target_user_id: N,
                p_status: t,
                p_reason: h,
                p_correlation_id: d
            });
            if (a) throw a;
            u = r;
        } else if (i === "manual_adjustment") {
            if(!f(e.idempotency_key))return m({error:"A stable request reference is required",correlation_id:d},400,_);
            if (!M || !T || !h || !k(e.approval_reference, 120)) return m({
                error: "Invalid adjustment request",
                correlation_id: d
            }, 400, _);
            const { data: t, error: r } = await c.rpc("paxi_manual_adjustment", {
                p_wallet_id: M,
                p_amount_minor: T,
                p_reason: h,
                p_approval_reference: k(e.approval_reference, 120),
                p_idempotency_key: f(e.idempotency_key)
            });
            if (r) throw r;
            u = t;
        } else if (i === "create_hold") {
            if(!f(e.idempotency_key))return m({error:"A stable request reference is required",correlation_id:d},400,_);
            if (!M || !T || !h) return m({
                error: "Invalid hold request",
                correlation_id: d
            }, 400, _);
            const { data: t, error: r } = await c.rpc("paxi_create_hold", {
                p_wallet_id: M,
                p_amount_minor: T,
                p_reason: h,
                p_idempotency_key: f(e.idempotency_key)
            });
            if (r) throw r;
            u = t;
        } else if (i === "release_hold") {
            const t = f(e.hold_id);
            if (!t || !h) return m({
                error: "Invalid hold-release request",
                correlation_id: d
            }, 400, _);
            const { data: r, error: a } = await c.rpc("paxi_release_hold", {
                p_hold_id: t,
                p_reason: h
            });
            if (a) throw a;
            u = r;
        } else if (i === "capture_hold") {
            const t = f(e.hold_id), r = k(e.settlement_account, 80);
            if (!t || !r || !h) return m({
                error: "Invalid hold-capture request",
                correlation_id: d
            }, 400, _);
            const { data: a, error: o } = await c.rpc("paxi_capture_hold", {
                p_hold_id: t,
                p_settlement_account_code: r,
                p_reason: h
            });
            if (o) throw o;
            u = a;
        } else if (i === "reverse_transaction") {
            if(!f(e.idempotency_key))return m({error:"A stable request reference is required",correlation_id:d},400,_);
            const t = f(e.transaction_id);
            if (!t || !h) return m({
                error: "Invalid reversal request",
                correlation_id: d
            }, 400, _);
            const {data:original,error:originalError}=await c.from("paxi_transactions").select("id,transaction_type").eq("id",t).maybeSingle();
            if(originalError)throw originalError;
            if(!original||original.transaction_type!=="p2p_transfer")return m({error:"External payments and savings require their verified provider or savings reversal workflow",code:"REVERSAL_WORKFLOW_REQUIRED",correlation_id:d},409,_);
            const { data: r, error: a } = await c.rpc("paxi_reverse_transaction", {
                p_transaction_id: t,
                p_reason: h,
                p_idempotency_key: f(e.idempotency_key)
            });
            if (a) throw a;
            u = r;
        } else if (i === "reconcile_wallet") {
            if (!M) return m({
                error: "Invalid reconciliation request",
                correlation_id: d
            }, 400, _);
            const { data: t, error: r } = await c.rpc("paxi_reconcile_wallet", {
                p_wallet_id: M
            });
            if (r) throw r;
            u = t;
        }
    } catch (t) {
        return L = "error", console.error("admin_gateway_operation_failed", {
            operation: i,
            correlation_id: d,
            code: t instanceof Object && "code" in t ? String(t.code) : "unknown"
        }), await c.from("paxi_audit_logs").insert({
            actor_user_id: l.user.id,
            action: `admin_${i}`,
            entity_type: "admin_operation",
            entity_id: N ?? O ?? M,
            metadata: {
                correlation_id: d,
                result: L
            }
        }), m({
            error: new Set(["At least one enabled Super Admin is required","KYC submission is no longer reviewable","External payments and savings require their verified provider or savings reversal workflow","Original transaction is no longer refundable","A refund request already exists for this transaction","Refund request is not executable","Financial authorization required","Administrative authorization required"]).has(String(t?.message))?String(t.message):"Administrative operation failed. Refresh the record and try again.",
            code:String(t?.code||"ADMIN_OPERATION_FAILED"),
            correlation_id:d
        }, 400, _);
    }
    return await c.from("paxi_audit_logs").insert({
        actor_user_id: l.user.id,
        action: `admin_${i}`,
        entity_type: "admin_operation",
        entity_id: N ?? O ?? M,
        metadata: {
            correlation_id: d,
            result: L,
            transaction_id: f(e.transaction_id),
            hold_id: f(e.hold_id),
            amount_minor: T
        }
    }), m({
        ok: !0,
        operation: i,
        correlation_id: d,
        result: u
    }, 200, _);
});
