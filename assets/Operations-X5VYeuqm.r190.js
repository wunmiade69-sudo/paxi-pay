import {KycPhotoReview,completePhotoChecks} from "./KycPhotoReview.r190.js";
import { canOpenAdminModule, adminPermissions, safeAdminServices } from "./AdminPermissions.r190.js";
import { r as j, j as e, a as Mn } from "./index-BGTc4pIb.r190.js";
import { s as si, b1 as Cn, b2 as ni, i as ii, u as ai, b as ti, a as ri, B as kn, b3 as c, b4 as m, b5 as b, b6 as x, b7 as S, C, b8 as An, y as ci, b9 as li, ba as Xe } from "./App-gbMQUM7z.r190.js";
let redirectingToAdminMfa=false;
async function requireAdminMfa(){
 const {data,error}=await si.auth.mfa.getAuthenticatorAssuranceLevel();
 if(error)throw new Error("Your security verification could not be loaded. Try again.");
 if(data?.currentLevel!=="aal2"){
  const mode=data?.nextLevel==="aal2"?"challenge":"manage";
  if(!redirectingToAdminMfa){redirectingToAdminMfa=true;window.location.assign(`/mfa?mode=${mode}&returnTo=${encodeURIComponent("/operations")}`);}
  throw Object.assign(new Error("Complete two-factor verification to open the admin panel."),{code:"MFA_REQUIRED"});
 }
}
async function Sn(response){
 let body;try{body=await response.json()}catch{throw new Error("The admin service returned an invalid response. Refresh before trying again.")}
 if(!response.ok||body?.ok!==true){
  if(body?.code==="MFA_REQUIRED")await requireAdminMfa();
  if(body?.code==="SESSION_EXPIRED"){await si.auth.signOut({scope:"local"});window.location.assign("/login");}
  throw Object.assign(new Error(body?.error||"The admin request could not be completed."),{code:body?.code||String(response.status),correlationId:body?.correlation_id});
 }
 if(body.result?.ok===false)throw new Error(body.result.message||"This action was not completed.");
 return body.result;
}
async function y(operation,params={}){
 const {data,error}=await si.auth.getSession();
 if(error||!data?.session?.access_token)throw new Error("Your admin session expired. Sign in again.");
 if(operation!=="admin_context")await requireAdminMfa();
 const request={...params,operation,correlation_id:params.correlation_id||crypto.randomUUID()};
 let response;
 try{response=await fetch(`${Cn}/functions/v1/admin-gateway`,{method:"POST",headers:{Authorization:`Bearer ${data.session.access_token}`,apikey:ni,"Content-Type":"application/json"},body:JSON.stringify(request)})}
 catch{throw new Error("Connection lost. Refresh the record before repeating a payment or admin action.")}
 return Sn(response);
}
function oi() {
    return y("ops_queue_snapshot");
}
function di({ type: i = "all", status: l = "all", limit: t = 50 } = {}) {
    return y("ops_list_cases", {
        case_type: i,
        status: l,
        limit: t
    });
}
function ui({ caseType: i, caseId: l, status: t, reason: p, userId: h }) {
    return y("ops_transition_case", {
        case_type: i,
        case_id: l,
        status: t,
        reason: p,
        user_id: h
    });
}
function pi({ caseType: i, caseId: l, assignToSelf: t = !0 }) {
    return y("ops_assign_case", {
        case_type: i,
        case_id: l,
        assign_to_self: !!t
    });
}
function hi({ caseType: i, caseId: l, userId: t, message: p }) {
    return y("ops_add_case_note", {
        case_type: i,
        case_id: l,
        user_id: t,
        message: p
    });
}
function mi({ caseId: i, userId: l, message: t }) {
    return y("ops_reply_customer", {
        case_id: i,
        user_id: l,
        message: t
    });
}
function xi() {
    return y("admin_context");
}
function ji({ status: i = "all", assignee: l = "all", limit: t = 100 } = {}) {
    return y("admin_support_inbox", {
        status: i,
        assignee: l,
        limit: t
    });
}
function fi(i) {
    return y("admin_support_conversation", {
        case_id: i
    });
}
function gi({ limit: i = 100 } = {}) {
    return y("admin_kyc_queue", {
        limit: i
    });
}
function vi(i) {
    return y("admin_kyc_detail", {
        submission_id: i
    });
}
function _i({ submissionId: i, decision: l, reason: t, targetUserId: p, photoChecks }) {
    return y("review_kyc", {
        submission_id: i,
        decision: l,
        reason: t,
        photo_checks: photoChecks,
        target_user_id: p
    });
}
function yi({ status: i = "all", limit: l = 100 } = {}) {
    return y("risk_list_cases", {
        status: i,
        limit: l
    });
}
function Ni({ caseId: i, status: l, reason: t }) {
    return y("risk_transition_case", {
        case_id: i,
        status: l,
        reason: t
    });
}
function bi() {
    return y("reconciliation_snapshot");
}
function Ci({ status: i = "all", limit: l = 100 } = {}) {
    return y("reconciliation_list", {
        status: i,
        limit: l
    });
}
function ki() {
    return y("founder_overview");
}
function wn(i) {
    return y("founder_customer_search", {
        query: i
    });
}
function Ai(i) {
    return y("founder_customer_detail", {
        target_user_id: i
    });
}
function Rn() {
    return y("founder_audit_feed");
}
function Si() {
    return y("admin_team_list");
}
function wi({ userId: i, role: l, enabled: t }) {
    return y("admin_team_set_role", {
        target_user_id: i,
        role: l,
        enabled: !!t
    });
}
function Ri({ caseId: i, adminUserId: l }) {
    return y("ops_assign_case_to_user", {
        case_type: "support",
        case_id: i,
        target_admin_user_id: l
    });
}
function Ei() {
    return y("reward_settings_get");
}
function Ii(i) {
    return y("reward_settings_update", {
        settings: i
    });
}
function Ti({ userId: i, amountMinor: l, expiryDays: t, reason: p }) {
    return y("reward_coupon_issue", {
        target_user_id: i,
        amount_minor: l,
        expiry_days: t,
        reason: p
    });
}
function En({ status: i = "all", limit: l = 100 } = {}) {
    return y("coupon_list", {
        status: i,
        limit: l
    });
}
function Oi(i) {
    return y("coupon_create", i);
}
function Pi(i) {
    return y("coupon_update", i);
}
function In({ couponId: i = null, status: l = "all", limit: t = 100 } = {}) {
    return y("coupon_redemptions", {
        coupon_id: i,
        status: l,
        limit: t
    });
}
function Tn({ status: i = "all", limit: l = 100 } = {}) {
    return y("refund_list", {
        status: i,
        limit: l
    });
}
function Di({ transactionId: i, amountMinor: l, reason: t }) {
    return y("refund_request", {
        transaction_id: i,
        amount_minor: l,
        reason: t
    });
}
function Ui({ refundRequestId: i }) {
    return y("refund_execute", {
        refund_request_id: i
    });
}
function Mi() {
    return y("admin_console_snapshot");
}
function On({ query: i = "", limit: l = 50 } = {}) {
    return y("admin_virtual_accounts_list", {
        query: i,
        limit: l
    });
}
function Pn({ status: i = "all", transactionType: l = "all", limit: t = 50 } = {}) {
    return y("admin_transaction_queue", {
        status: i,
        transaction_type: l,
        limit: t
    });
}
function Dn() {
    return y("admin_webhook_health");
}
function Un({ limit: i = 50 } = {}) {
    return y("admin_notification_feed", {
        limit: i
    });
}
const We = [
    {
        label: "Administration",
        items: [
            [
                "overview",
                "Dashboard",
                "fa-gauge-high",
                "overview"
            ],
            [
                "customers",
                "Customers",
                "fa-users",
                "customers"
            ],
            [
                "care",
                "Customer Care",
                "fa-headset",
                "support"
            ],
            [
                "disputes",
                "Disputes / Complaints",
                "fa-triangle-exclamation",
                "support"
            ]
        ]
    },
    {
        label: "Verification",
        items: [
            [
                "kyc",
                "KYC & Verification",
                "fa-id-card",
                "kyc"
            ],
            [
                "compliance",
                "Compliance",
                "fa-shield-halved",
                "kyc"
            ]
        ]
    },
    {
        label: "Money",
        items: [
            [
                "wallets",
                "Wallets & Ledger",
                "fa-wallet",
                "finance"
            ],
            [
                "transactions",
                "Transactions",
                "fa-receipt",
                "transactions"
            ],
            [
                "virtual_accounts",
                "Virtual Accounts",
                "fa-building-columns",
                "finance"
            ],
            [
                "refunds",
                "Refunds & Reversals",
                "fa-rotate-left",
                "finance"
            ]
        ]
    },
    {
        label: "Services",
        items: [
            [
                "services",
                "Bills & Services",
                "fa-mobile-screen-button",
                "operations"
            ],
            [
                "betting",
                "Betting",
                "fa-ticket",
                "operations"
            ],
            [
                "education",
                "Education",
                "fa-graduation-cap",
                "operations"
            ],
            [
                "coupons",
                "Coupons & Promotions",
                "fa-ticket-simple",
                "rewards"
            ]
        ]
    },
    {
        label: "Operations",
        items: [
            [
                "reconciliation",
                "Reports & Reconciliation",
                "fa-arrows-rotate",
                "recon"
            ],
            [
                "webhooks",
                "Webhooks",
                "fa-link",
                "technical"
            ],
            [
                "notifications",
                "Notifications",
                "fa-bell",
                "operations"
            ],
            [
                "provider_health",
                "Provider Health",
                "fa-heart-pulse",
                "technical"
            ]
        ]
    },
    {
        label: "System",
        items: [
            [
                "team",
                "Security & Admin Users",
                "fa-user-shield",
                "staff"
            ],
            [
                "audit",
                "Audit Logs",
                "fa-file-shield",
                "audit"
            ],
            [
                "settings",
                "Settings",
                "fa-gear",
                "staff"
            ]
        ]
    }
], $i = {
    SUPER_ADMIN: new Set([
        "overview",
        "customers",
        "support",
        "kyc",
        "finance",
        "operations",
        "technical",
        "rewards",
        "staff",
        "audit",
        "transactions",
        "recon"
    ]),
    ADMIN: new Set([
        "overview",
        "customers",
        "support",
        "kyc",
        "finance",
        "operations",
        "rewards",
        "audit",
        "transactions",
        "recon"
    ]),
    OPERATIONS: new Set([
        "overview",
        "customers",
        "support",
        "operations",
        "audit",
        "transactions",
        "recon"
    ]),
    FINANCE: new Set([
        "overview",
        "customers",
        "support",
        "finance",
        "rewards",
        "audit",
        "transactions",
        "recon"
    ]),
    FINANCE_ADMIN: new Set([
        "overview",
        "customers",
        "support",
        "finance",
        "rewards",
        "audit",
        "transactions",
        "recon"
    ]),
    COMPLIANCE: new Set([
        "overview",
        "customers",
        "support",
        "kyc",
        "finance",
        "audit",
        "transactions",
        "recon"
    ]),
    KYC_REVIEWER: new Set([
        "kyc"
    ]),
    CUSTOMER_CARE: new Set([
        "support"
    ]),
    SUPPORT: new Set([
        "support"
    ]),
    ANALYST: new Set([
        "overview",
        "customers",
        "finance",
        "audit",
        "transactions",
        "recon"
    ]),
    TECHNICAL_ADMIN: new Set([
        "overview",
        "operations",
        "technical",
        "audit",
        "transactions",
        "recon"
    ])
}, zi = {
    SUPER_ADMIN: "Super Admin",
    ADMIN: "Operations (legacy)",
    OPERATIONS: "Operations",
    FINANCE_ADMIN: "Finance (legacy)",
    FINANCE: "Finance",
    SUPPORT: "Customer Care (legacy)",
    CUSTOMER_CARE: "Customer Care",
    COMPLIANCE: "Compliance",
    KYC_REVIEWER: "KYC Reviewer",
    ANALYST: "Read-only Analyst",
    TECHNICAL_ADMIN: "Technical Admin"
};
function $n(i) {
    return zi[i] || r(i);
}
function Ve(role,group,permissions,module){return canOpenAdminModule(module,permissions||[]);}
const Li = We.flatMap((i)=>i.items);
function r(i) {
    return String(i || "").replaceAll("_", " ").replace(/\b\w/g, (l)=>l.toUpperCase());
}
function k(i) {
    return [
        "resolved",
        "closed",
        "clean",
        "operational",
        "active",
        "verified"
    ].includes(String(i).toLowerCase()) ? "success" : [
        "urgent",
        "declined",
        "unmatched",
        "submission_unknown",
        "major_outage",
        "frozen",
        "suspended"
    ].includes(String(i).toLowerCase()) ? "error" : [
        "in_review",
        "investigating",
        "pending",
        "manual_review",
        "degraded",
        "partial_outage",
        "locked"
    ].includes(String(i).toLowerCase()) ? "pending" : "neutral";
}
function D(i) {
    return e.jsx(li, {
        amount: Number(i || 0) / 100,
        decimals: 2
    });
}
function P({ label: i, value: l, danger: t, icon: p }) {
    return e.jsxs(b, {
        className: `ops-metric${t ? " danger" : ""}`,
        children: [
            e.jsx("span", {
                className: "ops-metric-icon",
                children: e.jsx("i", {
                    className: `fas ${p}`,
                    "aria-hidden": "true"
                })
            }),
            e.jsx("span", {
                className: "eyebrow",
                children: i
            }),
            e.jsx("strong", {
                children: l ?? "—"
            })
        ]
    });
}
function Fi({ open: i, title: l, prompt: t, labelText: p = "Reason", initialValue: h = "", confirmLabel: N = "Confirm", onConfirm: a, onClose: v, textarea: g = !0, busy: w = !1, required: _ = !0, minLength: O = 5, hint: L = "" }) {
    const [Y, f] = j.useState(h);
    if (j.useEffect(()=>{
        i && f(h);
    }, [
        i,
        h
    ]), !i) return null;
    const u = Y.trim(), H = !_ || u.length >= O, me = (I)=>{
        I.preventDefault(), !(!H || w) && a(u || null);
    }, X = {
        autoFocus: !0,
        value: Y,
        onChange: (I)=>f(I.target.value),
        maxLength: g ? 2e3 : 240,
        ..._ ? {
            minLength: O
        } : {},
        rows: g ? 5 : void 0,
        required: _,
        "aria-describedby": L ? "ops-dialog-hint" : void 0
    }, re = e.jsx("div", {
        className: "ops-dialog-backdrop",
        role: "presentation",
        onMouseDown: (I)=>I.target === I.currentTarget && v(),
        children: e.jsxs("div", {
            className: "ops-dialog",
            role: "dialog",
            "aria-modal": "true",
            "aria-labelledby": "ops-dialog-title",
            children: [
                e.jsxs("div", {
                    className: "ops-dialog-head",
                    children: [
                        e.jsxs("div", {
                            children: [
                                e.jsx("span", {
                                    className: "eyebrow",
                                    children: "CONFIRM ACTION"
                                }),
                                e.jsx("h2", {
                                    id: "ops-dialog-title",
                                    children: l
                                })
                            ]
                        }),
                        e.jsx("button", {
                            className: "ops-close",
                            type: "button",
                            "aria-label": "Close dialog",
                            onClick: v,
                            disabled: w,
                            children: "×"
                        })
                    ]
                }),
                e.jsx("p", {
                    className: "support-muted",
                    children: t
                }),
                L ? e.jsx("p", {
                    id: "ops-dialog-hint",
                    className: "ops-dialog-hint",
                    children: L
                }) : null,
                e.jsxs("form", {
                    onSubmit: me,
                    children: [
                        e.jsxs("label", {
                            className: "input-group",
                            children: [
                                e.jsxs("span", {
                                    children: [
                                        p,
                                        _ ? "" : " (optional)"
                                    ]
                                }),
                                g ? e.jsx("textarea", {
                                    ...X
                                }) : e.jsx("input", {
                                    ...X
                                })
                            ]
                        }),
                        e.jsxs("div", {
                            className: "paxi-dialog-actions",
                            children: [
                                e.jsx(c, {
                                    variant: "secondary",
                                    type: "button",
                                    onClick: v,
                                    disabled: w,
                                    children: "Cancel"
                                }),
                                e.jsx(c, {
                                    type: "submit",
                                    loading: w,
                                    disabled: !H || w,
                                    children: N
                                })
                            ]
                        })
                    ]
                })
            ]
        })
    });
    return typeof document < "u" ? Mn.createPortal(re, document.body) : re;
}
function qi({ open: i, row: l, team: t, onClose: p, onAssign: h, busy: N }) {
    const [a, v] = j.useState("");
    if (j.useEffect(()=>{
        var _;
        i && v((l == null ? void 0 : l.assigned_to) || ((_ = t[0]) == null ? void 0 : _.user_id) || "");
    }, [
        i,
        l,
        t
    ]), !i || !l) return null;
    const g = t.filter((_)=>[
            "SUPER_ADMIN",
            "ADMIN",
            "OPERATIONS",
            "CUSTOMER_CARE",
            "SUPPORT"
        ].includes(_.role) && _.enabled), w = e.jsx("div", {
        className: "ops-dialog-backdrop",
        role: "presentation",
        onMouseDown: (_)=>_.target === _.currentTarget && p(),
        children: e.jsxs("div", {
            className: "ops-dialog",
            role: "dialog",
            "aria-modal": "true",
            "aria-labelledby": "staff-assign-title",
            children: [
                e.jsxs("div", {
                    className: "ops-dialog-head",
                    children: [
                        e.jsxs("div", {
                            children: [
                                e.jsx("span", {
                                    className: "eyebrow",
                                    children: "CUSTOMER CARE"
                                }),
                                e.jsx("h2", {
                                    id: "staff-assign-title",
                                    children: "Assign support case"
                                })
                            ]
                        }),
                        e.jsx("button", {
                            className: "ops-close",
                            type: "button",
                            "aria-label": "Close dialog",
                            onClick: p,
                            disabled: N,
                            children: "×"
                        })
                    ]
                }),
                e.jsx("p", {
                    className: "support-muted",
                    children: "Choose an active support admin. That admin can open the case and reply to the customer."
                }),
                e.jsxs("label", {
                    className: "input-group",
                    children: [
                        e.jsx("span", {
                            children: "Support admin"
                        }),
                        e.jsx("select", {
                            autoFocus: !0,
                            value: a,
                            onChange: (_)=>v(_.target.value),
                            children: g.map((_)=>e.jsxs("option", {
                                    value: _.user_id,
                                    children: [
                                        _.email || _.user_id,
                                        " · ",
                                        $n(_.role)
                                    ]
                                }, `${_.user_id}-${_.role}`))
                        })
                    ]
                }),
                e.jsxs("div", {
                    className: "paxi-dialog-actions",
                    children: [
                        e.jsx(c, {
                            variant: "secondary",
                            type: "button",
                            onClick: p,
                            disabled: N,
                            children: "Cancel"
                        }),
                        e.jsx(c, {
                            type: "button",
                            onClick: ()=>a && h(a),
                            loading: N,
                            disabled: !a || !g.length,
                            children: "Assign"
                        })
                    ]
                })
            ]
        })
    });
    return typeof document < "u" ? Mn.createPortal(w, document.body) : w;
}
function Yi({ customer: i, onOpen: l }) {
    return e.jsxs("button", {
        type: "button",
        className: "founder-result",
        onClick: ()=>l(i.id),
        children: [
            e.jsx("span", {
                className: "founder-avatar",
                children: String(i.name || i.email || "P").trim().charAt(0).toUpperCase()
            }),
            e.jsxs("span", {
                className: "founder-result-main",
                children: [
                    e.jsx("strong", {
                        children: i.name || "Unnamed customer"
                    }),
                    e.jsxs("small", {
                        children: [
                            i.email || "No email",
                            " · ",
                            i.paxi_account_number || "No PAXI account"
                        ]
                    })
                ]
            }),
            e.jsxs("span", {
                className: "founder-result-meta",
                children: [
                    e.jsx(m, {
                        tone: k(i.account_status),
                        children: r(i.account_status)
                    }),
                    e.jsxs("small", {
                        children: [
                            "Tier ",
                            i.tier ?? "—"
                        ]
                    })
                ]
            }),
            e.jsx("i", {
                className: "fas fa-chevron-right",
                "aria-hidden": "true"
            })
        ]
    });
}
function Ki({ detail: i, onClose: l }) {
    if (!i) return null;
    const { profile: t, wallet: p, transactions: h = [], support_cases: N = [], disputes: a = [], risk_cases: v = [], savings_goals: g = [], auto_save: w = [], spend_save: _, kyc_submissions: O = [], audit: L = [] } = i, Y = g.filter((u)=>[
            "active",
            "locked",
            "matured"
        ].includes(u.status)), f = Y.reduce((u, H)=>u + Number(H.balance_minor || 0), 0);
    return e.jsxs(Xe, {
        open: !0,
        title: (t == null ? void 0 : t.name) || (t == null ? void 0 : t.email) || "Customer account",
        onClose: l,
        className: "founder-customer-sheet",
        children: [
            e.jsxs("div", {
                className: "founder-customer-hero",
                children: [
                    e.jsxs("div", {
                        children: [
                            e.jsx("span", {
                                className: "eyebrow",
                                children: "CUSTOMER 360"
                            }),
                            e.jsx("h2", {
                                children: (t == null ? void 0 : t.name) || "Unnamed customer"
                            }),
                            e.jsx("p", {
                                children: (t == null ? void 0 : t.email) || "No email on profile"
                            })
                        ]
                    }),
                    e.jsxs("div", {
                        className: "founder-status-row",
                        children: [
                            e.jsx(m, {
                                tone: k(t == null ? void 0 : t.account_status),
                                children: r(t == null ? void 0 : t.account_status)
                            }),
                            e.jsx(m, {
                                tone: k(t == null ? void 0 : t.kyc_status),
                                children: `KYC ${r(t == null ? void 0 : t.kyc_status)}`
                            })
                        ]
                    })
                ]
            }),
            e.jsxs("div", {
                className: "founder-customer-stat-grid",
                children: [
                    e.jsxs("div", {
                        children: [
                            e.jsx("span", {
                                children: "Wallet"
                            }),
                            e.jsx("strong", {
                                children: D(p == null ? void 0 : p.available_balance_minor)
                            }),
                            e.jsx("small", {
                                children: "Available"
                            })
                        ]
                    }),
                    e.jsxs("div", {
                        children: [
                            e.jsx("span", {
                                children: "Held"
                            }),
                            e.jsx("strong", {
                                children: D(p == null ? void 0 : p.held_balance_minor)
                            }),
                            e.jsx("small", {
                                children: "On hold"
                            })
                        ]
                    }),
                    e.jsxs("div", {
                        children: [
                            e.jsx("span", {
                                children: "Savings"
                            }),
                            e.jsx("strong", {
                                children: D(f)
                            }),
                            e.jsxs("small", {
                                children: [
                                    Y.length,
                                    " active goal",
                                    Y.length === 1 ? "" : "s"
                                ]
                            })
                        ]
                    }),
                    e.jsxs("div", {
                        children: [
                            e.jsx("span", {
                                children: "Joined"
                            }),
                            e.jsx("strong", {
                                children: C(t == null ? void 0 : t.created_at)
                            }),
                            e.jsx("small", {
                                children: "Account created"
                            })
                        ]
                    })
                ]
            }),
            e.jsxs("section", {
                className: "founder-detail-section",
                children: [
                    e.jsx(x, {
                        eyebrow: "ACCOUNT",
                        title: "Identity & access"
                    }),
                    e.jsxs("div", {
                        className: "founder-kv-grid",
                        children: [
                            e.jsxs("div", {
                                children: [
                                    e.jsx("span", {
                                        children: "Email"
                                    }),
                                    e.jsx("strong", {
                                        children: (t == null ? void 0 : t.email) || "—"
                                    })
                                ]
                            }),
                            e.jsxs("div", {
                                children: [
                                    e.jsx("span", {
                                        children: "PAXI account"
                                    }),
                                    e.jsx("strong", {
                                        children: (t == null ? void 0 : t.paxi_account_number) || "—"
                                    })
                                ]
                            }),
                            e.jsxs("div", {
                                children: [
                                    e.jsx("span", {
                                        children: "Tier"
                                    }),
                                    e.jsx("strong", {
                                        children: (t == null ? void 0 : t.tier) ?? "—"
                                    })
                                ]
                            }),
                            e.jsxs("div", {
                                children: [
                                    e.jsx("span", {
                                        children: "KYC"
                                    }),
                                    e.jsx("strong", {
                                        children: r(t == null ? void 0 : t.kyc_status)
                                    })
                                ]
                            })
                        ]
                    })
                ]
            }),
            e.jsxs("section", {
                className: "founder-detail-section",
                children: [
                    e.jsx(x, {
                        eyebrow: "KYC",
                        title: "Verification trail"
                    }),
                    e.jsx("div", {
                        className: "founder-timeline-list",
                        children: O.length ? O.map((u)=>e.jsxs("div", {
                                className: "founder-list-row",
                                children: [
                                    e.jsxs("div", {
                                        children: [
                                            e.jsx("strong", {
                                                children: u.legal_name
                                            }),
                                            e.jsxs("small", {
                                                children: [
                                                    u.id_type,
                                                    " ending ",
                                                    u.id_number_last4,
                                                    " · Review method ",
                                                    r(u.kyc_verification_method || "manual_review"),
                                                    " · Identity ",
                                                    r(u.identity_check_status)
                                                ]
                                            })
                                        ]
                                    }),
                                    e.jsx(m, {
                                        tone: k(u.status),
                                        children: r(u.status)
                                    })
                                ]
                            }, u.id)) : e.jsx("p", {
                            className: "support-muted",
                            children: "No KYC submissions recorded."
                        })
                    })
                ]
            }),
            e.jsxs("section", {
                className: "founder-detail-section",
                children: [
                    e.jsx(x, {
                        eyebrow: "MONEY MOVEMENT",
                        title: "Recent transactions"
                    }),
                    e.jsx("div", {
                        className: "founder-timeline-list",
                        children: h.length ? h.slice(0, 10).map((u)=>e.jsxs("div", {
                                className: "founder-list-row",
                                children: [
                                    e.jsxs("div", {
                                        children: [
                                            e.jsx("strong", {
                                                children: u.public_reference || u.id.slice(0, 8)
                                            }),
                                            e.jsxs("small", {
                                                children: [
                                                    r(u.transaction_type),
                                                    " · ",
                                                    C(u.created_at),
                                                    u.description ? ` · ${u.description}` : ""
                                                ]
                                            })
                                        ]
                                    }),
                                    e.jsxs("div", {
                                        className: "founder-row-right",
                                        children: [
                                            e.jsx("strong", {
                                                children: D(u.amount_minor)
                                            }),
                                            e.jsx(m, {
                                                tone: k(u.status),
                                                children: r(u.status)
                                            })
                                        ]
                                    })
                                ]
                            }, u.id)) : e.jsx("p", {
                            className: "support-muted",
                            children: "No transactions recorded."
                        })
                    })
                ]
            }),
            e.jsxs("section", {
                className: "founder-detail-section",
                children: [
                    e.jsx(x, {
                        eyebrow: "SAVINGS",
                        title: "Goals & automations"
                    }),
                    e.jsxs("div", {
                        className: "founder-mini-pills",
                        children: [
                            e.jsxs("span", {
                                children: [
                                    g.length,
                                    " goals"
                                ]
                            }),
                            e.jsxs("span", {
                                children: [
                                    w.length,
                                    " Auto-Save"
                                ]
                            }),
                            e.jsx("span", {
                                children: _ ? `Spend & Save ${r(_.status)}` : "Spend & Save not configured"
                            })
                        ]
                    }),
                    e.jsx("div", {
                        className: "founder-timeline-list",
                        children: g.slice(0, 8).map((u)=>e.jsxs("div", {
                                className: "founder-list-row",
                                children: [
                                    e.jsxs("div", {
                                        children: [
                                            e.jsx("strong", {
                                                children: u.name
                                            }),
                                            e.jsxs("small", {
                                                children: [
                                                    r(u.goal_type),
                                                    " · ",
                                                    r(u.status),
                                                    u.maturity_at ? ` · Matures ${C(u.maturity_at)}` : ""
                                                ]
                                            })
                                        ]
                                    }),
                                    e.jsx("strong", {
                                        children: D(u.balance_minor)
                                    })
                                ]
                            }, u.id))
                    })
                ]
            }),
            e.jsxs("section", {
                className: "founder-detail-section",
                children: [
                    e.jsx(x, {
                        eyebrow: "CASES",
                        title: "Customer care & risk"
                    }),
                    e.jsxs("div", {
                        className: "founder-mini-pills",
                        children: [
                            e.jsxs("span", {
                                children: [
                                    N.length,
                                    " support"
                                ]
                            }),
                            e.jsxs("span", {
                                children: [
                                    a.length,
                                    " disputes"
                                ]
                            }),
                            e.jsxs("span", {
                                children: [
                                    v.length,
                                    " risk cases"
                                ]
                            })
                        ]
                    }),
                    N.slice(0, 3).map((u)=>e.jsxs("div", {
                            className: "founder-list-row",
                            children: [
                                e.jsxs("div", {
                                    children: [
                                        e.jsx("strong", {
                                            children: u.reference
                                        }),
                                        e.jsxs("small", {
                                            children: [
                                                u.subject,
                                                " · ",
                                                r(u.status)
                                            ]
                                        })
                                    ]
                                }),
                                e.jsx(m, {
                                    tone: k(u.status),
                                    children: r(u.status)
                                })
                            ]
                        }, u.id)),
                    a.slice(0, 2).map((u)=>e.jsxs("div", {
                            className: "founder-list-row",
                            children: [
                                e.jsxs("div", {
                                    children: [
                                        e.jsx("strong", {
                                            children: u.complaint_reference
                                        }),
                                        e.jsxs("small", {
                                            children: [
                                                r(u.claim_type),
                                                " · ",
                                                r(u.status)
                                            ]
                                        })
                                    ]
                                }),
                                e.jsx(m, {
                                    tone: k(u.status),
                                    children: r(u.status)
                                })
                            ]
                        }, u.id)),
                    v.slice(0, 2).map((u)=>e.jsxs("div", {
                            className: "founder-list-row",
                            children: [
                                e.jsxs("div", {
                                    children: [
                                        e.jsxs("strong", {
                                            children: [
                                                r(u.operation),
                                                " security case"
                                            ]
                                        }),
                                        e.jsxs("small", {
                                            children: [
                                                r(u.priority),
                                                " · ",
                                                r(u.status),
                                                " · ",
                                                (Array.isArray(u.reason_codes) ? u.reason_codes : []).join(" · ") || "Risk review"
                                            ]
                                        })
                                    ]
                                }),
                                e.jsx(m, {
                                    tone: k(u.status),
                                    children: r(u.status)
                                })
                            ]
                        }, u.id))
                ]
            }),
            e.jsxs("section", {
                className: "founder-detail-section",
                children: [
                    e.jsx(x, {
                        eyebrow: "AUDIT",
                        title: "Recent account audit"
                    }),
                    e.jsx("div", {
                        className: "founder-timeline-list",
                        children: L.slice(0, 12).map((u)=>e.jsxs("div", {
                                className: "founder-audit-row",
                                children: [
                                    e.jsxs("div", {
                                        children: [
                                            e.jsx("strong", {
                                                children: r(u.action)
                                            }),
                                            e.jsxs("small", {
                                                children: [
                                                    u.entity_type,
                                                    " · ",
                                                    C(u.created_at)
                                                ]
                                            })
                                        ]
                                    }),
                                    e.jsx("code", {
                                        children: String(u.id).slice(0, 8)
                                    })
                                ]
                            }, u.id))
                    })
                ]
            })
        ]
    });
}
function Bi({ conversation: i, onClose: l, onReply: t, onAssign: p, busy: h, currentUserId: N, onOpenCustomer: a }) {
    if (!i) return null;
    const v = i.case || {}, g = i.customer || {}, w = Array.isArray(i.events) ? i.events : [], _ = v.assigned_to === N;
    return e.jsxs(Xe, {
        open: !0,
        title: v.subject || v.reference || "Support conversation",
        onClose: l,
        className: "founder-customer-sheet support-conversation-sheet",
        children: [
            e.jsxs("div", {
                className: "founder-customer-hero",
                children: [
                    e.jsxs("div", {
                        children: [
                            e.jsx("span", {
                                className: "eyebrow",
                                children: "CUSTOMER CARE"
                            }),
                            e.jsx("h2", {
                                children: g.name || g.email || "Customer"
                            }),
                            e.jsxs("p", {
                                children: [
                                    v.reference || "Support case",
                                    " · ",
                                    r(v.status)
                                ]
                            })
                        ]
                    }),
                    e.jsxs("div", {
                        className: "founder-status-row",
                        children: [
                            e.jsx(m, {
                                tone: k(v.priority || "normal"),
                                children: r(v.priority || "normal")
                            }),
                            e.jsx(m, {
                                tone: k(v.status),
                                children: r(v.status)
                            })
                        ]
                    })
                ]
            }),
            e.jsxs("section", {
                className: "founder-detail-section",
                children: [
                    e.jsx(x, {
                        eyebrow: "CUSTOMER",
                        title: "Customer context"
                    }),
                    e.jsxs("div", {
                        className: "founder-kv-grid",
                        children: [
                            e.jsxs("div", {
                                children: [
                                    e.jsx("span", {
                                        children: "Name"
                                    }),
                                    e.jsx("strong", {
                                        children: g.name || "—"
                                    })
                                ]
                            }),
                            e.jsxs("div", {
                                children: [
                                    e.jsx("span", {
                                        children: "Email"
                                    }),
                                    e.jsx("strong", {
                                        children: g.email || "—"
                                    })
                                ]
                            }),
                            e.jsxs("div", {
                                children: [
                                    e.jsx("span", {
                                        children: "Phone"
                                    }),
                                    e.jsx("strong", {
                                        children: g.phone || "—"
                                    })
                                ]
                            }),
                            e.jsxs("div", {
                                children: [
                                    e.jsx("span", {
                                        children: "PAXI account"
                                    }),
                                    e.jsx("strong", {
                                        children: g.paxi_account_number || "—"
                                    })
                                ]
                            }),
                            e.jsxs("div", {
                                children: [
                                    e.jsx("span", {
                                        children: "KYC"
                                    }),
                                    e.jsx("strong", {
                                        children: r(g.kyc_status)
                                    })
                                ]
                            }),
                            e.jsxs("div", {
                                children: [
                                    e.jsx("span", {
                                        children: "Account"
                                    }),
                                    e.jsx("strong", {
                                        children: r(g.account_status)
                                    })
                                ]
                            })
                        ]
                    })
                ]
            }),
            e.jsxs("section", {
                className: "founder-detail-section",
                children: [
                    e.jsx(x, {
                        eyebrow: "CONVERSATION",
                        title: "Case timeline"
                    }),
                    e.jsx("div", {
                        className: "support-conversation-timeline",
                        children: w.length ? w.map((O)=>e.jsxs("article", {
                                className: `support-message ${O.visibility === "staff" ? "staff" : "customer"}`,
                                children: [
                                    e.jsxs("div", {
                                        className: "support-message-meta",
                                        children: [
                                            e.jsx("strong", {
                                                children: O.actor_role === "staff" ? "PAXI Care" : "Customer"
                                            }),
                                            e.jsx("span", {
                                                children: C(O.created_at)
                                            })
                                        ]
                                    }),
                                    e.jsx("p", {
                                        children: O.message || O.event_type
                                    }),
                                    e.jsx("small", {
                                        children: r(O.event_type)
                                    })
                                ]
                            }, O.id)) : e.jsx(S, {
                            icon: "fa-message",
                            title: "No messages yet",
                            description: "The case has no recorded conversation events."
                        })
                    })
                ]
            }),
            e.jsxs("section", {
                className: "founder-detail-section",
                children: [
                    e.jsx(x, {
                        eyebrow: "OWNERSHIP",
                        title: "Assignment"
                    }),
                    e.jsxs("div", {
                        className: "kyc-approval-gate",
                        children: [
                            e.jsx("i", {
                                className: `fas ${_ ? "fa-user-check" : "fa-user-clock"}`,
                                "aria-hidden": "true"
                            }),
                            e.jsx("span", {
                                children: _ ? "This conversation is assigned to you." : v.assigned_to ? "This conversation is assigned to another operator." : "This conversation is unassigned."
                            })
                        ]
                    })
                ]
            }),
            e.jsxs("div", {
                className: "paxi-dialog-actions kyc-review-actions",
                children: [
                    e.jsx(c, {
                        variant: "secondary",
                        onClick: ()=>a == null ? void 0 : a(v.user_id),
                        children: "Customer 360"
                    }),
                    !v.assigned_to && e.jsx(c, {
                        variant: "secondary",
                        onClick: ()=>p(v),
                        loading: h === `assign:${v.id}`,
                        children: "Assign to me"
                    }),
                    v.assigned_to === N && ![
                        "resolved",
                        "closed"
                    ].includes(v.status) && e.jsx(c, {
                        onClick: ()=>t(v),
                        loading: h === `reply:${v.id}`,
                        children: "Reply"
                    })
                ]
            })
        ]
    });
}
function Vi({ review: i, onClose: l, onApprove: t, onReject: p, onResubmit: h, busy: N, onOpenCustomer: a }) {
    const [photoChecks,setPhotoChecks]=j.useState({});
    j.useEffect(()=>setPhotoChecks({}),[i?.id,i?.photo_evidence?.expires_at]);
    if (!i) return null;
    const v = i.profile || {}, g = [
        "pending",
        "face_submitted"
    ].includes(String(i.status || "").toLowerCase()), w = i.created_at ? Math.max(0, Math.floor((Date.now() - new Date(i.created_at).getTime()) / 864e5)) : 0, _ = (O, L, Y, f = "")=>e.jsxs("div", {
            className: "kyc-review-check",
            children: [
                e.jsxs("span", {
                    children: [
                        e.jsx("i", {
                            className: `fas ${Y ? "fa-circle-check" : "fa-circle-exclamation"}`,
                            "aria-hidden": "true"
                        }),
                        O,
                        f ? e.jsx("small", {
                            children: f
                        }) : null
                    ]
                }),
                e.jsx(m, {
                    tone: Y ? "success" : "pending",
                    children: L
                })
            ]
        });
    return e.jsxs(Xe, {
        open: !0,
        title: "KYC review",
        onClose: l,
        className: "founder-customer-sheet kyc-review-sheet",
        children: [
            e.jsxs("div", {
                className: "founder-customer-hero",
                children: [
                    e.jsxs("div", {
                        children: [
                            e.jsx("span", {
                                className: "eyebrow",
                                children: "MANUAL COMPLIANCE REVIEW"
                            }),
                            e.jsx("h2", {
                                children: i.legal_name || v.name || "KYC submission"
                            }),
                            e.jsx("p", {
                                children: v.email || "No email on profile"
                            })
                        ]
                    }),
                    e.jsxs("div", {
                        className: "founder-status-row",
                        children: [
                            e.jsx(m, {
                                tone: k(i.status),
                                children: r(i.status)
                            }),
                            e.jsx(m, {
                                tone: w > 1 ? "pending" : "neutral",
                                children: w === 0 ? "Opened today" : `${w} day${w === 1 ? "" : "s"} old`
                            })
                        ]
                    })
                ]
            }),
            e.jsxs("section", {
                className: "founder-detail-section",
                children: [
                    e.jsx(x, {
                        eyebrow: "IDENTITY",
                        title: "Applicant details"
                    }),
                    e.jsxs("div", {
                        className: "founder-kv-grid",
                        children: [
                            e.jsxs("div", {
                                children: [
                                    e.jsx("span", {
                                        children: "Legal name"
                                    }),
                                    e.jsx("strong", {
                                        children: i.legal_name || v.name || "—"
                                    })
                                ]
                            }),
                            e.jsxs("div", {
                                children: [
                                    e.jsx("span", {
                                        children: "Date of birth"
                                    }),
                                    e.jsx("strong", {
                                        children: v.dob || i.dob || "—"
                                    })
                                ]
                            }),
                            e.jsxs("div", {
                                children: [
                                    e.jsx("span", {
                                        children: "Email"
                                    }),
                                    e.jsx("strong", {
                                        children: v.email || "—"
                                    })
                                ]
                            }),
                            e.jsxs("div", {
                                children: [
                                    e.jsx("span", {
                                        children: "Phone"
                                    }),
                                    e.jsx("strong", {
                                        children: v.phone || "—"
                                    })
                                ]
                            }),
                            e.jsxs("div", {
                                children: [
                                    e.jsx("span", {
                                        children: "PAXI account"
                                    }),
                                    e.jsx("strong", {
                                        children: v.paxi_account_number || "—"
                                    })
                                ]
                            }),
                            e.jsxs("div", {
                                children: [
                                    e.jsx("span", {
                                        children: "ID type"
                                    }),
                                    e.jsx("strong", {
                                        children: i.id_type || "—"
                                    })
                                ]
                            }),
                            e.jsxs("div", {
                                children: [
                                    e.jsx("span", {
                                        children: "ID number"
                                    }),
                                    e.jsxs("strong", {
                                        children: [
                                            "•••• ",
                                            i.id_number_last4 || "—"
                                        ]
                                    })
                                ]
                            }),
                            e.jsxs("div", {
                                className: "founder-kv-wide",
                                children: [
                                    e.jsx("span", {
                                        children: "Residential address"
                                    }),
                                    e.jsx("strong", {
                                        children: i.residential_address || "Available in secure submission record"
                                    })
                                ]
                            })
                        ]
                    })
                ]
            }),
            e.jsxs("section", {
                className: "founder-detail-section",
                children: [
                    e.jsx(x, {
                        eyebrow: "REVIEW METHOD",
                        title: "Identity review",
                        description: "Manual identity review."
                    }),
                    e.jsxs("div", {
                        className: "kyc-review-checks",
                        children: [
                            _("Submission received", i.created_at ? C(i.created_at) : "Pending", !!i.created_at),
                            _("Identity details", i.id_type && i.id_number_last4 ? `${i.id_type} ending ${i.id_number_last4}` : "Incomplete", !!(i.id_type && i.id_number_last4)),
                            _("Manual compliance review", i.status === "approved" ? "Completed" : "Pending", i.status === "approved")
                        ]
                    })
                ]
            }),
            e.jsx(KycPhotoReview,{review:i,onChecks:setPhotoChecks,busy:!!N}),
            e.jsxs("section", {
                className: "founder-detail-section",
                children: [
                    e.jsx(x, {
                        eyebrow: "DECISION GATE",
                        title: g ? "Ready for review" : "Not reviewable",
                        description: g ? "Approve only after checking the applicant's submitted identity details." : "This KYC submission is no longer in the active review queue."
                    }),
                    e.jsxs("div", {
                        className: `kyc-approval-gate${g ? " ready" : ""}`,
                        children: [
                            e.jsx("i", {
                                className: `fas ${g ? "fa-shield-check" : "fa-lock"}`,
                                "aria-hidden": "true"
                            }),
                            e.jsx("span", {
                                children: g ? "The server records the authorized decision." : "The submission cannot receive another decision in its current state."
                            })
                        ]
                    })
                ]
            }),
            i.rejection_reason && e.jsxs("section", {
                className: "founder-detail-section",
                children: [
                    e.jsx(x, {
                        eyebrow: "PREVIOUS DECISION",
                        title: "Review note"
                    }),
                    e.jsxs("p", {
                        className: "founder-warning",
                        children: [
                            e.jsx("i", {
                                className: "fas fa-circle-info",
                                "aria-hidden": "true"
                            }),
                            i.rejection_reason
                        ]
                    })
                ]
            }),
            e.jsxs("div", {
                className: "paxi-dialog-actions kyc-review-actions",
                children: [
                    e.jsx(c, {
                        variant: "secondary",
                        onClick: ()=>a == null ? void 0 : a(i.user_id),
                        children: "Customer 360"
                    }),
                    e.jsx(c, {
                        variant: "secondary",
                        onClick: ()=>h(i),
                        loading: N === `kyc:${i.id}:resubmit`,
                        disabled: N == null ? void 0 : N.startsWith(`kyc:${i.id}:`),
                        children: "Request resubmission"
                    }),
                    e.jsx(c, {
                        variant: "secondary",
                        onClick: ()=>p(i),
                        loading: N === `kyc:${i.id}:reject`,
                        disabled: N == null ? void 0 : N.startsWith(`kyc:${i.id}:`),
                        children: "Reject"
                    }),
                    e.jsx(c, {
                        onClick: ()=>t(i,photoChecks),
                        loading: N === `kyc:${i.id}:approve`,
                        disabled: !g || (i.photo_evidence_required&&!completePhotoChecks(photoChecks)) || (N == null ? void 0 : N.startsWith(`kyc:${i.id}:`)),
                        children: "Approve"
                    })
                ]
            })
        ]
    });
}
function Ji() {
    var gs, vs, _s, ys, Ns, bs, Cs, ks, As, Ss, ws, Rs, Es, Is, Ts, Os, Ps, Ds, Us, Ms, $s, zs, Ls, Fs, qs, Ys, Ks, Bs, Vs, Ws, Xs, Gs, Qs, Js, Zs, Hs, en, sn, nn, an, tn, rn, cn, ln, on, dn, un, pn, hn, mn, xn, jn, fn, gn, vn, _n, yn, Nn;
    const i = ii(), l = ai(), { toast: t } = ti(), { user: p } = ri(), [h, N] = j.useState("overview"), [a, v] = j.useState(null), [g, w] = j.useState(null), [_, O] = j.useState([]), [L, Y] = j.useState([]), [f, u] = j.useState(null), [H, me] = j.useState([]), [X, re] = j.useState(null), [I, Ce] = j.useState({
        disputes: [],
        support: [],
        kyc: []
    }), [Ge, ke] = j.useState([]), [A, Ae] = j.useState(null), [Se, we] = j.useState([]), [Qe, Je] = j.useState([]), [te, zn] = j.useState(""), [ce, Wi] = j.useState(null), [Ze, Ln] = j.useState(""), [Re, Ee] = j.useState([]), [He, es] = j.useState(null), [ss, ns] = j.useState(null), [is, as] = j.useState(null), [ee, Ie] = j.useState(!0), [ts, Te] = j.useState(null), [se, J] = j.useState(!1), [xe, le] = j.useState(""), [T, F] = j.useState(""), [B, rs] = j.useState("all"), [Oe, Pe] = j.useState(null), [cs, Fn] = j.useState(null), [De, Ue] = j.useState([]), [ne, Me] = j.useState(null), [Xi, je] = j.useState(null), [R, M] = j.useState(null), [V, oe] = j.useState({
        userId: "",
        amount: "200",
        expiryDays: "14",
        reason: ""
    }), [ls, qn] = j.useState(""), [os, Yn] = j.useState([]), [Kn, ds] = j.useState(!1), [de, us] = j.useState([]), [$e, ps] = j.useState([]), [fe, Bn] = j.useState("all"), [ge, Vn] = j.useState("all"), [U, $] = j.useState({
        code: "",
        name: "",
        couponType: "fixed_discount",
        benefit: "100",
        percentage: "10",
        maxDiscount: "",
        serviceCategory: "all",
        minAmount: "0",
        maxRedemptions: "",
        maxPerUser: "1",
        startsAt: "",
        expiresAt: "",
        firstTransactionOnly: !1,
        newUserOnly: !1
    }), [hs, ms] = j.useState([]);
    async function z(){
      Ie(true);le("");
      try{
        const context=await xi();Te(!!context?.enabled);if(!context?.enabled)return;
        const permissions=adminPermissions(context.permissions);
        v({admin:context,system:{},paystack:{mode:"disabled",secret_configured:false},services:[]});
        Ce({disputes:[],support:[],kyc:[]});re({});ke([]);Ae(null);we([]);Ee([]);Ue([]);je(null);M(null);
        const jobs=[];
        if(permissions.has("manage_cases"))jobs.push(Promise.all([oi(),di({limit:50}),ji({limit:100})]).then(([snapshot,cases,inbox])=>{re(snapshot||{});Ce(prev=>({...prev,...cases,support:inbox?.items||cases?.support||[]}))}));
        if(permissions.has("review_kyc"))jobs.push(gi({limit:100}).then(value=>{const queue=value?.queue||[];Ce(prev=>({...prev,kyc:queue}));re(prev=>({...prev,kyc_pending:queue.length}))}));
        if(permissions.has("view_financial"))jobs.push(Promise.all([ki(),Mi()]).then(([overview,snapshot])=>{v({...overview,admin:context,paystack:{mode:"disabled",secret_configured:false}});w({...snapshot,services:safeAdminServices(snapshot?.services)})}));
        if(permissions.has("view_audit"))jobs.push(Rn().then(value=>Ee(value?.events||[])));
        if(permissions.has("manage_risk"))jobs.push(yi({limit:50}).then(value=>ke(value?.cases||[])));
        if(permissions.has("manage_reconciliation"))jobs.push(Promise.all([bi(),Ci({limit:50})]).then(([summary,list])=>{Ae(summary);we(list?.items||[])}));
        if(permissions.has("manage_rewards"))jobs.push(Ei().then(value=>{je(value);M(value)}));
        const results=await Promise.allSettled(jobs);
        const failed=results.filter(result=>result.status==="rejected");
        if(failed.length)t(failed[0].reason?.message||"Some admin sections could not load. Refresh to try again.","error");
        Fn(new Date());
      }catch(error){
        if(error.code==="MFA_REQUIRED")return;
        if(error.code==="SESSION_EXPIRED"||error.code==="401"){Te(null);le("Your admin session expired. Sign in again.");}
        else if(/authorization|required|not authorized/i.test(error.message||"")){Te(false);le("")}
        else{Te(null);le(error.message||"The admin service is unavailable.")}
      }finally{Ie(false)}
    }
    j.useEffect(()=>{
        z();
    }, []), j.useEffect(()=>{
        const s = We.flatMap((n)=>n.items).filter(([module, , , n])=>{
            var d;
            return Ve(a?.admin?.role||"",n,a?.admin?.permissions,module);
        }).map(([n])=>n);
        s.length && !s.includes(h) && N(s[0]);
    }, [
        (gs = a == null ? void 0 : a.admin) == null ? void 0 : gs.role,
        h,
        a?.admin?.permissions
    ]);
    async function Wn() {
        if (R) {
            F("reward-settings");
            try {
                const s = await Ii({
                    enabled: !!R.enabled,
                    referrer_reward_points: Number(R.referrer_reward_points),
                    referred_reward_points: Number(R.referred_reward_points),
                    daily_checkin_points: Number(R.daily_checkin_points),
                    checkin_streak_days: Number(R.checkin_streak_days),
                    checkin_coupon_amount_minor: Math.round(Number(R.checkin_coupon_amount_minor) * 100),
                    coupon_expiry_days: Number(R.coupon_expiry_days),
                    active_transfer_min_minor: Math.round(Number(R.active_transfer_min_minor) * 100),
                    active_utility_min_minor: Math.round(Number(R.active_utility_min_minor) * 100),
                    referral_window_days: Number(R.referral_window_days),
                    referral_max_per_30d: Number(R.referral_max_per_30d),
                    referral_attempts_per_day: Number(R.referral_attempts_per_day)
                });
                je(s), M(s), t("Reward settings updated", "success");
            } catch (s) {
                t(s.message || "Could not update reward settings", "error");
            } finally{
                F("");
            }
        }
    }
    async function xs() {
        const s = ls.trim();
        if (s.length < 2) {
            t("Enter a name, email or PAXI account", "error");
            return;
        }
        ds(!0);
        try {
            const n = await wn(s);
            Yn((n == null ? void 0 : n.customers) || []);
        } catch (n) {
            t(n.message || "Could not find customer", "error");
        } finally{
            ds(!1);
        }
    }
    async function Xn() {
        const s = Math.round(Number(V.amount) * 100);
        if (!V.userId || !Number.isFinite(s) || s < 100 || !V.reason.trim()) {
            t("Enter a customer, amount and reason", "error");
            return;
        }
        F("reward-coupon");
        try {
            await Ti({
                userId: V.userId,
                amountMinor: s,
                expiryDays: Number(V.expiryDays),
                reason: V.reason
            }), t("Coupon issued", "success"), oe((n)=>({
                    ...n,
                    reason: ""
                }));
        } catch (n) {
            t(n.message || "Could not issue coupon", "error");
        } finally{
            F("");
        }
    }
    async function ze() {
        try {
            const [s, n] = await Promise.all([
                En({
                    status: fe,
                    limit: 100
                }),
                In({
                    status: ge,
                    limit: 100
                })
            ]);
            us((s == null ? void 0 : s.coupons) || []), ps((n == null ? void 0 : n.items) || []);
        } catch (s) {
            t(s.message || "Could not refresh coupon manager", "error");
        }
    }
    function js(s) {
        return s ? new Date(s).toISOString() : null;
    }
    async function Gn() {
        const s = U, n = s.couponType, d = n === "percentage_discount" ? null : Math.round(Number(s.benefit || 0) * 100), E = n === "percentage_discount" ? Math.round(Number(s.percentage || 0) * 100) : null;
        if (!s.code.trim() || !s.name.trim()) return t("Enter a coupon code and name", "error");
        if (n === "cashback") return t("Cashback promotions are disabled until ledger settlement is implemented", "error");
        if (n === "percentage_discount" ? !E : !d) return t("Enter a valid coupon benefit", "error");
        if (s.serviceCategory === "bank_transfer" && n !== "fee_waiver") return t("Bank-transfer promotions must be fee waivers", "error");
        if (E !== null && (E < 1 || E > 1e4)) return t("Percentage must be between 1% and 100%", "error");
        F("coupon-create");
        try {
            await Oi({
                code: s.code.trim().toUpperCase(),
                name: s.name.trim(),
                coupon_type: n,
                benefit_minor: d,
                percentage_bps: E,
                max_discount_minor: s.maxDiscount ? Math.round(Number(s.maxDiscount) * 100) : null,
                service_category: s.serviceCategory,
                min_transaction_minor: Math.round(Number(s.minAmount || 0) * 100),
                max_redemptions: s.maxRedemptions ? Number(s.maxRedemptions) : null,
                max_redemptions_per_user: Math.max(1, Number(s.maxPerUser || 1)),
                starts_at: js(s.startsAt) || new Date().toISOString(),
                expires_at: js(s.expiresAt),
                first_transaction_only: !!s.firstTransactionOnly,
                new_user_only: !!s.newUserOnly
            }), t("Coupon created", "success"), $((q)=>({
                    ...q,
                    code: "",
                    name: ""
                })), await ze();
        } catch (q) {
            t(q.message || "Could not create coupon", "error");
        } finally{
            F("");
        }
    }
    async function Le(s, n) {
        F(`coupon-status:${s.id}`);
        try {
            await Pi({
                coupon_id: s.id,
                name: s.name,
                description: s.description || "",
                benefit_minor: s.benefit_minor == null ? null : Number(s.benefit_minor),
                percentage_bps: s.percentage_bps == null ? null : Number(s.percentage_bps),
                max_discount_minor: s.max_discount_minor == null ? null : Number(s.max_discount_minor),
                service_category: s.service_category || "all",
                min_transaction_minor: Number(s.min_transaction_minor || 0),
                max_redemptions: s.max_redemptions == null ? null : Number(s.max_redemptions),
                max_redemptions_per_user: Number(s.max_redemptions_per_user || 1),
                starts_at: s.starts_at,
                expires_at: s.expires_at,
                status: n,
                first_transaction_only: !!s.first_transaction_only,
                new_user_only: !!s.new_user_only
            }), t(`Coupon ${n}`, "success"), await ze();
        } catch (d) {
            t(d.message || "Could not update coupon", "error");
        } finally{
            F("");
        }
    }
    async function Fe() {
        try {
            const s = await Tn({
                status: "all",
                limit: 100
            });
            ms((s == null ? void 0 : s.items) || []);
        } catch (s) {
            t(s.message || "Could not refresh refund queue", "error");
        }
    }
    function Qn(s) {
        ie({
            title: "Request refund",
            prompt: `Create a controlled refund request for ${s.public_reference || s.id}. The request covers the completed transaction total and requires an authorized finance execution.`,
            labelText: "Reason",
            confirmLabel: "Create refund request",
            action: (n)=>Z(`refund-request:${s.id}`, async ()=>{
                    await Di({
                        transactionId: s.id,
                        amountMinor: Number(s.total_minor ?? Number(s.amount_minor || 0) + Number(s.fee_minor || 0)),
                        reason: n
                    }), await Fe();
                }, "Refund request created")
        });
    }
    function Jn(s) {
        ie({
            title: "Execute refund",
            prompt: `Create the compensating reversal for refund ${s.id}. This never edits the original ledger entry.`,
            confirmLabel: "Execute refund",
            action: (n)=>Z(`refund-execute:${s.id}`, async ()=>{
                    await Ui({
                        refundRequestId: s.id
                    }), await Fe();
                }, "Refund executed")
        });
    }
    async function ve(s, n) {
        J(!0);
        try {
            const d = await s();
            n(d), le("");
        } catch (d) {
            le(d.message || "Could not load this operator view.");
        } finally{
            J(!1);
        }
    }
    j.useEffect(()=>{
        const s = window.setTimeout(()=>{
            te.trim().length >= 2 ? ve(()=>wn(te.trim()), (n)=>Je((n == null ? void 0 : n.customers) || [])) : Je([]);
        }, 260);
        return ()=>window.clearTimeout(s);
    }, [
        te
    ]), j.useEffect(()=>{
      if(!a?.admin?.enabled||!canOpenAdminModule(h,a.admin.permissions))return;
      let cancelled=false;
      const apply=(setter,value)=>{if(!cancelled)setter(value)};
      (async()=>{try{
        if(h==="virtual_accounts")apply(O,await On({limit:80}));
        else if(["wallets","transactions"].includes(h))apply(Y,await Pn({limit:80}));
        else if(h==="refunds"){const [queue,refunds]=await Promise.all([Pn({limit:80}),Tn({limit:100})]);apply(Y,queue||[]);apply(ms,refunds?.items||[])}
        else if(h==="coupons"){const [coupons,redemptions]=await Promise.all([En({status:fe,limit:100}),In({status:ge,limit:100})]);apply(us,coupons?.coupons||[]);apply(ps,redemptions?.items||[])}
        else if(h==="webhooks")apply(u,await Dn());
        else if(h==="notifications")apply(me,(await Un({limit:80}))?.items||[]);
        else if(h==="team")apply(Ue,(await Si())?.team||[]);
        else if(h==="audit")apply(Ee,(await Rn())?.events||[]);
        else if(h==="reconciliation"){const [summary,list]=await Promise.all([bi(),Ci({limit:50})]);apply(Ae,summary);apply(we,list?.items||[])}
        else if(["services","provider_health"].includes(h)){const result=await si.rpc("paxi_service_status");if(result.error)throw result.error;apply(w,previous=>({...previous,services:safeAdminServices(result.data)}))}
      }catch(error){if(!cancelled&&error.code!=="MFA_REQUIRED")t(error.message||"Could not load this admin section.","error")}})();
      return()=>{cancelled=true};
    },[h,fe,ge,a?.admin?.role,a?.admin?.permissions]);
    async function fs(s) {
        J(!0);
        try {
            as(await fi(s.id));
        } catch (n) {
            t(n.message || "Could not open the support conversation", "error");
        } finally{
            J(!1);
        }
    }
    async function W(s) {
        J(!0);
        try {
            es(await Ai(s));
        } catch (n) {
            t(n.message || "Could not open customer overview", "error");
        } finally{
            J(!1);
        }
    }
    const qe = adminPermissions(a?.admin?.permissions).has("manage_rewards"), ue = ((_s = a == null ? void 0 : a.admin) == null ? void 0 : _s.role) || "", Ye = (s)=>B === "all" ? !0 : B === "mine" ? !!(p != null && p.id && s.assigned_to === p.id) : B === "urgent" ? String(s.priority || "").toLowerCase() === "urgent" : String(s.status || "").toLowerCase() === B, _e = j.useMemo(()=>Ge.filter(Ye), [
        B,
        Ge,
        p == null ? void 0 : p.id
    ]), ye = j.useMemo(()=>I.disputes.filter(Ye), [
        B,
        I.disputes,
        p == null ? void 0 : p.id
    ]), pe = j.useMemo(()=>I.support.filter(Ye), [
        B,
        I.support,
        p == null ? void 0 : p.id
    ]);
    async function Z(s, n, d) {
        F(s), Pe(null);
        try {
            await n(), t(d, "success"), await z();
        } catch (E) {
            t(E.message || "The operation could not be completed", "error");
        } finally{
            F("");
        }
    }
    function ie(s) {
        Pe(s);
    }
    function ae(s, n, d) {
        ie({
            title: `${r(d)} case`,
            prompt: `Record why ${n.reference || n.complaint_reference || "this case"} is being moved to ${r(d)}.`,
            confirmLabel: r(d),
            action: (E)=>Z(n.id, ()=>ui({
                        caseType: s,
                        caseId: n.id,
                        status: d,
                        reason: E,
                        userId: n.user_id
                    }), "Case updated")
        });
    }
    async function Zn(s) {
        J(!0);
        try {
            const n = await vi(s.id);
            ns(n || s);
        } catch (n) {
            t(n.message || "Could not open the KYC review", "error");
        } finally{
            J(!1);
        }
    }
    function Ne(s, n) {
        ie({
            title: "Add internal note",
            prompt: `Record a staff-only note on ${n.reference || n.complaint_reference || "this case"}.`,
            labelText: "Internal note",
            confirmLabel: "Save note",
            action: (d)=>Z(`note:${n.id}`, ()=>hi({
                        caseType: s,
                        caseId: n.id,
                        userId: n.user_id,
                        message: d
                    }), "Internal note recorded")
        });
    }
    function Ke(s) {
        ie({
            title: "Reply to customer",
            prompt: `Send a customer-visible message to ${s.reference}. Only the assigned support/admin operator can reply.`,
            labelText: "Message",
            confirmLabel: "Send reply",
            action: (n)=>Z(`reply:${s.id}`, ()=>mi({
                        caseId: s.id,
                        userId: s.user_id,
                        message: n
                    }), "Reply sent to customer")
        });
    }
    function he(s, n) {
        if(n==="approve"&&s.photo_evidence_required&&!completePhotoChecks(s.photoChecks)){Zn(s);return;}
        const d = n === "approve" ? "Approve" : n === "reject" ? "Reject" : n === "resubmit" ? "Request resubmission" : "Review", E = n === "approve";
        if (E) {
            const q = typeof window < "u" ? window.confirm(`Approve KYC for ${s.legal_name || "this submission"}? This records a real compliance decision and cannot be undone from this screen.`) : !1;
            q && Z(`kyc:${s.id}:approve`, ()=>_i({
                    submissionId: s.id,
                    decision: "approve",
                    reason: "Approved after manual compliance review",
                    photoChecks:s.photoChecks,
                    targetUserId: s.user_id
                }), "KYC review recorded");
            return;
        }
        ie({
            title: `${d} KYC`,
            prompt: `Record the decision reason for ${s.legal_name || "this submission"}.`,
            confirmLabel: d,
            required: !0,
            hint: "A brief reason is required for this decision.",
            action: (q)=>Z(`kyc:${s.id}:${n}`, ()=>_i({
                        submissionId: s.id,
                        decision: n,
                        reason: q,
                        targetUserId: s.user_id
                    }), "KYC review recorded")
        });
    }
    function be(s, n) {
        ie({
            title: `${r(n)} risk case`,
            prompt: `Record why this security case is being moved to ${r(n)}.`,
            confirmLabel: r(n),
            action: (d)=>Z(`risk:${s.id}`, ()=>Ni({
                        caseId: s.id,
                        status: n,
                        reason: d
                    }), "Risk case updated")
        });
    }
    function G(s, n, d = !0) {
        Z(`assign:${n.id}`, ()=>pi({
                caseType: s,
                caseId: n.id,
                assignToSelf: d
            }), d ? "Case assigned to you" : "Case unassigned");
    }
    function Hn(s) {
        Me(s);
    }
    async function ei(s) {
        if (ne) {
            F(`staff:${ne.id}`);
            try {
                await Ri({
                    caseId: ne.id,
                    adminUserId: s
                }), Me(null), t("Support case assigned", "success"), await z();
            } catch (n) {
                t(n.message || "Could not assign support case", "error");
            } finally{
                F("");
            }
        }
    }
    async function Be(s, n, d) {
        F(`role:${s.user_id}`);
        try {
            await wi({
                userId: s.user_id,
                role: n,
                enabled: d
            }), t("Admin access updated", "success"), await z();
        } catch (E) {
            t(E.message || "Could not update admin access", "error");
        } finally{
            F("");
        }
    }
    return ee ? e.jsx("main", {
        className: "page-wrap operations-page founder-console",
        children: e.jsx("div", {
            className: "card",
            role: "status",
            children: "Loading PAXI Admin Console…"
        })
    }) : ts === !1 ? e.jsxs("main", {
        className: "page-wrap operations-page founder-console",
        children: [
            !i && e.jsx(kn, {
                title: "Operations",
                onBack: ()=>l("/me")
            }),
            e.jsxs("section", {
                className: "founder-access-denied",
                role: "alert",
                children: [
                    e.jsx("span", {
                        className: "founder-access-icon",
                        children: e.jsx("i", {
                            className: "fas fa-lock",
                            "aria-hidden": "true"
                        })
                    }),
                    e.jsx("span", {
                        className: "eyebrow",
                        children: "PRIVATE ADMIN"
                    }),
                    e.jsx("h1", {
                        children: "Admin access required"
                    }),
                    e.jsx("p", {
                        children: "Staff access is required."
                    }),
                    e.jsxs("div", {
                        className: "paxi-dialog-actions",
                        children: [
                            !i && e.jsx(c, {
                                variant: "secondary",
                                onClick: ()=>l("/me"),
                                children: "Back to PAXI"
                            }),
                            e.jsx(c, {
                                onClick: z,
                                loading: ee,
                                children: "Check access again"
                            })
                        ]
                    })
                ]
            })
        ]
    }) : ts === null && xe ? e.jsx("main", {
        className: "page-wrap operations-page founder-console",
        children: e.jsxs("section", {
            className: "founder-access-denied",
            role: "alert",
            children: [
                e.jsx("span", {
                    className: "founder-access-icon",
                    children: e.jsx("i", {
                        className: "fas fa-cloud-exclamation",
                        "aria-hidden": "true"
                    })
                }),
                e.jsx("span", {
                    className: "eyebrow",
                    children: "PRIVATE ADMIN"
                }),
                e.jsx("h1", {
                    children: "Admin service unavailable"
                }),
                e.jsx("p", {
                    children: xe
                }),
                e.jsx("div", {
                    className: "paxi-dialog-actions",
                    children: e.jsx(c, {
                        onClick: z,
                        loading: ee,
                        children: "Retry"
                    })
                })
            ]
        })
    }) : e.jsxs("main", {
        className: `page-wrap operations-page founder-console${i ? " admin-console-host" : ""}`,
        children: [
            !i && e.jsx(kn, {
                title: "Operations",
                onBack: ()=>l("/me")
            }),
            e.jsxs("section", {
                className: "founder-topbar",
                children: [
                    e.jsxs("div", {
                        children: [
                            e.jsx("span", {
                                className: "eyebrow",
                                children: "PRIVATE ADMIN · PAXI OPERATIONS CONSOLE"
                            }),
                            e.jsx("h1", {
                                children: "Control center"
                            }),
                            e.jsx("p", {
                                children: "Customer support, verification and finance operations."
                            })
                        ]
                    }),
                    e.jsxs("div", {
                        className: "founder-topbar-actions",
                        children: [
                            e.jsx(m, {
                                tone: (ys = a == null ? void 0 : a.admin) != null && ys.enabled ? "success" : "error",
                                children: ((Ns = a == null ? void 0 : a.admin) == null ? void 0 : Ns.role) || "Not authorized"
                            }),
                            e.jsx("span", {
                                className: "founder-admin-email",
                                children: (p == null ? void 0 : p.email) || "—"
                            }),
                            e.jsx(c, {
                                variant: "secondary",
                                size: "sm",
                                icon: "fa-rotate",
                                onClick: z,
                                loading: ee,
                                children: "Refresh"
                            })
                        ]
                    })
                ]
            }),
            e.jsxs("div", {
                className: "ops-console-layout",
                children: [
                    e.jsxs("aside", {
                        className: "ops-sidebar",
                        "aria-label": "PAXI Operations Console navigation",
                        children: [
                            e.jsxs("div", {
                                className: "ops-sidebar-head",
                                children: [
                                    e.jsx("span", {
                                        className: "eyebrow",
                                        children: "PAXI OPERATIONS"
                                    }),
                                    e.jsx("strong", {
                                        children: "Console"
                                    })
                                ]
                            }),
                            e.jsx("div", {
                                className: "ops-sidebar-scroll",
                                children: We.map((s)=>{
                                    const n = s.items.filter(([module, , , d])=>Ve(ue,d,a?.admin?.permissions,module) && (d !== "rewards" || qe));
                                    return n.length ? e.jsxs("section", {
                                        className: "ops-nav-group",
                                        children: [
                                            e.jsx("span", {
                                                className: "ops-nav-group-label",
                                                children: s.label
                                            }),
                                            n.map(([d, E, q])=>e.jsxs("button", {
                                                    type: "button",
                                                    className: h === d ? "active" : "",
                                                    "aria-current": h === d ? "page" : void 0,
                                                    onClick: ()=>N(d),
                                                    children: [
                                                        e.jsx("i", {
                                                            className: `fas ${q}`,
                                                            "aria-hidden": "true"
                                                        }),
                                                        e.jsx("span", {
                                                            children: E
                                                        }),
                                                        d === "kyc" && I.kyc.length > 0 && e.jsx("em", {
                                                            children: I.kyc.length
                                                        }),
                                                        d === "care" && I.support.length > 0 && e.jsx("em", {
                                                            children: I.support.filter((o)=>[
                                                                    "open",
                                                                    "in_review",
                                                                    "waiting_on_customer"
                                                                ].includes(o.status)).length
                                                        }),
                                                        d === "disputes" && I.disputes.length > 0 && e.jsx("em", {
                                                            children: I.disputes.filter((o)=>[
                                                                    "open",
                                                                    "in_review",
                                                                    "waiting_on_customer"
                                                                ].includes(o.status)).length
                                                        })
                                                    ]
                                                }, d))
                                        ]
                                    }, s.label) : null;
                                })
                            })
                        ]
                    }),
                    e.jsxs("div", {
                        className: "ops-console-main",
                        children: [
                            e.jsx("nav", {
                                className: "ops-mobile-nav",
                                "aria-label": "Operations modules",
                                children: Li.filter(([s, , , n])=>Ve(ue,n,a?.admin?.permissions,s) && (n !== "rewards" || qe)).map(([s, n, d])=>e.jsxs("button", {
                                        type: "button",
                                        className: h === s ? "active" : "",
                                        "aria-current": h === s ? "page" : void 0,
                                        onClick: ()=>N(s),
                                        children: [
                                            e.jsx("i", {
                                                className: `fas ${d}`,
                                                "aria-hidden": "true"
                                            }),
                                            e.jsx("span", {
                                                children: n
                                            })
                                        ]
                                    }, s))
                            }),
                            xe && e.jsxs("div", {
                                className: "card inline-error",
                                role: "alert",
                                children: [
                                    e.jsx("span", {
                                        children: xe
                                    }),
                                    e.jsx("button", {
                                        type: "button",
                                        onClick: z,
                                        children: "Retry"
                                    })
                                ]
                            }),
                            h === "overview" && e.jsxs(e.Fragment, {
                                children: [
                                    e.jsxs("section", {
                                        className: "ops-metric-grid",
                                        children: [
                                            e.jsx(P, {
                                                label: "Customers",
                                                value: (bs = a == null ? void 0 : a.system) == null ? void 0 : bs.total_customers,
                                                icon: "fa-users"
                                            }),
                                            e.jsx(P, {
                                                label: "Active accounts",
                                                value: (Cs = a == null ? void 0 : a.system) == null ? void 0 : Cs.active_customers,
                                                icon: "fa-user-check"
                                            }),
                                            e.jsx(P, {
                                                label: "Open support",
                                                value: (ks = a == null ? void 0 : a.system) == null ? void 0 : ks.support_open,
                                                danger: ((As = a == null ? void 0 : a.system) == null ? void 0 : As.support_open) > 0,
                                                icon: "fa-headset"
                                            }),
                                            e.jsx(P, {
                                                label: "Open risk",
                                                value: (Ss = a == null ? void 0 : a.system) == null ? void 0 : Ss.risk_open,
                                                danger: ((ws = a == null ? void 0 : a.system) == null ? void 0 : ws.risk_open) > 0,
                                                icon: "fa-shield-halved"
                                            }),
                                            e.jsx(P, {
                                                label: "KYC pending",
                                                value: (Rs = a == null ? void 0 : a.system) == null ? void 0 : Rs.kyc_pending,
                                                icon: "fa-id-card"
                                            }),
                                            e.jsx(P, {
                                                label: "Unknown bank submissions",
                                                value: (Es = a == null ? void 0 : a.system) == null ? void 0 : Es.unknown_bank_submissions,
                                                danger: ((Is = a == null ? void 0 : a.system) == null ? void 0 : Is.unknown_bank_submissions) > 0,
                                                icon: "fa-triangle-exclamation"
                                            }),
                                            e.jsx(P, {
                                                label: "Reconciliation alerts",
                                                value: (Ts = a == null ? void 0 : a.system) == null ? void 0 : Ts.reconciliation_alerts,
                                                danger: ((Os = a == null ? void 0 : a.system) == null ? void 0 : Os.reconciliation_alerts) > 0,
                                                icon: "fa-arrows-rotate"
                                            }),
                                            e.jsx(P, {
                                                label: "Active Auto-Save",
                                                value: (Ps = a == null ? void 0 : a.system) == null ? void 0 : Ps.autosave_active,
                                                icon: "fa-piggy-bank"
                                            })
                                        ]
                                    }),
                                    e.jsxs("section", {
                                        className: "founder-two-col",
                                        children: [
                                            e.jsxs(b, {
                                                children: [
                                                    e.jsx(x, {
                                                        eyebrow: "PAYSTACK",
                                                        title: "Provider readiness",
                                                        description: "Server-side mode only. Secrets never leave the backend."
                                                    }),
                                                    e.jsxs("div", {
                                                        className: "founder-provider-state",
                                                        children: [
                                                            e.jsxs("div", {
                                                                children: [
                                                                    e.jsx("span", {
                                                                        children: "Server mode"
                                                                    }),
                                                                    e.jsx("strong", {
                                                                        className: ((Ds = a == null ? void 0 : a.paystack) == null ? void 0 : Ds.mode) === "live" ? "live" : "",
                                                                        children: r((Us = a == null ? void 0 : a.paystack) == null ? void 0 : Us.mode)
                                                                    })
                                                                ]
                                                            }),
                                                            e.jsx(m, {
                                                                tone: ((Ms = a == null ? void 0 : a.paystack) == null ? void 0 : Ms.mode) === "live" ? "success" : (($s = a == null ? void 0 : a.paystack) == null ? void 0 : $s.mode) === "test" ? "pending" : "error",
                                                                children: ((zs = a == null ? void 0 : a.paystack) == null ? void 0 : zs.mode) === "live" ? "LIVE KEY CONFIGURED" : ((Ls = a == null ? void 0 : a.paystack) == null ? void 0 : Ls.mode) === "test" ? "TEST MODE" : "NOT CONFIGURED"
                                                            })
                                                        ]
                                                    }),
                                                    ((Fs = a == null ? void 0 : a.paystack) == null ? void 0 : Fs.mode) === "live" ? e.jsx("p", {
                                                        className: "support-muted",
                                                        children: "The server has a LIVE Paystack secret configured. Webhook routing, provider dashboard checks and a controlled real-money verification still need operator confirmation."
                                                    }) : e.jsx("p", {
                                                        className: "support-muted",
                                                        children: "Connect the Paystack secret in Supabase Edge Function secrets. This console intentionally never accepts or displays provider secrets."
                                                    })
                                                ]
                                            }),
                                            e.jsxs(b, {
                                                children: [
                                                    e.jsx(x, {
                                                        eyebrow: "SERVICE HEALTH",
                                                        title: "Live service status",
                                                        description: "Published customer-facing status from the system."
                                                    }),
                                                    e.jsx("div", {
                                                        className: "founder-service-list",
                                                        children: ((a == null ? void 0 : a.services) || []).length ? a.services.map((s)=>e.jsxs("div", {
                                                                className: "founder-service-row",
                                                                children: [
                                                                    e.jsxs("div", {
                                                                        children: [
                                                                            e.jsx("strong", {
                                                                                children: s.display_name
                                                                            }),
                                                                            e.jsx("small", {
                                                                                children: s.message || "No operator message"
                                                                            })
                                                                        ]
                                                                    }),
                                                                    e.jsx(m, {
                                                                        tone: k(s.status),
                                                                        children: r(s.status)
                                                                    })
                                                                ]
                                                            }, s.component)) : e.jsx(S, {
                                                            icon: "fa-server",
                                                            title: "No service checks published",
                                                            description: "Create service status entries as provider integrations come online."
                                                        })
                                                    })
                                                ]
                                            })
                                        ]
                                    }),
                                    e.jsxs("section", {
                                        className: "founder-two-col",
                                        children: [
                                            e.jsxs(b, {
                                                children: [
                                                    e.jsx(x, {
                                                        eyebrow: "SUPPORT",
                                                        title: "Live customer care",
                                                        action: e.jsx("button", {
                                                            className: "text-link",
                                                            type: "button",
                                                            onClick: ()=>N("care"),
                                                            children: "Open queue"
                                                        })
                                                    }),
                                                    e.jsx("p", {
                                                        className: "support-muted",
                                                        children: "Reply to assigned customer cases."
                                                    }),
                                                    e.jsxs("div", {
                                                        className: "founder-hero-list",
                                                        children: [
                                                            e.jsxs("div", {
                                                                children: [
                                                                    e.jsx("span", {
                                                                        children: "Open"
                                                                    }),
                                                                    e.jsx("strong", {
                                                                        children: ((qs = a == null ? void 0 : a.system) == null ? void 0 : qs.support_open) ?? 0
                                                                    })
                                                                ]
                                                            }),
                                                            e.jsxs("div", {
                                                                children: [
                                                                    e.jsx("span", {
                                                                        children: "Assigned to me"
                                                                    }),
                                                                    e.jsx("strong", {
                                                                        children: I.support.filter((s)=>s.assigned_to === (p == null ? void 0 : p.id)).length
                                                                    })
                                                                ]
                                                            }),
                                                            e.jsxs("div", {
                                                                children: [
                                                                    e.jsx("span", {
                                                                        children: "Past due"
                                                                    }),
                                                                    e.jsx("strong", {
                                                                        children: (X == null ? void 0 : X.support_past_due) ?? 0
                                                                    })
                                                                ]
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("div", {
                                                        className: "founder-quick-actions",
                                                        children: [
                                                            e.jsxs("button", {
                                                                type: "button",
                                                                onClick: ()=>N("customers"),
                                                                children: [
                                                                    e.jsx("i", {
                                                                        className: "fas fa-user-plus",
                                                                        "aria-hidden": "true"
                                                                    }),
                                                                    " Find customer"
                                                                ]
                                                            }),
                                                            e.jsxs("button", {
                                                                type: "button",
                                                                onClick: ()=>N("transactions"),
                                                                children: [
                                                                    e.jsx("i", {
                                                                        className: "fas fa-magnifying-glass",
                                                                        "aria-hidden": "true"
                                                                    }),
                                                                    " Investigate transaction"
                                                                ]
                                                            })
                                                        ]
                                                    })
                                                ]
                                            }),
                                            e.jsxs(b, {
                                                children: [
                                                    e.jsx(x, {
                                                        eyebrow: "SAFETY",
                                                        title: "Exception watch"
                                                    }),
                                                    e.jsxs("div", {
                                                        className: "founder-watch-list",
                                                        children: [
                                                            e.jsxs("div", {
                                                                className: (Ys = a == null ? void 0 : a.system) != null && Ys.risk_open ? "hot" : "",
                                                                children: [
                                                                    e.jsx("strong", {
                                                                        children: ((Ks = a == null ? void 0 : a.system) == null ? void 0 : Ks.risk_open) ?? 0
                                                                    }),
                                                                    e.jsx("span", {
                                                                        children: "Risk cases open"
                                                                    })
                                                                ]
                                                            }),
                                                            e.jsxs("div", {
                                                                className: (Bs = a == null ? void 0 : a.system) != null && Bs.unknown_bank_submissions ? "hot" : "",
                                                                children: [
                                                                    e.jsx("strong", {
                                                                        children: ((Vs = a == null ? void 0 : a.system) == null ? void 0 : Vs.unknown_bank_submissions) ?? 0
                                                                    }),
                                                                    e.jsx("span", {
                                                                        children: "Bank submissions uncertain"
                                                                    })
                                                                ]
                                                            }),
                                                            e.jsxs("div", {
                                                                className: (Ws = a == null ? void 0 : a.system) != null && Ws.reconciliation_alerts ? "hot" : "",
                                                                children: [
                                                                    e.jsx("strong", {
                                                                        children: ((Xs = a == null ? void 0 : a.system) == null ? void 0 : Xs.reconciliation_alerts) ?? 0
                                                                    }),
                                                                    e.jsx("span", {
                                                                        children: "Provider reconciliation alerts"
                                                                    })
                                                                ]
                                                            }),
                                                            e.jsxs("div", {
                                                                children: [
                                                                    e.jsx("strong", {
                                                                        children: ((Gs = a == null ? void 0 : a.system) == null ? void 0 : Gs.disputes_open) ?? 0
                                                                    }),
                                                                    e.jsx("span", {
                                                                        children: "Customer disputes open"
                                                                    })
                                                                ]
                                                            })
                                                        ]
                                                    })
                                                ]
                                            })
                                        ]
                                    }),
                                    e.jsxs("section", {
                                        className: "card ops-section",
                                        children: [
                                            e.jsx(x, {
                                                eyebrow: "RECENT AUDIT",
                                                title: "Latest privileged activity",
                                                action: e.jsx("button", {
                                                    className: "text-link",
                                                    type: "button",
                                                    onClick: ()=>N("audit"),
                                                    children: "View audit"
                                                })
                                            }),
                                            Re.slice(0, 7).map((s)=>{
                                                var n;
                                                return e.jsxs("div", {
                                                    className: "ops-row founder-audit-list-row",
                                                    children: [
                                                        e.jsxs("div", {
                                                            children: [
                                                                e.jsx("strong", {
                                                                    children: r(s.action)
                                                                }),
                                                                e.jsxs("span", {
                                                                    children: [
                                                                        s.entity_type,
                                                                        " · ",
                                                                        ((n = s.actor) == null ? void 0 : n.email) || "System"
                                                                    ]
                                                                }),
                                                                e.jsxs("small", {
                                                                    children: [
                                                                        C(s.created_at),
                                                                        " · ",
                                                                        String(s.id).slice(0, 8)
                                                                    ]
                                                                })
                                                            ]
                                                        }),
                                                        e.jsx(m, {
                                                            tone: "neutral",
                                                            children: "Recorded"
                                                        })
                                                    ]
                                                }, s.id);
                                            })
                                        ]
                                    })
                                ]
                            }),
                            h === "customers" && e.jsx("section", {
                                className: "founder-panel",
                                children: e.jsxs(b, {
                                    children: [
                                        e.jsx(x, {
                                            eyebrow: "CUSTOMERS",
                                            title: "Customer search",
                                            description: "Search by name, email or PAXI account number. Results are server-filtered and limited."
                                        }),
                                        e.jsx(An, {
                                            label: "Search customers",
                                            placeholder: "e.g. name, email or 10-digit PAXI account",
                                            value: te,
                                            onChange: (s)=>zn(s.target.value),
                                            autoFocus: !0
                                        }),
                                        se && te.length >= 2 ? e.jsx("div", {
                                            className: "founder-loading",
                                            role: "status",
                                            children: "Searching secure customer index…"
                                        }) : te.trim().length < 2 ? e.jsx(S, {
                                            icon: "fa-user-magnifying-glass",
                                            title: "Find a customer",
                                            description: "Start with at least two characters."
                                        }) : Qe.length ? e.jsx("div", {
                                            className: "founder-results",
                                            children: Qe.map((s)=>e.jsx(Yi, {
                                                    customer: s,
                                                    onOpen: W
                                                }, s.id))
                                        }) : e.jsx(S, {
                                            icon: "fa-user-slash",
                                            title: "No customer found",
                                            description: "Try a different name, email or account number."
                                        })
                                    ]
                                })
                            }),
                            h === "transactions" && e.jsx("section", {
                                className: "founder-panel",
                                children: e.jsxs(b, {
                                    children: [
                                        e.jsx(x, {
                                            eyebrow: "MONEY MOVEMENT",
                                            title: "Transaction investigation",
                                            description: "Search PAXI references, provider references, descriptions or transaction IDs."
                                        }),
                                        e.jsx(An, {
                                            label: "Search transactions",
                                            placeholder: "e.g. PAXI-..., provider ref, transaction ID",
                                            value: Ze,
                                            onChange: (s)=>Ln(s.target.value),
                                            autoFocus: !0
                                        }),
                                        se && Ze.length >= 2 ? e.jsx("div", {
                                            className: "founder-loading",
                                            role: "status",
                                            children: "Searching transaction records…"
                                        }) : ce === null ? e.jsx(S, {
                                            icon: "fa-receipt",
                                            title: "Investigate a transaction",
                                            description: "Enter at least two characters to search server-side transaction records."
                                        }) : (Qs = ce.transactions) != null && Qs.length ? e.jsx("div", {
                                            className: "founder-results",
                                            children: ce.transactions.map((s)=>{
                                                var E, q;
                                                const n = (E = ce.profiles) == null ? void 0 : E.find((o)=>[
                                                        s.actor_user_id,
                                                        s.sender_user_id,
                                                        s.recipient_user_id
                                                    ].includes(o.id)), d = (q = ce.bank_transfer_attempts) == null ? void 0 : q.find((o)=>o.paxi_reference === s.public_reference);
                                                return e.jsxs("div", {
                                                    className: "founder-transaction-card",
                                                    children: [
                                                        e.jsxs("div", {
                                                            className: "founder-transaction-head",
                                                            children: [
                                                                e.jsxs("div", {
                                                                    children: [
                                                                        e.jsx("strong", {
                                                                            children: s.public_reference || s.id
                                                                        }),
                                                                        e.jsxs("small", {
                                                                            children: [
                                                                                r(s.transaction_type),
                                                                                " · ",
                                                                                C(s.created_at),
                                                                                n != null && n.email ? ` · ${n.email}` : ""
                                                                            ]
                                                                        })
                                                                    ]
                                                                }),
                                                                e.jsxs("div", {
                                                                    className: "founder-row-right",
                                                                    children: [
                                                                        e.jsx("strong", {
                                                                            children: D(s.amount_minor)
                                                                        }),
                                                                        e.jsx(m, {
                                                                            tone: k(s.status),
                                                                            children: r(s.status)
                                                                        })
                                                                    ]
                                                                })
                                                            ]
                                                        }),
                                                        s.description && e.jsx("p", {
                                                            children: s.description
                                                        }),
                                                        s.failure_reason && e.jsxs("div", {
                                                            className: "founder-warning",
                                                            children: [
                                                                e.jsx("i", {
                                                                    className: "fas fa-circle-exclamation",
                                                                    "aria-hidden": "true"
                                                                }),
                                                                s.failure_reason
                                                            ]
                                                        }),
                                                        d && e.jsxs("div", {
                                                            className: "founder-attempt-strip",
                                                            children: [
                                                                e.jsx("span", {
                                                                    children: "Bank attempt"
                                                                }),
                                                                e.jsx("strong", {
                                                                    children: r(d.status)
                                                                }),
                                                                e.jsxs("small", {
                                                                    children: [
                                                                        d.recipient_bank_name || "Bank",
                                                                        " · ****",
                                                                        d.recipient_account_last4 || "----",
                                                                        " ",
                                                                        d.provider_reference ? `· ${d.provider_reference}` : ""
                                                                    ]
                                                                })
                                                            ]
                                                        }),
                                                        e.jsx("button", {
                                                            type: "button",
                                                            className: "text-link",
                                                            onClick: ()=>(n == null ? void 0 : n.id) && W(n.id),
                                                            disabled: !(n != null && n.id),
                                                            children: "Open customer 360"
                                                        })
                                                    ]
                                                }, s.id);
                                            })
                                        }) : e.jsx(S, {
                                            icon: "fa-magnifying-glass",
                                            title: "No matching transaction",
                                            description: "Try a PAXI reference or provider reference."
                                        })
                                    ]
                                })
                            }),
                            h === "care" && e.jsxs("section", {
                                className: "founder-panel",
                                children: [
                                    e.jsxs("div", {
                                        className: "ops-toolbar",
                                        children: [
                                            e.jsxs("div", {
                                                children: [
                                                    e.jsx("span", {
                                                        className: "eyebrow",
                                                        children: "CUSTOMER CARE"
                                                    }),
                                                    e.jsx("h2", {
                                                        children: "Support workspace"
                                                    }),
                                                    e.jsx("p", {
                                                        className: "support-muted",
                                                        children: "Support staff can investigate customer issues and reply to assigned conversations without financial or KYC approval authority."
                                                    })
                                                ]
                                            }),
                                            e.jsx(c, {
                                                variant: "secondary",
                                                size: "sm",
                                                icon: "fa-rotate",
                                                onClick: z,
                                                loading: ee,
                                                children: "Refresh queue"
                                            })
                                        ]
                                    }),
                                    e.jsxs("div", {
                                        className: "ops-module-banner",
                                        children: [
                                            e.jsx("i", {
                                                className: "fas fa-headset",
                                                "aria-hidden": "true"
                                            }),
                                            e.jsxs("div", {
                                                children: [
                                                    e.jsx("strong", {
                                                        children: "Customer assistance is separated from money movement."
                                                    }),
                                                    e.jsx("span", {
                                                        children: "Transactions, KYC state and provider references can be used for investigation; balance edits and KYC decisions stay server-restricted."
                                                    })
                                                ]
                                            })
                                        ]
                                    }),
                                    e.jsxs(b, {
                                        children: [
                                            e.jsx(x, {
                                                eyebrow: "INBOX",
                                                title: "Open conversations"
                                            }),
                                            e.jsx("div", {
                                                className: "ops-filters",
                                                role: "group",
                                                "aria-label": "Support filters",
                                                children: [
                                                    [
                                                        "all",
                                                        "All"
                                                    ],
                                                    [
                                                        "open",
                                                        "Open"
                                                    ],
                                                    [
                                                        "in_review",
                                                        "In review"
                                                    ],
                                                    [
                                                        "waiting_on_customer",
                                                        "Waiting on customer"
                                                    ],
                                                    [
                                                        "mine",
                                                        "Assigned to me"
                                                    ]
                                                ].map(([s, n])=>e.jsx("button", {
                                                        type: "button",
                                                        className: `ghost-btn compact${B === s ? " active" : ""}`,
                                                        "aria-pressed": B === s,
                                                        onClick: ()=>rs(s),
                                                        children: n
                                                    }, s))
                                            }),
                                            pe.length === 0 ? e.jsx(S, {
                                                icon: "fa-headset",
                                                title: "No open support conversations",
                                                description: "The customer-care queue is clear for the current filter."
                                            }) : e.jsx("div", {
                                                className: "founder-results",
                                                children: pe.map((s)=>e.jsxs("div", {
                                                        className: "founder-result ops-support-card",
                                                        children: [
                                                            e.jsx("span", {
                                                                className: "founder-avatar",
                                                                children: e.jsx("i", {
                                                                    className: "fas fa-message",
                                                                    "aria-hidden": "true"
                                                                })
                                                            }),
                                                            e.jsxs("span", {
                                                                className: "founder-result-main",
                                                                children: [
                                                                    e.jsxs("strong", {
                                                                        children: [
                                                                            s.reference,
                                                                            " · ",
                                                                            s.subject
                                                                        ]
                                                                    }),
                                                                    e.jsxs("small", {
                                                                        children: [
                                                                            r(s.category),
                                                                            " · ",
                                                                            r(s.status),
                                                                            " · ",
                                                                            C(s.created_at)
                                                                        ]
                                                                    }),
                                                                    e.jsxs("small", {
                                                                        children: [
                                                                            s.assigned_to ? "Assigned" : "Unassigned",
                                                                            s.response_due_at ? ` · Response due ${C(s.response_due_at)}` : ""
                                                                        ]
                                                                    })
                                                                ]
                                                            }),
                                                            e.jsx("span", {
                                                                className: "founder-result-meta",
                                                                children: e.jsx(m, {
                                                                    tone: k(s.priority),
                                                                    children: r(s.priority || "normal")
                                                                })
                                                            }),
                                                            e.jsxs("div", {
                                                                className: "ops-actions",
                                                                children: [
                                                                    !s.assigned_to && e.jsx(c, {
                                                                        variant: "secondary",
                                                                        size: "sm",
                                                                        onClick: ()=>G("support", s),
                                                                        children: "Assign"
                                                                    }),
                                                                    s.assigned_to === (p == null ? void 0 : p.id) && e.jsx(c, {
                                                                        size: "sm",
                                                                        onClick: ()=>Ke(s),
                                                                        children: "Reply"
                                                                    }),
                                                                    e.jsx(c, {
                                                                        variant: "secondary",
                                                                        size: "sm",
                                                                        onClick: ()=>fs(s),
                                                                        children: "Conversation"
                                                                    }),
                                                                    e.jsx(c, {
                                                                        variant: "secondary",
                                                                        size: "sm",
                                                                        onClick: ()=>W(s.user_id),
                                                                        children: "Customer 360"
                                                                    }),
                                                                    e.jsx(c, {
                                                                        variant: "secondary",
                                                                        size: "sm",
                                                                        onClick: ()=>Ne("support", s),
                                                                        children: "Note"
                                                                    })
                                                                ]
                                                            })
                                                        ]
                                                    }, s.id))
                                            })
                                        ]
                                    })
                                ]
                            }),
                            h === "disputes" && e.jsxs("section", {
                                className: "founder-panel",
                                children: [
                                    e.jsxs("div", {
                                        className: "ops-toolbar",
                                        children: [
                                            e.jsxs("div", {
                                                children: [
                                                    e.jsx("span", {
                                                        className: "eyebrow",
                                                        children: "DISPUTES"
                                                    }),
                                                    e.jsx("h2", {
                                                        children: "Complaints & investigations"
                                                    }),
                                                    e.jsx("p", {
                                                        className: "support-muted",
                                                        children: "Customer complaints are investigated through a case workflow and do not directly alter the ledger."
                                                    })
                                                ]
                                            }),
                                            e.jsx(c, {
                                                variant: "secondary",
                                                size: "sm",
                                                icon: "fa-rotate",
                                                onClick: z,
                                                children: "Refresh"
                                            })
                                        ]
                                    }),
                                    e.jsxs(b, {
                                        children: [
                                            e.jsx(x, {
                                                eyebrow: "CASE QUEUE",
                                                title: "Customer disputes"
                                            }),
                                            ye.length === 0 ? e.jsx(S, {
                                                icon: "fa-scale-balanced",
                                                title: "No open disputes",
                                                description: "No complaints match the current filter."
                                            }) : e.jsx("div", {
                                                className: "founder-results",
                                                children: ye.map((s)=>e.jsxs("div", {
                                                        className: "founder-result ops-support-card",
                                                        children: [
                                                            e.jsx("span", {
                                                                className: "founder-avatar",
                                                                children: e.jsx("i", {
                                                                    className: "fas fa-scale-balanced",
                                                                    "aria-hidden": "true"
                                                                })
                                                            }),
                                                            e.jsxs("span", {
                                                                className: "founder-result-main",
                                                                children: [
                                                                    e.jsx("strong", {
                                                                        children: s.complaint_reference
                                                                    }),
                                                                    e.jsxs("small", {
                                                                        children: [
                                                                            r(s.claim_type),
                                                                            " · ",
                                                                            s.transaction_reference
                                                                        ]
                                                                    }),
                                                                    e.jsxs("small", {
                                                                        children: [
                                                                            r(s.status),
                                                                            " · ",
                                                                            C(s.created_at)
                                                                        ]
                                                                    })
                                                                ]
                                                            }),
                                                            e.jsx("span", {
                                                                className: "founder-result-meta",
                                                                children: e.jsx(m, {
                                                                    tone: k(s.status),
                                                                    children: r(s.status)
                                                                })
                                                            }),
                                                            e.jsxs("div", {
                                                                className: "ops-actions",
                                                                children: [
                                                                    e.jsx(c, {
                                                                        variant: "secondary",
                                                                        size: "sm",
                                                                        onClick: ()=>W(s.user_id),
                                                                        children: "Customer"
                                                                    }),
                                                                    e.jsx(c, {
                                                                        variant: "secondary",
                                                                        size: "sm",
                                                                        onClick: ()=>Ne("dispute", s),
                                                                        children: "Note"
                                                                    }),
                                                                    s.status === "open" && e.jsx(c, {
                                                                        size: "sm",
                                                                        onClick: ()=>ae("dispute", s, "in_review"),
                                                                        children: "Review"
                                                                    }),
                                                                    s.status === "in_review" && e.jsx(c, {
                                                                        size: "sm",
                                                                        onClick: ()=>ae("dispute", s, "resolved"),
                                                                        children: "Resolve"
                                                                    })
                                                                ]
                                                            })
                                                        ]
                                                    }, s.id))
                                            })
                                        ]
                                    })
                                ]
                            }),
                            h === "wallets" && e.jsxs("section", {
                                className: "founder-panel",
                                children: [
                                    e.jsxs("div", {
                                        className: "ops-toolbar",
                                        children: [
                                            e.jsxs("div", {
                                                children: [
                                                    e.jsx("span", {
                                                        className: "eyebrow",
                                                        children: "MONEY CONTROL"
                                                    }),
                                                    e.jsx("h2", {
                                                        children: "Wallets & ledger"
                                                    }),
                                                    e.jsx("p", {
                                                        className: "support-muted",
                                                        children: "Customer balances are read-only."
                                                    })
                                                ]
                                            }),
                                            e.jsx(c, {
                                                variant: "secondary",
                                                size: "sm",
                                                icon: "fa-rotate",
                                                onClick: ()=>N("customers"),
                                                children: "Find customer"
                                            })
                                        ]
                                    }),
                                    e.jsxs("section", {
                                        className: "ops-console-stat-grid",
                                        children: [
                                            e.jsx(P, {
                                                label: "Available across wallets",
                                                value: D((Js = g == null ? void 0 : g.wallet) == null ? void 0 : Js.available_balance_minor),
                                                icon: "fa-wallet"
                                            }),
                                            e.jsx(P, {
                                                label: "Pending transactions",
                                                value: ((Zs = g == null ? void 0 : g.queue) == null ? void 0 : Zs.pending_transactions) ?? "—",
                                                icon: "fa-hourglass-half"
                                            }),
                                            e.jsx(P, {
                                                label: "Successful today",
                                                value: ((Hs = g == null ? void 0 : g.today) == null ? void 0 : Hs.successful_count) ?? "—",
                                                icon: "fa-circle-check"
                                            }),
                                            e.jsx(P, {
                                                label: "Successful volume today",
                                                value: D((en = g == null ? void 0 : g.today) == null ? void 0 : en.successful_volume_minor),
                                                icon: "fa-arrow-trend-up"
                                            })
                                        ]
                                    }),
                                    e.jsxs(b, {
                                        children: [
                                            e.jsx(x, {
                                                eyebrow: "LEDGER SAFETY",
                                                title: "Controlled corrections",
                                                description: "Authorized finance operations use server-side holds, compensating ledger entries and audit trails. Customer Care cannot directly edit balances."
                                            }),
                                            e.jsxs("div", {
                                                className: "ops-safety-grid",
                                                children: [
                                                    e.jsxs("div", {
                                                        children: [
                                                            e.jsx("i", {
                                                                className: "fas fa-lock",
                                                                "aria-hidden": "true"
                                                            }),
                                                            e.jsx("strong", {
                                                                children: "Immutable entries"
                                                            }),
                                                            e.jsx("span", {
                                                                children: "Corrections require a separate adjustment record."
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("div", {
                                                        children: [
                                                            e.jsx("i", {
                                                                className: "fas fa-receipt",
                                                                "aria-hidden": "true"
                                                            }),
                                                            e.jsx("strong", {
                                                                children: "Traceable references"
                                                            }),
                                                            e.jsx("span", {
                                                                children: "Financial actions require an operator and reason."
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("div", {
                                                        children: [
                                                            e.jsx("i", {
                                                                className: "fas fa-user-shield",
                                                                "aria-hidden": "true"
                                                            }),
                                                            e.jsx("strong", {
                                                                children: "Role-gated"
                                                            }),
                                                            e.jsx("span", {
                                                                children: "Support can investigate. Finance/authorized operations handle ledger controls."
                                                            })
                                                        ]
                                                    })
                                                ]
                                            })
                                        ]
                                    }),
                                    e.jsxs(b, {
                                        children: [
                                            e.jsx(x, {
                                                eyebrow: "RECENT MOVEMENT",
                                                title: "Latest ledger transactions"
                                            }),
                                            e.jsx("div", {
                                                className: "founder-results",
                                                children: L.slice(0, 20).map((s)=>e.jsxs("div", {
                                                        className: "founder-result",
                                                        children: [
                                                            e.jsx("span", {
                                                                className: "founder-avatar",
                                                                children: e.jsx("i", {
                                                                    className: "fas fa-arrow-right-arrow-left",
                                                                    "aria-hidden": "true"
                                                                })
                                                            }),
                                                            e.jsxs("span", {
                                                                className: "founder-result-main",
                                                                children: [
                                                                    e.jsx("strong", {
                                                                        children: s.public_reference || s.id
                                                                    }),
                                                                    e.jsxs("small", {
                                                                        children: [
                                                                            r(s.transaction_type),
                                                                            " · ",
                                                                            C(s.created_at),
                                                                            s.provider_reference ? ` · ${s.provider_reference}` : ""
                                                                        ]
                                                                    })
                                                                ]
                                                            }),
                                                            e.jsxs("span", {
                                                                className: "founder-result-meta",
                                                                children: [
                                                                    e.jsx("strong", {
                                                                        children: D(s.amount_minor)
                                                                    }),
                                                                    e.jsx(m, {
                                                                        tone: k(s.status),
                                                                        children: r(s.status)
                                                                    })
                                                                ]
                                                            })
                                                        ]
                                                    }, s.id))
                                            })
                                        ]
                                    })
                                ]
                            }),
                            h === "virtual_accounts" && e.jsxs("section", {
                                className: "founder-panel",
                                children: [
                                    e.jsxs("div", {
                                        className: "ops-toolbar",
                                        children: [
                                            e.jsxs("div", {
                                                children: [
                                                    e.jsx("span", {
                                                        className: "eyebrow",
                                                        children: "BANKING RAIL"
                                                    }),
                                                    e.jsx("h2", {
                                                        children: "Virtual accounts"
                                                    }),
                                                    e.jsx("p", {
                                                        className: "support-muted",
                                                        children: "Account identifiers are masked. Match deposits against confirmed payment events."
                                                    })
                                                ]
                                            }),
                                            e.jsx(c, {
                                                variant: "secondary",
                                                size: "sm",
                                                icon: "fa-rotate",
                                                onClick: ()=>ve(()=>On({
                                                            limit: 80
                                                        }), (s)=>O(s || [])),
                                                loading: se,
                                                children: "Refresh"
                                            })
                                        ]
                                    }),
                                    e.jsxs(b, {
                                        children: [
                                            e.jsx(x, {
                                                eyebrow: "STATIC / RECEIVING ACCOUNTS",
                                                title: "Customer virtual accounts"
                                            }),
                                            _.length === 0 ? e.jsx(S, {
                                                icon: "fa-building-columns",
                                                title: "No virtual accounts returned",
                                                description: "Accounts will appear here when the provider linkage is available."
                                            }) : e.jsx("div", {
                                                className: "founder-results",
                                                children: _.map((s)=>e.jsxs("div", {
                                                        className: "founder-result",
                                                        children: [
                                                            e.jsx("span", {
                                                                className: "founder-avatar",
                                                                children: e.jsx("i", {
                                                                    className: "fas fa-building-columns",
                                                                    "aria-hidden": "true"
                                                                })
                                                            }),
                                                            e.jsxs("span", {
                                                                className: "founder-result-main",
                                                                children: [
                                                                    e.jsx("strong", {
                                                                        children: s.account_name || "Unnamed account"
                                                                    }),
                                                                    e.jsxs("small", {
                                                                        children: [
                                                                            s.bank_name || "Bank not recorded",
                                                                            " · ",
                                                                            s.account_number_masked || "••••"
                                                                        ]
                                                                    }),
                                                                    e.jsxs("small", {
                                                                        children: [
                                                                            s.provider || "Provider",
                                                                            " · Created ",
                                                                            C(s.created_at)
                                                                        ]
                                                                    })
                                                                ]
                                                            }),
                                                            e.jsx("span", {
                                                                className: "founder-result-meta",
                                                                children: e.jsx(m, {
                                                                    tone: k(s.status),
                                                                    children: r(s.status)
                                                                })
                                                            })
                                                        ]
                                                    }, s.id))
                                            })
                                        ]
                                    }),
                                    e.jsxs("div", {
                                        className: "ops-module-banner subtle",
                                        children: [
                                            e.jsx("i", {
                                                className: "fas fa-shield-halved",
                                                "aria-hidden": "true"
                                            }),
                                            e.jsxs("div", {
                                                children: [
                                                    e.jsx("strong", {
                                                        children: "Account numbers remain masked."
                                                    }),
                                                    e.jsx("span", {
                                                        children: "The server retains provider identifiers needed for reconciliation; this UI does not expose complete bank-account numbers to ordinary operators."
                                                    })
                                                ]
                                            })
                                        ]
                                    })
                                ]
                            }),
                            h === "services" && e.jsxs("section", {
                                className: "founder-panel",
                                children: [
                                    e.jsxs("div", {
                                        className: "ops-toolbar",
                                        children: [
                                            e.jsxs("div", {
                                                children: [
                                                    e.jsx("span", {
                                                        className: "eyebrow",
                                                        children: "SERVICES"
                                                    }),
                                                    e.jsx("h2", {
                                                        children: "Bills & service operations"
                                                    }),
                                                    e.jsx("p", {
                                                        className: "support-muted",
                                                        children: "Monitor payment service status."
                                                    })
                                                ]
                                            }),
                                            e.jsx(c, {
                                                variant: "secondary",
                                                size: "sm",
                                                icon: "fa-rotate",
                                                onClick: z,
                                                children: "Refresh health"
                                            })
                                        ]
                                    }),
                                    e.jsx("div", {
                                        className: "ops-service-grid",
                                        children: ((g == null ? void 0 : g.services) || (a == null ? void 0 : a.services) || []).map((s)=>e.jsxs("div", {
                                                className: "ops-service-card",
                                                children: [
                                                    e.jsxs("div", {
                                                        className: "ops-service-card-head",
                                                        children: [
                                                            e.jsx("strong", {
                                                                children: s.display_name
                                                            }),
                                                            e.jsx(m, {
                                                                tone: k(s.status),
                                                                children: r(s.status)
                                                            })
                                                        ]
                                                    }),
                                                    e.jsx("p", {
                                                        children: s.message || "No operator message"
                                                    }),
                                                    e.jsxs("small", {
                                                        children: [
                                                            "Checked ",
                                                            C(s.checked_at || s.updated_at)
                                                        ]
                                                    })
                                                ]
                                            }, s.component))
                                    }),
                                    e.jsxs(b, {
                                        children: [
                                            e.jsx(x, {
                                                eyebrow: "INTEGRATION POLICY",
                                                title: "Provider coverage",
                                                description: "A service is only presented as purchasable in the customer app when its provider integration is actually deployed."
                                            }),
                                            e.jsxs("div", {
                                                className: "ops-capability-grid",
                                                children: [
                                                    e.jsxs("div", {
                                                        children: [
                                                            e.jsx("strong", {
                                                                children: "Airtime"
                                                            }),
                                                            e.jsx("span", {
                                                                children: "Customer service surface"
                                                            }),
                                                            e.jsx(m, {
                                                                tone: "success",
                                                                children: "Available"
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("div", {
                                                        children: [
                                                            e.jsx("strong", {
                                                                children: "Data"
                                                            }),
                                                            e.jsx("span", {
                                                                children: "Customer service surface"
                                                            }),
                                                            e.jsx(m, {
                                                                tone: "success",
                                                                children: "Available"
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("div", {
                                                        children: [
                                                            e.jsx("strong", {
                                                                children: "Electricity"
                                                            }),
                                                            e.jsx("span", {
                                                                children: "Verification + purchase flow"
                                                            }),
                                                            e.jsx(m, {
                                                                tone: "success",
                                                                children: "Available"
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("div", {
                                                        children: [
                                                            e.jsx("strong", {
                                                                children: "TV"
                                                            }),
                                                            e.jsx("span", {
                                                                children: "Verification + package flow"
                                                            }),
                                                            e.jsx(m, {
                                                                tone: "success",
                                                                children: "Available"
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("div", {
                                                        children: [
                                                            e.jsx("strong", {
                                                                children: "Betting"
                                                            }),
                                                            e.jsx("span", {
                                                                children: "Separate provider required"
                                                            }),
                                                            e.jsx(m, {
                                                                tone: "pending",
                                                                children: "Setup required"
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("div", {
                                                        children: [
                                                            e.jsx("strong", {
                                                                children: "Education"
                                                            }),
                                                            e.jsx("span", {
                                                                children: "Separate provider required"
                                                            }),
                                                            e.jsx(m, {
                                                                tone: "pending",
                                                                children: "Setup required"
                                                            })
                                                        ]
                                                    })
                                                ]
                                            })
                                        ]
                                    })
                                ]
                            }),
                            h === "betting" && e.jsx("section", {
                                className: "founder-panel",
                                children: e.jsxs(b, {
                                    children: [
                                        e.jsx(x, {
                                            eyebrow: "BETTING",
                                            title: "Betting operations",
                                            description: "This module is reserved for provider-backed betting services. No live betting provider is claimed by the current PAXI backend."
                                        }),
                                        e.jsxs("div", {
                                            className: "ops-empty-module",
                                            children: [
                                                e.jsx("i", {
                                                    className: "fas fa-ticket",
                                                    "aria-hidden": "true"
                                                }),
                                                e.jsx("h3", {
                                                    children: "Provider setup required"
                                                }),
                                                e.jsx("p", {
                                                    children: "Do not expose a purchase control until a supported betting provider, server-side integration, reconciliation flow and customer disclosure are deployed."
                                                })
                                            ]
                                        })
                                    ]
                                })
                            }),
                            h === "education" && e.jsx("section", {
                                className: "founder-panel",
                                children: e.jsxs(b, {
                                    children: [
                                        e.jsx(x, {
                                            eyebrow: "EDUCATION",
                                            title: "Education services",
                                            description: "JAMB, WAEC and related services need an actual service provider integration before they become purchasable."
                                        }),
                                        e.jsxs("div", {
                                            className: "ops-empty-module",
                                            children: [
                                                e.jsx("i", {
                                                    className: "fas fa-graduation-cap",
                                                    "aria-hidden": "true"
                                                }),
                                                e.jsx("h3", {
                                                    children: "Provider setup required"
                                                }),
                                                e.jsx("p", {
                                                    children: "The operations console reserves the module now so provider readiness, reconciliation and support workflows have a defined home."
                                                })
                                            ]
                                        })
                                    ]
                                })
                            }),
                            h === "refunds" && e.jsxs("section", {
                                className: "founder-panel",
                                children: [
                                    e.jsxs("div", {
                                        className: "ops-toolbar",
                                        children: [
                                            e.jsxs("div", {
                                                children: [
                                                    e.jsx("span", {
                                                        className: "eyebrow",
                                                        children: "REFUNDS & REVERSALS"
                                                    }),
                                                    e.jsx("h2", {
                                                        children: "Controlled refund queue"
                                                    }),
                                                    e.jsx("p", {
                                                        className: "support-muted",
                                                        children: "Refund requests are separate operator records; execution creates an auditable compensating reversal."
                                                    })
                                                ]
                                            }),
                                            e.jsx(c, {
                                                variant: "secondary",
                                                size: "sm",
                                                icon: "fa-rotate",
                                                onClick: Fe,
                                                loading: se,
                                                children: "Refresh"
                                            })
                                        ]
                                    }),
                                    e.jsxs(b, {
                                        children: [
                                            e.jsx(x, {
                                                eyebrow: "REFUND REQUESTS",
                                                title: "Pending and completed requests"
                                            }),
                                            hs.length === 0 ? e.jsx(S, {
                                                icon: "fa-rotate-left",
                                                title: "No refund requests",
                                                description: "Completed transactions can be submitted for a controlled refund review."
                                            }) : hs.slice(0, 50).map((s)=>e.jsxs("div", {
                                                    className: "ops-row",
                                                    children: [
                                                        e.jsxs("div", {
                                                            children: [
                                                                e.jsx("strong", {
                                                                    children: s.public_reference || s.id
                                                                }),
                                                                e.jsxs("span", {
                                                                    children: [
                                                                        s.customer_name || s.customer_email || "Customer",
                                                                        " · ",
                                                                        r(s.status),
                                                                        " · ",
                                                                        C(s.created_at)
                                                                    ]
                                                                }),
                                                                e.jsxs("small", {
                                                                    children: [
                                                                        s.reason,
                                                                        " · ",
                                                                        D(s.amount_minor)
                                                                    ]
                                                                })
                                                            ]
                                                        }),
                                                        e.jsxs("div", {
                                                            className: "ops-actions",
                                                            children: [
                                                                e.jsx(m, {
                                                                    tone: k(s.status),
                                                                    children: r(s.status)
                                                                }),
                                                                [
                                                                    "SUPER_ADMIN",
                                                                    "FINANCE",
                                                                    "FINANCE_ADMIN"
                                                                ].includes(ue) && [
                                                                    "pending",
                                                                    "approved"
                                                                ].includes(s.status) && e.jsx(c, {
                                                                    size: "sm",
                                                                    onClick: ()=>Jn(s),
                                                                    loading: T === `refund-execute:${s.id}`,
                                                                    children: "Execute"
                                                                }),
                                                                s.reversal_transaction_id && e.jsx(c, {
                                                                    variant: "secondary",
                                                                    size: "sm",
                                                                    onClick: ()=>W(s.transaction_user_id),
                                                                    disabled: !s.transaction_user_id,
                                                                    children: "Customer"
                                                                })
                                                            ]
                                                        })
                                                    ]
                                                }, s.id))
                                        ]
                                    }),
                                    e.jsxs(b, {
                                        children: [
                                            e.jsx(x, {
                                                eyebrow: "COMPLETED TRANSACTIONS",
                                                title: "Create a refund request",
                                                description: "Only internal PAXI transfers can be reversed here. Bank, bill and savings reversals require their verified recovery workflow."
                                            }),
                                            L.filter((s)=>s.status === "completed" && s.ledger_reversal_supported && adminPermissions(a?.admin?.permissions).has("manage_cases")).slice(0, 40).map((s)=>e.jsxs("div", {
                                                    className: "ops-row",
                                                    children: [
                                                        e.jsxs("div", {
                                                            children: [
                                                                e.jsx("strong", {
                                                                    children: s.public_reference || s.id
                                                                }),
                                                                e.jsxs("span", {
                                                                    children: [
                                                                        r(s.transaction_type),
                                                                        " · ",
                                                                        C(s.completed_at || s.created_at)
                                                                    ]
                                                                }),
                                                                e.jsxs("small", {
                                                                    children: [
                                                                        D(s.total_minor ?? Number(s.amount_minor || 0) + Number(s.fee_minor || 0)),
                                                                        " · ",
                                                                        s.provider_reference || "No provider reference"
                                                                    ]
                                                                })
                                                            ]
                                                        }),
                                                        e.jsxs("div", {
                                                            className: "ops-actions",
                                                            children: [
                                                                e.jsx(m, {
                                                                    tone: "success",
                                                                    children: "Completed"
                                                                }),
                                                                e.jsx(c, {
                                                                    size: "sm",
                                                                    onClick: ()=>Qn(s),
                                                                    disabled: T === `refund-request:${s.id}`,
                                                                    children: "Request refund"
                                                                })
                                                            ]
                                                        })
                                                    ]
                                                }, s.id)),
                                            L.filter((s)=>s.status === "completed" && s.ledger_reversal_supported && adminPermissions(a?.admin?.permissions).has("manage_cases")).length === 0 && e.jsx(S, {
                                                icon: "fa-receipt",
                                                title: "No completed transactions loaded",
                                                description: "Refresh the module to inspect recent completed transactions."
                                            })
                                        ]
                                    }),
                                    e.jsxs("div", {
                                        className: "ops-module-banner subtle",
                                        children: [
                                            e.jsx("i", {
                                                className: "fas fa-shield-halved",
                                                "aria-hidden": "true"
                                            }),
                                            e.jsxs("div", {
                                                children: [
                                                    e.jsx("strong", {
                                                        children: "Ledger-safe design."
                                                    }),
                                                    e.jsx("span", {
                                                        children: "The original ledger entry is immutable. A refund is represented by a separate compensating transaction with operator reason and audit evidence. Provider-specific refund APIs are not claimed where the provider contract is not deployed."
                                                    })
                                                ]
                                            })
                                        ]
                                    })
                                ]
                            }),
                            h === "reconciliation" && e.jsxs("section", {
                                className: "founder-panel",
                                children: [
                                    e.jsxs("div", {
                                        className: "ops-toolbar",
                                        children: [
                                            e.jsxs("div", {
                                                children: [
                                                    e.jsx("span", {
                                                        className: "eyebrow",
                                                        children: "REPORTS & RECONCILIATION"
                                                    }),
                                                    e.jsx("h2", {
                                                        children: "Reconciliation control room"
                                                    }),
                                                    e.jsx("p", {
                                                        className: "support-muted",
                                                        children: "Compare provider events, transaction state and PAXI outcomes. Unmatched or delayed events stay visible until reconciled."
                                                    })
                                                ]
                                            }),
                                            e.jsx(c, {
                                                variant: "secondary",
                                                size: "sm",
                                                icon: "fa-rotate",
                                                onClick: z,
                                                loading: ee,
                                                children: "Refresh"
                                            })
                                        ]
                                    }),
                                    e.jsxs("section", {
                                        className: "ops-console-stat-grid",
                                        children: [
                                            e.jsx(P, {
                                                label: "Unmatched",
                                                value: (A == null ? void 0 : A.unmatched) ?? "—",
                                                danger: Number((A == null ? void 0 : A.unmatched) || 0) > 0,
                                                icon: "fa-link-slash"
                                            }),
                                            e.jsx(P, {
                                                label: "Investigating",
                                                value: (A == null ? void 0 : A.investigating) ?? "—",
                                                icon: "fa-magnifying-glass"
                                            }),
                                            e.jsx(P, {
                                                label: "Resolved today",
                                                value: (A == null ? void 0 : A.resolved_today) ?? "—",
                                                icon: "fa-circle-check"
                                            }),
                                            e.jsx(P, {
                                                label: "Stale bank transfers",
                                                value: (A == null ? void 0 : A.stale_bank_transfers) ?? "—",
                                                danger: Number((A == null ? void 0 : A.stale_bank_transfers) || 0) > 0,
                                                icon: "fa-clock"
                                            })
                                        ]
                                    }),
                                    e.jsxs(b, {
                                        children: [
                                            e.jsx(x, {
                                                eyebrow: "EXCEPTION QUEUE",
                                                title: "Provider reconciliation items"
                                            }),
                                            Se.length === 0 ? e.jsx(S, {
                                                icon: "fa-arrows-rotate",
                                                title: "No reconciliation exceptions",
                                                description: "The reconciliation queue is clear or no records are available."
                                            }) : Se.slice(0, 40).map((s)=>e.jsxs("div", {
                                                    className: "ops-row",
                                                    children: [
                                                        e.jsxs("div", {
                                                            children: [
                                                                e.jsx("strong", {
                                                                    children: s.provider_reference || "Unreferenced provider event"
                                                                }),
                                                                e.jsxs("span", {
                                                                    children: [
                                                                        r(s.event_type),
                                                                        " · ",
                                                                        r(s.reconciliation_status)
                                                                    ]
                                                                }),
                                                                e.jsxs("small", {
                                                                    children: [
                                                                        s.amount_minor != null ? `₦${(Number(s.amount_minor) / 100).toLocaleString("en-NG", {
                                                                            minimumFractionDigits: 2,
                                                                            maximumFractionDigits: 2
                                                                        })} · ` : "",
                                                                        s.reason || "No exception reason recorded",
                                                                        " · ",
                                                                        C(s.received_at || s.created_at)
                                                                    ]
                                                                })
                                                            ]
                                                        }),
                                                        e.jsx(m, {
                                                            tone: k(s.reconciliation_status),
                                                            children: r(s.reconciliation_status)
                                                        })
                                                    ]
                                                }, s.id))
                                        ]
                                    })
                                ]
                            }),
                            h === "webhooks" && e.jsxs("section", {
                                className: "founder-panel",
                                children: [
                                    e.jsxs("div", {
                                        className: "ops-toolbar",
                                        children: [
                                            e.jsxs("div", {
                                                children: [
                                                    e.jsx("span", {
                                                        className: "eyebrow",
                                                        children: "WEBHOOK MONITOR"
                                                    }),
                                                    e.jsx("h2", {
                                                        children: "Provider events"
                                                    }),
                                                    e.jsx("p", {
                                                        className: "support-muted",
                                                        children: "Webhook events are recorded, verified and processed server-side. This view exposes health signals, not provider secrets or raw payloads."
                                                    })
                                                ]
                                            }),
                                            e.jsx(c, {
                                                variant: "secondary",
                                                size: "sm",
                                                icon: "fa-rotate",
                                                onClick: ()=>ve(Dn, u),
                                                loading: se,
                                                children: "Refresh"
                                            })
                                        ]
                                    }),
                                    e.jsxs("div", {
                                        className: "ops-webhook-grid",
                                        children: [
                                            e.jsxs(b, {
                                                children: [
                                                    e.jsx(x, {
                                                        eyebrow: "RIZPAY",
                                                        title: "Utility webhooks"
                                                    }),
                                                    e.jsxs("div", {
                                                        className: "ops-mini-grid",
                                                        children: [
                                                            e.jsxs("div", {
                                                                children: [
                                                                    e.jsx("span", {
                                                                        children: "Received"
                                                                    }),
                                                                    e.jsx("strong", {
                                                                        children: ((sn = f == null ? void 0 : f.rizpay) == null ? void 0 : sn.received) ?? "—"
                                                                    })
                                                                ]
                                                            }),
                                                            e.jsxs("div", {
                                                                children: [
                                                                    e.jsx("span", {
                                                                        children: "Processed"
                                                                    }),
                                                                    e.jsx("strong", {
                                                                        children: ((nn = f == null ? void 0 : f.rizpay) == null ? void 0 : nn.processed) ?? "—"
                                                                    })
                                                                ]
                                                            }),
                                                            e.jsxs("div", {
                                                                children: [
                                                                    e.jsx("span", {
                                                                        children: "Failed"
                                                                    }),
                                                                    e.jsx("strong", {
                                                                        children: ((an = f == null ? void 0 : f.rizpay) == null ? void 0 : an.failed) ?? "—"
                                                                    })
                                                                ]
                                                            }),
                                                            e.jsxs("div", {
                                                                children: [
                                                                    e.jsx("span", {
                                                                        children: "Signature failures"
                                                                    }),
                                                                    e.jsx("strong", {
                                                                        children: ((tn = f == null ? void 0 : f.rizpay) == null ? void 0 : tn.signature_failures) ?? "—"
                                                                    })
                                                                ]
                                                            })
                                                        ]
                                                    })
                                                ]
                                            }),
                                            e.jsxs(b, {
                                                children: [
                                                    e.jsx(x, {
                                                        eyebrow: "MANUAL KYC",
                                                        title: "KYC review queue"
                                                    }),
                                                    e.jsxs("div", {
                                                        className: "ops-mini-grid",
                                                        children: [
                                                            e.jsxs("div", {
                                                                children: [
                                                                    e.jsx("span", {
                                                                        children: "Received"
                                                                    }),
                                                                    e.jsx("strong", {
                                                                        children: ((rn = f == null ? void 0 : f.manual_kyc) == null ? void 0 : rn.received) ?? "—"
                                                                    })
                                                                ]
                                                            }),
                                                            e.jsxs("div", {
                                                                children: [
                                                                    e.jsx("span", {
                                                                        children: "Processed"
                                                                    }),
                                                                    e.jsx("strong", {
                                                                        children: ((cn = f == null ? void 0 : f.manual_kyc) == null ? void 0 : cn.approved) ?? "—"
                                                                    })
                                                                ]
                                                            }),
                                                            e.jsxs("div", {
                                                                children: [
                                                                    e.jsx("span", {
                                                                        children: "Failed"
                                                                    }),
                                                                    e.jsx("strong", {
                                                                        children: ((ln = f == null ? void 0 : f.manual_kyc) == null ? void 0 : ln.rejected) ?? "—"
                                                                    })
                                                                ]
                                                            }),
                                                            e.jsxs("div", {
                                                                children: [
                                                                    e.jsx("span", {
                                                                        children: "Pending"
                                                                    }),
                                                                    e.jsx("strong", {
                                                                        children: ((on = f == null ? void 0 : f.manual_kyc) == null ? void 0 : on.pending) ?? "—"
                                                                    })
                                                                ]
                                                            })
                                                        ]
                                                    })
                                                ]
                                            })
                                        ]
                                    }),
                                    e.jsxs(b, {
                                        children: [
                                            e.jsx(x, {
                                                eyebrow: "RECENT EVENTS",
                                                title: "RizPay webhook activity"
                                            }),
                                            (un = (dn = f == null ? void 0 : f.rizpay) == null ? void 0 : dn.events) != null && un.length ? f.rizpay.events.slice(0, 25).map((s)=>e.jsxs("div", {
                                                    className: "ops-row",
                                                    children: [
                                                        e.jsxs("div", {
                                                            children: [
                                                                e.jsx("strong", {
                                                                    children: s.event_type
                                                                }),
                                                                e.jsxs("span", {
                                                                    children: [
                                                                        s.merchant_reference || "No merchant reference",
                                                                        " · ",
                                                                        C(s.received_at)
                                                                    ]
                                                                }),
                                                                e.jsx("small", {
                                                                    children: s.provider_transaction_id || "No provider transaction ID"
                                                                })
                                                            ]
                                                        }),
                                                        e.jsx(m, {
                                                            tone: s.signature_verified && s.processing_status === "processed" ? "success" : s.processing_status === "failed" ? "error" : "pending",
                                                            children: s.signature_verified ? r(s.processing_status) : "Signature check failed"
                                                        })
                                                    ]
                                                }, s.event_id)) : e.jsx(S, {
                                                icon: "fa-link",
                                                title: "No webhook events in the last 24 hours",
                                                description: "The monitor will populate as provider events arrive."
                                            })
                                        ]
                                    }),
                                    e.jsxs("div", {
                                        className: "ops-webhook-grid",
                                        children: [
                                            e.jsxs(b, {
                                                children: [
                                                    e.jsx(x, {
                                                        eyebrow: "PAYSTACK",
                                                        title: "Funding reconciliation events"
                                                    }),
                                                    (hn = (pn = f == null ? void 0 : f.paystack) == null ? void 0 : pn.reconciliation_items) != null && hn.length ? f.paystack.reconciliation_items.slice(0, 20).map((s)=>e.jsxs("div", {
                                                            className: "ops-row",
                                                            children: [
                                                                e.jsxs("div", {
                                                                    children: [
                                                                        e.jsx("strong", {
                                                                            children: s.provider_reference || "Unreferenced Paystack event"
                                                                        }),
                                                                        e.jsxs("span", {
                                                                            children: [
                                                                                r(s.reconciliation_status),
                                                                                " · Provider tx ",
                                                                                s.provider_transaction_id || "—"
                                                                            ]
                                                                        }),
                                                                        e.jsxs("small", {
                                                                            children: [
                                                                                "Provider fee ",
                                                                                s.provider_fee_minor != null ? D(s.provider_fee_minor) : "—",
                                                                                " · Expected net ",
                                                                                s.expected_net_settlement_minor != null ? D(s.expected_net_settlement_minor) : "—",
                                                                                " · Actual ",
                                                                                s.actual_settlement_minor != null ? D(s.actual_settlement_minor) : "—",
                                                                                " · Variance ",
                                                                                s.settlement_variance_minor != null ? D(s.settlement_variance_minor) : "—"
                                                                            ]
                                                                        })
                                                                    ]
                                                                }),
                                                                e.jsx(m, {
                                                                    tone: k(s.reconciliation_status),
                                                                    children: r(s.reconciliation_status)
                                                                })
                                                            ]
                                                        }, s.id)) : e.jsx(S, {
                                                        icon: "fa-building-columns",
                                                        title: "No Paystack reconciliation events",
                                                        description: "Verified provider events will appear here when reconciliation records are created."
                                                    })
                                                ]
                                            }),
                                            e.jsxs(b, {
                                                children: [
                                                    e.jsx(x, {
                                                        eyebrow: "CARD FUNDING",
                                                        title: "Unresolved virtual-card funding"
                                                    }),
                                                    (xn = (mn = f == null ? void 0 : f.card_funding) == null ? void 0 : mn.unresolved) != null && xn.length ? f.card_funding.unresolved.slice(0, 20).map((s)=>e.jsxs("div", {
                                                            className: "ops-row",
                                                            children: [
                                                                e.jsxs("div", {
                                                                    children: [
                                                                        e.jsx("strong", {
                                                                            children: s.provider_reference || "No provider reference"
                                                                        }),
                                                                        e.jsxs("span", {
                                                                            children: [
                                                                                r(s.status),
                                                                                " · ",
                                                                                r(s.reconciliation_status),
                                                                                s.provider_status ? ` · Provider ${r(s.provider_status)}` : ""
                                                                            ]
                                                                        }),
                                                                        e.jsxs("small", {
                                                                            children: [
                                                                                D(s.amount_minor),
                                                                                " · ",
                                                                                s.submission_unknown_reason || s.last_reconciliation_reason || "Reconciliation required",
                                                                                " · Updated ",
                                                                                C(s.updated_at)
                                                                            ]
                                                                        })
                                                                    ]
                                                                }),
                                                                e.jsx(m, {
                                                                    tone: k(s.reconciliation_status === "required" || s.status === "submission_unknown" ? "pending" : s.status),
                                                                    children: r(s.reconciliation_status === "required" ? "reconciliation required" : s.status)
                                                                })
                                                            ]
                                                        }, s.id)) : e.jsx(S, {
                                                        icon: "fa-credit-card",
                                                        title: "No unresolved card-funding submissions",
                                                        description: "Ambiguous or processing card funding appears here for controlled reconciliation."
                                                    })
                                                ]
                                            })
                                        ]
                                    }),
                                    e.jsxs(b, {
                                        children: [
                                            e.jsx(x, {
                                                eyebrow: "FLUTTERWAVE",
                                                title: "Receiving-account events"
                                            }),
                                            (fn = (jn = f == null ? void 0 : f.flutterwave_virtual_accounts) == null ? void 0 : jn.events) != null && fn.length ? f.flutterwave_virtual_accounts.events.slice(0, 25).map((s)=>e.jsxs("div", {
                                                    className: "ops-row",
                                                    children: [
                                                        e.jsxs("div", {
                                                            children: [
                                                                e.jsx("strong", {
                                                                    children: s.provider_reference || s.provider_transaction_code || "Unreferenced event"
                                                                }),
                                                                e.jsxs("span", {
                                                                    children: [
                                                                        s.status || "unknown",
                                                                        " · Account ",
                                                                        s.virtual_account_reference || "—",
                                                                        " · ",
                                                                        C(s.created_at)
                                                                    ]
                                                                }),
                                                                e.jsxs("small", {
                                                                    children: [
                                                                        "PAXI deposit ",
                                                                        s.deposit_id || "—",
                                                                        " · Amount ",
                                                                        D(s.amount_minor),
                                                                        " · Provider event ",
                                                                        s.provider_event_id || "—"
                                                                    ]
                                                                })
                                                            ]
                                                        }),
                                                        e.jsx(m, {
                                                            tone: k(s.status),
                                                            children: r(s.status)
                                                        })
                                                    ]
                                                }, s.id)) : e.jsx(S, {
                                                icon: "fa-building-columns",
                                                title: "No Flutterwave receiving-account events",
                                                description: "Verified incoming-account events will appear here once provider events arrive."
                                            })
                                        ]
                                    })
                                ]
                            }),
                            h === "notifications" && e.jsxs("section", {
                                className: "founder-panel",
                                children: [
                                    e.jsxs("div", {
                                        className: "ops-toolbar",
                                        children: [
                                            e.jsxs("div", {
                                                children: [
                                                    e.jsx("span", {
                                                        className: "eyebrow",
                                                        children: "NOTIFICATIONS"
                                                    }),
                                                    e.jsx("h2", {
                                                        children: "Notification activity"
                                                    }),
                                                    e.jsx("p", {
                                                        className: "support-muted",
                                                        children: "View account and service notifications."
                                                    })
                                                ]
                                            }),
                                            e.jsx(c, {
                                                variant: "secondary",
                                                size: "sm",
                                                icon: "fa-rotate",
                                                onClick: ()=>ve(()=>Un({
                                                            limit: 80
                                                        }), (s)=>me((s == null ? void 0 : s.items) || [])),
                                                loading: se,
                                                children: "Refresh"
                                            })
                                        ]
                                    }),
                                    e.jsxs(b, {
                                        children: [
                                            e.jsx(x, {
                                                eyebrow: "RECENT",
                                                title: "Delivered / queued notification records"
                                            }),
                                            H.length === 0 ? e.jsx(S, {
                                                icon: "fa-bell",
                                                title: "No notifications found",
                                                description: "Recent security, utility and savings notifications will appear here."
                                            }) : e.jsx("div", {
                                                className: "founder-results",
                                                children: H.map((s)=>e.jsxs("div", {
                                                        className: "founder-result",
                                                        children: [
                                                            e.jsx("span", {
                                                                className: "founder-avatar",
                                                                children: e.jsx("i", {
                                                                    className: "fas fa-bell",
                                                                    "aria-hidden": "true"
                                                                })
                                                            }),
                                                            e.jsxs("span", {
                                                                className: "founder-result-main",
                                                                children: [
                                                                    e.jsx("strong", {
                                                                        children: s.title
                                                                    }),
                                                                    e.jsxs("small", {
                                                                        children: [
                                                                            r(s.channel),
                                                                            " · ",
                                                                            r(s.type),
                                                                            " · ",
                                                                            C(s.created_at)
                                                                        ]
                                                                    }),
                                                                    e.jsx("small", {
                                                                        children: s.message
                                                                    })
                                                                ]
                                                            }),
                                                            e.jsx("span", {
                                                                className: "founder-result-meta",
                                                                children: e.jsx(m, {
                                                                    tone: s.read_at ? "neutral" : "pending",
                                                                    children: s.read_at ? "Read" : "Unread"
                                                                })
                                                            })
                                                        ]
                                                    }, s.id))
                                            })
                                        ]
                                    })
                                ]
                            }),
                            h === "provider_health" && e.jsxs("section", {
                                className: "founder-panel",
                                children: [
                                    e.jsxs(b, {
                                        children: [
                                            e.jsx(x, {
                                                eyebrow: "PROVIDER HEALTH",
                                                title: "Published integration status",
                                                description: "Service health is informational. Provider credentials never appear here."
                                            }),
                                            e.jsx("div", {
                                                className: "ops-service-grid",
                                                children: ((g == null ? void 0 : g.services) || (a == null ? void 0 : a.services) || []).map((s)=>e.jsxs("div", {
                                                        className: "ops-service-card",
                                                        children: [
                                                            e.jsxs("div", {
                                                                className: "ops-service-card-head",
                                                                children: [
                                                                    e.jsx("strong", {
                                                                        children: s.display_name
                                                                    }),
                                                                    e.jsx(m, {
                                                                        tone: k(s.status),
                                                                        children: r(s.status)
                                                                    })
                                                                ]
                                                            }),
                                                            e.jsx("p", {
                                                                children: s.message || "No operator message"
                                                            }),
                                                            e.jsxs("small", {
                                                                children: [
                                                                    "Updated ",
                                                                    C(s.checked_at || s.updated_at)
                                                                ]
                                                            })
                                                        ]
                                                    }, s.component))
                                            })
                                        ]
                                    }),
                                    e.jsxs("div", {
                                        className: "ops-module-banner subtle",
                                        children: [
                                            e.jsx("i", {
                                                className: "fas fa-heart-pulse",
                                                "aria-hidden": "true"
                                            }),
                                            e.jsxs("div", {
                                                children: [
                                                    e.jsx("strong", {
                                                        children: "Health and reconciliation are separate controls."
                                                    }),
                                                    e.jsx("span", {
                                                        children: "A green service status does not by itself prove every individual transaction succeeded; transaction state is confirmed by the provider event/status flow."
                                                    })
                                                ]
                                            })
                                        ]
                                    })
                                ]
                            }),
                            h === "compliance" && e.jsxs("section", {
                                className: "founder-panel",
                                children: [
                                    e.jsxs("div", {
                                        className: "ops-toolbar",
                                        children: [
                                            e.jsxs("div", {
                                                children: [
                                                    e.jsx("span", {
                                                        className: "eyebrow",
                                                        children: "COMPLIANCE"
                                                    }),
                                                    e.jsx("h2", {
                                                        children: "Risk & regulatory review"
                                                    }),
                                                    e.jsx("p", {
                                                        className: "support-muted",
                                                        children: "Compliance can inspect risk and KYC evidence without receiving unrestricted money-moving authority."
                                                    })
                                                ]
                                            }),
                                            e.jsx(c, {
                                                variant: "secondary",
                                                size: "sm",
                                                onClick: z,
                                                children: "Refresh"
                                            })
                                        ]
                                    }),
                                    e.jsxs(b, {
                                        children: [
                                            e.jsx(x, {
                                                eyebrow: "RISK QUEUE",
                                                title: "Security cases"
                                            }),
                                            _e.length === 0 ? e.jsx(S, {
                                                icon: "fa-shield-halved",
                                                title: "No open risk cases",
                                                description: "The security review queue is clear for the current filter."
                                            }) : _e.map((s)=>e.jsxs("div", {
                                                    className: "ops-row",
                                                    children: [
                                                        e.jsxs("div", {
                                                            children: [
                                                                e.jsxs("strong", {
                                                                    children: [
                                                                        r(s.operation),
                                                                        " · ",
                                                                        r(s.priority)
                                                                    ]
                                                                }),
                                                                e.jsxs("span", {
                                                                    children: [
                                                                        r(s.status),
                                                                        " ",
                                                                        s.assigned_to ? "· Assigned" : "· Unassigned"
                                                                    ]
                                                                }),
                                                                e.jsxs("small", {
                                                                    children: [
                                                                        (Array.isArray(s.reason_codes) ? s.reason_codes : []).join(" · ") || "Risk review required",
                                                                        " · ",
                                                                        C(s.created_at)
                                                                    ]
                                                                })
                                                            ]
                                                        }),
                                                        e.jsxs("div", {
                                                            className: "ops-actions",
                                                            children: [
                                                                e.jsx(m, {
                                                                    tone: k(s.status),
                                                                    children: r(s.status)
                                                                }),
                                                                !s.assigned_to && e.jsx(c, {
                                                                    variant: "secondary",
                                                                    size: "sm",
                                                                    onClick: ()=>G("risk", s),
                                                                    children: "Assign"
                                                                }),
                                                                s.status === "open" && e.jsx(c, {
                                                                    size: "sm",
                                                                    onClick: ()=>be(s, "in_review"),
                                                                    children: "Review"
                                                                }),
                                                                [
                                                                    "open",
                                                                    "in_review"
                                                                ].includes(s.status) && e.jsx(c, {
                                                                    size: "sm",
                                                                    onClick: ()=>be(s, "resolved"),
                                                                    children: "Resolve"
                                                                })
                                                            ]
                                                        })
                                                    ]
                                                }, s.id))
                                        ]
                                    })
                                ]
                            }),
                            h === "settings" && e.jsxs("section", {
                                className: "founder-panel",
                                children: [
                                    e.jsxs(b, {
                                        children: [
                                            e.jsx(x, {
                                                eyebrow: "CONSOLE SETTINGS",
                                                title: "Operational configuration",
                                                description: "Configuration status only. Secrets are managed in protected server environments."
                                            }),
                                            e.jsxs("div", {
                                                className: "ops-settings-grid",
                                                children: [
                                                    e.jsxs("div", {
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Paystack"
                                                            }),
                                                            e.jsx("strong", {
                                                                children: r((gn = a == null ? void 0 : a.paystack) == null ? void 0 : gn.mode)
                                                            }),
                                                            e.jsx(m, {
                                                                tone: ((vn = a == null ? void 0 : a.paystack) == null ? void 0 : vn.mode) === "live" ? "success" : "pending",
                                                                children: ((_n = a == null ? void 0 : a.paystack) == null ? void 0 : _n.mode) === "live" ? "LIVE" : "NOT LIVE"
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("div", {
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Administrator role"
                                                            }),
                                                            e.jsx("strong", {
                                                                children: r(ue)
                                                            }),
                                                            e.jsx(m, {
                                                                tone: "neutral",
                                                                children: "Server enforced"
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("div", {
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "KYC review"
                                                            }),
                                                            e.jsx("strong", {
                                                                children: "Server gated"
                                                            }),
                                                            e.jsx(m, {
                                                                tone: "success",
                                                                children: "Protected"
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("div", {
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Provider webhooks"
                                                            }),
                                                            e.jsx("strong", {
                                                                children: "Signature + reconciliation"
                                                            }),
                                                            e.jsx(m, {
                                                                tone: "success",
                                                                children: "Protected"
                                                            })
                                                        ]
                                                    })
                                                ]
                                            })
                                        ]
                                    }),
                                    e.jsxs("div", {
                                        className: "ops-module-banner subtle",
                                        children: [
                                            e.jsx("i", {
                                                className: "fas fa-key",
                                                "aria-hidden": "true"
                                            }),
                                            e.jsxs("div", {
                                                children: [
                                                    e.jsx("strong", {
                                                        children: "Never enter provider secrets in this console."
                                                    }),
                                                    e.jsx("span", {
                                                        children: "Paystack, Flutterwave, RizPay and other private credentials belong in protected server/edge-function secrets, outside ordinary operator access."
                                                    })
                                                ]
                                            })
                                        ]
                                    })
                                ]
                            }),
                            h === "kyc" && e.jsxs("section", {
                                className: "founder-panel",
                                children: [
                                    e.jsxs("div", {
                                        className: "ops-toolbar",
                                        children: [
                                            e.jsxs("div", {
                                                children: [
                                                    e.jsx("span", {
                                                        className: "eyebrow",
                                                        children: "COMPLIANCE"
                                                    }),
                                                    e.jsx("h2", {
                                                        children: "KYC review queue"
                                                    }),
                                                    e.jsx("p", {
                                                        className: "support-muted",
                                                        children: "Review the submitted identity information before approving an account. Full NIN/BVN values are intentionally masked."
                                                    })
                                                ]
                                            }),
                                            e.jsx(c, {
                                                variant: "secondary",
                                                size: "sm",
                                                icon: "fa-rotate",
                                                onClick: z,
                                                loading: ee,
                                                children: "Refresh queue"
                                            })
                                        ]
                                    }),
                                    e.jsxs("div", {
                                        className: "kyc-review-banner",
                                        children: [
                                            e.jsxs("div", {
                                                children: [
                                                    e.jsx("strong", {
                                                        children: I.kyc.length
                                                    }),
                                                    e.jsxs("span", {
                                                        children: [
                                                            "open KYC review",
                                                            I.kyc.length === 1 ? "" : "s"
                                                        ]
                                                    })
                                                ]
                                            }),
                                            e.jsxs("div", {
                                                children: [
                                                    e.jsx("strong", {
                                                        children: "Manual decision"
                                                    }),
                                                    e.jsx("span", {
                                                        children: "Required for approval"
                                                    })
                                                ]
                                            }),
                                            e.jsxs("div", {
                                                children: [
                                                    e.jsx("strong", {
                                                        children: "Audit"
                                                    }),
                                                    e.jsx("span", {
                                                        children: "Every decision is recorded"
                                                    })
                                                ]
                                            })
                                        ]
                                    }),
                                    e.jsxs(b, {
                                        children: [
                                            e.jsx(x, {
                                                eyebrow: "REVIEW QUEUE",
                                                title: "Pending submissions",
                                                description: "Open a case to inspect the applicant and verification gates. Approvals are disabled until required server evidence is verified."
                                            }),
                                            I.kyc.length === 0 ? e.jsx(S, {
                                                icon: "fa-id-card",
                                                title: "No pending KYC",
                                                description: "The verification review queue is clear."
                                            }) : e.jsx("div", {
                                                className: "founder-results",
                                                children: I.kyc.map((s)=>{
                                                    const n = [
                                                        "pending",
                                                        "face_submitted"
                                                    ].includes(String(s.status));
                                                    return e.jsxs("div", {
                                                        className: "founder-result kyc-review-list-row",
                                                        children: [
                                                            e.jsx("span", {
                                                                className: "founder-avatar",
                                                                children: e.jsx("i", {
                                                                    className: "fas fa-id-card",
                                                                    "aria-hidden": "true"
                                                                })
                                                            }),
                                                            e.jsxs("span", {
                                                                className: "founder-result-main",
                                                                children: [
                                                                    e.jsx("strong", {
                                                                        children: s.legal_name || "Unnamed applicant"
                                                                    }),
                                                                    e.jsxs("small", {
                                                                        children: [
                                                                            s.id_type,
                                                                            " •••• ",
                                                                            s.id_number_last4,
                                                                            " · Opened ",
                                                                            C(s.created_at)
                                                                        ]
                                                                    }),
                                                                    e.jsxs("small", {
                                                                        children: [
                                                                            "Method: ",
                                                                            r(s.kyc_verification_method || "manual_review"),
                                                                            " · Identity: ",
                                                                            r(s.identity_check_status)
                                                                        ]
                                                                    })
                                                                ]
                                                            }),
                                                            e.jsx("span", {
                                                                className: "founder-result-meta",
                                                                children: e.jsx(m, {
                                                                    tone: n ? "success" : "pending",
                                                                    children: n ? "Decision ready" : "Review recorded"
                                                                })
                                                            }),
                                                            e.jsx("div", {
                                                                className: "ops-actions",
                                                                children: e.jsx(c, {
                                                                    variant: "secondary",
                                                                    size: "sm",
                                                                    onClick: ()=>Zn(s),
                                                                    loading: se,
                                                                    children: "Review"
                                                                })
                                                            })
                                                        ]
                                                    }, s.id);
                                                })
                                            })
                                        ]
                                    }),
                                    e.jsxs(b, {
                                        children: [
                                            e.jsx(x, {
                                                eyebrow: "CONTROL",
                                                title: "Review principles"
                                            }),
                                            e.jsxs("div", {
                                                className: "kyc-review-principles",
                                                children: [
                                                    e.jsxs("div", {
                                                        children: [
                                                            e.jsx("i", {
                                                                className: "fas fa-user-shield",
                                                                "aria-hidden": "true"
                                                            }),
                                                            e.jsx("strong", {
                                                                children: "Least privilege"
                                                            }),
                                                            e.jsx("span", {
                                                                children: "Only authorized ADMIN/COMPLIANCE operators can make KYC decisions."
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("div", {
                                                        children: [
                                                            e.jsx("i", {
                                                                className: "fas fa-lock",
                                                                "aria-hidden": "true"
                                                            }),
                                                            e.jsx("strong", {
                                                                children: "Masked identifiers"
                                                            }),
                                                            e.jsx("span", {
                                                                children: "NIN/BVN values remain masked; the console does not expose full identity numbers."
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("div", {
                                                        children: [
                                                            e.jsx("i", {
                                                                className: "fas fa-clock",
                                                                "aria-hidden": "true"
                                                            }),
                                                            e.jsx("strong", {
                                                                children: "Review age"
                                                            }),
                                                            e.jsx("span", {
                                                                children: "Each case shows how long it has been waiting for human review."
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("div", {
                                                        children: [
                                                            e.jsx("i", {
                                                                className: "fas fa-file-shield",
                                                                "aria-hidden": "true"
                                                            }),
                                                            e.jsx("strong", {
                                                                children: "Audit trail"
                                                            }),
                                                            e.jsx("span", {
                                                                children: "Decision, reason, reviewer and correlation data are recorded server-side."
                                                            })
                                                        ]
                                                    })
                                                ]
                                            })
                                        ]
                                    })
                                ]
                            }),
                            h === "cases" && e.jsxs("section", {
                                className: "founder-panel",
                                children: [
                                    e.jsxs("div", {
                                        className: "ops-toolbar",
                                        children: [
                                            e.jsxs("div", {
                                                children: [
                                                    e.jsx("span", {
                                                        className: "eyebrow",
                                                        children: "WORK QUEUE"
                                                    }),
                                                    e.jsx("h2", {
                                                        children: "Cases & investigations"
                                                    })
                                                ]
                                            }),
                                            e.jsx(c, {
                                                variant: "secondary",
                                                size: "sm",
                                                icon: "fa-rotate",
                                                onClick: z,
                                                children: "Refresh"
                                            })
                                        ]
                                    }),
                                    e.jsx("div", {
                                        className: "ops-filters",
                                        role: "group",
                                        "aria-label": "Case filters",
                                        children: [
                                            [
                                                "all",
                                                "All"
                                            ],
                                            [
                                                "open",
                                                "Open"
                                            ],
                                            [
                                                "in_review",
                                                "In review"
                                            ],
                                            [
                                                "urgent",
                                                "Urgent"
                                            ],
                                            [
                                                "mine",
                                                "Assigned to me"
                                            ]
                                        ].map(([s, n])=>e.jsx("button", {
                                                type: "button",
                                                className: `ghost-btn compact${B === s ? " active" : ""}`,
                                                "aria-pressed": B === s,
                                                onClick: ()=>rs(s),
                                                children: n
                                            }, s))
                                    }),
                                    e.jsxs("section", {
                                        className: "card ops-section",
                                        children: [
                                            e.jsx(x, {
                                                eyebrow: "RISK & FRAUD",
                                                title: "Security review queue",
                                                action: e.jsx(m, {
                                                    tone: "pending",
                                                    children: "Server risk decisions"
                                                })
                                            }),
                                            _e.length === 0 ? e.jsx(S, {
                                                icon: "fa-shield-halved",
                                                title: "No risk cases",
                                                description: "No security cases match this filter."
                                            }) : _e.map((s)=>e.jsxs("div", {
                                                    className: "ops-row",
                                                    children: [
                                                        e.jsxs("div", {
                                                            children: [
                                                                e.jsxs("strong", {
                                                                    children: [
                                                                        r(s.operation),
                                                                        " · ",
                                                                        r(s.priority)
                                                                    ]
                                                                }),
                                                                e.jsxs("span", {
                                                                    children: [
                                                                        r(s.status),
                                                                        " · Score: ",
                                                                        s.risk_score ?? "—",
                                                                        " ",
                                                                        s.assigned_to ? "· Assigned" : "· Unassigned"
                                                                    ]
                                                                }),
                                                                e.jsxs("small", {
                                                                    children: [
                                                                        (Array.isArray(s.reason_codes) ? s.reason_codes : []).join(" · ") || "Risk review required",
                                                                        " · Opened ",
                                                                        C(s.created_at)
                                                                    ]
                                                                })
                                                            ]
                                                        }),
                                                        e.jsxs("div", {
                                                            className: "ops-actions",
                                                            children: [
                                                                e.jsx(m, {
                                                                    tone: k(s.status),
                                                                    children: r(s.status)
                                                                }),
                                                                !s.assigned_to && e.jsx(c, {
                                                                    variant: "secondary",
                                                                    size: "sm",
                                                                    onClick: ()=>G("risk", s),
                                                                    children: "Assign"
                                                                }),
                                                                s.assigned_to && e.jsx(c, {
                                                                    variant: "secondary",
                                                                    size: "sm",
                                                                    onClick: ()=>G("risk", s, !1),
                                                                    children: "Unassign"
                                                                }),
                                                                s.status === "open" && e.jsxs(e.Fragment, {
                                                                    children: [
                                                                        e.jsx(c, {
                                                                            variant: "secondary",
                                                                            size: "sm",
                                                                            onClick: ()=>W(s.user_id),
                                                                            children: "Customer"
                                                                        }),
                                                                        e.jsx(c, {
                                                                            size: "sm",
                                                                            onClick: ()=>be(s, "in_review"),
                                                                            children: "Review"
                                                                        })
                                                                    ]
                                                                }),
                                                                [
                                                                    "open",
                                                                    "in_review"
                                                                ].includes(s.status) && e.jsx(c, {
                                                                    size: "sm",
                                                                    onClick: ()=>be(s, "resolved"),
                                                                    children: "Resolve"
                                                                })
                                                            ]
                                                        })
                                                    ]
                                                }, s.id))
                                        ]
                                    }),
                                    e.jsxs("section", {
                                        className: "card ops-section",
                                        children: [
                                            e.jsx(x, {
                                                eyebrow: "CUSTOMER CARE",
                                                title: "Live support queue"
                                            }),
                                            e.jsxs("div", {
                                                className: "ops-mini-grid",
                                                children: [
                                                    e.jsxs("div", {
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Open"
                                                            }),
                                                            e.jsx("strong", {
                                                                children: ((yn = a == null ? void 0 : a.system) == null ? void 0 : yn.support_open) ?? 0
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("div", {
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Past due"
                                                            }),
                                                            e.jsx("strong", {
                                                                children: (X == null ? void 0 : X.support_past_due) ?? 0
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("div", {
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "My cases"
                                                            }),
                                                            e.jsx("strong", {
                                                                children: pe.filter((s)=>s.assigned_to === (p == null ? void 0 : p.id)).length
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("div", {
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Support email"
                                                            }),
                                                            e.jsx("strong", {
                                                                children: "paxisupport@gmail.com"
                                                            })
                                                        ]
                                                    })
                                                ]
                                            }),
                                            pe.length === 0 ? e.jsx(S, {
                                                icon: "fa-headset",
                                                title: "No support cases",
                                                description: "The live support queue is clear for this filter."
                                            }) : pe.map((s)=>{
                                                var n;
                                                return e.jsxs("div", {
                                                    className: "ops-row",
                                                    children: [
                                                        e.jsxs("div", {
                                                            children: [
                                                                e.jsx("strong", {
                                                                    children: s.reference
                                                                }),
                                                                e.jsxs("span", {
                                                                    children: [
                                                                        s.subject,
                                                                        " · ",
                                                                        r(s.status),
                                                                        " · ",
                                                                        s.priority,
                                                                        " ",
                                                                        s.assigned_to ? "· Assigned" : "· Unassigned"
                                                                    ]
                                                                }),
                                                                e.jsxs("small", {
                                                                    children: [
                                                                        r(s.category),
                                                                        " · ",
                                                                        C(s.created_at),
                                                                        s.response_due_at ? ` · Response due ${C(s.response_due_at)}` : ""
                                                                    ]
                                                                })
                                                            ]
                                                        }),
                                                        e.jsxs("div", {
                                                            className: "ops-actions",
                                                            children: [
                                                                e.jsx(m, {
                                                                    tone: k(s.status),
                                                                    children: r(s.status)
                                                                }),
                                                                !s.assigned_to && e.jsx(c, {
                                                                    variant: "secondary",
                                                                    size: "sm",
                                                                    onClick: ()=>G("support", s),
                                                                    children: "Assign to me"
                                                                }),
                                                                s.assigned_to && e.jsx(c, {
                                                                    variant: "secondary",
                                                                    size: "sm",
                                                                    onClick: ()=>G("support", s, !1),
                                                                    children: "Unassign"
                                                                }),
                                                                ((n = a == null ? void 0 : a.admin) == null ? void 0 : n.role) === "SUPER_ADMIN" && e.jsx(c, {
                                                                    variant: "secondary",
                                                                    size: "sm",
                                                                    onClick: ()=>Hn(s),
                                                                    children: "Choose admin"
                                                                }),
                                                                s.assigned_to === (p == null ? void 0 : p.id) && e.jsx(c, {
                                                                    size: "sm",
                                                                    onClick: ()=>Ke(s),
                                                                    children: "Reply"
                                                                }),
                                                                e.jsx(c, {
                                                                    variant: "secondary",
                                                                    size: "sm",
                                                                    onClick: ()=>fs(s),
                                                                    children: "Conversation"
                                                                }),
                                                                e.jsx(c, {
                                                                    variant: "secondary",
                                                                    size: "sm",
                                                                    onClick: ()=>W(s.user_id),
                                                                    children: "Customer"
                                                                }),
                                                                e.jsx(c, {
                                                                    variant: "secondary",
                                                                    size: "sm",
                                                                    onClick: ()=>Ne("support", s),
                                                                    children: "Note"
                                                                }),
                                                                s.status === "open" && e.jsx(c, {
                                                                    size: "sm",
                                                                    onClick: ()=>ae("support", s, "in_review"),
                                                                    children: "Review"
                                                                }),
                                                                [
                                                                    "in_review",
                                                                    "waiting_on_customer"
                                                                ].includes(s.status) && e.jsx(c, {
                                                                    size: "sm",
                                                                    onClick: ()=>ae("support", s, "resolved"),
                                                                    children: "Resolve"
                                                                })
                                                            ]
                                                        })
                                                    ]
                                                }, s.id);
                                            })
                                        ]
                                    }),
                                    e.jsxs("section", {
                                        className: "card ops-section",
                                        children: [
                                            e.jsx(x, {
                                                eyebrow: "DISPUTES",
                                                title: "Customer investigations"
                                            }),
                                            ye.length === 0 ? e.jsx(S, {
                                                icon: "fa-scale-balanced",
                                                title: "No disputes",
                                                description: "No dispute cases match this filter."
                                            }) : ye.map((s)=>e.jsxs("div", {
                                                    className: "ops-row",
                                                    children: [
                                                        e.jsxs("div", {
                                                            children: [
                                                                e.jsx("strong", {
                                                                    children: s.complaint_reference
                                                                }),
                                                                e.jsxs("span", {
                                                                    children: [
                                                                        r(s.claim_type),
                                                                        " · ",
                                                                        r(s.status),
                                                                        " · ",
                                                                        s.priority,
                                                                        " ",
                                                                        s.assigned_to ? "· Assigned" : "· Unassigned"
                                                                    ]
                                                                }),
                                                                e.jsxs("small", {
                                                                    children: [
                                                                        s.transaction_reference,
                                                                        " · Opened ",
                                                                        C(s.created_at),
                                                                        s.response_due_at ? ` · Response due ${C(s.response_due_at)}` : ""
                                                                    ]
                                                                })
                                                            ]
                                                        }),
                                                        e.jsxs("div", {
                                                            className: "ops-actions",
                                                            children: [
                                                                e.jsx(m, {
                                                                    tone: k(s.status),
                                                                    children: r(s.status)
                                                                }),
                                                                !s.assigned_to && e.jsx(c, {
                                                                    variant: "secondary",
                                                                    size: "sm",
                                                                    onClick: ()=>G("dispute", s),
                                                                    children: "Assign"
                                                                }),
                                                                s.assigned_to && e.jsx(c, {
                                                                    variant: "secondary",
                                                                    size: "sm",
                                                                    onClick: ()=>G("dispute", s, !1),
                                                                    children: "Unassign"
                                                                }),
                                                                e.jsx(c, {
                                                                    variant: "secondary",
                                                                    size: "sm",
                                                                    onClick: ()=>W(s.user_id),
                                                                    children: "Customer"
                                                                }),
                                                                e.jsx(c, {
                                                                    variant: "secondary",
                                                                    size: "sm",
                                                                    onClick: ()=>Ne("dispute", s),
                                                                    children: "Note"
                                                                }),
                                                                s.status === "open" && e.jsx(c, {
                                                                    size: "sm",
                                                                    onClick: ()=>ae("dispute", s, "in_review"),
                                                                    children: "Review"
                                                                }),
                                                                s.status === "in_review" && e.jsx(c, {
                                                                    size: "sm",
                                                                    onClick: ()=>ae("dispute", s, "waiting_on_customer"),
                                                                    children: "Need customer"
                                                                }),
                                                                [
                                                                    "in_review",
                                                                    "waiting_on_customer"
                                                                ].includes(s.status) && e.jsx(c, {
                                                                    size: "sm",
                                                                    onClick: ()=>ae("dispute", s, "resolved"),
                                                                    children: "Resolve"
                                                                })
                                                            ]
                                                        })
                                                    ]
                                                }, s.id))
                                        ]
                                    }),
                                    e.jsxs("section", {
                                        className: "card ops-section",
                                        children: [
                                            e.jsx(x, {
                                                eyebrow: "KYC",
                                                title: "Verification reviews"
                                            }),
                                            I.kyc.length === 0 ? e.jsx(S, {
                                                icon: "fa-id-card",
                                                title: "No pending KYC",
                                                description: "The verification review queue is clear."
                                            }) : I.kyc.map((s)=>e.jsxs("div", {
                                                    className: "ops-row",
                                                    children: [
                                                        e.jsxs("div", {
                                                            children: [
                                                                e.jsx("strong", {
                                                                    children: s.legal_name
                                                                }),
                                                                e.jsxs("span", {
                                                                    children: [
                                                                        s.id_type,
                                                                        " •••• ",
                                                                        s.id_number_last4,
                                                                        " · ",
                                                                        r(s.status)
                                                                    ]
                                                                }),
                                                                e.jsxs("small", {
                                                                    children: [
                                                                        "Method: ",
                                                                        r(s.kyc_verification_method || "manual_review"),
                                                                        " · Identity: ",
                                                                        r(s.identity_check_status)
                                                                    ]
                                                                })
                                                            ]
                                                        }),
                                                        e.jsxs("div", {
                                                            className: "ops-actions",
                                                            children: [
                                                                e.jsx(m, {
                                                                    tone: k(s.status),
                                                                    children: r(s.status)
                                                                }),
                                                                e.jsx(c, {
                                                                    variant: "secondary",
                                                                    size: "sm",
                                                                    disabled: T == null ? void 0 : T.startsWith(`kyc:${s.id}:`),
                                                                    onClick: ()=>he(s, "reject"),
                                                                    children: "Reject"
                                                                }),
                                                                e.jsx(c, {
                                                                    size: "sm",
                                                                    disabled: T == null ? void 0 : T.startsWith(`kyc:${s.id}:`),
                                                                    onClick: ()=>Zn(s),
                                                                    children: "Approve"
                                                                })
                                                            ]
                                                        })
                                                    ]
                                                }, s.id))
                                        ]
                                    }),
                                    e.jsxs("section", {
                                        className: "card ops-section",
                                        children: [
                                            e.jsx(x, {
                                                eyebrow: "RECONCILIATION",
                                                title: "Provider exceptions",
                                                action: e.jsx(m, {
                                                    tone: "neutral",
                                                    children: "Paystack"
                                                })
                                            }),
                                            e.jsxs("div", {
                                                className: "ops-mini-grid",
                                                children: [
                                                    e.jsxs("div", {
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Unmatched"
                                                            }),
                                                            e.jsx("strong", {
                                                                children: (A == null ? void 0 : A.unmatched) ?? "—"
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("div", {
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Investigating"
                                                            }),
                                                            e.jsx("strong", {
                                                                children: (A == null ? void 0 : A.investigating) ?? "—"
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("div", {
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Resolved today"
                                                            }),
                                                            e.jsx("strong", {
                                                                children: (A == null ? void 0 : A.resolved_today) ?? "—"
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("div", {
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Stale bank transfers"
                                                            }),
                                                            e.jsx("strong", {
                                                                children: (A == null ? void 0 : A.stale_bank_transfers) ?? "—"
                                                            })
                                                        ]
                                                    })
                                                ]
                                            }),
                                            Se.slice(0, 15).map((s)=>e.jsxs("div", {
                                                    className: "ops-row",
                                                    children: [
                                                        e.jsxs("div", {
                                                            children: [
                                                                e.jsx("strong", {
                                                                    children: s.provider_reference || "Unreferenced provider event"
                                                                }),
                                                                e.jsxs("span", {
                                                                    children: [
                                                                        r(s.event_type),
                                                                        " · ",
                                                                        r(s.reconciliation_status)
                                                                    ]
                                                                }),
                                                                e.jsxs("small", {
                                                                    children: [
                                                                        s.amount_minor != null ? `₦${(Number(s.amount_minor) / 100).toLocaleString("en-NG", {
                                                                            minimumFractionDigits: 2,
                                                                            maximumFractionDigits: 2
                                                                        })} · ` : "",
                                                                        s.reason || "No exception reason recorded",
                                                                        " · ",
                                                                        C(s.received_at || s.created_at)
                                                                    ]
                                                                })
                                                            ]
                                                        }),
                                                        e.jsx("div", {
                                                            className: "ops-actions",
                                                            children: e.jsx(m, {
                                                                tone: k(s.reconciliation_status),
                                                                children: r(s.reconciliation_status)
                                                            })
                                                        })
                                                    ]
                                                }, s.id))
                                        ]
                                    })
                                ]
                            }),
                            h === "coupons" && qe && e.jsxs("section", {
                                className: "founder-panel",
                                children: [
                                    e.jsxs("div", {
                                        className: "ops-toolbar",
                                        children: [
                                            e.jsxs("div", {
                                                children: [
                                                    e.jsx("span", {
                                                        className: "eyebrow",
                                                        children: "COUPONS & PROMOTIONS"
                                                    }),
                                                    e.jsx("h2", {
                                                        children: "Promotion control plane"
                                                    }),
                                                    e.jsx("p", {
                                                        className: "support-muted",
                                                        children: "Create, schedule, disable and audit promotion codes. Promotional value is kept separate from customer wallet principal in the ledger."
                                                    })
                                                ]
                                            }),
                                            e.jsx(c, {
                                                variant: "secondary",
                                                size: "sm",
                                                icon: "fa-rotate",
                                                onClick: ze,
                                                children: "Refresh"
                                            })
                                        ]
                                    }),
                                    e.jsxs(b, {
                                        children: [
                                            e.jsx(x, {
                                                eyebrow: "REWARD POLICY",
                                                title: "Existing reward controls",
                                                description: "Manage referral and check-in rewards."
                                            }),
                                            R && e.jsxs("div", {
                                                className: "founder-kv-grid",
                                                children: [
                                                    e.jsxs("label", {
                                                        className: "input-group",
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Rewards enabled"
                                                            }),
                                                            e.jsxs("select", {
                                                                value: R.enabled ? "true" : "false",
                                                                onChange: (s)=>M((n)=>({
                                                                            ...n,
                                                                            enabled: s.target.value === "true"
                                                                        })),
                                                                children: [
                                                                    e.jsx("option", {
                                                                        value: "true",
                                                                        children: "On"
                                                                    }),
                                                                    e.jsx("option", {
                                                                        value: "false",
                                                                        children: "Off"
                                                                    })
                                                                ]
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("label", {
                                                        className: "input-group",
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Referral — referrer points"
                                                            }),
                                                            e.jsx("input", {
                                                                type: "number",
                                                                min: "0",
                                                                value: R.referrer_reward_points,
                                                                onChange: (s)=>M((n)=>({
                                                                            ...n,
                                                                            referrer_reward_points: s.target.value
                                                                        }))
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("label", {
                                                        className: "input-group",
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Referral — new user points"
                                                            }),
                                                            e.jsx("input", {
                                                                type: "number",
                                                                min: "0",
                                                                value: R.referred_reward_points,
                                                                onChange: (s)=>M((n)=>({
                                                                            ...n,
                                                                            referred_reward_points: s.target.value
                                                                        }))
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("label", {
                                                        className: "input-group",
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Daily check-in points"
                                                            }),
                                                            e.jsx("input", {
                                                                type: "number",
                                                                min: "0",
                                                                value: R.daily_checkin_points,
                                                                onChange: (s)=>M((n)=>({
                                                                            ...n,
                                                                            daily_checkin_points: s.target.value
                                                                        }))
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("label", {
                                                        className: "input-group",
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Streak length"
                                                            }),
                                                            e.jsx("input", {
                                                                type: "number",
                                                                min: "1",
                                                                max: "31",
                                                                value: R.checkin_streak_days,
                                                                onChange: (s)=>M((n)=>({
                                                                            ...n,
                                                                            checkin_streak_days: s.target.value
                                                                        }))
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("label", {
                                                        className: "input-group",
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Streak coupon (₦)"
                                                            }),
                                                            e.jsx("input", {
                                                                type: "number",
                                                                min: "0",
                                                                value: Number(R.checkin_coupon_amount_minor || 0) / 100,
                                                                onChange: (s)=>M((n)=>({
                                                                            ...n,
                                                                            checkin_coupon_amount_minor: s.target.value
                                                                        }))
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("label", {
                                                        className: "input-group",
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Coupon expiry (days)"
                                                            }),
                                                            e.jsx("input", {
                                                                type: "number",
                                                                min: "1",
                                                                max: "365",
                                                                value: R.coupon_expiry_days,
                                                                onChange: (s)=>M((n)=>({
                                                                            ...n,
                                                                            coupon_expiry_days: s.target.value
                                                                        }))
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("label", {
                                                        className: "input-group",
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Transfer activity minimum (₦)"
                                                            }),
                                                            e.jsx("input", {
                                                                type: "number",
                                                                min: "1",
                                                                value: Number(R.active_transfer_min_minor || 0) / 100,
                                                                onChange: (s)=>M((n)=>({
                                                                            ...n,
                                                                            active_transfer_min_minor: s.target.value
                                                                        }))
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("label", {
                                                        className: "input-group",
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Utility activity minimum (₦)"
                                                            }),
                                                            e.jsx("input", {
                                                                type: "number",
                                                                min: "1",
                                                                value: Number(R.active_utility_min_minor || 0) / 100,
                                                                onChange: (s)=>M((n)=>({
                                                                            ...n,
                                                                            active_utility_min_minor: s.target.value
                                                                        }))
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("label", {
                                                        className: "input-group",
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Referral window (days)"
                                                            }),
                                                            e.jsx("input", {
                                                                type: "number",
                                                                min: "1",
                                                                max: "90",
                                                                value: R.referral_window_days,
                                                                onChange: (s)=>M((n)=>({
                                                                            ...n,
                                                                            referral_window_days: s.target.value
                                                                        }))
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("label", {
                                                        className: "input-group",
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Referral cap / window"
                                                            }),
                                                            e.jsx("input", {
                                                                type: "number",
                                                                min: "1",
                                                                value: R.referral_max_per_30d,
                                                                onChange: (s)=>M((n)=>({
                                                                            ...n,
                                                                            referral_max_per_30d: s.target.value
                                                                        }))
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("label", {
                                                        className: "input-group",
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Qualification attempts / day"
                                                            }),
                                                            e.jsx("input", {
                                                                type: "number",
                                                                min: "1",
                                                                value: R.referral_attempts_per_day,
                                                                onChange: (s)=>M((n)=>({
                                                                            ...n,
                                                                            referral_attempts_per_day: s.target.value
                                                                        }))
                                                            })
                                                        ]
                                                    })
                                                ]
                                            }),
                                            e.jsx("div", {
                                                className: "paxi-dialog-actions",
                                                children: e.jsx(c, {
                                                    onClick: Wn,
                                                    loading: T === "reward-settings",
                                                    children: "Save changes"
                                                })
                                            })
                                        ]
                                    }),
                                    e.jsxs("div", {
                                        className: "ops-console-stat-grid",
                                        children: [
                                            e.jsx(P, {
                                                label: "Coupons",
                                                value: de.length,
                                                icon: "fa-ticket"
                                            }),
                                            e.jsx(P, {
                                                label: "Active",
                                                value: de.filter((s)=>s.status === "active").length,
                                                icon: "fa-circle-check"
                                            }),
                                            e.jsx(P, {
                                                label: "Redemptions",
                                                value: de.reduce((s, n)=>s + Number(n.redemptions || 0), 0),
                                                icon: "fa-chart-simple"
                                            }),
                                            e.jsx(P, {
                                                label: "Discount value",
                                                value: D($e.reduce((s, n)=>s + Number(n.discount_minor || 0), 0)),
                                                icon: "fa-percent"
                                            })
                                        ]
                                    }),
                                    e.jsxs(b, {
                                        children: [
                                            e.jsx(x, {
                                                eyebrow: "CUSTOMER PROMO",
                                                title: "Issue airtime coupon",
                                                description: "Issue an Airtime coupon to an active customer."
                                            }),
                                            e.jsxs("div", {
                                                className: "founder-kv-grid",
                                                children: [
                                                    e.jsxs("label", {
                                                        className: "input-group",
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Find customer"
                                                            }),
                                                            e.jsx("input", {
                                                                value: ls,
                                                                onChange: (s)=>qn(s.target.value),
                                                                onKeyDown: (s)=>{
                                                                    s.key === "Enter" && xs();
                                                                },
                                                                placeholder: "Name, email or PAXI account"
                                                            })
                                                        ]
                                                    }),
                                                    e.jsx(c, {
                                                        variant: "secondary",
                                                        type: "button",
                                                        onClick: xs,
                                                        loading: Kn,
                                                        children: "Find"
                                                    }),
                                                    os.length > 0 && e.jsx("div", {
                                                        className: "founder-results",
                                                        style: {
                                                            marginBottom: "1rem"
                                                        },
                                                        children: os.map((s)=>e.jsxs("button", {
                                                                type: "button",
                                                                className: "founder-result",
                                                                onClick: ()=>oe((n)=>({
                                                                            ...n,
                                                                            userId: s.id
                                                                        })),
                                                                children: [
                                                                    e.jsx("span", {
                                                                        className: "founder-avatar",
                                                                        children: String(s.name || s.email || "P").charAt(0).toUpperCase()
                                                                    }),
                                                                    e.jsxs("span", {
                                                                        className: "founder-result-main",
                                                                        children: [
                                                                            e.jsx("strong", {
                                                                                children: s.name || "Unnamed customer"
                                                                            }),
                                                                            e.jsxs("small", {
                                                                                children: [
                                                                                    s.email || "No email",
                                                                                    " · ",
                                                                                    s.paxi_account_number || "No PAXI account"
                                                                                ]
                                                                            })
                                                                        ]
                                                                    }),
                                                                    e.jsx("span", {
                                                                        className: "founder-result-meta",
                                                                        children: e.jsx(m, {
                                                                            tone: k(s.account_status),
                                                                            children: r(s.account_status)
                                                                        })
                                                                    })
                                                                ]
                                                            }, s.id))
                                                    }),
                                                    e.jsxs("label", {
                                                        className: "input-group",
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Amount (₦)"
                                                            }),
                                                            e.jsx("input", {
                                                                type: "number",
                                                                min: "1",
                                                                max: "100000",
                                                                value: V.amount,
                                                                onChange: (s)=>oe((n)=>({
                                                                            ...n,
                                                                            amount: s.target.value
                                                                        }))
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("label", {
                                                        className: "input-group",
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Expiry (days)"
                                                            }),
                                                            e.jsx("input", {
                                                                type: "number",
                                                                min: "1",
                                                                max: "365",
                                                                value: V.expiryDays,
                                                                onChange: (s)=>oe((n)=>({
                                                                            ...n,
                                                                            expiryDays: s.target.value
                                                                        }))
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("label", {
                                                        className: "input-group",
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Reason"
                                                            }),
                                                            e.jsx("input", {
                                                                value: V.reason,
                                                                onChange: (s)=>oe((n)=>({
                                                                            ...n,
                                                                            reason: s.target.value
                                                                        })),
                                                                placeholder: "Customer recovery, service credit"
                                                            })
                                                        ]
                                                    })
                                                ]
                                            }),
                                            e.jsx("p", {
                                                className: "support-muted",
                                                children: V.userId ? `Selected customer: ${V.userId}` : "Select an active customer above."
                                            }),
                                            e.jsx("div", {
                                                className: "paxi-dialog-actions",
                                                children: e.jsx(c, {
                                                    onClick: Xn,
                                                    loading: T === "reward-coupon",
                                                    children: "Issue coupon"
                                                })
                                            })
                                        ]
                                    }),
                                    e.jsxs(b, {
                                        children: [
                                            e.jsx(x, {
                                                eyebrow: "CREATE",
                                                title: "New promotion",
                                                description: "Fixed discounts, percentage discounts and fee waivers. Cashback is unavailable."
                                            }),
                                            e.jsxs("div", {
                                                className: "founder-kv-grid",
                                                children: [
                                                    e.jsxs("label", {
                                                        className: "input-group",
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Code"
                                                            }),
                                                            e.jsx("input", {
                                                                value: U.code,
                                                                onChange: (s)=>$((n)=>({
                                                                            ...n,
                                                                            code: s.target.value.toUpperCase().slice(0, 40)
                                                                        })),
                                                                placeholder: "WELCOME100"
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("label", {
                                                        className: "input-group",
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Name"
                                                            }),
                                                            e.jsx("input", {
                                                                value: U.name,
                                                                onChange: (s)=>$((n)=>({
                                                                            ...n,
                                                                            name: s.target.value
                                                                        })),
                                                                placeholder: "New customer promotion"
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("label", {
                                                        className: "input-group",
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Type"
                                                            }),
                                                            e.jsxs("select", {
                                                                value: U.couponType,
                                                                onChange: (s)=>$((n)=>({
                                                                            ...n,
                                                                            couponType: s.target.value
                                                                        })),
                                                                children: [
                                                                    e.jsx("option", {
                                                                        value: "fixed_discount",
                                                                        children: "Fixed discount"
                                                                    }),
                                                                    e.jsx("option", {
                                                                        value: "percentage_discount",
                                                                        children: "Percentage discount"
                                                                    }),
                                                                    e.jsx("option", {
                                                                        value: "fee_waiver",
                                                                        children: "Transfer-fee waiver"
                                                                    }),
                                                                    e.jsx("option", {
                                                                        value: "service_discount",
                                                                        children: "Service coupon"
                                                                    }),
                                                                    e.jsx("option", {
                                                                        value: "new_user",
                                                                        children: "New-user"
                                                                    }),
                                                                    e.jsx("option", {
                                                                        value: "referral",
                                                                        children: "Referral"
                                                                    }),
                                                                    e.jsx("option", {
                                                                        value: "campaign",
                                                                        children: "Campaign"
                                                                    }),
                                                                    e.jsx("option", {
                                                                        value: "first_transaction",
                                                                        children: "First transaction"
                                                                    }),
                                                                    e.jsx("option", {
                                                                        value: "limited_use",
                                                                        children: "Limited-use"
                                                                    })
                                                                ]
                                                            })
                                                        ]
                                                    }),
                                                    U.couponType === "percentage_discount" ? e.jsxs("label", {
                                                        className: "input-group",
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Percentage"
                                                            }),
                                                            e.jsx("input", {
                                                                type: "number",
                                                                min: "1",
                                                                max: "100",
                                                                step: "0.01",
                                                                value: U.percentage,
                                                                onChange: (s)=>$((n)=>({
                                                                            ...n,
                                                                            percentage: s.target.value
                                                                        }))
                                                            })
                                                        ]
                                                    }) : e.jsxs("label", {
                                                        className: "input-group",
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Benefit (₦)"
                                                            }),
                                                            e.jsx("input", {
                                                                type: "number",
                                                                min: "1",
                                                                value: U.benefit,
                                                                onChange: (s)=>$((n)=>({
                                                                            ...n,
                                                                            benefit: s.target.value
                                                                        }))
                                                            })
                                                        ]
                                                    }),
                                                    U.couponType === "percentage_discount" && e.jsxs("label", {
                                                        className: "input-group",
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Max discount (₦)"
                                                            }),
                                                            e.jsx("input", {
                                                                type: "number",
                                                                min: "0",
                                                                value: U.maxDiscount,
                                                                onChange: (s)=>$((n)=>({
                                                                            ...n,
                                                                            maxDiscount: s.target.value
                                                                        }))
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("label", {
                                                        className: "input-group",
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Service"
                                                            }),
                                                            e.jsxs("select", {
                                                                value: U.serviceCategory,
                                                                onChange: (s)=>$((n)=>({
                                                                            ...n,
                                                                            serviceCategory: s.target.value
                                                                        })),
                                                                children: [
                                                                    e.jsx("option", {
                                                                        value: "all",
                                                                        children: "All eligible services"
                                                                    }),
                                                                    e.jsx("option", {
                                                                        value: "airtime",
                                                                        children: "Airtime"
                                                                    }),
                                                                    e.jsx("option", {
                                                                        value: "data",
                                                                        children: "Data"
                                                                    }),
                                                                    e.jsx("option", {
                                                                        value: "electricity",
                                                                        children: "Electricity"
                                                                    }),
                                                                    e.jsx("option", {
                                                                        value: "cable",
                                                                        children: "Cable TV"
                                                                    }),
                                                                    e.jsx("option", {
                                                                        value: "bank_transfer",
                                                                        children: "Bank transfer"
                                                                    })
                                                                ]
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("label", {
                                                        className: "input-group",
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Minimum transaction (₦)"
                                                            }),
                                                            e.jsx("input", {
                                                                type: "number",
                                                                min: "0",
                                                                value: U.minAmount,
                                                                onChange: (s)=>$((n)=>({
                                                                            ...n,
                                                                            minAmount: s.target.value
                                                                        }))
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("label", {
                                                        className: "input-group",
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Max total redemptions"
                                                            }),
                                                            e.jsx("input", {
                                                                type: "number",
                                                                min: "1",
                                                                value: U.maxRedemptions,
                                                                onChange: (s)=>$((n)=>({
                                                                            ...n,
                                                                            maxRedemptions: s.target.value
                                                                        })),
                                                                placeholder: "Unlimited"
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("label", {
                                                        className: "input-group",
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Max per customer"
                                                            }),
                                                            e.jsx("input", {
                                                                type: "number",
                                                                min: "1",
                                                                value: U.maxPerUser,
                                                                onChange: (s)=>$((n)=>({
                                                                            ...n,
                                                                            maxPerUser: s.target.value
                                                                        }))
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("label", {
                                                        className: "input-group",
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Starts"
                                                            }),
                                                            e.jsx("input", {
                                                                type: "datetime-local",
                                                                value: U.startsAt,
                                                                onChange: (s)=>$((n)=>({
                                                                            ...n,
                                                                            startsAt: s.target.value
                                                                        }))
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("label", {
                                                        className: "input-group",
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Expires"
                                                            }),
                                                            e.jsx("input", {
                                                                type: "datetime-local",
                                                                value: U.expiresAt,
                                                                onChange: (s)=>$((n)=>({
                                                                            ...n,
                                                                            expiresAt: s.target.value
                                                                        }))
                                                            })
                                                        ]
                                                    }),
                                                    e.jsxs("label", {
                                                        className: "input-group",
                                                        children: [
                                                            e.jsx("span", {
                                                                children: "Eligibility"
                                                            }),
                                                            e.jsxs("div", {
                                                                style: {
                                                                    display: "flex",
                                                                    gap: 12,
                                                                    flexWrap: "wrap"
                                                                },
                                                                children: [
                                                                    e.jsxs("label", {
                                                                        children: [
                                                                            e.jsx("input", {
                                                                                type: "checkbox",
                                                                                checked: U.firstTransactionOnly,
                                                                                onChange: (s)=>$((n)=>({
                                                                                            ...n,
                                                                                            firstTransactionOnly: s.target.checked
                                                                                        }))
                                                                            }),
                                                                            " First transaction"
                                                                        ]
                                                                    }),
                                                                    e.jsxs("label", {
                                                                        children: [
                                                                            e.jsx("input", {
                                                                                type: "checkbox",
                                                                                checked: U.newUserOnly,
                                                                                onChange: (s)=>$((n)=>({
                                                                                            ...n,
                                                                                            newUserOnly: s.target.checked
                                                                                        }))
                                                                            }),
                                                                            " New customer"
                                                                        ]
                                                                    })
                                                                ]
                                                            })
                                                        ]
                                                    })
                                                ]
                                            }),
                                            e.jsx("div", {
                                                className: "paxi-dialog-actions",
                                                children: e.jsx(c, {
                                                    onClick: Gn,
                                                    loading: T === "coupon-create",
                                                    children: "Create promotion"
                                                })
                                            })
                                        ]
                                    }),
                                    e.jsxs(b, {
                                        children: [
                                            e.jsxs("div", {
                                                className: "ops-toolbar",
                                                children: [
                                                    e.jsx(x, {
                                                        eyebrow: "LIFECYCLE",
                                                        title: "Coupon catalogue",
                                                        description: "Draft, scheduled, active, expired and disabled promotions."
                                                    }),
                                                    e.jsxs("select", {
                                                        className: "ghost-btn compact",
                                                        value: fe,
                                                        onChange: (s)=>Bn(s.target.value),
                                                        children: [
                                                            e.jsx("option", {
                                                                value: "all",
                                                                children: "All"
                                                            }),
                                                            e.jsx("option", {
                                                                value: "active",
                                                                children: "Active"
                                                            }),
                                                            e.jsx("option", {
                                                                value: "scheduled",
                                                                children: "Scheduled"
                                                            }),
                                                            e.jsx("option", {
                                                                value: "draft",
                                                                children: "Draft"
                                                            }),
                                                            e.jsx("option", {
                                                                value: "expired",
                                                                children: "Expired"
                                                            }),
                                                            e.jsx("option", {
                                                                value: "disabled",
                                                                children: "Disabled"
                                                            })
                                                        ]
                                                    })
                                                ]
                                            }),
                                            de.length === 0 ? e.jsx(S, {
                                                icon: "fa-ticket",
                                                title: "No promotions",
                                                description: "Create a promotion to populate the catalogue."
                                            }) : e.jsx("div", {
                                                className: "founder-results",
                                                children: de.map((s)=>e.jsxs("div", {
                                                        className: "founder-result",
                                                        children: [
                                                            e.jsx("span", {
                                                                className: "founder-avatar",
                                                                children: e.jsx("i", {
                                                                    className: "fas fa-ticket",
                                                                    "aria-hidden": "true"
                                                                })
                                                            }),
                                                            e.jsxs("span", {
                                                                className: "founder-result-main",
                                                                children: [
                                                                    e.jsxs("strong", {
                                                                        children: [
                                                                            s.code,
                                                                            " · ",
                                                                            s.name
                                                                        ]
                                                                    }),
                                                                    e.jsxs("small", {
                                                                        children: [
                                                                            r(s.coupon_type),
                                                                            " · ",
                                                                            s.service_category || "All services",
                                                                            " · ",
                                                                            Number(s.redemptions || 0),
                                                                            " redemptions · ",
                                                                            s.expires_at ? `Expires ${C(s.expires_at)}` : "No expiry"
                                                                        ]
                                                                    })
                                                                ]
                                                            }),
                                                            e.jsx("span", {
                                                                className: "founder-result-meta",
                                                                children: e.jsx(m, {
                                                                    tone: k(s.status),
                                                                    children: r(s.status)
                                                                })
                                                            }),
                                                            e.jsxs("div", {
                                                                className: "ops-actions",
                                                                children: [
                                                                    s.status === "active" && e.jsx(c, {
                                                                        variant: "secondary",
                                                                        size: "sm",
                                                                        onClick: ()=>Le(s, "disabled"),
                                                                        loading: T === `coupon-status:${s.id}`,
                                                                        children: "Disable"
                                                                    }),
                                                                    s.status === "disabled" && e.jsx(c, {
                                                                        size: "sm",
                                                                        onClick: ()=>Le(s, "active"),
                                                                        loading: T === `coupon-status:${s.id}`,
                                                                        children: "Activate"
                                                                    }),
                                                                    s.status === "scheduled" && e.jsx(c, {
                                                                        size: "sm",
                                                                        onClick: ()=>Le(s, "active"),
                                                                        loading: T === `coupon-status:${s.id}`,
                                                                        children: "Activate now"
                                                                    })
                                                                ]
                                                            })
                                                        ]
                                                    }, s.id))
                                            })
                                        ]
                                    }),
                                    e.jsxs(b, {
                                        children: [
                                            e.jsxs("div", {
                                                className: "ops-toolbar",
                                                children: [
                                                    e.jsx(x, {
                                                        eyebrow: "REDEMPTIONS",
                                                        title: "Redemption history",
                                                        description: "Audit every reserved, redeemed, released or failed promotional use."
                                                    }),
                                                    e.jsxs("select", {
                                                        className: "ghost-btn compact",
                                                        value: ge,
                                                        onChange: (s)=>Vn(s.target.value),
                                                        children: [
                                                            e.jsx("option", {
                                                                value: "all",
                                                                children: "All"
                                                            }),
                                                            e.jsx("option", {
                                                                value: "reserved",
                                                                children: "Reserved"
                                                            }),
                                                            e.jsx("option", {
                                                                value: "redeemed",
                                                                children: "Redeemed"
                                                            }),
                                                            e.jsx("option", {
                                                                value: "released",
                                                                children: "Released"
                                                            }),
                                                            e.jsx("option", {
                                                                value: "failed",
                                                                children: "Failed"
                                                            })
                                                        ]
                                                    })
                                                ]
                                            }),
                                            $e.length === 0 ? e.jsx(S, {
                                                icon: "fa-clock-rotate-left",
                                                title: "No redemptions",
                                                description: "Promotion redemptions will appear here after checkout attempts."
                                            }) : $e.slice(0, 80).map((s)=>e.jsxs("div", {
                                                    className: "ops-row",
                                                    children: [
                                                        e.jsxs("div", {
                                                            children: [
                                                                e.jsx("strong", {
                                                                    children: s.code || "Promotion"
                                                                }),
                                                                e.jsxs("span", {
                                                                    children: [
                                                                        s.customer_name || s.customer_email || s.user_id,
                                                                        " · ",
                                                                        C(s.created_at)
                                                                    ]
                                                                }),
                                                                e.jsxs("small", {
                                                                    children: [
                                                                        r(s.status),
                                                                        " · Discount ",
                                                                        D(s.discount_minor),
                                                                        s.fee_waived_minor ? ` · Fee waived ${ci(Number(s.fee_waived_minor) / 100)}` : ""
                                                                    ]
                                                                })
                                                            ]
                                                        }),
                                                        e.jsx(m, {
                                                            tone: k(s.status),
                                                            children: r(s.status)
                                                        })
                                                    ]
                                                }, s.id))
                                        ]
                                    })
                                ]
                            }),
                            h === "team" && ((Nn = a == null ? void 0 : a.admin) == null ? void 0 : Nn.role) === "SUPER_ADMIN" && e.jsx("section", {
                                className: "founder-panel",
                                children: e.jsxs(b, {
                                    children: [
                                        e.jsx(x, {
                                            eyebrow: "SECURITY & ADMIN USERS",
                                            title: "Customer care access & staff roles",
                                            description: "PAXI uses server-enforced staff roles. Current production roles map to Super Admin, Operations, Finance, Customer Care and KYC/Compliance responsibilities."
                                        }),
                                        De.length === 0 ? e.jsx(S, {
                                            icon: "fa-user-shield",
                                            title: "No active admin team",
                                            description: "Add an administrator through your controlled server provisioning process."
                                        }) : e.jsx("div", {
                                            className: "founder-results",
                                            children: De.map((s)=>e.jsxs("div", {
                                                    className: "founder-result",
                                                    children: [
                                                        e.jsx("span", {
                                                            className: "founder-avatar",
                                                            children: e.jsx("i", {
                                                                className: "fas fa-user-shield",
                                                                "aria-hidden": "true"
                                                            })
                                                        }),
                                                        e.jsxs("span", {
                                                            className: "founder-result-main",
                                                            children: [
                                                                e.jsx("strong", {
                                                                    children: s.email || s.user_id
                                                                }),
                                                                e.jsxs("small", {
                                                                    children: [
                                                                        $n(s.role),
                                                                        " · ",
                                                                        s.enabled ? "Active" : "Disabled"
                                                                    ]
                                                                })
                                                            ]
                                                        }),
                                                        e.jsx("span", {
                                                            className: "founder-result-meta",
                                                            children: e.jsx(m, {
                                                                tone: s.enabled ? "success" : "neutral",
                                                                children: s.enabled ? "Active" : "Disabled"
                                                            })
                                                        }),
                                                        e.jsxs("div", {
                                                            className: "ops-actions",
                                                            children: [
                                                                e.jsxs("select", {
                                                                    className: "ghost-btn compact",
                                                                    value: s.role,
                                                                    disabled: T === `role:${s.user_id}`,
                                                                    onChange: (n)=>Be(s, n.target.value, !0),
                                                                    "aria-label": `Role for ${s.email || s.user_id}`,
                                                                    children: [
                                                                        e.jsx("option", {
                                                                            value: "SUPER_ADMIN",
                                                                            children: "Super Admin"
                                                                        }),
                                                                        e.jsx("option", {
                                                                            value: "OPERATIONS",
                                                                            children: "Operations"
                                                                        }),
                                                                        e.jsx("option", {
                                                                            value: "FINANCE",
                                                                            children: "Finance"
                                                                        }),
                                                                        e.jsx("option", {
                                                                            value: "CUSTOMER_CARE",
                                                                            children: "Customer Care"
                                                                        }),
                                                                        e.jsx("option", {
                                                                            value: "KYC_REVIEWER",
                                                                            children: "KYC Reviewer"
                                                                        }),
                                                                        e.jsx("option", {
                                                                            value: "COMPLIANCE",
                                                                            children: "Compliance"
                                                                        }),
                                                                        e.jsx("option", {
                                                                            value: "ANALYST",
                                                                            children: "Read-only Analyst"
                                                                        }),
                                                                        e.jsx("option", {
                                                                            value: "TECHNICAL_ADMIN",
                                                                            children: "Technical Admin"
                                                                        }),
                                                                        e.jsx("option", {
                                                                            value: "ADMIN",
                                                                            children: "Operations (legacy)"
                                                                        }),
                                                                        e.jsx("option", {
                                                                            value: "FINANCE_ADMIN",
                                                                            children: "Finance (legacy)"
                                                                        }),
                                                                        e.jsx("option", {
                                                                            value: "SUPPORT",
                                                                            children: "Customer Care (legacy)"
                                                                        })
                                                                    ]
                                                                }),
                                                                s.enabled ? e.jsx(c, {
                                                                    variant: "secondary",
                                                                    size: "sm",
                                                                    onClick: ()=>Be(s, s.role, !1),
                                                                    loading: T === `role:${s.user_id}`,
                                                                    disabled: s.role === "SUPER_ADMIN",
                                                                    children: "Disable"
                                                                }) : e.jsx(c, {
                                                                    variant: "secondary",
                                                                    size: "sm",
                                                                    onClick: ()=>Be(s, s.role, !0),
                                                                    loading: T === `role:${s.user_id}`,
                                                                    children: "Enable"
                                                                })
                                                            ]
                                                        })
                                                    ]
                                                }, `${s.user_id}-${s.role}`))
                                        })
                                    ]
                                })
                            }),
                            h === "audit" && e.jsx("section", {
                                className: "founder-panel",
                                children: e.jsxs(b, {
                                    children: [
                                        e.jsx(x, {
                                            eyebrow: "AUDIT TRAIL",
                                            title: "Recent privileged activity",
                                            description: "Staff activity log."
                                        }),
                                        Re.length === 0 ? e.jsx(S, {
                                            icon: "fa-shield-halved",
                                            title: "No audit entries",
                                            description: "Privileged events will appear here as they are recorded."
                                        }) : e.jsx("div", {
                                            className: "founder-results",
                                            children: Re.map((s)=>{
                                                var n;
                                                return e.jsxs("div", {
                                                    className: "founder-audit-card",
                                                    children: [
                                                        e.jsxs("div", {
                                                            className: "founder-audit-head",
                                                            children: [
                                                                e.jsxs("div", {
                                                                    children: [
                                                                        e.jsx("strong", {
                                                                            children: r(s.action)
                                                                        }),
                                                                        e.jsxs("small", {
                                                                            children: [
                                                                                ((n = s.actor) == null ? void 0 : n.email) || "System",
                                                                                " · ",
                                                                                C(s.created_at)
                                                                            ]
                                                                        })
                                                                    ]
                                                                }),
                                                                e.jsx("code", {
                                                                    children: String(s.id).slice(0, 12)
                                                                })
                                                            ]
                                                        }),
                                                        e.jsxs("div", {
                                                            className: "founder-audit-meta",
                                                            children: [
                                                                e.jsx("span", {
                                                                    children: s.entity_type
                                                                }),
                                                                s.entity_id && e.jsx("span", {
                                                                    children: String(s.entity_id).slice(0, 12)
                                                                })
                                                            ]
                                                        })
                                                    ]
                                                }, s.id);
                                            })
                                        })
                                    ]
                                })
                            })
                        ]
                    })
                ]
            }),
            He && e.jsx(Ki, {
                detail: He,
                onClose: ()=>es(null)
            }),
            is && e.jsx(Bi, {
                conversation: is,
                onClose: ()=>as(null),
                onReply: (s)=>Ke(s),
                onAssign: (s)=>G("support", s),
                busy: T,
                currentUserId: p == null ? void 0 : p.id,
                onOpenCustomer: W
            }),
            ss && e.jsx(Vi, {
                review: ss,
                onClose: ()=>ns(null),
                onOpenCustomer: W,
                onApprove: (s,checks)=>he({...s,photoChecks:checks}, "approve"),
                onReject: (s)=>he(s, "reject"),
                onResubmit: (s)=>he(s, "resubmit"),
                busy: T
            }),
            Oe && e.jsx(Fi, {
                ...Oe,
                onConfirm: Oe.action,
                onClose: ()=>Pe(null),
                busy: !!T
            }),
            e.jsx(qi, {
                open: !!ne,
                row: ne,
                team: De,
                onClose: ()=>Me(null),
                onAssign: ei,
                busy: !!(T && ne && T === `staff:${ne.id}`)
            }),
            cs && e.jsxs("p", {
                className: "support-muted founder-updated-note",
                children: [
                    "Updated ",
                    C(cs),
                    " · All privileged actions are server-authorized and correlated."
                ]
            })
        ]
    });
}
export { Ji as default };
