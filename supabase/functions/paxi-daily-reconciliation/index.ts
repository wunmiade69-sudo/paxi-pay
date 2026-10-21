
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const FLW_AUTH_URL = "https://idp.flutterwave.com/realms/flutterwave/protocol/openid-connect/token";
const FLW_BASE = (Deno.env.get("FLUTTERWAVE_BASE_URL") || "https://f4bexperience.flutterwave.com").replace(/\/$/, "");

function json(body: Record<string, unknown>, status=200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {"content-type":"application/json","cache-control":"no-store"}
  });
}
function s(v: unknown) { return typeof v==="string" ? v.trim() : String(v ?? "").trim(); }
function majorToMinor(v: unknown): number|null {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) return null;
  const minor = Math.round((n + Number.EPSILON) * 100);
  return Number.isSafeInteger(minor) ? minor : null;
}
async function token() {
  const id=s(Deno.env.get("FLUTTERWAVE_CLIENT_ID"));
  const secret=s(Deno.env.get("FLUTTERWAVE_CLIENT_SECRET"));
  if(!id || !secret) throw new Error("Flutterwave server credentials are not configured");
  const res=await fetch(FLW_AUTH_URL,{
    method:"POST",
    headers:{"content-type":"application/x-www-form-urlencoded","accept":"application/json"},
    body:new URLSearchParams({client_id:id,client_secret:secret,grant_type:"client_credentials"}).toString()
  });
  const body=await res.json().catch(()=>({}));
  if(!res.ok || typeof body?.access_token!=="string") throw new Error(`Flutterwave authentication failed (${res.status})`);
  return body.access_token as string;
}
async function flwBalance(accessToken:string) {
  const res=await fetch(`${FLW_BASE}/wallets/balances?currency=NGN`,{
    headers:{authorization:`Bearer ${accessToken}`,accept:"application/json","content-type":"application/json","X-Trace-Id":crypto.randomUUID()}
  });
  const body=await res.json().catch(()=>({}));
  if(!res.ok || body?.status!=="success") {
    throw new Error(`Flutterwave balance request failed (${res.status})`);
  }
  const rows=Array.isArray(body?.data) ? body.data : (body?.data?.balances ?? []);
  const row=rows.find((x:any)=>String(x?.currency||"").toUpperCase()==="NGN") ?? body?.data;
  const raw=row?.available_balance ?? row?.availableBalance ?? row?.balance?.available ?? null;
  const minor=majorToMinor(raw);
  if(minor===null) throw new Error("Flutterwave NGN balance was not returned in a supported format");
  return {available_balance_minor:minor, raw_type:typeof raw};
}

async function safeEqual(a:string,b:string) {
  const da=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(a)));
  const db=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(b)));
  let diff=0; for(let i=0;i<da.length;i++) diff|=da[i]^db[i]; return diff===0;
}

Deno.serve(async (req)=>{
  if(req.method!=="POST") return json({error:"Method not allowed"},405);
  const secretHeader=s(req.headers.get("x-paxi-cron-secret"));
  const url=s(Deno.env.get("SUPABASE_URL"));
  const serviceKey=s(Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));
  if(!url || !serviceKey || !secretHeader) return json({error:"Authentication required"},401);

  const svc=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:expected,error:secretError}=await svc.rpc("paxi_get_cron_secret");
  if(secretError || typeof expected!=="string" || !expected || !(await safeEqual(secretHeader,expected))) {
    return json({error:"Authentication required"},401);
  }

  try {
    const walletQ=await svc.from("paxi_wallets")
      .select("id,user_id,available_balance_minor,held_balance_minor,currency,status")
      .eq("currency","NGN").neq("status","closed");
    if(walletQ.error) throw new Error("Wallet reconciliation query failed");

    const savingsQ=await svc.from("paxi_savings_goals")
      .select("user_id,balance_minor,status,ledger_account_id")
      .neq("status","closed");
    if(savingsQ.error) throw new Error("Savings reconciliation query failed");

    const walletAvailable=(walletQ.data??[]).reduce((n,r)=>n+Number(r.available_balance_minor||0),0);
    const walletHeld=(walletQ.data??[]).reduce((n,r)=>n+Number(r.held_balance_minor||0),0);
    const walletLiability=walletAvailable+walletHeld;
    const savingsBalance=(savingsQ.data??[]).reduce((n,r)=>n+Number(r.balance_minor||0),0);

    let ledgerWallet:number|null=0, ledgerSavings:number|null=0;

    const activeWalletIds=(walletQ.data??[]).map((x:any)=>x.id).filter(Boolean);
    const activeGoalRows=(savingsQ.data??[]).filter((x:any)=>x.ledger_account_id);
    const activeGoalLedgerIds=activeGoalRows.map((x:any)=>x.ledger_account_id).filter(Boolean);

    const {data:walletAccounts,error:waErr}=await svc.from("paxi_ledger_accounts")
      .select("id,wallet_id,account_type")
      .eq("account_type","wallet")
      .in("wallet_id",activeWalletIds.length?activeWalletIds:["00000000-0000-0000-0000-000000000000"]);
    if(waErr) throw new Error("Wallet ledger reconciliation query failed");

    const walletAccountIds=(walletAccounts??[]).map((x:any)=>x.id);
    const ledgerAccountIds=[...walletAccountIds,...activeGoalLedgerIds];
    if(ledgerAccountIds.length){
      const {data:entries,error:leErr}=await svc.from("paxi_ledger_entries")
        .select("ledger_account_id,amount_minor")
        .in("ledger_account_id",ledgerAccountIds);
      if(leErr) throw new Error("Ledger entry reconciliation query failed");
      const savingsSet=new Set(activeGoalLedgerIds);
      const walletSet=new Set(walletAccountIds);
      for(const e of (entries??[])){
        const amt=Number(e.amount_minor||0);
        if(walletSet.has(e.ledger_account_id)) ledgerWallet=(ledgerWallet??0)+amt;
        if(savingsSet.has(e.ledger_account_id)) ledgerSavings=(ledgerSavings??0)+amt;
      }
    }

    const walletDiff=walletLiability-(ledgerWallet??0);
    const savingsDiff=savingsBalance-(ledgerSavings??0);
    const customerLiability=walletLiability+savingsBalance;
    const customerLedger=(ledgerWallet??0)+(ledgerSavings??0);
    const customerDiff=customerLiability-customerLedger;
    const provider=await flwBalance(await token());
    const providerDelta=provider.available_balance_minor-customerLiability;

    const result={
      as_of_utc:new Date().toISOString(),
      wallet:{
        available_minor:walletAvailable, held_minor:walletHeld, liability_minor:walletLiability,
        ledger_sum_minor:ledgerWallet??0, difference_minor:walletDiff,
        status:walletDiff===0?"MATCH":"FLAG", wallet_count:(walletQ.data??[]).length
      },
      savings:{
        balance_minor:savingsBalance, ledger_sum_minor:ledgerSavings??0, difference_minor:savingsDiff,
        status:savingsDiff===0?"MATCH":"FLAG", goal_count:(savingsQ.data??[]).length
      },
      customer:{
        liability_minor:customerLiability, ledger_sum_minor:customerLedger, difference_minor:customerDiff,
        status:customerDiff===0?"MATCH":"FLAG"
      },
      flutterwave_ngn_balance:{
        available_minor:provider.available_balance_minor,
        delta_minor:providerDelta,
        status:providerDelta===0?"MATCH":"FLAG"
      },
      overall_status:(walletDiff===0 && savingsDiff===0 && customerDiff===0 && providerDelta===0)?"MATCH":"FLAG"
    };
    return json(result,200);
  } catch(error) {
    return json({error:error instanceof Error?error.message.slice(0,180):"Reconciliation failed"},502);
  }
});
