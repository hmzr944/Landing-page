// Vérification de l'intégration contre le VRAI Stripe, en mode TEST uniquement (refuse toute clé live).
// Exécute la logique réelle de la fonction « billing » (billing.ts, stripe.ts) avec une base en mémoire :
//   1. produit « Arbor Learning Plus » et ses deux prix (créés une fois, retrouvés ensuite par lookup_key) ;
//   2. configuration du portail client (moyen de paiement, factures, coordonnées, changement de formule, résiliation) ;
//   3. session Checkout réelle (URL checkout.stripe.com) et session de portail réelle (billing.stripe.com) ;
//   4. paiement test (carte 4242 via pm_card_visa), webhooks RÉELS relus dans /v1/events, signés comme Stripe, traités ;
//   5. changement de formule, échec de paiement (pm_card_chargeCustomerFail), résiliation ;
//   6. nettoyage : les clients de test créés ici sont supprimés (produit et prix gardés : ce sont ceux à configurer).
// Usage : STRIPE_SECRET_KEY=sk_test_… deno run --allow-net --allow-env tools/stripe-test-mode.ts
// (Dans l'environnement cloud de Claude, la clé est injectée par le proxy : une valeur factice sk_test_… suffit.)
import { type BillingDb, type BillingDeps, type Entitlement, type EventStatus, handleBilling, type SubRow } from "../supabase/functions/billing/billing.ts";
import { makeStripe, signPayload } from "../supabase/functions/billing/stripe.ts";

const key = Deno.env.get("STRIPE_SECRET_KEY") || "";
if (!/^sk_test_/.test(key)) { console.error("Refusé : clé de TEST requise (sk_test_…)."); Deno.exit(2); }
const stripe = makeStripe(key);
let failed = 0;
const check = (name: string, ok: boolean, extra = "") => { console.log(`${ok ? "✓" : "✗"} ${name}${extra ? " : " + extra : ""}`); if (!ok) failed++; };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ---------- 1. Produit et prix ----------
async function priceFor(lookup: string, amount: number, interval: "month" | "year", product: string | null) {
  const found = await stripe("GET", "prices", { lookup_keys: [lookup], active: true, limit: 1 });
  if (found.data?.[0]) return { price: found.data[0], product: found.data[0].product as string };
  const prod = product || (await stripe("POST", "products", { name: "Arbor Learning Plus", metadata: { arbor: "learning_plus" } })).id;
  const p = await stripe("POST", "prices", { product: prod, currency: "eur", unit_amount: amount, recurring: { interval }, lookup_key: lookup, nickname: `Learning Plus ${interval === "month" ? "mensuel" : "annuel"}` });
  return { price: p, product: prod };
}
const m = await priceFor("arbor_plus_monthly", 699, "month", null);
const y = await priceFor("arbor_plus_yearly", 5900, "year", m.product);
check("T01 clé en mode test (aucun objet live)", m.price.livemode === false && y.price.livemode === false);
check("T02 prix Learning Plus : 6,99 €/mois et 59 €/an, même produit", m.price.unit_amount === 699 && y.price.unit_amount === 5900 && m.product === y.product, `${m.price.id} / ${y.price.id}`);

// ---------- 2. Portail client ----------
const confs = await stripe("GET", "billing_portal/configurations", { is_default: true, active: true, limit: 1 });
const portalFeatures = {
  business_profile: { headline: "Arbor : gère ton abonnement Learning Plus" },
  features: {
    payment_method_update: { enabled: true },
    invoice_history: { enabled: true },
    customer_update: { enabled: true, allowed_updates: ["email", "address", "name", "tax_id"] },
    subscription_cancel: { enabled: true, mode: "at_period_end", cancellation_reason: { enabled: true, options: ["too_expensive", "unused", "other"] } },
    subscription_update: { enabled: true, default_allowed_updates: ["price"], proration_behavior: "create_prorations", products: [{ product: m.product, prices: [m.price.id, y.price.id] }] },
  },
};
const conf = confs.data?.[0] ? await stripe("POST", `billing_portal/configurations/${confs.data[0].id}`, portalFeatures) : await stripe("POST", "billing_portal/configurations", portalFeatures);
check("T03 portail client configuré (paiement, factures, coordonnées, changement de formule, résiliation)", conf.features?.subscription_update?.enabled && conf.features?.subscription_cancel?.enabled && conf.features?.invoice_history?.enabled && conf.features?.payment_method_update?.enabled);

// ---------- Base en mémoire, mêmes règles que la migration 018 ----------
const customers = new Map<string, string>(), subs = new Map<string, SubRow>(), ents = new Map<string, Entitlement>(), events = new Map<string, EventStatus>();
const db: BillingDb = {
  customerOf: async (u) => customers.get(u) ?? null,
  saveCustomer: async (u, c) => { if (!customers.has(u)) customers.set(u, c); },
  userOfCustomer: async (c) => [...customers].find(([, v]) => v === c)?.[0] ?? null,
  upsertSubscription: async (r) => { subs.set(r.stripe_subscription_id, r); },
  subscriptionsOf: async (u) => [...subs.values()].filter((s) => s.user_id === u),
  entitlementOf: async (u) => ents.get(u) ?? null,
  setPaidEntitlement: async (u, until, id) => { ents.set(u, { plan: "plus", source: "paiement", valid_until: until, stripe_subscription_id: id }); },
  clearPaidEntitlement: async (u) => { if (ents.get(u)?.source === "paiement") ents.delete(u); },
  claimEvent: async (e) => { const p = events.get(e.id); if (!p) { events.set(e.id, "recu"); return null; } return p; },
  finishEvent: async (id, st) => { events.set(id, st); },
};
const WH = "whsec_verification_locale";
const U1 = crypto.randomUUID(), U2 = crypto.randomUUID();
const deps: BillingDeps = {
  stripe, secretKey: key, webhookSecret: WH, allowLive: false, prices: { month: m.price.id, year: y.price.id }, plusConfigured: true, trialDays: 0,
  siteUrl: "https://hmzr944.github.io/Landing-page/", origins: ["https://hmzr944.github.io"], db,
  getUser: async (jwt) => (jwt === "u1" ? { id: U1, email: "arbor-test-1@example.com" } : jwt === "u2" ? { id: U2, email: "arbor-test-2@example.com" } : null),
  log: (l, msg, x) => { if (l !== "info") console.log(`   [${l}] ${msg} ${JSON.stringify(x || {})}`); },
};
const act = async (jwt: string, body: unknown) => { const r = await handleBilling(new Request("https://fn/billing", { method: "POST", headers: { authorization: `Bearer ${jwt}`, "content-type": "application/json" }, body: JSON.stringify(body) }), deps); return { status: r.status, data: await r.json() }; };
// Webhooks réels : on relit les événements que Stripe a produits pour cet objet, on les signe comme Stripe et on les envoie
const t0 = Math.floor(Date.now() / 1000) - 5;
async function deliver(types: string[], objectId: string) {
  let sent = 0;
  for (let i = 0; i < 8 && !sent; i++) {
    const list = await stripe("GET", "events", { created: { gte: t0 }, limit: 100, types });
    for (const e of (list.data || []).reverse()) {
      const o = e.data?.object || {};
      const rel = o.id === objectId || o.subscription === objectId || o.parent?.subscription_details?.subscription === objectId || o.customer === objectId;
      if (!rel || events.has(e.id)) continue;
      const raw = JSON.stringify(e);
      const r = await handleBilling(new Request("https://fn/billing", { method: "POST", headers: { "stripe-signature": await signPayload(raw, WH) }, body: raw }), deps);
      if (r.status !== 200) console.log(`   webhook ${e.type} → ${r.status} ${await r.text()}`);
      sent++;
    }
    if (!sent) await sleep(1500);
  }
  return sent;
}
const created: string[] = [];
try {
  // ---------- 3. Checkout et portail réels ----------
  const ck = await act("u1", { action: "checkout", plan: "plus", interval: "month" });
  check("T04 session Stripe Checkout réelle créée", ck.status === 200 && /^https:\/\/checkout\.stripe\.com\//.test(ck.data.url), ck.data.url?.slice(0, 60));
  const cus1 = customers.get(U1)!; created.push(cus1);
  const sid = ck.data.url.match(/(cs_test_[A-Za-z0-9]+)/)?.[1];
  if (sid) {
    const s = await stripe("GET", `checkout/sessions/${sid}`, { expand: ["line_items"] });
    check("T05 Checkout : abonnement au prix mensuel du serveur, lié à la personne, retours vers Arbor", s.mode === "subscription" && s.line_items?.data?.[0]?.price?.id === m.price.id && s.client_reference_id === U1 && s.customer === cus1 && /checkout=ok&session_id=cs_test_/.test(s.success_url) && /#\/abonnement\/annule$/.test(s.cancel_url));
    const cf = await act("u1", { action: "confirm", session_id: sid });
    check("T06 retour de Checkout non payé : aucun droit ouvert", cf.status === 200 && cf.data.plan === "free" && cf.data.checkout === "open");
    const cfOther = await act("u2", { action: "confirm", session_id: sid });
    check("T07 la session d'une autre personne est refusée", cfOther.status === 403);
  }
  const pt = await act("u1", { action: "portal" });
  check("T08 session réelle du portail client Stripe", pt.status === 200 && /^https:\/\/billing\.stripe\.com\//.test(pt.data.url));

  // ---------- 4. Paiement test réussi (carte 4242) ----------
  await stripe("POST", "payment_methods/pm_card_visa/attach", { customer: cus1 }).then((pm) => stripe("POST", `customers/${cus1}`, { invoice_settings: { default_payment_method: pm.id } }));
  const sub = await stripe("POST", "subscriptions", { customer: cus1, items: [{ price: m.price.id }], metadata: { user_id: U1 }, payment_behavior: "error_if_incomplete" });
  check("T09 paiement test accepté : abonnement actif chez Stripe", sub.status === "active", sub.status);
  const n1 = await deliver(["customer.subscription.created", "invoice.paid", "invoice.payment_succeeded"], sub.id);
  check("T10 webhooks réels (abonnement créé, facture payée) vérifiés et traités", n1 >= 2 && [...events.values()].every((s) => s === "traite" || s === "ignore"), `${n1} événement(s)`);
  check("T11 droit premium ouvert côté serveur jusqu'à la fin de période", ents.get(U1)?.plan === "plus" && ents.get(U1)?.source === "paiement" && new Date(ents.get(U1)!.valid_until!) > new Date(Date.now() + 27 * 86400e3));
  const st = await act("u1", { action: "status" });
  check("T12 état lu par l'interface : Learning Plus mensuel actif", st.data.plan === "plus" && st.data.subscription?.status === "active" && st.data.subscription?.interval === "month");
  const again = await act("u1", { action: "checkout", plan: "plus", interval: "year" });
  check("T13 second achat refusé tant qu'un abonnement est ouvert", again.status === 409);

  // ---------- 5a. Changement de formule (ce que fait le portail) ----------
  const item = sub.items.data[0].id;
  await stripe("POST", `subscriptions/${sub.id}`, { items: [{ id: item, price: y.price.id }], proration_behavior: "create_prorations" });
  await deliver(["customer.subscription.updated"], sub.id);
  check("T14 changement de formule : abonnement annuel synchronisé", subs.get(sub.id)?.billing_interval === "year" && ents.get(U1)?.plan === "plus");

  // ---------- 5b. Résiliation en fin de période puis immédiate ----------
  await stripe("POST", `subscriptions/${sub.id}`, { cancel_at_period_end: true });
  await deliver(["customer.subscription.updated"], sub.id);
  check("T15 résiliation programmée : accès gardé jusqu'à la fin de période", subs.get(sub.id)?.cancel_at_period_end === true && ents.get(U1)?.plan === "plus");
  await stripe("DELETE", `subscriptions/${sub.id}`);
  await deliver(["customer.subscription.deleted"], sub.id);
  check("T16 abonnement résilié : droit premium retiré", subs.get(sub.id)?.status === "canceled" && !ents.has(U1));

  // ---------- 5c. Paiement refusé ----------
  const ck2 = await act("u2", { action: "checkout", plan: "plus", interval: "month" });
  const cus2 = customers.get(U2)!; created.push(cus2);
  check("T17 seconde personne : son propre client Stripe", ck2.status === 200 && !!cus2 && cus2 !== cus1);
  const pm2 = await stripe("POST", "payment_methods/pm_card_chargeCustomerFail/attach", { customer: cus2 });
  await stripe("POST", `customers/${cus2}`, { invoice_settings: { default_payment_method: pm2.id } });
  const bad = await stripe("POST", "subscriptions", { customer: cus2, items: [{ price: m.price.id }], metadata: { user_id: U2 }, payment_behavior: "allow_incomplete" });
  await deliver(["customer.subscription.created", "invoice.payment_failed"], bad.id);
  check("T18 carte refusée : abonnement incomplet, aucun droit premium", ["incomplete", "past_due"].includes(subs.get(bad.id)?.status || "") && !ents.has(U2), subs.get(bad.id)?.status);
  await stripe("DELETE", `subscriptions/${bad.id}`).catch(() => {});

  // ---------- Idempotence avec un vrai événement ----------
  const anyEvt = [...events.keys()][0];
  const e = await stripe("GET", `events/${anyEvt}`), raw = JSON.stringify(e);
  const r = await handleBilling(new Request("https://fn/billing", { method: "POST", headers: { "stripe-signature": await signPayload(raw, WH) }, body: raw }), deps);
  check("T19 même événement reçu deux fois : traité une seule fois", (await r.json()).duplicate === true);
  const forged = await handleBilling(new Request("https://fn/billing", { method: "POST", headers: { "stripe-signature": await signPayload(raw, "whsec_pirate") }, body: raw }), deps);
  check("T20 événement réel avec une signature fausse : refusé", forged.status === 400);
} finally {
  for (const c of created) await stripe("DELETE", `customers/${c}`).catch(() => {});
  console.log(`\nPrix à mettre dans les secrets : STRIPE_PRICE_PLUS_MONTHLY=${m.price.id}  STRIPE_PRICE_PLUS_YEARLY=${y.price.id}`);
  console.log(failed ? `${failed} vérification(s) en échec` : "Toutes les vérifications Stripe (mode test) passent.");
}
Deno.exit(failed ? 1 : 0);
