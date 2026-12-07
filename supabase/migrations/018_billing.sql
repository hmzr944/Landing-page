-- Arbor 6 · abonnements Stripe (Learning Plus). À appliquer après 017. Rejouable. Ne modifie ni ne supprime aucune donnée.
-- Arbor ne stocke AUCUNE donnée bancaire : seulement les identifiants Stripe (client, abonnement, prix), l'état de
-- l'abonnement et ses dates. La carte, les factures et l'adresse de facturation restent chez Stripe.
-- Seul le serveur (fonction « billing », clé service) écrit dans ces tables. Le droit premium reste porté par
-- public.entitlements (migration 017), que la fonction « billing » tient à jour depuis Stripe (source = 'paiement') :
-- la fonction « tutor » continue de lire l'offre côté serveur, rien ne dépend du navigateur.

-- Client Stripe de chaque personne (un seul par compte)
create table if not exists public.billing_customers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  stripe_customer_id text not null unique check (stripe_customer_id ~ '^cus_[A-Za-z0-9]+$'),
  created_at timestamptz not null default now()
);

-- Abonnements, copie de l'état Stripe (relu chez Stripe à chaque événement : l'ordre d'arrivée des webhooks est sans effet)
create table if not exists public.billing_subscriptions (
  stripe_subscription_id text primary key check (stripe_subscription_id ~ '^sub_[A-Za-z0-9]+$'),
  user_id uuid not null references auth.users (id) on delete cascade,
  stripe_customer_id text not null,
  stripe_price_id text,
  plan text check (plan is null or plan in ('plus')),
  billing_interval text check (billing_interval is null or billing_interval in ('month', 'year')),
  status text not null check (status in ('incomplete', 'incomplete_expired', 'trialing', 'active', 'past_due', 'canceled', 'unpaid', 'paused')),
  cancel_at_period_end boolean not null default false,
  started_at timestamptz,
  current_period_start timestamptz,
  current_period_end timestamptz,
  trial_end timestamptz,
  canceled_at timestamptz,
  ended_at timestamptz,
  livemode boolean not null default false,
  updated_at timestamptz not null default now()
);
create index if not exists billing_subscriptions_user on public.billing_subscriptions (user_id);

-- Journal des événements Stripe reçus : idempotence (un événement traité ne l'est jamais deux fois) et suivi des erreurs.
-- Aucune charge utile n'est gardée : seulement le type, l'objet concerné et l'issue.
create table if not exists public.billing_events (
  stripe_event_id text primary key check (stripe_event_id ~ '^evt_[A-Za-z0-9]+$'),
  type text not null check (char_length(type) <= 100),
  stripe_object_id text check (stripe_object_id is null or char_length(stripe_object_id) <= 100),
  user_id uuid references auth.users (id) on delete set null,
  status text not null default 'recu' check (status in ('recu', 'traite', 'ignore', 'erreur')),
  error text check (error is null or char_length(error) <= 500),
  attempts int not null default 1,
  livemode boolean not null default false,
  received_at timestamptz not null default now(),
  processed_at timestamptz
);

-- Lien entre le droit premium et l'abonnement qui l'a ouvert (facultatif : les offres manuelles n'en ont pas)
alter table public.entitlements add column if not exists stripe_subscription_id text;

-- Règles d'accès : chacun lit son client et ses abonnements ; personne n'écrit depuis le navigateur ; le journal est réservé au serveur.
alter table public.billing_customers enable row level security;
alter table public.billing_subscriptions enable row level security;
alter table public.billing_events enable row level security;
drop policy if exists bc_read on public.billing_customers;
create policy bc_read on public.billing_customers for select to authenticated using (user_id = auth.uid());
drop policy if exists bs_read on public.billing_subscriptions;
create policy bs_read on public.billing_subscriptions for select to authenticated using (user_id = auth.uid());
revoke all on public.billing_customers, public.billing_subscriptions, public.billing_events from anon, authenticated;
grant select on public.billing_customers, public.billing_subscriptions to authenticated;
