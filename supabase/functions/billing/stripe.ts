// Accès à l'API Stripe par HTTPS (sans SDK) et vérification de la signature des webhooks.
// Aucune dépendance : tout est testable hors ligne contre un faux serveur Stripe local.

export class StripeError extends Error {
  constructor(public status: number, message: string, public code = "") { super(message); this.name = "StripeError"; }
}

// Encodage « form » de Stripe : objets et tableaux imbriqués → a[b][0][c]=v
export function formEncode(params: Record<string, unknown>, prefix = ""): string[] {
  const out: string[] = [];
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (Array.isArray(v)) v.forEach((item, i) => {
      if (item !== null && typeof item === "object") out.push(...formEncode(item as Record<string, unknown>, `${key}[${i}]`));
      else out.push(`${encodeURIComponent(`${key}[${i}]`)}=${encodeURIComponent(String(item))}`);
    });
    else if (typeof v === "object") out.push(...formEncode(v as Record<string, unknown>, key));
    else out.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`);
  }
  return out;
}

export type StripeCall = (method: "GET" | "POST" | "DELETE", path: string, params?: Record<string, unknown>, idempotencyKey?: string) => Promise<Record<string, any>>;

export function makeStripe(secretKey: string, base = "https://api.stripe.com", fetcher: typeof fetch = fetch): StripeCall {
  return async (method, path, params = {}, idempotencyKey) => {
    const body = formEncode(params).join("&");
    const url = `${base.replace(/\/+$/, "")}/v1/${path.replace(/^\/+/, "")}${method === "GET" && body ? `?${body}` : ""}`;
    const headers: Record<string, string> = { Authorization: `Bearer ${secretKey}` };
    if (method !== "GET") headers["Content-Type"] = "application/x-www-form-urlencoded";
    if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
    let res: Response;
    try { res = await fetcher(url, { method, headers, body: method === "GET" ? undefined : body }); }
    catch (e) { throw new StripeError(502, `Stripe injoignable : ${(e as Error).message}`); }
    let data: Record<string, any> = {};
    try { data = await res.json(); } catch { data = {}; }
    if (!res.ok) throw new StripeError(res.status, data?.error?.message || `Stripe ${res.status}`, data?.error?.code || data?.error?.type || "");
    return data;
  };
}

const enc = new TextEncoder();
const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
export async function hmacHex(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, enc.encode(payload)));
}
// comparaison en temps constant (pas d'arrêt au premier caractère différent)
function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

// En-tête Stripe-Signature : « t=<horodatage>,v1=<hmac>[,v1=…] ». Signé : `${t}.${corps brut}` avec le secret du webhook.
// Refuse une signature absente, fausse, ou plus vieille que `tolerance` secondes (rejeu).
export async function verifySignature(payload: string, header: string | null, secret: string, tolerance = 300, now = Date.now()): Promise<Record<string, any>> {
  if (!secret) throw new StripeError(500, "secret du webhook absent");
  if (!header) throw new StripeError(400, "signature absente");
  const parts = header.split(",").map((p) => p.trim().split("="));
  const t = Number(parts.find(([k]) => k === "t")?.[1]);
  const sigs = parts.filter(([k]) => k === "v1").map(([, v]) => v || "");
  if (!Number.isFinite(t) || !sigs.length) throw new StripeError(400, "signature illisible");
  if (Math.abs(now / 1000 - t) > tolerance) throw new StripeError(400, "signature expirée");
  const expected = await hmacHex(secret, `${t}.${payload}`);
  if (!sigs.some((s) => same(s, expected))) throw new StripeError(400, "signature invalide");
  try { return JSON.parse(payload); } catch { throw new StripeError(400, "événement illisible"); }
}

// Pour les tests : en-tête signé comme le fait Stripe
export async function signPayload(payload: string, secret: string, t = Math.floor(Date.now() / 1000)): Promise<string> {
  return `t=${t},v1=${await hmacHex(secret, `${t}.${payload}`)}`;
}
