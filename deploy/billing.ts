// Fonction Supabase « billing » en un seul fichier, générée par tools/bundle-functions.js depuis supabase/functions/billing/.
// À coller tel quel dans le tableau de bord Supabase. Ne pas modifier ici : modifier les sources puis régénérer.
import { createClient } from "npm:@supabase/supabase-js@2.119.0";

// ===== stripe.ts =====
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

// ===== billing.ts =====
// Abonnements Arbor (Learning Plus) avec Stripe : logique pure, tout accès extérieur passe par `deps` (testable sans réseau).
//
// Règles :
// - Le navigateur ne choisit jamais un prix Stripe : il demande « plus » au mois ou à l'année, le serveur traduit
//   avec ses propres identifiants de prix (secrets). Un prix inconnu n'ouvre jamais de droit.
// - Le droit premium (table entitlements, source « paiement ») n'est écrit que par le serveur, à partir de l'état
//   relu chez Stripe : chaque événement déclenche une relecture de l'abonnement, l'ordre d'arrivée est sans effet.
// - Webhooks : signature vérifiée sur le corps brut, rejeu refusé (5 min), chaque événement traité une seule fois.
// - Aucune donnée bancaire dans Arbor ; carte, factures et coordonnées se gèrent dans le portail client Stripe.
// - Mode LIVE refusé tant que STRIPE_ALLOW_LIVE ne vaut pas « oui ».



export type Interval = "month" | "year";
export type SubStatus = "incomplete" | "incomplete_expired" | "trialing" | "active" | "past_due" | "canceled" | "unpaid" | "paused";
export interface SubRow {
  stripe_subscription_id: string;
  user_id: string;
  stripe_customer_id: string;
  stripe_price_id: string | null;
  plan: "plus" | null;
  billing_interval: Interval | null;
  status: SubStatus;
  cancel_at_period_end: boolean;
  started_at: string | null;
  current_period_start: string | null;
  current_period_end: string | null;
  trial_end: string | null;
  canceled_at: string | null;
  ended_at: string | null;
  livemode: boolean;
}
export interface Entitlement { plan: "plus"; source: "manuel" | "essai" | "paiement"; valid_until: string | null; stripe_subscription_id?: string | null }
export type EventStatus = "recu" | "traite" | "ignore" | "erreur";

export interface BillingDb {
  customerOf(userId: string): Promise<string | null>;
  saveCustomer(userId: string, customerId: string): Promise<void>; // n'écrase jamais un client existant
  userOfCustomer(customerId: string): Promise<string | null>;
  upsertSubscription(row: SubRow): Promise<void>;
  subscriptionsOf(userId: string): Promise<SubRow[]>;
  entitlementOf(userId: string): Promise<Entitlement | null>;
  setPaidEntitlement(userId: string, validUntil: string, subscriptionId: string): Promise<void>;
  clearPaidEntitlement(userId: string): Promise<void>; // supprime seulement une ligne source = 'paiement'
  claimEvent(e: { id: string; type: string; objectId: string | null; livemode: boolean }): Promise<EventStatus | null>; // null : nouvel événement
  finishEvent(id: string, status: EventStatus, userId?: string | null, error?: string | null): Promise<void>;
}

export interface BillingDeps {
  stripe: StripeCall | null; // null : STRIPE_SECRET_KEY absente
  secretKey: string;
  webhookSecret: string;
  allowLive: boolean;
  prices: Record<Interval, string>; // identifiants de prix Learning Plus (STRIPE_PRICE_PLUS_MONTHLY / _YEARLY)
  plusConfigured: boolean; // les quotas de l'offre plus sont-ils réellement plus élevés ? Sinon on ne vend rien.
  trialDays: number; // 0 : pas d'essai
  siteUrl: string;
  origins: string[];
  getUser(jwt: string): Promise<{ id: string; email?: string | null } | null>;
  db: BillingDb;
  log?(level: "info" | "warn" | "error", msg: string, extra?: Record<string, unknown>): void;
  now?: () => Date;
}

const ACTIVE: SubStatus[] = ["trialing", "active", "past_due"];
const OPEN: SubStatus[] = ["incomplete", "trialing", "active", "past_due", "unpaid", "paused"]; // un nouvel achat ferait doublon
const GRACE_PAST_DUE_DAYS = 7; // paiement de renouvellement refusé : accès gardé 7 jours pendant que Stripe relance
const MARGIN_HOURS = 48; // marge après la fin de période, le temps que le renouvellement arrive par webhook
const iso = (s: number | null | undefined) => (typeof s === "number" && s > 0 ? new Date(s * 1000).toISOString() : null);
const addMs = (isoDate: string, ms: number) => new Date(new Date(isoDate).getTime() + ms).toISOString();
const DAY = 86_400_000;

export function keyMode(key: string): "test" | "live" | "none" {
  return /^(sk|rk)_live_/.test(key) ? "live" : /^(sk|rk)_test_/.test(key) ? "test" : "none";
}

// Prix → offre : seule une correspondance exacte avec un prix configuré ouvre un droit
export function planOfPrice(deps: Pick<BillingDeps, "prices">, priceId: string | null | undefined): { plan: "plus"; interval: Interval } | null {
  if (!priceId) return null;
  if (deps.prices.month && priceId === deps.prices.month) return { plan: "plus", interval: "month" };
  if (deps.prices.year && priceId === deps.prices.year) return { plan: "plus", interval: "year" };
  return null;
}

// Abonnement Stripe (objet API) → ligne Arbor. Gère l'ancien et le nouveau format (périodes au niveau des items depuis 2025).
export function rowOf(sub: Record<string, any>, userId: string, deps: Pick<BillingDeps, "prices">): SubRow {
  const item = sub.items?.data?.[0] || {};
  const priceId: string | null = item.price?.id || sub.plan?.id || null;
  const p = planOfPrice(deps, priceId);
  return {
    stripe_subscription_id: sub.id,
    user_id: userId,
    stripe_customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer?.id,
    stripe_price_id: priceId,
    plan: p ? p.plan : null,
    billing_interval: p ? p.interval : (item.price?.recurring?.interval === "year" ? "year" : item.price?.recurring?.interval === "month" ? "month" : null),
    status: sub.status,
    cancel_at_period_end: !!sub.cancel_at_period_end,
    started_at: iso(sub.start_date),
    current_period_start: iso(sub.current_period_start ?? item.current_period_start),
    current_period_end: iso(sub.current_period_end ?? item.current_period_end),
    trial_end: iso(sub.trial_end),
    canceled_at: iso(sub.canceled_at),
    ended_at: iso(sub.ended_at),
    livemode: !!sub.livemode,
  };
}

// Jusqu'à quand un abonnement ouvre le droit premium (null : aucun droit)
export function accessUntil(row: SubRow, now: Date): string | null {
  if (row.plan !== "plus") return null;
  let until: string | null = null;
  if (row.status === "active") until = row.current_period_end && addMs(row.current_period_end, MARGIN_HOURS * 3600_000);
  else if (row.status === "trialing") until = row.trial_end || row.current_period_end;
  else if (row.status === "past_due") until = row.current_period_start && addMs(row.current_period_start, GRACE_PAST_DUE_DAYS * DAY);
  if (!until || new Date(until) <= now) return null;
  return until;
}

// Recalcule le droit premium de la personne à partir de TOUS ses abonnements. Une offre manuelle ou d'essai n'est jamais touchée.
export async function recompute(deps: BillingDeps, userId: string): Promise<{ plan: "plus" | "free"; until: string | null }> {
  const now = (deps.now || (() => new Date()))();
  const subs = await deps.db.subscriptionsOf(userId);
  let best: { until: string; id: string } | null = null;
  for (const s of subs) {
    const u = accessUntil(s, now);
    if (u && (!best || u > best.until)) best = { until: u, id: s.stripe_subscription_id };
  }
  const current = await deps.db.entitlementOf(userId);
  if (current && current.source !== "paiement") {
    const manualOk = !current.valid_until || new Date(current.valid_until) > now;
    if (manualOk) return { plan: "plus", until: current.valid_until }; // l'offre accordée à la main reste maîtresse
  }
  if (best) { await deps.db.setPaidEntitlement(userId, best.until, best.id); return { plan: "plus", until: best.until }; }
  await deps.db.clearPaidEntitlement(userId);
  return { plan: "free", until: null };
}

// Relit l'abonnement chez Stripe et le recopie. Le propriétaire est celui du client Stripe (créé par Arbor),
// jamais une valeur venue de l'extérieur sans recoupement.
export async function syncSubscription(deps: BillingDeps, subscriptionId: string): Promise<{ userId: string | null; row?: SubRow }> {
  if (!deps.stripe) throw new StripeError(503, "paiement non configuré");
  if (!/^sub_[A-Za-z0-9]+$/.test(subscriptionId)) throw new StripeError(400, "abonnement invalide");
  const sub = await deps.stripe("GET", `subscriptions/${subscriptionId}`);
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer?.id;
  let userId = customerId ? await deps.db.userOfCustomer(customerId) : null;
  const meta = sub.metadata?.user_id as string | undefined;
  if (!userId && meta && customerId) {
    // client créé par Arbor mais lien perdu : on ne l'accepte que si le client Stripe porte le même identifiant
    const cus = await deps.stripe("GET", `customers/${customerId}`).catch((e) => { if (e instanceof StripeError && e.status === 404) return null; throw e; });
    if (cus?.metadata?.user_id === meta && !(await deps.db.customerOf(meta))) { await deps.db.saveCustomer(meta, customerId); userId = meta; }
  }
  if (!userId) { deps.log?.("warn", "abonnement sans personne Arbor connue", { subscriptionId, customerId }); return { userId: null }; }
  if (meta && meta !== userId) deps.log?.("warn", "métadonnée user_id différente du client Stripe : le client fait foi", { subscriptionId });
  const row = rowOf(sub, userId, deps);
  if (row.stripe_price_id && !row.plan) deps.log?.("warn", "prix Stripe inconnu : aucun droit ouvert", { subscriptionId, price: row.stripe_price_id });
  await deps.db.upsertSubscription(row);
  await recompute(deps, userId);
  return { userId, row };
}

// Abonnement concerné par un objet d'événement Stripe
export function subscriptionIdOf(type: string, obj: Record<string, any>): string | null {
  const pick = (v: unknown) => (typeof v === "string" ? v : (v as { id?: string } | null)?.id) || null;
  if (type.startsWith("customer.subscription.")) return pick(obj.id);
  if (type === "checkout.session.completed" || type === "checkout.session.async_payment_succeeded" || type === "checkout.session.async_payment_failed") return obj.mode === "subscription" ? pick(obj.subscription) : null;
  if (type.startsWith("invoice.")) return pick(obj.subscription) || pick(obj.parent?.subscription_details?.subscription) || pick(obj.lines?.data?.[0]?.subscription) || null;
  return null;
}
export const HANDLED = [
  "checkout.session.completed", "checkout.session.async_payment_succeeded", "checkout.session.async_payment_failed",
  "customer.subscription.created", "customer.subscription.updated", "customer.subscription.deleted",
  "customer.subscription.paused", "customer.subscription.resumed",
  "invoice.paid", "invoice.payment_failed", "invoice.payment_action_required",
];

async function webhook(request: Request, deps: BillingDeps, json: (s: number, d: unknown) => Response): Promise<Response> {
  const raw = await request.text(); // corps brut : la signature porte sur les octets exacts
  let event: Record<string, any>;
  try { event = await verifySignature(raw, request.headers.get("stripe-signature"), deps.webhookSecret, 300, (deps.now || (() => new Date()))().getTime()); }
  catch (e) {
    deps.log?.("warn", "webhook refusé", { reason: (e as Error).message });
    return json(e instanceof StripeError && e.status === 500 ? 500 : 400, { error: (e as Error).message });
  }
  if (typeof event.id !== "string" || !/^evt_[A-Za-z0-9]+$/.test(event.id) || typeof event.type !== "string") return json(400, { error: "événement invalide" });
  const live = !!event.livemode;
  if (live !== (keyMode(deps.secretKey) === "live")) {
    deps.log?.("warn", "événement d'un autre mode que la clé (test / live) : ignoré", { id: event.id, live });
    return json(200, { received: true, ignored: "mode" });
  }
  const obj = event.data?.object || {};
  const subId = subscriptionIdOf(event.type, obj);
  const prior = await deps.db.claimEvent({ id: event.id, type: event.type, objectId: subId || obj.id || null, livemode: live });
  if (prior === "traite" || prior === "ignore") return json(200, { received: true, duplicate: true });
  if (!HANDLED.includes(event.type) || !subId) { await deps.db.finishEvent(event.id, "ignore"); return json(200, { received: true, ignored: event.type }); }
  try {
    // Paiement en attente au retour de Checkout : on relie le client à la personne si besoin, puis on relit l'abonnement
    if (event.type.startsWith("checkout.session.") && obj.customer && obj.client_reference_id) {
      const cus = typeof obj.customer === "string" ? obj.customer : obj.customer.id;
      const known = await deps.db.userOfCustomer(cus);
      if (!known && !(await deps.db.customerOf(obj.client_reference_id))) {
        const c = await deps.stripe!("GET", `customers/${cus}`);
        if (c?.metadata?.user_id === obj.client_reference_id) await deps.db.saveCustomer(obj.client_reference_id, cus);
      }
    }
    const r = await syncSubscription(deps, subId);
    if (event.type === "invoice.payment_failed") deps.log?.("warn", "paiement refusé", { subscription: subId, status: r.row?.status });
    await deps.db.finishEvent(event.id, r.userId ? "traite" : "ignore", r.userId);
    deps.log?.("info", "webhook traité", { id: event.id, type: event.type, status: r.row?.status });
    return json(200, { received: true });
  } catch (e) {
    const msg = (e as Error).message.slice(0, 480);
    deps.log?.("error", "webhook en échec, Stripe va le renvoyer", { id: event.id, type: event.type, error: msg });
    await deps.db.finishEvent(event.id, "erreur", null, msg).catch(() => {});
    return json(500, { error: "traitement impossible" });
  }
}

// État lisible par l'interface (lu dans la base, jamais deviné par le navigateur)
async function status(deps: BillingDeps, userId: string) {
  const subs = await deps.db.subscriptionsOf(userId);
  const order = (s: SubRow) => (ACTIVE.includes(s.status) ? 2 : OPEN.includes(s.status) ? 1 : 0);
  const sub = [...subs].sort((a, b) => order(b) - order(a) || String(b.current_period_end).localeCompare(String(a.current_period_end)))[0] || null;
  const ent = await deps.db.entitlementOf(userId);
  const now = (deps.now || (() => new Date()))();
  const plus = !!ent && (!ent.valid_until || new Date(ent.valid_until) > now);
  return {
    plan: plus ? "plus" : "free",
    source: plus ? ent!.source : null,
    access_until: plus ? ent!.valid_until : null,
    subscription: sub && {
      status: sub.status, interval: sub.billing_interval, cancel_at_period_end: sub.cancel_at_period_end,
      current_period_end: sub.current_period_end, trial_end: sub.trial_end, canceled_at: sub.canceled_at, ended_at: sub.ended_at,
    },
    has_customer: !!(await deps.db.customerOf(userId)),
    sales_open: saleBlock(deps) === null,
    block: saleBlock(deps),
    test_mode: keyMode(deps.secretKey) === "test",
    trial_days: deps.trialDays,
  };
}

// Pourquoi on ne peut pas vendre maintenant (null : tout est prêt)
export function saleBlock(deps: BillingDeps): string | null {
  const mode = keyMode(deps.secretKey);
  if (!deps.stripe || mode === "none") return "paiement_non_configure";
  if (mode === "live" && !deps.allowLive) return "live_non_autorise";
  if (!deps.prices.month || !deps.prices.year) return "prix_non_configures";
  if (!deps.plusConfigured) return "offre_non_configuree";
  return null;
}

export function parseOrigins(v?: string | null): string[] {
  const list = (v ?? "").split(",").map((s) => s.trim().replace(/\/+$/, "")).filter(Boolean);
  return list.length ? [...new Set(list)] : ["https://hmzr944.github.io", "tauri://localhost", "http://tauri.localhost", "https://tauri.localhost"];
}

export async function handleBilling(request: Request, deps: BillingDeps): Promise<Response> {
  const origin = request.headers.get("origin") || "";
  const cors = {
    "Access-Control-Allow-Origin": deps.origins.includes(origin) ? origin : deps.origins[0],
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
  const json = (s: number, d: unknown) => new Response(JSON.stringify(d), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (request.method !== "POST") return json(405, { error: "méthode non autorisée" });
  if (request.headers.has("stripe-signature")) return webhook(request, deps, json);

  const jwt = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const user = jwt ? await deps.getUser(jwt).catch(() => null) : null;
  if (!user) return json(401, { error: "connexion requise" });
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return json(400, { error: "JSON invalide" }); }
  const action = body?.action;

  try {
    if (action === "status") return json(200, await status(deps, user.id));

    if (action === "checkout") {
      const block = saleBlock(deps);
      if (block) return json(503, { error: block });
      if (body.plan !== "plus" || (body.interval !== "month" && body.interval !== "year")) return json(400, { error: "offre inconnue" });
      const price = deps.prices[body.interval as Interval];
      const subs = await deps.db.subscriptionsOf(user.id);
      if (subs.some((s) => OPEN.includes(s.status))) return json(409, { error: "deja_abonne" });
      const ent = await deps.db.entitlementOf(user.id);
      if (ent && ent.source !== "paiement" && (!ent.valid_until || new Date(ent.valid_until) > (deps.now || (() => new Date()))())) return json(409, { error: "offre_deja_accordee" });
      let customer = await deps.db.customerOf(user.id);
      if (!customer) {
        const c = await deps.stripe!("POST", "customers", { email: user.email || undefined, metadata: { user_id: user.id } }, `arbor-customer-${user.id}`);
        await deps.db.saveCustomer(user.id, c.id);
        customer = (await deps.db.customerOf(user.id)) || c.id; // course entre deux onglets : le premier client enregistré fait foi
      }
      const firstTime = subs.length === 0;
      const site = deps.siteUrl.replace(/\/?$/, "/");
      const session = await deps.stripe!("POST", "checkout/sessions", {
        mode: "subscription",
        customer,
        client_reference_id: user.id,
        line_items: [{ price, quantity: 1 }],
        success_url: `${site}?checkout=ok&session_id={CHECKOUT_SESSION_ID}#/abonnement/merci`,
        cancel_url: `${site}?checkout=annule#/abonnement/annule`,
        locale: "fr",
        metadata: { user_id: user.id },
        subscription_data: { metadata: { user_id: user.id }, ...(deps.trialDays > 0 && firstTime ? { trial_period_days: deps.trialDays } : {}) },
        billing_address_collection: "auto",
        customer_update: { address: "auto", name: "auto" },
      });
      deps.log?.("info", "session Checkout créée", { user: user.id, interval: body.interval });
      return json(200, { url: session.url });
    }

    if (action === "portal") {
      if (!deps.stripe || keyMode(deps.secretKey) === "none") return json(503, { error: "paiement_non_configure" });
      if (keyMode(deps.secretKey) === "live" && !deps.allowLive) return json(503, { error: "live_non_autorise" });
      const customer = await deps.db.customerOf(user.id);
      if (!customer) return json(404, { error: "aucun_client" });
      const s = await deps.stripe("POST", "billing_portal/sessions", { customer, return_url: `${deps.siteUrl.replace(/\/?$/, "/")}#/abonnement`, locale: "fr" });
      return json(200, { url: s.url });
    }

    if (action === "confirm") {
      // Retour de Checkout : on n'attend pas le webhook, on relit la session et l'abonnement chez Stripe.
      const sid = String(body.session_id || "");
      if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(sid)) return json(400, { error: "session invalide" });
      if (!deps.stripe) return json(503, { error: "paiement_non_configure" });
      const s = await deps.stripe("GET", `checkout/sessions/${sid}`);
      const cus = typeof s.customer === "string" ? s.customer : s.customer?.id;
      if (s.client_reference_id !== user.id || (cus && cus !== (await deps.db.customerOf(user.id)))) return json(403, { error: "session d'une autre personne" });
      const subId = typeof s.subscription === "string" ? s.subscription : s.subscription?.id;
      if (s.status === "complete" && subId) await syncSubscription(deps, subId);
      return json(200, { checkout: s.status, payment: s.payment_status, ...(await status(deps, user.id)) });
    }

    return json(400, { error: "action inconnue" });
  } catch (e) {
    const se = e instanceof StripeError ? e : null;
    deps.log?.("error", "action d'abonnement en échec", { action: String(action), error: (e as Error).message });
    return json(se && se.status >= 400 && se.status < 500 ? 502 : 500, { error: "stripe_indisponible" });
  }
}

// ===== index.ts =====
// Fonction serveur Supabase « billing » : abonnements Stripe d'Arbor (Learning Plus).
// À déployer SANS vérification JWT par Supabase (Stripe n'envoie pas de jeton) : la fonction vérifie elle-même
//   - la connexion de la personne (jeton Supabase) pour status / checkout / portal / confirm ;
//   - la signature Stripe pour les webhooks.
//   supabase functions deploy billing --no-verify-jwt --project-ref <projet>
//
// Secrets (Supabase > Edge Functions > Secrets) :
//   STRIPE_SECRET_KEY          clé secrète Stripe (sk_test_… en test). Jamais dans le navigateur.
//   STRIPE_WEBHOOK_SECRET      secret de signature du point de terminaison webhook (whsec_…)
//   STRIPE_PRICE_PLUS_MONTHLY  identifiant du prix mensuel de Learning Plus (price_…)
//   STRIPE_PRICE_PLUS_YEARLY   identifiant du prix annuel de Learning Plus (price_…)
//   STRIPE_TRIAL_DAYS          facultatif : jours d'essai pour un premier abonnement (0 par défaut)
//   STRIPE_ALLOW_LIVE          « oui » pour autoriser une clé sk_live_… (refusée sinon)
//   PLUS_TUTOR_MONTHLY_LIMIT, PLUS_GEN_MONTHLY_LIMIT   quotas de l'offre plus (partagés avec la fonction tutor) :
//                              tant qu'ils ne dépassent pas les quotas gratuits, rien n'est vendu.
//   SITE_URL                   adresse de l'app (retours de Checkout et du portail). Par défaut le site GitHub Pages.
//   TUTOR_ORIGINS              origines autorisées (comme la fonction tutor)
// SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont fournis automatiquement par Supabase.




const env = (k: string, d = "") => (Deno.env.get(k) || d).trim();
const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
const must = <T>(r: { data: T | null; error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); return r.data as T; };

const db: BillingDb = {
  async customerOf(userId) {
    const r = must(await admin.from("billing_customers").select("stripe_customer_id").eq("user_id", userId).maybeSingle());
    return (r as { stripe_customer_id: string } | null)?.stripe_customer_id ?? null;
  },
  async saveCustomer(userId, customerId) {
    must(await admin.from("billing_customers").upsert({ user_id: userId, stripe_customer_id: customerId }, { onConflict: "user_id", ignoreDuplicates: true }));
  },
  async userOfCustomer(customerId) {
    const r = must(await admin.from("billing_customers").select("user_id").eq("stripe_customer_id", customerId).maybeSingle());
    return (r as { user_id: string } | null)?.user_id ?? null;
  },
  async upsertSubscription(row) {
    must(await admin.from("billing_subscriptions").upsert({ ...row, updated_at: new Date().toISOString() }, { onConflict: "stripe_subscription_id" }));
  },
  async subscriptionsOf(userId) {
    return must(await admin.from("billing_subscriptions").select("*").eq("user_id", userId)) ?? [];
  },
  async entitlementOf(userId) {
    return must(await admin.from("entitlements").select("plan,source,valid_until,stripe_subscription_id").eq("user_id", userId).maybeSingle());
  },
  async setPaidEntitlement(userId, validUntil, subscriptionId) {
    must(await admin.from("entitlements").upsert({ user_id: userId, plan: "plus", source: "paiement", valid_until: validUntil, stripe_subscription_id: subscriptionId, note: "Stripe" }, { onConflict: "user_id" }));
  },
  async clearPaidEntitlement(userId) {
    must(await admin.from("entitlements").delete().eq("user_id", userId).eq("source", "paiement"));
  },
  async claimEvent(e) {
    const ins = await admin.from("billing_events").insert({ stripe_event_id: e.id, type: e.type, stripe_object_id: e.objectId, livemode: e.livemode }).select("status");
    if (!ins.error) return null;
    if (ins.error.code !== "23505") throw new Error(ins.error.message); // 23505 : déjà reçu
    const prev = must(await admin.from("billing_events").select("status,attempts").eq("stripe_event_id", e.id).single()) as { status: "recu" | "traite" | "ignore" | "erreur"; attempts: number };
    if (prev.status === "recu" || prev.status === "erreur") must(await admin.from("billing_events").update({ attempts: prev.attempts + 1 }).eq("stripe_event_id", e.id));
    return prev.status;
  },
  async finishEvent(id, status, userId = null, error = null) {
    must(await admin.from("billing_events").update({ status, user_id: userId, error, processed_at: new Date().toISOString() }).eq("stripe_event_id", id));
  },
};

const secretKey = env("STRIPE_SECRET_KEY");
const free = { t: Number(env("TUTOR_MONTHLY_LIMIT", "60")), g: Number(env("GEN_MONTHLY_LIMIT", "150")) };
const plus = { t: Number(env("PLUS_TUTOR_MONTHLY_LIMIT", "0")), g: Number(env("PLUS_GEN_MONTHLY_LIMIT", "0")) };

export const deps: BillingDeps = {
  stripe: secretKey ? makeStripe(secretKey, env("STRIPE_API_BASE", "https://api.stripe.com")) : null,
  secretKey,
  webhookSecret: env("STRIPE_WEBHOOK_SECRET"),
  allowLive: env("STRIPE_ALLOW_LIVE").toLowerCase() === "oui",
  prices: { month: env("STRIPE_PRICE_PLUS_MONTHLY"), year: env("STRIPE_PRICE_PLUS_YEARLY") },
  plusConfigured: plus.t > free.t || plus.g > free.g,
  trialDays: Math.max(0, Math.min(30, Number(env("STRIPE_TRIAL_DAYS", "0")) || 0)),
  siteUrl: env("SITE_URL", "https://hmzr944.github.io/Landing-page/"),
  origins: parseOrigins(env("TUTOR_ORIGINS", "")),
  async getUser(jwt) {
    const { data, error } = await admin.auth.getUser(jwt);
    return error || !data.user ? null : { id: data.user.id, email: data.user.email };
  },
  db,
  // journaux de la fonction (Supabase > Edge Functions > billing > Logs) : jamais de clé ni de donnée de carte
  log: (level, msg, extra) => console[level](JSON.stringify({ msg, ...extra })),
};

Deno.serve((req) => handleBilling(req, deps));
