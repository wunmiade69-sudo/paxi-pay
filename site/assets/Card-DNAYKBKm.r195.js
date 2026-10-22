import {confirmAction} from "./AppDialogs.r195.js";
import { r as l, j as e, R as q } from "./index-BGTc4pIb.r195.js";
import { s as p, b as F, B as X, y as H, W as B } from "./App-gbMQUM7z.r195.js";
function m(r, a) {
    return new Error(String((r == null ? void 0 : r.message) || a).replace(/sk_(?:live|test)_[A-Za-z0-9_-]+/g, "[redacted]"));
}
async function L() {
    const { data: r, error: a } = await p.functions.invoke("card-api", {
        body: {
            action: "list"
        }
    });
    if (a) throw m(a, "Could not load cards");
    return {
        cards: Array.isArray(r == null ? void 0 : r.cards) ? r.cards : [],
        providerConfigured: (r == null ? void 0 : r.provider_configured) === !0
    };
}
async function O() {
    const { data: r, error: a } = await p.functions.invoke("card-api", {
        body: {
            action: "issue_virtual"
        }
    });
    if (a) throw m(a, "Could not issue virtual card");
    if (!(r != null && r.ok)) throw new Error((r == null ? void 0 : r.error) || "Could not issue virtual card");
    return r;
}
async function V(r, a) {
    const { data: n, error: t } = await p.functions.invoke("card-api", {
        body: {
            action: "details",
            card_id: r,
            pin: a
        }
    });
    if (t) throw m(t, "Could not load card details");
    if (!(n != null && n.ok)) throw new Error((n == null ? void 0 : n.error) || "Could not load card details");
    return n.card;
}
async function $(r, a) {
    const { data: n, error: t } = await p.functions.invoke("card-api", {
        body: {
            action: a === "blocked" ? "freeze" : "unfreeze",
            card_id: r
        }
    });
    if (t) throw m(t, "Could not update card status");
    if (!(n != null && n.ok)) throw new Error((n == null ? void 0 : n.error) || "Could not update card status");
    return n.card;
}
async function M(r) {
    const { data: a, error: n } = await p.functions.invoke("card-api", {
        body: {
            action: "terminate",
            card_id: r
        }
    });
    if (n) throw m(n, "Could not terminate card");
    if (!(a != null && a.ok)) throw new Error((a == null ? void 0 : a.error) || "Could not terminate card");
    return a.card;
}
async function U(r, a, n) {
    const { data: t, error: o } = await p.functions.invoke("card-api", {
        body: {
            action: "fund",
            card_id: r,
            amount_minor: a,
            pin: n
        }
    });
    if (o) throw m(o, "Could not fund card");
    if (!(t != null && t.ok)) throw new Error((t == null ? void 0 : t.error) || "Could not fund card");
    return t;
}
async function Y({ name: r, address: a, phone: n }) {
    const { data: t, error: o } = await p.rpc("paxi_create_card_order", {
        p_card_type: "physical",
        p_delivery_name: r,
        p_delivery_address: a,
        p_phone: n
    });
    if (o) throw m(o, "Could not request a physical card");
    if (!(t != null && t.ok)) throw new Error("Could not request a physical card");
    return t;
}
async function K() {
    const { data: r, error: a } = await p.from("paxi_card_orders").select("id,card_type,status,delivery_name,delivery_address,phone,fee_minor,provider,provider_reference,created_at,updated_at").order("created_at", {
        ascending: !1
    });
    if (a) throw m(a, "Could not load card orders");
    return Array.isArray(r) ? r : [];
}
function W({ onClose: r, onComplete: a, busy: n = !1 }) {
    const t = q.useRef(null);
    return e.jsx("div", {
        className: "paxi-sheet-overlay show",
        onClick: (o)=>{
            o.target === o.currentTarget && r();
        },
        children: e.jsxs("div", {
            className: "paxi-sheet",
            children: [
                e.jsx("div", {
                    className: "sheet-handle"
                }),
                e.jsx("h3", {
                    className: "sheet-title",
                    children: "Enter your PIN"
                }),
                e.jsx("p", {
                    className: "sheet-sub",
                    children: "Confirm with your PIN."
                }),
                e.jsx(B, {
                    ref: t,
                    onComplete: a,
                    disabled: n
                }),
                e.jsx("button", {
                    className: "ghost-btn",
                    style: {
                        marginTop: 10
                    },
                    onClick: r,
                    children: "Cancel"
                })
            ]
        })
    });
}
function J() {
    const { toast: r } = F(), [a, n] = l.useState([]), [t, o] = l.useState(!1), [C, P] = l.useState([]), [S, b] = l.useState(!0), [h, c] = l.useState(!1), [N, w] = l.useState(""), [y, _] = l.useState(null), [k, x] = l.useState(null), [g, A] = l.useState(""), [u, j] = l.useState({
        name: "",
        address: "",
        phone: ""
    });
    async function v() {
        b(!0), w("");
        try {
            const [s, d] = await Promise.all([
                L(),
                K()
            ]);
            n(s.cards), o(s.providerConfigured), P(d);
        } catch (s) {
            w(s.message || "Could not load Cards");
        } finally{
            b(!1);
        }
    }
    l.useEffect(()=>{
        v();
    }, []);
    const i = a.find((s)=>[
            "active",
            "blocked"
        ].includes(s.status));
    async function E() {
        c(!0);
        try {
            const s = await O();
            r("Virtual card issued", "success"), n((d)=>[
                    s.card,
                    ...d
                ]);
        } catch (s) {
            r(s.message, "error");
        } finally{
            c(!1);
        }
    }
    async function z(s) {
        c(!0);
        try {
            _(await V(i.id, s)), x(null);
        } catch (d) {
            r(d.message, "error");
        } finally{
            c(!1);
        }
    }
    async function I(s) {
        c(!0);
        try {
            const d = await U(i.id, Math.round(Number(g) * 100), s);
            r(d.status==="completed"?`Card funded ${H(Number(g))}`:"Card funding is awaiting confirmation. Check history before trying again.",d.status==="completed"?"success":"info"), x(null), A(""), v();
        } catch (d) {
            r(d.message, "error");
        } finally{
            c(!1);
        }
    }
    async function T() {
        c(!0);
        try {
            const s = await $(i.id, i.status === "blocked" ? "active" : "blocked");
            n((d)=>d.map((f)=>f.id === i.id ? {
                        ...f,
                        ...s
                    } : f)), r(s.status === "blocked" ? "Card frozen" : "Card unfrozen", "success");
        } catch (s) {
            r(s.message, "error");
        } finally{
            c(!1);
        }
    }
    async function D() {
        if (await confirmAction({title:"Close this card?",message:"This card will no longer work for payments.",confirmLabel:"Close card"})) {
            c(!0);
            try {
                const s = await M(i.id);
                n((d)=>d.map((f)=>f.id === i.id ? {
                            ...f,
                            ...s
                        } : f)), r("Card terminated", "success");
            } catch (s) {
                r(s.message, "error");
            } finally{
                c(!1);
            }
        }
    }
    async function R() {
        if (!u.name || !u.address || !u.phone) return r("Complete the delivery details", "error");
        c(!0);
        try {
            await Y(u), r("Physical card request submitted", "success"), j({
                name: "",
                address: "",
                phone: ""
            }), v();
        } catch (s) {
            r(s.message, "error");
        } finally{
            c(!1);
        }
    }
    return e.jsxs("main", {
        className: "page-wrap",
        children: [
            e.jsx(X, {
                title: "PAXI Cards"
            }),
            e.jsxs("section", {
                className: "card",
                style: {
                    background: "linear-gradient(135deg,#101010,#6d5a1a)",
                    color: "#fff",
                    marginBottom: 16
                },
                children: [
                    e.jsx("span", {
                        style: {
                            color: "#f4e7a4",
                            fontSize: 12,
                            fontWeight: 700
                        },
                        children: "CARD CONTROL"
                    }),
                    e.jsx("h1", {
                        style: {
                            color: "#fff",
                            margin: "8px 0 5px"
                        },
                        children: "Your PAXI card."
                    }),
                    e.jsx("p", {
                        style: {
                            margin: 0,
                            color: "rgba(255,255,255,.78)",
                            fontSize: 13
                        },
                        children: "Card details are protected by your PIN."
                    })
                ]
            }),
            S ? e.jsx("div", {
                className: "card",
                children: "Loading cards…"
            }) : N ? e.jsx("div", {
                className: "card",
                role: "alert",
                style: {
                    color: "#a33"
                },
                children: N
            }) : !t && !i ? e.jsxs("section", {
                className: "card card-feature-unavailable",
                style: {
                    textAlign: "center",
                    padding: 28
                },
                children: [
                    e.jsx("span", {
                        className: "receive-card-icon",
                        children: e.jsx("i", {
                            className: "fas fa-credit-card"
                        })
                    }),
                    e.jsx("span", {
                        className: "eyebrow",
                        children: "PAXI CARD"
                    }),
                    e.jsx("h2", {
                        children: "Cards coming soon"
                    }),
                    e.jsx("p", {
                        style: {
                            color: "#777",
                            lineHeight: 1.55
                        },
                        children: "Card issuance is not active yet."
                    })
                ]
            }) : i ? e.jsxs(e.Fragment, {
                children: [
                    e.jsxs("section", {
                        className: `virtual-card ${i.status === "blocked" ? "frozen" : ""}`,
                        children: [
                            e.jsxs("div", {
                                className: "virtual-card-top",
                                children: [
                                    e.jsx("span", {
                                        className: "virtual-card-brand",
                                        children: "PAXI"
                                    }),
                                    e.jsx("i", {
                                        className: "fas fa-sim-card virtual-card-chip"
                                    })
                                ]
                            }),
                            e.jsxs("div", {
                                className: "virtual-card-number",
                                children: [
                                    "•••• •••• •••• ",
                                    i.last4 || "----"
                                ]
                            }),
                            e.jsxs("div", {
                                className: "virtual-card-bottom",
                                children: [
                                    e.jsxs("div", {
                                        children: [
                                            e.jsx("span", {
                                                children: "Card holder"
                                            }),
                                            i.cardholder_name || "PAXI"
                                        ]
                                    }),
                                    e.jsxs("div", {
                                        children: [
                                            e.jsx("span", {
                                                children: "Expiry"
                                            }),
                                            i.exp_month && i.exp_year ? `${String(i.exp_month).padStart(2, "0")}/${i.exp_year}` : "••/••"
                                        ]
                                    })
                                ]
                            }),
                            i.status === "blocked" && e.jsxs("span", {
                                className: "virtual-card-frozen-badge",
                                children: [
                                    e.jsx("i", {
                                        className: "fas fa-lock"
                                    }),
                                    " Frozen"
                                ]
                            })
                        ]
                    }),
                    e.jsxs("div", {
                        className: "card",
                        style: {
                            display: "grid",
                            gap: 10
                        },
                        children: [
                            e.jsx("button", {
                                className: "main-btn",
                                onClick: ()=>x("details"),
                                disabled: h,
                                children: "Show card details"
                            }),
                            e.jsx("button", {
                                className: "ghost-btn",
                                onClick: ()=>r("Card funding is currently unavailable.","info"),
                                disabled: true,
                                children: "Funding unavailable"
                            }),
                            e.jsx("button", {
                                className: "ghost-btn",
                                onClick: T,
                                disabled: h,
                                children: i.status === "blocked" ? "Unfreeze card" : "Freeze card"
                            }),
                            e.jsx("button", {
                                className: "ghost-btn",
                                onClick: D,
                                disabled: h,
                                children: "Terminate card"
                            }),
                            e.jsxs("label", {
                                className: "input-group",
                                children: [
                                    e.jsx("span", {
                                        children: "Funding amount (NGN)"
                                    }),
                                    e.jsx("input", {
                                        inputMode: "numeric",
                                        value: g,
                                        onChange: (s)=>A(s.target.value.replace(/\D/g, "")),
                                        placeholder: "5000"
                                    })
                                ]
                            })
                        ]
                    })
                ]
            }) : e.jsxs("section", {
                className: "card",
                style: {
                    textAlign: "center",
                    padding: 28
                },
                children: [
                    e.jsx("span", {
                        className: "receive-card-icon",
                        children: e.jsx("i", {
                            className: "fas fa-credit-card"
                        })
                    }),
                    e.jsx("h2", {
                        children: "Issue your virtual PAXI card"
                    }),
                    e.jsx("p", {
                        style: {
                            color: "#777",
                            lineHeight: 1.55
                        },
                        children: "KYC and issuer approval are required."
                    }),
                    e.jsx("button", {
                        className: "main-btn",
                        onClick: E,
                        disabled: h,
                        children: h ? "Requesting…" : "Create virtual card"
                    })
                ]
            }),
            e.jsxs("section", {
                className: "card",
                style: {
                    marginTop: 16
                },
                children: [
                    e.jsx("span", {
                        className: "eyebrow",
                        children: "PHYSICAL CARD"
                    }),
                    e.jsx("h2", {
                        children: "Physical card"
                    }),
                    e.jsx("p", {
                        style: {
                            color: "#777",
                            fontSize: 13
                        },
                        children: "Available when the issuer is active."
                    }),
                    e.jsxs("label", {
                        className: "input-group",
                        children: [
                            e.jsx("span", {
                                children: "Name"
                            }),
                            e.jsx("input", {
                                value: u.name,
                                onChange: (s)=>j({
                                        ...u,
                                        name: s.target.value
                                    })
                            })
                        ]
                    }),
                    e.jsxs("label", {
                        className: "input-group",
                        children: [
                            e.jsx("span", {
                                children: "Delivery address"
                            }),
                            e.jsx("textarea", {
                                rows: "3",
                                value: u.address,
                                onChange: (s)=>j({
                                        ...u,
                                        address: s.target.value
                                    })
                            })
                        ]
                    }),
                    e.jsxs("label", {
                        className: "input-group",
                        children: [
                            e.jsx("span", {
                                children: "Phone"
                            }),
                            e.jsx("input", {
                                inputMode: "tel",
                                value: u.phone,
                                onChange: (s)=>j({
                                        ...u,
                                        phone: s.target.value
                                    })
                            })
                        ]
                    }),
                    e.jsx("button", {
                        className: "ghost-btn",
                        onClick: R,
                        disabled: h || !t,
                        children: "Request physical card"
                    }),
                    C.length > 0 && e.jsx("div", {
                        style: {
                            marginTop: 14
                        },
                        children: C.slice(0, 3).map((s)=>e.jsxs("div", {
                                className: "card-detail-row",
                                children: [
                                    e.jsxs("span", {
                                        children: [
                                            s.card_type,
                                            " card"
                                        ]
                                    }),
                                    e.jsx("strong", {
                                        children: s.status
                                    })
                                ]
                            }, s.id))
                    })
                ]
            }),
            k && e.jsx(W, {
                onClose: ()=>x(null),
                onComplete: k === "details" ? z : I,
                busy: h
            }),
            " ",
            y && e.jsxs("div", {
                className: "card",
                style: {
                    marginTop: 16
                },
                children: [
                    e.jsxs("div", {
                        className: "card-detail-row",
                        children: [
                            e.jsx("span", {
                                children: "Card number"
                            }),
                            e.jsx("strong", {
                                children: y.number || "Unavailable"
                            })
                        ]
                    }),
                    e.jsxs("div", {
                        className: "card-detail-row",
                        children: [
                            e.jsx("span", {
                                children: "CVV"
                            }),
                            e.jsx("strong", {
                                children: y.cvv || "Unavailable"
                            })
                        ]
                    }),
                    e.jsxs("div", {
                        className: "card-detail-row",
                        children: [
                            e.jsx("span", {
                                children: "Expiry"
                            }),
                            e.jsx("strong", {
                                children: y.expiry
                            })
                        ]
                    }),
                    e.jsx("button", {
                        className: "ghost-btn",
                        style: {
                            marginTop: 10
                        },
                        onClick: ()=>_(null),
                        children: "Hide details"
                    })
                ]
            })
        ]
    });
}
export { J as default };
