# Plan de mise à jour de la production — 9 décembre 2026

État constaté **en lecture seule** sur le projet Supabase `nnqtgwgwalbbhqzceged` (eu-west-1, PostgreSQL 17) et sur le compte
Stripe **Test**. Rien n'a été modifié en production. Aucun secret n'a été lu en clair (l'API ne renvoie que des empreintes).

## 1. État réel

### Base de données : à jour, rien à appliquer
Comparaison automatique du schéma de production avec une base locale construite par les migrations 001 → 018 du dépôt :

| Élément | Production / dépôt | Écart |
|---|---|---|
| Colonnes (types, nullabilité, défauts) | 421 / 421 | aucun |
| Contraintes | 303 / 303 | aucun |
| Politiques RLS | 59 / 59 | aucun |
| Droits sur les tables (anon, authenticated, service_role) | 85 / 85 | aucun, hors privilège `MAINTAIN` ajouté d'office par PostgreSQL 17 |
| Fonctions SQL (code normalisé, SECURITY DEFINER, droits d'exécution) | 71 / 71 | aucun |
| Déclencheurs | 7 / 7 | aucun |
| Index | 92 / 92 | aucun |

Les migrations 016, 017 et 018 sont donc appliquées et conformes. L'historique des migrations Supabase est vide (application
par l'éditeur SQL) : ce n'est pas un problème, mais `supabase db push` voudrait tout rejouer. **Ne pas lancer `db push`** ;
si besoin, marquer l'historique avec `supabase migration repair --status applied 001 … 018` (sans effet sur les données).

Données de facturation (agrégats seulement) : 3 événements Stripe de test, tous « ignorés » ; 0 abonnement, 0 offre, 0 client
Stripe ; aucun événement LIVE.

### Fonctions : en retard sur le dépôt

| Fonction | Déployée | Code déployé = commit | Manque |
|---|---|---|---|
| `tutor` | v23, 6 déc. 19:32 UTC | `b032600` (5 déc.) | `dadd4be` clé d'IA refusée → arrêt immédiat et message exact ; **`e75983f` résiliation de l'abonnement Stripe à la suppression du compte** |
| `billing` | v1, 9 déc. 11:58 UTC, `verify_jwt=false` (normal : webhook signé) | `e75983f` | `7086fc0` garde-fou anti-double abonnement |
| `swift-worker` | v1, 9 déc. 11:46 UTC, `verify_jwt=true` | copie de `billing` (`e75983f`) | **absente du dépôt** : déploiement en double sous un nom aléatoire |

Vérifié en cherchant dans le paquet déployé des chaînes propres à chaque commit.

### Configuration (noms des secrets, valeurs non lues)
- Présents : `AI_API_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_PLUS_MONTHLY`, `STRIPE_PRICE_PLUS_YEARLY`,
  `SITE_URL`, `TUTOR_MONTHLY_LIMIT`, `ORG_MONTHLY_LIMIT`, `PLUS_TUTOR_MONTHLY_LIMIT`, `PLUS_GEN_MONTHLY_LIMIT`, `BREVO_API_KEY`, `MAIL_FROM`.
- Absents (comportement par défaut, voulu) : `STRIPE_ALLOW_LIVE` (LIVE refusé), `TUTOR_ORIGINS` (liste d'origines par défaut,
  Tauri inclus), `GEN_MONTHLY_LIMIT` (150), `STRIPE_TRIAL_DAYS` (pas d'essai).
- Quotas (valeurs non secrètes retrouvées par leur empreinte) : gratuit 60 dialogues / 150 générations ; **Plus 60 / 150**.
  Plus n'apporte donc rien : `billing` le détecte et **la vente est fermée** (`offre_non_configuree`). Décision à prendre (§ 3).
- Webhook Stripe Test : un seul point de terminaison, vers `/functions/v1/billing`, 11 événements, activé. Aucun vers `swift-worker`.

## 2. Risques

| Action | Risque | Niveau | Parade |
|---|---|---|---|
| Migrations | aucune à appliquer | nul | ne pas lancer `db push` |
| Redéployer `tutor` | lit `billing_subscriptions` (existe) et `STRIPE_SECRET_KEY` (existe) ; si Stripe ne répond pas, la suppression de compte est refusée (rien n'est perdu) | faible | retour arrière : redéployer `b032600` |
| Ne **pas** redéployer `tutor` | une personne abonnée qui supprime son compte resterait facturée par Stripe | **élevé dès la première vente** | redéployer avant d'ouvrir la vente |
| Redéployer `billing` | 2 appels Stripe de plus par achat (lecture + expiration) ; vérifiés : liste des abonnements et des sessions par client contre la vraie API Test | faible | retour arrière : redéployer `e75983f` |
| Garder `swift-worker` | seconde porte vers Checkout **sans** le garde-fou anti-doublon, avec accès aux secrets Stripe du projet | moyen | la supprimer (aucune référence dans le dépôt ni dans Stripe) |
| Fixer les quotas Plus | ouvre la vente (en Test tant que la clé est `sk_test_`) | décision commerciale | choisir les valeurs ; vérifier `sales_open` |

## 3. Plan d'exécution (chaque étape attend ton feu vert)

Prérequis : CLI Supabase connectée (`supabase login`), depuis la branche `claude/arbor-design-motion-system-xoegr3` à jour.

1. **Redéployer `tutor`**
   `supabase functions deploy tutor --project-ref nnqtgwgwalbbhqzceged`
   Contrôle : `GET /v1/projects/…/functions/tutor` → version 24 ; une question au tuteur depuis l'app répond ; le journal ne montre pas d'erreur.
2. **Redéployer `billing`** (garder la vérification JWT désactivée : le webhook n'a pas de jeton, il est signé)
   `supabase functions deploy billing --no-verify-jwt --project-ref nnqtgwgwalbbhqzceged`
   Contrôle : version 2 ; Stripe Test → Webhooks → « Envoyer un événement de test » → **200** ; `billing_events` gagne une ligne `ignore`.
3. **Supprimer `swift-worker`** (non destructif pour les données : c'est une copie de code)
   `supabase functions delete swift-worker --project-ref nnqtgwgwalbbhqzceged`
4. **Décider des quotas Plus**, puis : `supabase secrets set PLUS_TUTOR_MONTHLY_LIMIT=… PLUS_GEN_MONTHLY_LIMIT=…`
   Contrôle : `{"action":"status"}` connecté → `sales_open: true`.
5. **Achat de bout en bout en mode Test** avec un compte de test (pas un compte réel), carte `4242 4242 4242 4242`, puis
   les 7 scénarios de `docs/stripe-configuration.md` § 8 (dont les deux onglets et la suppression de compte abonné).
6. Optionnel : `supabase migration repair --status applied` pour 001 → 018 (rend `db push` sûr à l'avenir).

LIVE reste hors du plan : il demande `STRIPE_ALLOW_LIVE=oui`, une clé `sk_live_`, des prix et un webhook LIVE, et ton autorisation explicite.

## 4. Vérifications faites en environnement de test

- PostgreSQL 16 local, migrations 001 → 018 rejouées deux fois : tests RLS `db-rls` verts (dont BI0–BI7, EN0–EN4, SY0–SY13).
- Deno : 109 tests `tutor` + `billing` verts ; `deno check` des deux fonctions vert.
- Navigateur : `billing` (B1–B25) vert ; CI complète verte sur `133819f`.
- Stripe **Test** (connecteur) : `GET /v1/checkout/sessions?customer=…&status=open` renvoie bien les deux sessions ouvertes du
  même client ; `GET /v1/subscriptions?customer=…&status=all` répond (liste vide). L'expiration
  (`POST /v1/checkout/sessions/{id}/expire`) n'est pas offerte par le connecteur : couverte seulement par le test Deno.
  Reste dans Stripe Test : client `cus_VmMbkfkA4TTJtE` (métadonnée `arbor_test`), sans abonnement ; ses 2 sessions expirent seules en 24 h.

## 5. Exécution — 9 décembre 2026, ~16 h 40 UTC (autorisée)

| Étape | Résultat |
|---|---|
| Contrôle préalable `billing` | sans `verify_jwt`, la fonction exige elle-même un jeton validé par Supabase Auth (`auth.getUser`) pour `status`, `checkout`, `portal`, `confirm` ; un en-tête `stripe-signature` envoie vers la branche webhook (signature HMAC obligatoire). Test Deno ajouté (`passerelle sans verify_jwt…`), 110/110 verts |
| `tutor` | déployé → **v24** (`verify_jwt=true`), contient `dadd4be` et `e75983f` (vérifié dans le paquet déployé) |
| `billing` | déployé → **v2** (`verify_jwt=false`), contient `7086fc0` |
| `swift-worker` | 0 appel depuis sa création, aucune référence (dépôt, webhook Stripe Test), `verify_jwt=true` donc inutilisable comme webhook → **supprimée** (code sauvegardé avant) |
| Checkout protégé (production) | sans jeton, clé publique en guise de jeton, faux JWT : **401** pour `checkout` et `portal` ; fausse signature webhook : **400** ; CORS limité à `https://hmzr944.github.io` |
| Tutor (production) | sans jeton : 401 à la passerelle ; clé publique seule : 401 de la fonction ; CORS OK. **Réponse réelle de l'IA non testée** : il faut un compte connecté (pas de compte de test créé en production) |
| Webhook Stripe **Test** | abonnement d'essai sans paiement créé puis résilié pour le client de test : `customer.subscription.created`, `invoice.paid`, `customer.subscription.deleted` livrés (`pending_webhooks=0`), traités une fois, statut `ignore` (client non rattaché), aucune erreur ; 0 abonnement, 0 offre, 0 client en base |
| Journaux (1 h) | `billing` 9 requêtes, 0 erreur serveur, 0 log d'erreur ; `tutor` 3 requêtes, 0 erreur serveur, 0 log d'erreur |

Non modifiés : quotas Plus, secrets, LIVE. Retour arrière : `git checkout b032600 -- supabase/functions/tutor` (resp. `e75983f` pour `billing`) puis redéployer.

## 6. Suite — 9 décembre 2026, ~17 h UTC

- Test réel du tuteur par la propriétaire : « le tuteur ne répond pas pour l'instant » (502, échec du modèle en moins de 0,7 s ;
  la cause n'était ni journalisée ni affichée). Correctif : cause journalisée (`échec du modèle (dialogue|generation)`, modèle
  et code HTTP, jamais la clé) ; clé refusée → `cle_ia_refusee` avec un message clair dans l'app. **`tutor` v25** déployé.
- Quotas Plus fixés à la demande de la propriétaire : `PLUS_TUTOR_MONTHLY_LIMIT=600`, `PLUS_GEN_MONTHLY_LIMIT=600`
  (gratuit inchangé : 60 / 150). La vente Learning Plus s'ouvre (Stripe **Test**). LIVE toujours bloqué.
- 18 h 20 (heure de Paris) : nouvelle clé d'IA enregistrée par la propriétaire → tuteur fonctionnel (dialogue réel, sources citées,
  confusion repérée) ; journaux : `tutor` 14/14 réussies, 0 erreur.
- Achat de bout en bout en Stripe **Test** (carte 4242) : `checkout.session.completed`, `customer.subscription.created/updated`,
  `invoice.paid` traités une fois chacun, sans erreur ; 1 abonnement `active` (plus, mensuel, livemode=false) ; offre « plus »
  source `paiement`, valide ; l'écran « Mon abonnement » affiche Learning Plus actif et les quotas 600 / 600.
