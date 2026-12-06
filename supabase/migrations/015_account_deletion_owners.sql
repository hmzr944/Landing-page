-- Arbor 5 · suppression du compte, cas restants (docs/audit-maturite.md D-01b). À appliquer après 014.
-- Avant : supprimer le compte de la personne qui a créé une organisation, rédigé une transmission, téléversé un document,
-- créé une invitation, une règle d'accès ou un pass d'équipe échouait (références obligatoires vers auth.users).
-- 1. Ces références (sauf organizations.created_by) deviennent facultatives et passent en « on delete set null » :
--    le contenu reste dans l'organisation, sans l'identité de la personne partie. Le journal d'audit est conservé.
--    Les politiques d'écriture exigent toujours created_by = auth.uid() : une nouvelle ligne a toujours son auteur.
-- 2. organizations.created_by reste obligatoire : une organisation a toujours une personne propriétaire.
--    public.transfer_ownership : la propriétaire actuelle transmet la propriété à un membre actif (qui devient administrateur).
--    public.account_deletion_prepare (service_role seulement, appelée par la fonction tutor) : pour chaque organisation
--    créée par la personne, la propriété passe à l'administrateur actif le plus ancien ; s'il n'y en a aucun, la suppression
--    est refusée (« owner ») et rien ne change. Chaque transfert est inscrit au journal d'audit.
-- Rejouable sans erreur. Aucune donnée n'est supprimée par cette migration.

do $$
declare r record;
begin
  for r in
    select c.conname, n.nspname, t.relname, a.attname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f'
      and c.confrelid = 'auth.users'::regclass
      and c.confdeltype = 'a'
      and array_length(c.conkey, 1) = 1
      and a.attnotnull
      and n.nspname in ('public', 'arbor_private')
      and not (n.nspname = 'public' and t.relname = 'organizations' and a.attname = 'created_by')
  loop
    execute format('alter table %I.%I alter column %I drop not null', r.nspname, r.relname, r.attname);
    execute format('alter table %I.%I drop constraint %I', r.nspname, r.relname, r.conname);
    execute format('alter table %I.%I add constraint %I foreign key (%I) references auth.users (id) on delete set null',
      r.nspname, r.relname, r.conname, r.attname);
  end loop;
end $$;

-- Transfert volontaire de la propriété (depuis l'espace organisation)
create or replace function public.transfer_ownership(p_org uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not arbor_private.is_owner(p_org) then raise exception 'accès refusé'; end if;
  if p_user = auth.uid() then raise exception 'déjà propriétaire'; end if;
  if not exists (select 1 from public.memberships where org_id = p_org and user_id = p_user and status = 'active') then
    raise exception 'membre actif introuvable';
  end if;
  update public.memberships set role = 'admin' where org_id = p_org and user_id = p_user;
  update public.organizations set created_by = p_user where id = p_org;
  perform arbor_private.audit(p_org, 'organisation.propriete_transferee', p_user::text, jsonb_build_object('de', auth.uid(), 'motif', 'volontaire'));
end $$;
revoke all on function public.transfer_ownership(uuid, uuid) from public;
grant execute on function public.transfer_ownership(uuid, uuid) to authenticated;

-- Préparation de la suppression d'un compte : 'ok' (transferts faits) ou 'owner' (aucun administrateur pour reprendre)
create or replace function public.account_deletion_prepare(p_user uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare o record; v_next uuid;
begin
  -- Vérifier d'abord toutes les organisations : on ne transfère rien si l'une d'elles bloque
  for o in select id from public.organizations where created_by = p_user loop
    if not exists (select 1 from public.memberships m where m.org_id = o.id and m.user_id <> p_user and m.role = 'admin' and m.status = 'active') then
      return 'owner';
    end if;
  end loop;
  for o in select id from public.organizations where created_by = p_user loop
    select m.user_id into v_next from public.memberships m
      where m.org_id = o.id and m.user_id <> p_user and m.role = 'admin' and m.status = 'active'
      order by m.created_at, m.user_id limit 1;
    update public.organizations set created_by = v_next where id = o.id;
    insert into public.audit_logs (org_id, actor, action, target, detail)
      values (o.id, null, 'organisation.propriete_transferee', v_next::text, jsonb_build_object('motif', 'suppression_compte'));
  end loop;
  return 'ok';
end $$;
revoke all on function public.account_deletion_prepare(uuid) from public, anon, authenticated;
grant execute on function public.account_deletion_prepare(uuid) to service_role;
