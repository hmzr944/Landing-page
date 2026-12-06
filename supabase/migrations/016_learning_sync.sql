-- Arbor 5 · synchronisation de l'espace personnel (Learning) entre appareils (docs/sync-learning.md).
-- Activée par la personne (opt-in, Mon compte → Synchroniser mes cours). À appliquer après 015. Rejouable.
--
-- Une ligne = un élément versionné : un cours entier (subject), une observation (obs, jamais modifiée), le profil
-- (xp, trophées, statistiques) ou les réglages partagés (settings). Chaque écriture prend un numéro de révision
-- croissant propre à la personne (rev) : un appareil demande « tout ce qui a changé depuis ma révision N ».
-- Concurrence optimiste : on écrit un élément en annonçant la version sur laquelle on s'est basé (base). Si le serveur
-- a une autre version, il ne change rien et renvoie la sienne (conflit) : c'est l'appareil qui fusionne, puis renvoie.
-- Une suppression est une pierre tombale (deleted = true, contenu effacé) : les autres appareils l'apprennent.
-- Chiffrement : chiffré au repos par l'hébergeur, PAS chiffré de bout en bout (décision ouverte, docs/sync-learning.md).
-- Personne d'autre que la personne ne lit ses lignes (RLS) ; elles partent avec le compte (on delete cascade).

create table if not exists public.learning_sync (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('subject', 'obs', 'profile', 'settings')),
  item_id text not null check (item_id ~ '^[A-Za-z0-9_-]{1,40}$'),
  version integer not null check (version >= 1),
  rev bigint not null,
  deleted boolean not null default false,
  payload jsonb check (payload is null or pg_column_size(payload) <= 2000000),
  device text check (device is null or char_length(device) <= 40),
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, item_id),
  check (deleted or payload is not null)
);
create index if not exists learning_sync_rev on public.learning_sync (user_id, rev);

create table if not exists public.learning_sync_heads (
  user_id uuid primary key references auth.users (id) on delete cascade,
  rev bigint not null default 0
);

alter table public.learning_sync enable row level security;
alter table public.learning_sync_heads enable row level security;
drop policy if exists ls_read on public.learning_sync;
create policy ls_read on public.learning_sync for select to authenticated using (user_id = auth.uid());
drop policy if exists lsh_read on public.learning_sync_heads;
create policy lsh_read on public.learning_sync_heads for select to authenticated using (user_id = auth.uid());
-- Aucune écriture directe : seulement par sync_push / sync_forget
revoke insert, update, delete on public.learning_sync, public.learning_sync_heads from anon, authenticated;
revoke all on public.learning_sync, public.learning_sync_heads from anon;
grant select on public.learning_sync, public.learning_sync_heads to authenticated;

-- p_items : [{ kind, id, base, deleted?, payload?, device? }] (200 au plus)
-- Renvoie { rev, accepted: [{kind,id,version}], conflicts: [{kind,id,version,deleted,payload}] }
create or replace function public.sync_push(p_items jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  it jsonb; cur public.learning_sync; v_kind text; v_id text; v_base int; v_del boolean; v_payload jsonb; v_rev bigint;
  acc jsonb := '[]'::jsonb; conf jsonb := '[]'::jsonb; n_subj int; n_obs int;
begin
  if v_user is null then raise exception 'connexion requise'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 200 then raise exception 'lot invalide (200 éléments au plus)'; end if;
  insert into public.learning_sync_heads (user_id) values (v_user) on conflict (user_id) do nothing;
  perform 1 from public.learning_sync_heads where user_id = v_user for update; -- un envoi à la fois par personne
  for it in select * from jsonb_array_elements(p_items) loop
    v_kind := it->>'kind'; v_id := it->>'id'; v_base := coalesce((it->>'base')::int, 0);
    v_del := coalesce((it->>'deleted')::boolean, false);
    v_payload := case when v_del then null else it->'payload' end;
    if v_kind is null or v_id is null or (not v_del and (v_payload is null or jsonb_typeof(v_payload) <> 'object')) then
      raise exception 'élément invalide';
    end if;
    select * into cur from public.learning_sync where user_id = v_user and kind = v_kind and item_id = v_id;
    -- Une observation ne change jamais : la renvoyer est sans effet (pas de doublon)
    if v_kind = 'obs' and found then
      acc := acc || jsonb_build_object('kind', v_kind, 'id', v_id, 'version', cur.version);
      continue;
    end if;
    if coalesce(cur.version, 0) <> v_base then
      conf := conf || jsonb_build_object('kind', v_kind, 'id', v_id, 'version', cur.version, 'deleted', cur.deleted, 'payload', cur.payload);
      continue;
    end if;
    if cur.version is null then
      select count(*) filter (where kind = 'subject'), count(*) filter (where kind = 'obs') into n_subj, n_obs from public.learning_sync where user_id = v_user;
      if (v_kind = 'subject' and n_subj >= 500) or (v_kind = 'obs' and n_obs >= 50000) then raise exception 'limite de synchronisation atteinte'; end if;
    end if;
    update public.learning_sync_heads set rev = rev + 1 where user_id = v_user returning rev into v_rev;
    insert into public.learning_sync (user_id, kind, item_id, version, rev, deleted, payload, device, updated_at)
      values (v_user, v_kind, v_id, v_base + 1, v_rev, v_del, v_payload, left(it->>'device', 40), now())
      on conflict (user_id, kind, item_id) do update set version = excluded.version, rev = excluded.rev, deleted = excluded.deleted,
        payload = excluded.payload, device = excluded.device, updated_at = excluded.updated_at;
    acc := acc || jsonb_build_object('kind', v_kind, 'id', v_id, 'version', v_base + 1);
  end loop;
  return jsonb_build_object('rev', (select rev from public.learning_sync_heads where user_id = v_user), 'accepted', acc, 'conflicts', conf);
end $$;

-- Tout ce qui a changé depuis la révision p_since, dans l'ordre (500 au plus par appel ; « more » = il en reste)
create or replace function public.sync_pull(p_since bigint default 0, p_limit integer default 500) returns jsonb
language sql stable security definer set search_path = '' as $$
  with page as (
    select kind, item_id, version, rev, deleted, payload, device, updated_at from public.learning_sync
    where user_id = auth.uid() and rev > coalesce(p_since, 0)
    order by rev limit least(greatest(coalesce(p_limit, 500), 1), 500)
  )
  select jsonb_build_object(
    'rev', coalesce((select max(rev) from page), (select rev from public.learning_sync_heads where user_id = auth.uid()), 0),
    'head', coalesce((select rev from public.learning_sync_heads where user_id = auth.uid()), 0),
    'items', coalesce((select jsonb_agg(jsonb_build_object('kind', kind, 'id', item_id, 'version', version, 'rev', rev, 'deleted', deleted,
      'payload', payload, 'device', device, 'at', updated_at) order by rev) from page), '[]'::jsonb));
$$;

-- Effacer toutes ses données synchronisées (elles restent sur les appareils)
create or replace function public.sync_forget() returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if auth.uid() is null then raise exception 'connexion requise'; end if;
  delete from public.learning_sync where user_id = auth.uid();
  get diagnostics n = row_count; -- la révision n'est pas remise à zéro : les appareils continuent de voir les changements suivants
  return n;
end $$;

revoke all on function public.sync_push(jsonb), public.sync_pull(bigint, integer), public.sync_forget() from public, anon;
grant execute on function public.sync_push(jsonb), public.sync_pull(bigint, integer), public.sync_forget() to authenticated;
