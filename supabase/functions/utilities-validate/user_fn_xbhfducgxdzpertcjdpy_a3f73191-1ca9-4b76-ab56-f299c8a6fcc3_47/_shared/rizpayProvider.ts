import "jsr:@supabase/functions-js/edge-runtime.d.ts";

export type RizPayStatus = "pending" | "successful" | "failed" | "reversed" | "unknown";
export type UtilityCategory = "airtime" | "data" | "electricity" | "cable";

const PROD_BASE = "https://my.rizpay.app/api/partners/v1";
const TEST_BASE = "https://my.rizpay.app/api/partners/sandbox/v1";
const NETWORKS = ["MTN", "AIRTEL", "GLO", "9MOBILE"];
const DISTRIBUTORS = ["IKEDC", "EKEDC", "AEDC", "KEDC", "JEDC", "IBEDC", "KAEDC", "EEDC", "PhED", "BEDC", "ABA", "YEDC"];
const CABLE_PROVIDERS = ["DSTV", "GOTV", "STARTIMES"];
const PAGE_SIZE = 100;

function env(name: string, fallback = "") { return (Deno.env.get(name) ?? fallback).trim(); }

export function rizpayConfigured() {
  return Boolean(env("RIZPAY_API_KEY") && env("RIZPAY_PROVIDER_ENABLED", "true").toLowerCase() === "true");
}

export function rizpayMode() {
  const base = env("RIZPAY_BASE_URL", PROD_BASE);
  return base.includes("/sandbox/") ? "sandbox" : "live";
}

export function rizpayBaseUrl() {
  const configured = env("RIZPAY_BASE_URL");
  return (configured || (rizpayMode() === "sandbox" ? TEST_BASE : PROD_BASE)).replace(/\/$/, "");
}

export function nigerianPhone(value: unknown) {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (/^0(70|80|81|90|91)\d{8}$/.test(digits)) return digits;
  if (/^234(70|80|81|90|91)\d{8}$/.test(digits)) return `0${digits.slice(3)}`;
  return null;
}

/** RizPay documents a 10-digit unix timestamp followed by 6 alphanumeric chars. */
export function reference16() {
  const ts = Math.floor(Date.now() / 1000).toString();
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return ts + Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

export class RizPayProviderError extends Error {
  status: number | null;
  ambiguous: boolean;
  constructor(message: string, options: { status?: number | null; ambiguous?: boolean } = {}) {
    super(message);
    this.name = "RizPayProviderError";
    this.status = options.status ?? null;
    this.ambiguous = options.ambiguous ?? true;
  }
}

function headers() {
  return {
    Authorization: `Bearer ${env("RIZPAY_API_KEY")}`,
    "Content-Type": "application/json",
    Accept: "application/json",
  };
}

function buildUrl(path: string, params: Record<string, string | number | undefined | null> = {}) {
  const url = new URL(`${rizpayBaseUrl()}${path}`);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && String(value) !== "") url.searchParams.set(key, String(value));
  }
  return url.toString();
}

async function request(path: string, options: RequestInit = {}, params: Record<string, string | number | undefined | null> = {}) {
  if (!rizpayConfigured()) throw new RizPayProviderError("RizPay provider is not configured", { ambiguous: false });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  let response: Response;
  try {
    response = await fetch(buildUrl(path, params), {
      ...options,
      signal: options.signal || controller.signal,
      headers: { ...headers(), ...(options.headers || {}) },
    });
  } catch (error) {
    const message = error instanceof DOMException && error.name === "AbortError"
      ? "RizPay request timed out"
      : error instanceof Error ? error.message.slice(0, 180) : "RizPay request could not be reached";
    throw new RizPayProviderError(message, { ambiguous: true });
  } finally {
    clearTimeout(timeout);
  }
  const text = await response.text();
  let body: Record<string, any> = {};
  try { body = text ? JSON.parse(text) : {}; } catch {
    throw new RizPayProviderError("RizPay returned an invalid response", { status: response.status, ambiguous: response.ok || response.status >= 500 });
  }
  if (!response.ok) {
    const code = String(body?.error?.code || body?.errors?.[0]?.code || "").trim();
    const msg = String(body?.errors?.[0]?.detail || body?.error?.message || body?.status?.message || `RizPay request failed (${response.status})`);
    const ambiguous = response.status >= 500 || ["DUPLICATE_REFERENCE", "PROVIDER_ERROR", "PURCHASE_FAILED"].includes(code);
    throw new RizPayProviderError(msg.slice(0, 180), { status: response.status, ambiguous });
  }
  return body;
}

function dataArray(body: Record<string, any>) { return Array.isArray(body?.data) ? body.data : []; }
function totalPages(body: Record<string, any>) {
  const total = Number(body?.pagination?.total_pages);
  return Number.isSafeInteger(total) && total > 0 ? total : 1;
}

export type RizProduct = { id: string; type: string; attributes: Record<string, any> };

export async function listProducts(category: UtilityCategory, selector = "", page = 1, perPage = PAGE_SIZE, bundleType = ""): Promise<{ items: RizProduct[]; totalPages: number }> {
  const endpoint = category === "airtime" ? "/products/airtimes" : category === "data" ? "/products/dataplans" : category === "electricity" ? "/products/electricity" : "/products/cabletv";
  const params: Record<string, string | number | undefined | null> = { page, per_page: Math.min(Math.max(perPage, 1), PAGE_SIZE) };
  if (category === "airtime" || category === "data") params.network = selector;
  if (category === "data" && bundleType) params.bundle_type = bundleType;
  if (category === "electricity") params.distributor = selector;
  if (category === "cable") params.provider = selector;
  const body = await request(endpoint, {}, params);
  return { items: dataArray(body).filter((p: any) => p && typeof p.id === "string"), totalPages: totalPages(body) };
}

export async function listCatalogueBySelector(category: UtilityCategory, selector: string) {
  const all: RizProduct[] = [];
  let page = 1;
  let pages = 1;
  do {
    const result = await listProducts(category, selector, page, PAGE_SIZE);
    all.push(...result.items);
    pages = result.totalPages;
    page += 1;
  } while (page <= pages);
  return all;
}

export async function listAllCatalogueDetailed(category: UtilityCategory) {
  const selectors = category === "airtime" || category === "data" ? NETWORKS : category === "electricity" ? DISTRIBUTORS : CABLE_PROVIDERS;
  const results = await Promise.all(selectors.map(async (selector) => {
    try {
      const first = await listProducts(category, selector, 1, PAGE_SIZE);
      const pages = Math.min(Math.max(first.totalPages, 1), 20);
      const all = [...first.items];
      if (pages > 1) {
        const rest = await Promise.all(
          Array.from({ length: pages - 1 }, (_, index) => listProducts(category, selector, index + 2, PAGE_SIZE)),
        );
        for (const page of rest) all.push(...page.items);
      }
      return { selector, items: all, failed: false };
    } catch {
      return { selector, items: [] as RizProduct[], failed: true };
    }
  }));
  const items = results.flatMap((result) => result.items);
  const failedSelectors = results.filter((result) => result.failed).map((result) => result.selector);
  const unique = new Map<string, RizProduct>();
  for (const product of items) unique.set(product.id, product);
  return { items: [...unique.values()], complete: failedSelectors.length === 0, failedSelectors };
}

export async function listAllCatalogue(category: UtilityCategory): Promise<RizProduct[]> {
  return (await listAllCatalogueDetailed(category)).items;
}

export async function getLiveProduct(category: UtilityCategory, productId: string, selector: string): Promise<RizProduct | null> {
  if (!productId || !selector) return null;
  const items = await listCatalogueBySelector(category, selector);
  return items.find((product) => product.id === productId) ?? null;
}

function status(value: unknown): RizPayStatus {
  const v = String(value || "").toLowerCase();
  if (["successful", "success", "completed", "delivered"].includes(v)) return "successful";
  if (["failed", "cancelled", "canceled"].includes(v)) return "failed";
  if (["reversed", "refunded"].includes(v)) return "reversed";
  if (["pending", "processing", "queued", "initiated", "ongoing"].includes(v)) return "pending";
  return "unknown";
}

function attrs(body: any) { return body?.data?.attributes ?? {}; }
function moneyMinor(value: unknown) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

export async function verifyCustomer(category: Exclude<UtilityCategory, "airtime" | "data">, productId: string, input: Record<string, unknown>) {
  if (!productId) throw new Error("A live provider product is required");
  const body = category === "electricity"
    ? { product_id: productId, meter_number: String(input.meter_number || ""), meter_type: String(input.meter_type || "prepaid") }
    : { product_id: productId, smart_number: String(input.smart_number || "") };
  const response = await request("/purchases/verify", { method: "POST", body: JSON.stringify(body) });
  const price = response?.data?.price ?? null;
  return {
    verified: response?.data?.verified === true,
    customer: response?.data?.customer ?? null,
    price,
    productId: response?.data?.product_id ?? productId,
    raw: response?.data ?? {},
  };
}

function requireMoneyMinor(value: unknown, label: string) {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n <= 0) throw new Error(`${label} is invalid`);
  return n;
}

export async function purchase(category: UtilityCategory, productId: string, input: Record<string, unknown>) {
  if (!productId) throw new Error("A live provider product is required");
  const externalReference = String(input.external_reference || "");
  if (!/^\d{10}[A-Za-z0-9]{6}$/.test(externalReference)) throw new Error("Invalid RizPay external reference");
  const body: Record<string, unknown> = { product_id: productId, external_reference: externalReference };

  const phone = nigerianPhone(input.phone_number);
  if (phone) body.phone_number = phone;

  if (category === "airtime") {
    body.phone_number = phone || (() => { throw new Error("Invalid Nigerian phone number"); })();
    body.amount = (requireMoneyMinor(input.amount_minor, "Amount") / 100).toFixed(2);
  } else if (category === "data") {
    body.phone_number = phone || (() => { throw new Error("Invalid Nigerian phone number"); })();
    const network = String(input.network || "").trim().toUpperCase();
    if (!["MTN", "AIRTEL", "GLO", "9MOBILE"].includes(network)) throw new Error("Invalid data network");
    body.network = network;
  } else if (category === "electricity") {
    const meter = String(input.meter_number || "").replace(/\D/g, "");
    if (!/^\d{8,13}$/.test(meter)) throw new Error("Invalid meter number");
    const meterType = String(input.meter_type || "prepaid").toLowerCase();
    if (!["prepaid", "postpaid"].includes(meterType)) throw new Error("Invalid meter type");
    body.meter_number = meter;
    body.meter_type = meterType;
    body.amount = (requireMoneyMinor(input.amount_minor, "Amount") / 100).toFixed(2);
  } else if (category === "cable") {
    const smart = String(input.smart_number || "").replace(/\D/g, "");
    if (!/^\d{6,14}$/.test(smart)) throw new Error("Invalid smart-card number");
    const service = String(input.service || "").trim().toUpperCase();
    if (!["DSTV", "GOTV", "STARTIMES"].includes(service)) throw new Error("Invalid cable service");
    body.smart_number = smart;
    body.amount = (requireMoneyMinor(input.amount_minor, "Amount") / 100).toFixed(2);
    body.service = service;
  }
  return normalizePurchase(await request("/purchases", { method: "POST", body: JSON.stringify(body) }));
}

export async function getPurchase(providerTransactionId: string) {
  if (!providerTransactionId) throw new Error("Provider transaction id is required");
  return normalizePurchase(await request(`/purchases/${encodeURIComponent(providerTransactionId)}`));
}

export async function requeryPurchase(providerTransactionId: string) {
  if (!providerTransactionId) throw new Error("Provider transaction id is required");
  const body = await request(`/purchases/${encodeURIComponent(providerTransactionId)}/query`, { method: "POST" });
  const value = String(body?.data?.status || body?.data?.attributes?.status || "").toLowerCase();
  return { provider: "rizpay", providerTransactionId, status: status(value) };
}

function normalizePurchase(body: any) {
  const a = attrs(body);
  const providerReference = String(a.external_reference || "").trim();
  const providerId = String(body?.data?.id || "").trim();
  const providerStatus = status(a.status);
  return {
    success: providerStatus === "successful",
    provider: "rizpay",
    providerReference,
    providerTransactionId: providerId,
    status: providerStatus,
    amountMinor: moneyMinor(a?.price?.product_amount ?? a.amount),
    providerFeeMinor: moneyMinor(a?.price?.fee_amount) ?? 0,
    totalDebitMinor: moneyMinor(a?.price?.total_debit),
    currency: String(a.currency || a?.price?.currency || "NGN").toUpperCase(),
    customer: a.customer ?? null,
    metadata: {
      provider_status: a.status ?? null, description: a.description ?? null, reference: a.reference ?? null,
      external_reference: a.external_reference ?? null, provider_transaction_id: providerId || null,
      price: a.price ?? null, token: a.token ?? null, units: a.units ?? null,
      phone_number: a.phone_number ?? null, meter_number: a.meter_number ?? null, smart_number: a.smart_number ?? null,
      customer: a.customer ?? null,
      token_units: a.token_units ?? a.token_unit ?? a.units ?? a.kwh ?? a.units_issued ?? a.energy_units ?? a.result?.token_units ?? a.result?.units ?? null,
      token_tax: a.token_tax ?? a.tokenTax ?? a.price?.token_tax ?? a.tax?.token_tax ?? a.tax ?? a.price?.tax_amount ?? null,
      customer_name: a.customer?.customer_name ?? a.customer?.name ?? null,
      address: a.customer?.address ?? null,
      account_type: a.customer?.account_type ?? a.customer?.accountType ?? null,
      meter_type: a.customer?.meter_type ?? a.meter_type ?? null,
      distributor: a.distributor ?? a.customer?.distributor ?? null,
      network: a.network ?? a.customer?.network ?? null,
      plan: a.plan ?? a.plan_name ?? a.data_plan ?? null,
      bundle_size: a.bundle_size ?? a.data_size ?? a.bundle ?? null,
      duration: a.duration ?? a.validity ?? a.validity_period ?? a.validity_days ?? null,
      bundle_type: a.bundle_type ?? null,
      package_name: a.package_name ?? a.package ?? a.bouquet ?? null,
      package_amount: a.package_amount ?? a.price?.product_amount ?? null,
      current_bouquet: a.current_bouquet ?? a.customer?.current_bouquet ?? null,
      due_date: a.due_date ?? a.customer?.due_date ?? null,
      vat: a.vat ?? a.vat_amount ?? a.price?.vat_amount ?? null,
      fixed_charge: a.fixed_charge ?? a.price?.fixed_charge ?? null,
      service_charge: a.service_charge ?? a.price?.service_charge ?? null,
      debt_deduction: a.debt_deduction ?? a.debt_collected ?? null,
      penalty: a.penalty ?? null,
      auxiliary_charges: a.auxiliary_charges ?? null,
      other_charges: a.other_charges ?? null,
      tariff_band: a.tariff_band ?? a.tariff_class ?? null,
      tariff_rate: a.tariff_rate ?? a.tariff ?? a.rate ?? null,
      amount_vended: a.amount_vended ?? a.vend_amount ?? null,
      updated_at: a.updated_at ?? null, raw_product_type: a.product_type ?? null,
    },
  };
}

export async function getBalance() {
  const body = await request("/account/balance");
  return { balanceMinor: moneyMinor(body?.data?.balance) ?? 0, currency: String(body?.data?.currency || "NGN").toUpperCase() };
}

export function webhookSignature(timestamp: string, rawBody: string, secret: string) {
  return crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"])
    .then((key) => crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${timestamp}.${rawBody}`)))
    .then((sig) => Array.from(new Uint8Array(sig)).map((x) => x.toString(16).padStart(2, "0")).join(""));
}

export function constantTimeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return result === 0;
}

export const RIZPAY_BASE_URLS = { production: PROD_BASE, sandbox: TEST_BASE };
