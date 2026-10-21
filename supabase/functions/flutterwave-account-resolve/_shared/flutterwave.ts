export const FLUTTERWAVE_AUTH_URL = "https://idp.flutterwave.com/realms/flutterwave/protocol/openid-connect/token";
export const FLUTTERWAVE_DEFAULT_BASE_URL = "https://f4bexperience.flutterwave.com";
export const FLUTTERWAVE_SANDBOX_BASE_URL = "https://developersandbox-api.flutterwave.com";

export function flutterwaveBaseUrl(): string {
  const configured = (Deno.env.get("FLUTTERWAVE_BASE_URL") || "").trim();
  return configured || FLUTTERWAVE_DEFAULT_BASE_URL;
}

export function flutterwaveMode(): "live" | "sandbox" {
  const explicit = (Deno.env.get("FLUTTERWAVE_MODE") || "").trim().toLowerCase();
  if (explicit === "sandbox" || explicit === "test") return "sandbox";
  return flutterwaveBaseUrl().includes("developersandbox") ? "sandbox" : "live";
}

export function configured(): boolean {
  return Boolean((Deno.env.get("FLUTTERWAVE_CLIENT_ID") || "").trim() && (Deno.env.get("FLUTTERWAVE_CLIENT_SECRET") || "").trim());
}

export async function getAccessToken(): Promise<string> {
  const clientId = (Deno.env.get("FLUTTERWAVE_CLIENT_ID") || "").trim();
  const clientSecret = (Deno.env.get("FLUTTERWAVE_CLIENT_SECRET") || "").trim();
  if (!clientId || !clientSecret) throw new Error("Flutterwave server credentials are not configured");
  const response = await fetch(FLUTTERWAVE_AUTH_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, grant_type: "client_credentials" }).toString(),
  });
  const text = await response.text();
  let body: Record<string, any> = {};
  try { body = text ? JSON.parse(text) : {}; } catch {}
  if (!response.ok || typeof body.access_token !== "string") {
    throw new Error(`Flutterwave authentication failed (${response.status})`);
  }
  return body.access_token;
}

export function traceId(prefix = "paxi"): string {
  return `${prefix}-${crypto.randomUUID().replace(/-/g, "")}`.slice(0, 120);
}

export function providerHeaders(token: string, idempotencyKey?: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    Accept: "application/json",
    "X-Trace-Id": traceId(),
    ...(idempotencyKey ? { "X-Idempotency-Key": idempotencyKey } : {}),
  };
}

export async function requestJson(path: string, token: string, options: RequestInit = {}, idempotencyKey?: string): Promise<{ response: Response; body: Record<string, any> }> {
  const response = await fetch(`${flutterwaveBaseUrl()}${path}`, {
    ...options,
    headers: { ...providerHeaders(token, idempotencyKey), ...(options.headers || {}) },
  });
  const text = await response.text();
  let body: Record<string, any> = {};
  try { body = text ? JSON.parse(text) : {}; } catch {}
  return { response, body };
}

export function safeProviderMessage(body: Record<string, any>, fallback = "Flutterwave request failed"): string {
  const value = body?.error?.message || body?.message || body?.status?.message;
  return String(value || fallback).slice(0, 180);
}

export function normalizeTransferStatus(value: unknown): "success" | "failed" | "processing" | "reversed" | "unknown" {
  const status = String(value || "").toLowerCase();
  if (["successful", "success", "completed"].includes(status)) return "success";
  if (["failed", "cancelled", "canceled"].includes(status)) return "failed";
  if (["reversed", "reversal"].includes(status)) return "reversed";
  if (["new", "pending", "processing", "queued", "initiated"].includes(status)) return "processing";
  return "unknown";
}

export function amountValue(data: any): number {
  const raw = data?.amount?.value ?? data?.amount ?? data?.amount_minor;
  return Number(raw);
}

export function majorAmountToMinor(value: unknown): number | null {
  const numeric = typeof value === "number" ? value : Number(String(value ?? "").trim());
  if (!Number.isFinite(numeric) || numeric <= 0) return null;
  const minor = Math.round((numeric + Number.EPSILON) * 100);
  if (!Number.isSafeInteger(minor) || Math.abs(numeric * 100 - minor) > 0.000001) return null;
  return minor;
}
