# Arbor 5 · actions à faire par la personne propriétaire (production)

Ces étapes demandent ton compte Supabase. Rien de cela n'a été fait depuis la branche de travail : le code et les
migrations sont prêts et testés sur une base PostgreSQL 16 locale (`node tests/db-rls.js`) et avec Deno
(`deno test --allow-net --allow-env --allow-read supabase/functions/tutor/`).

## 0. Protéger l'existant (avant tout)

1. Supabase → Database → Backups : vérifier qu'une sauvegarde récente existe (ou en déclencher une si l'offre le permet).
2. Noter la liste des migrations déjà appliquées : `select * from supabase_migrations.schema_migrations order by version;`
   (ou, si les migrations ont été collées à la main dans l'éditeur SQL, vérifier la présence de `public.transmissions`,
   `public.team_passes`, et de la fonction `public.account_deletion_prepare`).

## 1. G-01 · Desktop : origines autorisées par la fonction `tutor`

La fonction autorise par défaut `https://hmzr944.github.io`, `tauri://localhost` (macOS/Linux) et `http://tauri.localhost`
(Windows). Si le secret `TUTOR_ORIGINS` existe en production, il **remplace** cette liste.

Choisir **une** des deux options :

- Supprimer le secret : `supabase secrets unset TUTOR_ORIGINS` (le défaut s'applique) ;
- ou le corriger : `supabase secrets set TUTOR_ORIGINS="https://hmzr944.github.io,tauri://localhost,http://tauri.localhost"`.

Vérification après redéploiement (étape 3) : depuis un terminal,
`curl -si -X OPTIONS https://<projet>.supabase.co/functions/v1/tutor -H "Origin: tauri://localhost" -H "Access-Control-Request-Method: POST" | grep -i access-control-allow-origin`
doit répondre `tauri://localhost`.

## 2. G-02 · Migrations, dans l'ordre

Appliquer seulement celles qui manquent, **dans cet ordre** : `012_transmission.sql` → `013_access.sql` →
`014_account_deletion.sql` → `015_account_deletion_owners.sql` → `016_learning_sync.sql` → `017_entitlements.sql` → `018_billing.sql`.
Toutes sont rejouables (`if not exists`, `create or replace`) et aucune ne supprime de données.

- 014 : les références facultatives vers un compte passent en « on delete set null » ; RLS sur `arbor_private.pass_attempts`.
- 015 : auteur d'une transmission, téléverseur d'un document, créateur d'une invitation, d'une règle d'accès ou d'un pass
  deviennent facultatifs (« on delete set null ») ; ajoute `transfer_ownership` et `account_deletion_prepare`
  (exécutable par le service seulement). `organizations.created_by` reste obligatoire.

- 016 : synchronisation Learning entre appareils (`learning_sync`, `sync_push`, `sync_pull`, `sync_forget`), opt-in ;
  voir `docs/sync-learning.md`. Sans elle, l'activation de la synchro échoue proprement (rien n'est perdu).
- 017 : table `entitlements` (offre « plus » accordée par le service seulement). Seule, elle ne change rien.
- 018 : abonnements Stripe (`billing_customers`, `billing_subscriptions`, `billing_events`), lecture de ses seules lignes,
  aucune écriture depuis le navigateur, journal des événements réservé au serveur (tests BI0–BI7). Requise avant de déployer
  la fonction `billing` ; voir `docs/stripe-configuration.md`. Ne modifie pas les offres manuelles existantes.

Avec la CLI : `supabase db push`. Sinon : coller chaque fichier dans l'éditeur SQL, un par un, dans l'ordre.

Vérification : `select public.account_deletion_prepare('00000000-0000-0000-0000-000000000000');` en tant que service
doit répondre `ok` (identifiant inexistant : rien à transférer).

## 3. Redéployer la fonction `tutor`

`supabase functions deploy tutor`. Elle doit être redéployée **après** la migration 015 : la suppression de compte
appelle désormais `account_deletion_prepare`. Avant redéploiement, l'ancienne version filtrait sur un rôle « owner »
qui n'existe pas dans `org_role` : toute demande de suppression de compte échouait (« suppression impossible »).

## 4. Contrôle rapide après déploiement

1. Compte de test Learning seul → Mon compte → taper SUPPRIMER → « Compte supprimé ».
2. Compte de test qui a créé une organisation, seul administrateur → message « Tu es propriétaire d'une organisation… Nomme d'abord une autre personne administrateur… ».
3. Même compte après avoir nommé un second administrateur → suppression acceptée ; l'organisation reste, le journal
   d'audit montre « organisation.propriete_transferee ».

## 5. Quotas par offre (B-02) : seulement quand tu le décides

Rien n'est vendu ni payé par ce code, et aucun prix ni aucune offre n'a été modifié. Pour donner plus de quotas à une
personne (pilote, essai) :

1. fixer les quotas « plus » : `supabase secrets set PLUS_TUTOR_MONTHLY_LIMIT=… PLUS_GEN_MONTHLY_LIMIT=… PLUS_ORG_MONTHLY_LIMIT=…`
   (une valeur absente ou inférieure à la limite gratuite est ignorée : on ne peut pas réduire les quotas par erreur) ;
2. accorder l'offre : `insert into public.entitlements (user_id, plan, source, valid_until, note) values ('<id>', 'plus', 'essai', now() + interval '30 days', 'pilote');`
3. vérifier : la tâche `usage` de la fonction `tutor` renvoie `plan: "plus"` et les nouvelles limites.

## Ce qui reste une décision de ta part

- Transfert automatique : en cas de suppression, la propriété va à l'administrateur actif le plus ancien. Si tu
  préfères exiger un transfert manuel, il suffit de faire répondre `owner` à `account_deletion_prepare` dès qu'il y a
  une organisation créée par la personne.
- `transfer_ownership` (transfert volontaire) est disponible en base ; aucun bouton ne l'appelle encore dans l'espace
  organisation.
