import { createClient } from "npm:@supabase/supabase-js@2";
export type KillSwitchContext = { operation: string; userId?: string; correlationId?: string; metadata?: Record<string, unknown> };
export async function checkKillSwitch(svc: ReturnType<typeof createClient>, ctx: KillSwitchContext): Promise<Response | null> {
  const raw = (Deno.env.get("PAXI_OUTBOUND_DISABLED") ?? "").trim().toLowerCase();
  if (!raw || raw === "false" || raw === "off") return null;
  const disabled = raw === "true" || raw === "all" ? ["all"] : raw.split(",").map(v => v.trim()).filter(Boolean);
  if (!disabled.includes("all") && !disabled.includes(ctx.operation)) return null;
  const correlationId = ctx.correlationId ?? crypto.randomUUID();
  try {
    await svc.from("paxi_audit_logs").insert({ actor_user_id: ctx.userId ?? null, action: "kill_switch_blocked_" + ctx.operation, entity_type: "kill_switch", metadata: { correlation_id: correlationId, operation: ctx.operation, reason: "PAXI_OUTBOUND_DISABLED", metadata: ctx.metadata ?? {}, blocked_at: new Date().toISOString() } });
  } catch {}
  return new Response(JSON.stringify({ ok:false, error:"OUTBOUND_TEMPORARILY_DISABLED", message:"This money movement is temporarily paused by PAXI operations. No funds have been debited. Please try again shortly.", operation:ctx.operation, correlation_id:correlationId }), { status:503, headers:{ "Content-Type":"application/json", "Cache-Control":"no-store", "Retry-After":"60" } });
}
