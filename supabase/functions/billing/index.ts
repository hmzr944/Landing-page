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
import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import { type BillingDb, type BillingDeps, handleBilling, parseOrigins } from "./billing.ts";
import { makeStripe } from "./stripe.ts";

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
