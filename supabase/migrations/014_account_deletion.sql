-- Arbor 5 · suppression du compte (docs/audit-maturite.md D-01, G-03). À appliquer après 012 et 013.
-- 1. Les références facultatives vers auth.users (auteur, validé par, décidé par…) passent en « on delete set null » :
--    la trace d'organisation reste, sans l'identité de la personne partie. Les références obligatoires (créateur d'une
--    organisation, auteur d'une transmission…) ne changent pas : la suppression échoue alors sans rien effacer et la
--    fonction tutor répond « suppression impossible ».
-- 2. arbor_private.pass_attempts : RLS activée (défense en profondeur ; seules les fonctions « security definer » y écrivent).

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
      and c.confdeltype = 'a'              -- « no action » : bloque la suppression
      and array_length(c.conkey, 1) = 1
      and not a.attnotnull                 -- colonne facultative seulement
      and n.nspname in ('public', 'arbor_private')
  loop
    execute format('alter table %I.%I drop constraint %I', r.nspname, r.relname, r.conname);
    execute format('alter table %I.%I add constraint %I foreign key (%I) references auth.users (id) on delete set null',
      r.nspname, r.relname, r.conname, r.attname);
  end loop;
end $$;

alter table if exists arbor_private.pass_attempts enable row level security;
