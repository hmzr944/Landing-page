-- Arbor 5 · offre de chaque personne, pour des quotas par offre côté serveur (docs/audit-maturite.md B-02, J-01).
-- À appliquer après 016. Rejouable. Aucun paiement : une ligne n'est créée que par le service (tableau de bord,
-- éditeur SQL, ou plus tard un fournisseur de paiement). Sans ligne, la personne a l'offre gratuite.
-- Les quotas de l'offre « plus » sont fixés par les secrets de la fonction tutor (PLUS_*_MONTHLY_LIMIT) ;
-- absents, ils valent les quotas gratuits : cette migration seule ne change rien pour personne.

create table if not exists public.entitlements (
  user_id uuid primary key references auth.users (id) on delete cascade,
  plan text not null check (plan in ('plus')),
  source text not null default 'manuel' check (source in ('manuel', 'essai', 'paiement')),
  valid_until timestamptz,
  note text check (note is null or char_length(note) <= 200),
  created_at timestamptz not null default now()
);
alter table public.entitlements enable row level security;
drop policy if exists ent_read on public.entitlements;
create policy ent_read on public.entitlements for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete on public.entitlements from anon, authenticated;
revoke all on public.entitlements from anon;
grant select on public.entitlements to authenticated;
