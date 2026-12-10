# Configurer Stripe pour Arbor (Learning Plus)

Le code est prêt sur la branche `claude/arbor-design-motion-system-xoegr3` (fonction `supabase/functions/billing`, migration `018_billing.sql`, écran `#/abonnement`).
Tant que ces étapes ne sont pas faites, l'app affiche « Learning Plus ouvre bientôt » : rien ne peut être acheté ni débité.

## État au 8 décembre 2026 (compte de test Stripe « New business », configuré par Claude via le connecteur)

Les étapes 1, 2 et 7 sont **faites en mode Test** :

- Produit `prod_Vm0Da1yMJlNXDD` « Arbor Learning Plus ».
- Prix mensuel `price_1UkSDWGCrokZTwPWQCI8r5rU` (6,99 EUR, lookup `arbor_plus_monthly`).
- Prix annuel `price_1UkSDZGCrokZTwPW7UeFUd33` (59 EUR, lookup `arbor_plus_yearly`).
- Portail client `bpc_1UkSDlGCrokZTwPW4jJMayHF` (configuration par défaut, retour vers `#/abonnement`).
- Webhook `we_1UkSDuGCrokZTwPW3rBAl3Ka` vers `…/functions/v1/billing`, avec les 11 événements. Son secret `whsec_…` est visible dans Stripe → Développeurs → Webhooks → ce point de terminaison → « Révéler ».
- Vérifié contre Stripe : une session Checkout créée avec exactement les paramètres de la fonction est acceptée (6,99 €, locale fr, retours vers Arbor), et une session du portail client s'ouvre.
- Restent à faire : étapes 3 à 6 (clé secrète et secrets Supabase, migration, déploiement), puis un paiement test de bout en bout (étape 8).
- Le compte LIVE « Nimbrel » n'a pas été touché.

Tout se fait d'abord en **mode Test** (interrupteur « Mode test » en haut du tableau de bord Stripe).

## 1. Stripe : produit et prix (mode Test)

1. dashboard.stripe.com → **Catalogue de produits** → **Ajouter un produit**.
2. Nom : `Arbor Learning Plus`.
3. Premier prix : **récurrent**, `6,99 EUR`, **mensuel**. Enregistrer.
4. Sur le produit, **Ajouter un autre prix** : **récurrent**, `59,00 EUR`, **annuel**.
5. Ouvrir chaque prix et copier son identifiant `price_…` (mensuel et annuel).

## 2. Stripe : portail client (mode Test)

**Paramètres** → **Billing** → **Portail client** :

- Activer : **Mettre à jour le moyen de paiement**, **Historique des factures**, **Mettre à jour les informations client** (e-mail, adresse, nom).
- **Annuler l'abonnement** : activé, mode **à la fin de la période de facturation**.
- **Changer d'abonnement** : activé, produit `Arbor Learning Plus` avec ses deux prix (mensuel et annuel), proratisation activée.
- **Enregistrer**.

## 3. Stripe : clés API (mode Test)

**Développeurs** → **Clés API** → copier la **clé secrète** `sk_test_…`.
Elle ne va que dans les secrets Supabase (étape 6), jamais dans le code ni dans le navigateur.
La clé publiable `pk_…` n'est pas utile : le paiement se fait sur la page hébergée Stripe Checkout.

## 4. Supabase : base de données

SQL Editor → nouvelle requête → coller `supabase/migrations/018_billing.sql` → **Run**.
Elle ajoute trois tables (clients, abonnements, journal des webhooks) et une colonne à `entitlements`. Elle ne modifie ni ne supprime aucune donnée et peut être rejouée.

## 5. Supabase : déployer la fonction `billing`

En ligne de commande, depuis la racine du dépôt :

```
supabase functions deploy billing --no-verify-jwt --project-ref nnqtgwgwalbbhqzceged
supabase functions deploy tutor --project-ref nnqtgwgwalbbhqzceged
```

`--no-verify-jwt` est nécessaire, car Stripe n'envoie pas de jeton Supabase. La fonction vérifie elle-même la connexion de la personne et la signature Stripe.
Le redéploiement de `tutor` ajoute un comportement : à la suppression d'un compte, l'abonnement Stripe encore ouvert est résilié.

## 6. Supabase : secrets

Edge Functions → **Secrets** :

| Secret | Valeur |
|---|---|
| `STRIPE_SECRET_KEY` | `sk_test_…` (étape 3) |
| `STRIPE_PRICE_PLUS_MONTHLY` | `price_…` mensuel (étape 1) |
| `STRIPE_PRICE_PLUS_YEARLY` | `price_…` annuel (étape 1) |
| `STRIPE_WEBHOOK_SECRET` | `whsec_…` (étape 7) |
| `PLUS_TUTOR_MONTHLY_LIMIT` | quota mensuel d'échanges de l'offre Plus, **supérieur** au gratuit (60 par défaut), par exemple `300` |
| `PLUS_GEN_MONTHLY_LIMIT` | quota mensuel de générations de l'offre Plus, **supérieur** au gratuit (150 par défaut), par exemple `600` |
| `STRIPE_TRIAL_DAYS` | facultatif : jours d'essai pour un premier abonnement (`0` par défaut) |

Tant que les quotas Plus ne dépassent pas les quotas gratuits, la vente reste fermée, pour ne jamais faire payer quelque chose qui ne change rien.
Ces valeurs sont des choix commerciaux à faire par la propriétaire ou le propriétaire du projet. Les exemples ci-dessus ne sont que des exemples.

## 7. Stripe : webhook (mode Test)

**Développeurs** → **Webhooks** → **Ajouter un point de terminaison** :

- URL : `https://nnqtgwgwalbbhqzceged.supabase.co/functions/v1/billing`
- Événements :
  - `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`
  - `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused`, `customer.subscription.resumed`
  - `invoice.paid`, `invoice.payment_failed`, `invoice.payment_action_required`
- Après création, copier le **secret de signature** `whsec_…` dans `STRIPE_WEBHOOK_SECRET` (étape 6).

## 8. Tester (mode Test)

1. Ouvrir l'app, se connecter, aller dans Paramètres → **Mon abonnement** (ou Tarifs → « Passer à Plus »).
2. Choisir une formule. Sur Stripe Checkout, payer avec la carte `4242 4242 4242 4242`, une date future, n'importe quel CVC.
3. Retour sur « Merci ! » : l'offre passe à Learning Plus et les quotas du mois augmentent.
4. **Gérer mon abonnement** : changer de formule, voir la facture, résilier.
5. Paiement refusé : carte `4000 0000 0000 0341`.
6. Dans Stripe → Webhooks → le point de terminaison, chaque événement doit être en **200**.
7. Double abonnement : ouvrir « Passer à Plus » dans deux onglets. La première page de paiement doit afficher « session expirée » ; seule la dernière est payable. Après un paiement, un nouvel essai d'achat répond « déjà abonné », même si le webhook n'est pas encore arrivé.

**Garde-fou anti-doublon (9 décembre 2026).** Avant de créer une session Checkout, la fonction `billing` interroge Stripe (`GET /v1/subscriptions?customer=…&status=all`) : tout abonnement ouvert chez Stripe (essai, actif, impayé, incomplet, en pause) est d'abord synchronisé dans la base, puis l'achat est refusé (409 `deja_abonne`). Les sessions Checkout encore ouvertes du même client sont expirées (`POST /v1/checkout/sessions/{id}/expire`) : une seule page de paiement peut aboutir. Reste théorique : deux paiements validés dans la même fraction de seconde avant l'expiration ; dans ce cas, rembourser le second depuis le tableau de bord Stripe (aucune annulation automatique n'est faite par le code).

## 9. Passer en production (mode Live), seulement après validation

1. Refaire les étapes 1, 2, 3 et 7 en mode **Live**. Les identifiants changent : nouveaux `price_…`, `sk_live_…` et `whsec_…`.
2. Remplacer les secrets de l'étape 6 par ces valeurs.
3. Ajouter le secret `STRIPE_ALLOW_LIVE` = `oui`. Sans lui, la fonction refuse toute clé live.
4. Avant d'encaisser : compte Stripe activé (identité, IBAN), conditions de vente et mentions sur le site, TVA (Stripe Tax ou réglage manuel).
