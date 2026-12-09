// Tests de la fonction « billing » contre un faux serveur Stripe local (HTTP réel, encodage « form » réel)
// et une base en mémoire. Les signatures de webhook sont calculées comme le fait Stripe.
import { assert, assertEquals } from "jsr:@std/assert@1";
import { accessUntil, type BillingDb, type BillingDeps, type Entitlement, type EventStatus, handleBilling, rowOf, type SubRow } from "./billing.ts";
import { formEncode, makeStripe, signPayload, verifySignature } from "./stripe.ts";

const PRICE_M = "price_month1", PRICE_Y = "price_year1", WH = "whsec_test_secret";
const ALICE = "00000000-0000-0000-0000-00000000000a", BOB = "00000000-0000-0000-0000-00000000000b";
const NOW = new Date("2026-12-07T12:00:00Z");
const ts = (d: string) => Math.floor(new Date(d).getTime() / 1000);

// ---------- Faux Stripe ----------
interface Fake { url: string; calls: { method: string; path: string; body: URLSearchParams; idem: string | null; auth: string | null }[]; subs: Map<string, any>; customers: Map<string, any>; sessions: Map<string, any>; fail?: string; close(): Promise<void> }
function fakeStripe(): Fake {
  const st: Fake = { url: "", calls: [], subs: new Map(), customers: new Map(), sessions: new Map(), close: async () => {} };
  const ac = new AbortController();
  const server = Deno.serve({ port: 0, signal: ac.signal, onListen() {} }, async (req) => {
    const u = new URL(req.url);
    const body = new URLSearchParams(req.method === "GET" ? u.search : await req.text());
    st.calls.push({ method: req.method, path: u.pathname, body, idem: req.headers.get("idempotency-key"), auth: req.headers.get("authorization") });
    const j = (d: unknown, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json" } });
    if (st.fail && u.pathname.includes(st.fail)) return j({ error: { message: "panne simulée", type: "api_error" } }, 500);
    let m;
    if (req.method === "POST" && u.pathname === "/v1/customers") {
      const id = `cus_${st.customers.size + 1}x`; const c = { id, email: body.get("email"), metadata: { user_id: body.get("metadata[user_id]") } };
      st.customers.set(id, c); return j(c);
    }
    if ((m = u.pathname.match(/^\/v1\/customers\/(cus_\w+)$/))) return st.customers.has(m[1]) ? j(st.customers.get(m[1])) : j({ error: { message: "No such customer" } }, 404);
    if (req.method === "POST" && u.pathname === "/v1/checkout/sessions") {
      const id = `cs_test_${st.sessions.size + 1}abc`;
      const s = { id, url: `https://checkout.stripe.com/c/pay/${id}`, customer: body.get("customer"), client_reference_id: body.get("client_reference_id"), status: "open", payment_status: "unpaid", subscription: null };
      st.sessions.set(id, s); return j(s);
    }
    if (req.method === "GET" && u.pathname === "/v1/subscriptions") return j({ object: "list", data: [...st.subs.values()].filter((x) => x.customer === body.get("customer")) });
    if (req.method === "GET" && u.pathname === "/v1/checkout/sessions") return j({ object: "list", data: [...st.sessions.values()].filter((x) => x.customer === body.get("customer") && x.status === body.get("status")) });
    if (req.method === "POST" && (m = u.pathname.match(/^\/v1\/checkout\/sessions\/(cs_\w+)\/expire$/))) { const x = st.sessions.get(m[1]); if (!x || x.status !== "open") return j({ error: { message: "not open" } }, 400); x.status = "expired"; return j(x); }
    if ((m = u.pathname.match(/^\/v1\/checkout\/sessions\/(cs_\w+)$/))) return st.sessions.has(m[1]) ? j(st.sessions.get(m[1])) : j({ error: { message: "No such session" } }, 404);
    if (req.method === "POST" && u.pathname === "/v1/billing_portal/sessions") return j({ id: "bps_1", url: `https://billing.stripe.com/p/session/test_${body.get("customer")}` });
    if ((m = u.pathname.match(/^\/v1\/subscriptions\/(sub_\w+)$/))) return st.subs.has(m[1]) ? j(st.subs.get(m[1])) : j({ error: { message: "No such subscription" } }, 404);
    return j({ error: { message: `route inconnue ${u.pathname}` } }, 404);
  });
  st.url = `http://localhost:${(server.addr as Deno.NetAddr).port}`;
  st.close = async () => { ac.abort(); await server.finished; };
  return st;
}
function sub(id: string, customer: string, status: string, price = PRICE_M, extra: Record<string, unknown> = {}) {
  // format récent : périodes portées par l'item
  return { id, object: "subscription", customer, status, livemode: false, cancel_at_period_end: false, start_date: ts("2026-12-01T00:00:00Z"), trial_end: null, canceled_at: null, ended_at: null,
    metadata: { user_id: ALICE }, items: { data: [{ price: { id: price, recurring: { interval: price === PRICE_Y ? "year" : "month" } }, current_period_start: ts("2026-12-01T00:00:00Z"), current_period_end: ts("2027-01-01T00:00:00Z") }] }, ...extra };
}

// ---------- Base en mémoire (mêmes règles que la migration 018) ----------
function memDb() {
  const customers = new Map<string, string>(), subs = new Map<string, SubRow>(), ents = new Map<string, Entitlement>(), events = new Map<string, { status: EventStatus; attempts: number; userId?: string | null; error?: string | null }>();
  const db: BillingDb = {
    customerOf: async (u) => customers.get(u) ?? null,
    saveCustomer: async (u, c) => { if (!customers.has(u)) customers.set(u, c); },
    userOfCustomer: async (c) => [...customers].find(([, v]) => v === c)?.[0] ?? null,
    upsertSubscription: async (r) => { subs.set(r.stripe_subscription_id, { ...r }); },
    subscriptionsOf: async (u) => [...subs.values()].filter((s) => s.user_id === u),
    entitlementOf: async (u) => ents.get(u) ?? null,
    setPaidEntitlement: async (u, until, id) => { ents.set(u, { plan: "plus", source: "paiement", valid_until: until, stripe_subscription_id: id }); },
    clearPaidEntitlement: async (u) => { if (ents.get(u)?.source === "paiement") ents.delete(u); },
    claimEvent: async (e) => { const p = events.get(e.id); if (!p) { events.set(e.id, { status: "recu", attempts: 1 }); return null; } p.attempts++; return p.status; },
    finishEvent: async (id, status, userId = null, error = null) => { Object.assign(events.get(id)!, { status, userId, error }); },
  };
  return { db, customers, subs, ents, events };
}

function setup(over: Partial<BillingDeps> = {}) {
  const stripe = fakeStripe(), mem = memDb(), logs: string[] = [];
  const deps: BillingDeps = {
    stripe: makeStripe("sk_test_123", stripe.url), secretKey: "sk_test_123", webhookSecret: WH, allowLive: false,
    prices: { month: PRICE_M, year: PRICE_Y }, plusConfigured: true, trialDays: 0, siteUrl: "https://arbor.test/app/",
    origins: ["https://arbor.test"], db: mem.db, now: () => NOW,
    getUser: async (jwt) => (jwt === "jwt-alice" ? { id: ALICE, email: "alice@test.fr" } : jwt === "jwt-bob" ? { id: BOB, email: "bob@test.fr" } : null),
    log: (l, m) => logs.push(`${l}:${m}`), ...over,
  };
  return { stripe, mem, deps, logs };
}
const call = (deps: BillingDeps, body: unknown, jwt: string | null = "jwt-alice") =>
  handleBilling(new Request("https://fn/billing", { method: "POST", headers: { "content-type": "application/json", origin: "https://arbor.test", ...(jwt ? { authorization: `Bearer ${jwt}` } : {}) }, body: JSON.stringify(body) }), deps);
async function hook(deps: BillingDeps, event: Record<string, unknown>, opts: { secret?: string; t?: number; tamper?: boolean } = {}) {
  const raw = JSON.stringify(event);
  const sig = await signPayload(raw, opts.secret ?? WH, opts.t ?? Math.floor(NOW.getTime() / 1000));
  return handleBilling(new Request("https://fn/billing", { method: "POST", headers: { "stripe-signature": sig, "content-type": "application/json" }, body: opts.tamper ? raw.replace("customer.", "customer .") : raw }), deps);
}
const ev = (id: string, type: string, object: Record<string, unknown>, livemode = false) => ({ id, object: "event", type, livemode, data: { object } });

// ---------- Signature ----------
Deno.test("signature : valide acceptée ; fausse, altérée, expirée ou absente refusée", async () => {
  const raw = '{"id":"evt_1","type":"x"}', t = Math.floor(NOW.getTime() / 1000);
  const ok = await verifySignature(raw, await signPayload(raw, WH, t), WH, 300, NOW.getTime());
  assertEquals(ok.id, "evt_1");
  const bad = async (p: Promise<unknown>) => { try { await p; return false; } catch { return true; } };
  assert(await bad(verifySignature(raw, await signPayload(raw, "whsec_autre", t), WH, 300, NOW.getTime())), "mauvais secret");
  assert(await bad(verifySignature(raw + " ", await signPayload(raw, WH, t), WH, 300, NOW.getTime())), "corps altéré");
  assert(await bad(verifySignature(raw, await signPayload(raw, WH, t - 301), WH, 300, NOW.getTime())), "rejeu > 5 min");
  assert(await bad(verifySignature(raw, null, WH, 300, NOW.getTime())), "sans en-tête");
  assert(await bad(verifySignature(raw, await signPayload(raw, WH, t), "", 300, NOW.getTime())), "sans secret configuré");
});
Deno.test("encodage form imbriqué comme l'attend Stripe", () => {
  assertEquals(formEncode({ line_items: [{ price: "p", quantity: 1 }], metadata: { user_id: "u" }, x: undefined }).join("&"),
    "line_items%5B0%5D%5Bprice%5D=p&line_items%5B0%5D%5Bquantity%5D=1&metadata%5Buser_id%5D=u");
});

// ---------- Actions de la personne ----------
// verify_jwt est désactivé à la passerelle (le webhook Stripe n'a pas de jeton) : la fonction doit tout protéger elle-même
Deno.test("passerelle sans verify_jwt : paiement, portail et confirmation exigent un vrai compte ; une fausse signature ne contourne rien", async () => {
  const { deps, stripe } = setup();
  try {
    for (const body of [{ action: "checkout", plan: "plus", interval: "month" }, { action: "portal" }, { action: "confirm", session_id: "cs_test_1abc" }]) {
      assertEquals((await call(deps, body, null)).status, 401, `${body.action} sans jeton`);
      assertEquals((await call(deps, body, "jwt-faux")).status, 401, `${body.action} avec un jeton refusé par Auth`);
    }
    // un corps « checkout » déguisé en webhook part dans la branche webhook et y est refusé (signature invalide)
    const r = await handleBilling(new Request("https://fn/billing", { method: "POST", headers: { "stripe-signature": "t=1,v1=00", "content-type": "application/json" }, body: JSON.stringify({ action: "checkout", plan: "plus", interval: "month" }) }), deps);
    assertEquals(r.status, 400);
    assertEquals(stripe.calls.length, 0, "aucun appel à Stripe sans compte authentifié");
  } finally { await stripe.close(); }
});

Deno.test("connexion exigée ; CORS limité aux origines d'Arbor", async () => {
  const { deps, stripe } = setup();
  try {
    assertEquals((await call(deps, { action: "status" }, null)).status, 401);
    assertEquals((await call(deps, { action: "status" }, "jwt-faux")).status, 401);
    const r = await call(deps, { action: "status" });
    assertEquals(r.headers.get("access-control-allow-origin"), "https://arbor.test");
    assertEquals((await r.json()).plan, "free");
  } finally { await stripe.close(); }
});

Deno.test("checkout : le navigateur ne choisit jamais le prix ; client créé une fois ; session liée à la personne", async () => {
  const { deps, stripe, mem } = setup();
  try {
    assertEquals((await call(deps, { action: "checkout", plan: "plus", interval: "week" })).status, 400);
    assertEquals((await call(deps, { action: "checkout", plan: "or", interval: "month" })).status, 400);
    const r = await call(deps, { action: "checkout", plan: "plus", interval: "year", price: "price_pirate" });
    assertEquals(r.status, 200);
    assert((await r.json()).url.startsWith("https://checkout.stripe.com/"));
    const cs = stripe.calls.find((c) => c.method === "POST" && c.path === "/v1/checkout/sessions")!;
    assertEquals(cs.body.get("line_items[0][price]"), PRICE_Y, "prix du serveur, pas celui envoyé");
    assertEquals(cs.body.get("mode"), "subscription");
    assertEquals(cs.body.get("client_reference_id"), ALICE);
    assertEquals(cs.body.get("subscription_data[metadata][user_id]"), ALICE);
    assert(cs.body.get("success_url")!.includes("session_id={CHECKOUT_SESSION_ID}"));
    assert(cs.body.get("cancel_url")!.includes("#/abonnement/annule"));
    assertEquals(cs.auth, "Bearer sk_test_123");
    const cus = stripe.calls.find((c) => c.path === "/v1/customers")!;
    assertEquals(cus.idem, `arbor-customer-${ALICE}`);
    await call(deps, { action: "checkout", plan: "plus", interval: "month" });
    assertEquals(stripe.calls.filter((c) => c.path === "/v1/customers").length, 1, "un seul client Stripe par personne");
    assertEquals(mem.customers.get(ALICE), "cus_1x");
  } finally { await stripe.close(); }
});

Deno.test("checkout refusé : déjà abonné (409), offre manuelle en cours (409)", async () => {
  const { deps, stripe, mem } = setup();
  try {
    mem.customers.set(ALICE, "cus_9x");
    mem.subs.set("sub_1", rowOf(sub("sub_1", "cus_9x", "active"), ALICE, deps));
    assertEquals((await call(deps, { action: "checkout", plan: "plus", interval: "month" })).status, 409);
    mem.ents.set(BOB, { plan: "plus", source: "manuel", valid_until: null });
    const r = await call(deps, { action: "checkout", plan: "plus", interval: "month" }, "jwt-bob");
    assertEquals(r.status, 409); assertEquals((await r.json()).error, "offre_deja_accordee");
  } finally { await stripe.close(); }
});

Deno.test("pas de double abonnement : Stripe fait foi avant la base ; une seule session de paiement ouverte", async () => {
  const { deps, stripe, mem } = setup();
  try {
    // deux onglets : la première session expire quand la seconde est créée
    await call(deps, { action: "checkout", plan: "plus", interval: "month" });
    await call(deps, { action: "checkout", plan: "plus", interval: "year" });
    assertEquals(stripe.sessions.get("cs_test_1abc").status, "expired", "l'ancienne session ne peut plus être payée");
    assertEquals(stripe.sessions.get("cs_test_2abc").status, "open");
    // paiement fait dans un onglet, webhook pas encore arrivé : la base ne sait rien, Stripe si
    stripe.subs.set("sub_R1", sub("sub_R1", "cus_1x", "active"));
    assertEquals(mem.subs.size, 0);
    const r = await call(deps, { action: "checkout", plan: "plus", interval: "month" });
    assertEquals(r.status, 409); assertEquals((await r.json()).error, "deja_abonne");
    assertEquals(mem.subs.get("sub_R1")?.status, "active", "l'abonnement trouvé chez Stripe est synchronisé");
    assertEquals(mem.ents.get(ALICE)?.source, "paiement");
    assertEquals(stripe.sessions.size, 2, "aucune nouvelle session créée");
  } finally { await stripe.close(); }
});

Deno.test("vente fermée tant que tout n'est pas configuré ; LIVE refusé sans autorisation", async () => {
  const s = setup();
  try {
    const block = async (over: Partial<BillingDeps>) => (await (await call({ ...s.deps, ...over }, { action: "checkout", plan: "plus", interval: "month" })).json()).error;
    assertEquals(await block({ stripe: null, secretKey: "" }), "paiement_non_configure");
    assertEquals(await block({ prices: { month: "", year: PRICE_Y } }), "prix_non_configures");
    assertEquals(await block({ plusConfigured: false }), "offre_non_configuree");
    assertEquals(await block({ secretKey: "sk_live_abc" }), "live_non_autorise");
    assertEquals((await call({ ...s.deps, secretKey: "sk_live_abc" }, { action: "portal" })).status, 503);
    assertEquals(s.stripe.calls.length, 0, "aucun appel à Stripe");
    const st = await (await call({ ...s.deps, plusConfigured: false }, { action: "status" })).json();
    assertEquals(st.sales_open, false);
  } finally { await s.stripe.close(); }
});

Deno.test("essai gratuit seulement pour un premier abonnement", async () => {
  const { deps, stripe, mem } = setup({ trialDays: 14 });
  try {
    await call(deps, { action: "checkout", plan: "plus", interval: "month" });
    assertEquals(stripe.calls.at(-1)!.body.get("subscription_data[trial_period_days]"), "14");
    mem.subs.set("sub_old", rowOf(sub("sub_old", "cus_1x", "canceled"), ALICE, deps));
    await call(deps, { action: "checkout", plan: "plus", interval: "month" });
    assertEquals(stripe.calls.at(-1)!.body.get("subscription_data[trial_period_days]"), null);
  } finally { await stripe.close(); }
});

Deno.test("portail client : seulement pour son propre client Stripe", async () => {
  const { deps, stripe, mem } = setup();
  try {
    assertEquals((await call(deps, { action: "portal" })).status, 404);
    mem.customers.set(ALICE, "cus_7x");
    const r = await call(deps, { action: "portal" });
    assertEquals(r.status, 200);
    const p = stripe.calls.find((c) => c.path === "/v1/billing_portal/sessions")!;
    assertEquals(p.body.get("customer"), "cus_7x");
    assertEquals(p.body.get("return_url"), "https://arbor.test/app/#/abonnement");
  } finally { await stripe.close(); }
});

Deno.test("retour de Checkout : abonnement activé sans attendre le webhook ; session d'autrui refusée", async () => {
  const { deps, stripe, mem } = setup();
  try {
    await call(deps, { action: "checkout", plan: "plus", interval: "month" });
    stripe.subs.set("sub_A1", sub("sub_A1", "cus_1x", "active"));
    Object.assign(stripe.sessions.get("cs_test_1abc"), { status: "complete", payment_status: "paid", subscription: "sub_A1" });
    assertEquals((await call(deps, { action: "confirm", session_id: "cs_test_1abc" }, "jwt-bob")).status, 403);
    assertEquals((await call(deps, { action: "confirm", session_id: "pas-une-session" })).status, 400);
    const r = await (await call(deps, { action: "confirm", session_id: "cs_test_1abc" })).json();
    assertEquals(r.plan, "plus"); assertEquals(r.subscription.status, "active"); assertEquals(r.subscription.interval, "month");
    assertEquals(mem.ents.get(ALICE)!.source, "paiement");
  } finally { await stripe.close(); }
});

// ---------- Webhooks ----------
Deno.test("webhook : signature fausse ou corps altéré → 400, rien n'est écrit", async () => {
  const { deps, stripe, mem } = setup();
  try {
    const e = ev("evt_1", "customer.subscription.updated", { id: "sub_X" });
    assertEquals((await hook(deps, e, { secret: "whsec_pirate" })).status, 400);
    assertEquals((await hook(deps, e, { tamper: true })).status, 400);
    assertEquals((await hook(deps, e, { t: Math.floor(NOW.getTime() / 1000) - 3600 })).status, 400);
    assertEquals(mem.events.size, 0); assertEquals(stripe.calls.length, 0);
  } finally { await stripe.close(); }
});

Deno.test("cycle complet : paiement, renouvellement, échec, annulation — droits suivis côté serveur", async () => {
  const { deps, stripe, mem } = setup();
  try {
    mem.customers.set(ALICE, "cus_1x");
    stripe.subs.set("sub_A", sub("sub_A", "cus_1x", "active"));
    // 1. checkout.session.completed
    assertEquals((await hook(deps, ev("evt_c1", "checkout.session.completed", { id: "cs_test_1", mode: "subscription", subscription: "sub_A", customer: "cus_1x", client_reference_id: ALICE }))).status, 200);
    assertEquals(mem.ents.get(ALICE)?.plan, "plus");
    assertEquals(mem.ents.get(ALICE)?.valid_until, "2027-01-03T00:00:00.000Z", "fin de période + 48 h de marge");
    // 2. même événement renvoyé par Stripe : ignoré (idempotence)
    const before = stripe.calls.length;
    const dup = await (await hook(deps, ev("evt_c1", "checkout.session.completed", { id: "cs_test_1", mode: "subscription", subscription: "sub_A", customer: "cus_1x", client_reference_id: ALICE }))).json();
    assertEquals(dup.duplicate, true); assertEquals(stripe.calls.length, before, "aucune relecture pour un doublon");
    // 3. renouvellement : invoice.paid (format récent : abonnement sous parent.subscription_details)
    stripe.subs.set("sub_A", sub("sub_A", "cus_1x", "active", PRICE_M, { items: { data: [{ price: { id: PRICE_M }, current_period_start: ts("2027-01-01T00:00:00Z"), current_period_end: ts("2027-02-01T00:00:00Z") }] } }));
    await hook(deps, ev("evt_i1", "invoice.paid", { id: "in_1", parent: { subscription_details: { subscription: "sub_A" } } }));
    assertEquals(mem.ents.get(ALICE)?.valid_until, "2027-02-03T00:00:00.000Z");
    // 4. changement de formule (via le portail) : annuel
    stripe.subs.set("sub_A", sub("sub_A", "cus_1x", "active", PRICE_Y));
    await hook(deps, ev("evt_u1", "customer.subscription.updated", { id: "sub_A" }));
    assertEquals(mem.subs.get("sub_A")?.billing_interval, "year");
    // 5. paiement refusé : past_due → 7 jours de grâce depuis le début de période
    stripe.subs.set("sub_A", sub("sub_A", "cus_1x", "past_due"));
    await hook(deps, ev("evt_f1", "invoice.payment_failed", { id: "in_2", subscription: "sub_A" }));
    assertEquals(mem.subs.get("sub_A")?.status, "past_due");
    assertEquals(mem.ents.get(ALICE)?.valid_until, "2026-12-08T00:00:00.000Z");
    // 6. annulation en fin de période puis fin effective
    stripe.subs.set("sub_A", sub("sub_A", "cus_1x", "active", PRICE_M, { cancel_at_period_end: true }));
    await hook(deps, ev("evt_u2", "customer.subscription.updated", { id: "sub_A" }));
    assertEquals(mem.subs.get("sub_A")?.cancel_at_period_end, true); assertEquals(mem.ents.get(ALICE)?.plan, "plus");
    stripe.subs.set("sub_A", sub("sub_A", "cus_1x", "canceled", PRICE_M, { ended_at: ts("2026-12-07T11:00:00Z") }));
    await hook(deps, ev("evt_d1", "customer.subscription.deleted", { id: "sub_A" }));
    assertEquals(mem.ents.has(ALICE), false, "droit retiré");
    const st = await (await call(deps, { action: "status" })).json();
    assertEquals(st.plan, "free"); assertEquals(st.subscription.status, "canceled");
  } finally { await stripe.close(); }
});

Deno.test("ordre d'arrivée sans effet : un vieil événement relit l'état actuel chez Stripe", async () => {
  const { deps, stripe, mem } = setup();
  try {
    mem.customers.set(ALICE, "cus_1x");
    stripe.subs.set("sub_A", sub("sub_A", "cus_1x", "canceled"));
    await hook(deps, ev("evt_late", "customer.subscription.created", { id: "sub_A", status: "active" }));
    assertEquals(mem.subs.get("sub_A")?.status, "canceled"); assertEquals(mem.ents.has(ALICE), false);
  } finally { await stripe.close(); }
});

Deno.test("aucun droit sans correspondance sûre : prix inconnu, client inconnu, mode différent", async () => {
  const { deps, stripe, mem, logs } = setup();
  try {
    mem.customers.set(ALICE, "cus_1x");
    stripe.subs.set("sub_P", sub("sub_P", "cus_1x", "active", "price_autre_produit"));
    await hook(deps, ev("evt_p", "customer.subscription.created", { id: "sub_P" }));
    assertEquals(mem.ents.has(ALICE), false); assert(logs.some((l) => l.includes("prix Stripe inconnu")));
    // client que personne n'a créé dans Arbor, même avec une métadonnée user_id
    stripe.subs.set("sub_Q", sub("sub_Q", "cus_inconnu", "active"));
    const r = await hook(deps, ev("evt_q", "customer.subscription.created", { id: "sub_Q" }));
    assertEquals(r.status, 200); assertEquals(mem.events.get("evt_q")?.status, "ignore"); assertEquals(mem.ents.size, 0);
    // événement live reçu avec une clé de test
    assertEquals((await (await hook(deps, ev("evt_live", "customer.subscription.created", { id: "sub_P" }, true))).json()).ignored, "mode");
    // type non géré
    assertEquals((await (await hook(deps, ev("evt_o", "product.created", { id: "prod_1" }))).json()).ignored, "product.created");
  } finally { await stripe.close(); }
});

Deno.test("offre accordée à la main jamais écrasée ni retirée par Stripe", async () => {
  const { deps, stripe, mem } = setup();
  try {
    mem.customers.set(ALICE, "cus_1x");
    mem.ents.set(ALICE, { plan: "plus", source: "manuel", valid_until: null });
    stripe.subs.set("sub_A", sub("sub_A", "cus_1x", "canceled"));
    await hook(deps, ev("evt_m", "customer.subscription.deleted", { id: "sub_A" }));
    assertEquals(mem.ents.get(ALICE)?.source, "manuel");
  } finally { await stripe.close(); }
});

Deno.test("panne Stripe pendant un webhook : 500 (Stripe renverra), événement marqué en erreur puis traité au renvoi", async () => {
  const { deps, stripe, mem } = setup();
  try {
    mem.customers.set(ALICE, "cus_1x");
    stripe.subs.set("sub_A", sub("sub_A", "cus_1x", "active"));
    stripe.fail = "/v1/subscriptions/";
    const e = ev("evt_r", "customer.subscription.updated", { id: "sub_A" });
    assertEquals((await hook(deps, e)).status, 500);
    assertEquals(mem.events.get("evt_r")?.status, "erreur");
    stripe.fail = undefined;
    assertEquals((await hook(deps, e)).status, 200);
    assertEquals(mem.events.get("evt_r")?.status, "traite"); assertEquals(mem.events.get("evt_r")?.attempts, 2);
    assertEquals(mem.ents.get(ALICE)?.plan, "plus");
  } finally { await stripe.close(); }
});

Deno.test("règles d'accès : essai, période terminée, statuts sans droit", () => {
  const d = { prices: { month: PRICE_M, year: PRICE_Y } };
  const r = (status: string, extra = {}) => rowOf(sub("sub_1", "cus_1", status, PRICE_M, extra), ALICE, d);
  assertEquals(accessUntil(r("trialing", { trial_end: ts("2026-12-21T00:00:00Z") }), NOW), "2026-12-21T00:00:00.000Z");
  for (const s of ["incomplete", "incomplete_expired", "unpaid", "canceled", "paused"]) assertEquals(accessUntil(r(s), NOW), null, s);
  assertEquals(accessUntil(r("active"), new Date("2027-01-04T00:00:00Z")), null, "période échue depuis plus de 48 h");
  // ancien format (périodes au niveau de l'abonnement)
  const old = rowOf({ id: "sub_2", customer: "cus_1", status: "active", plan: { id: PRICE_Y }, current_period_start: ts("2026-12-01T00:00:00Z"), current_period_end: ts("2027-12-01T00:00:00Z"), items: { data: [] } }, ALICE, d);
  assertEquals(old.billing_interval, "year"); assertEquals(old.current_period_end, "2027-12-01T00:00:00.000Z");
});
