# Audit de préparation au lancement d'Arbor, 11 décembre 2026

**Périmètre.** Ce qui est en ligne aujourd'hui :
- **Site et application :** GitHub Pages depuis `main`, commit `0716a3d`, service worker `arbor-v76-v3`. Vérifié en ligne le 11/12.
- **Serveur :** projet Supabase `nnqtgwgwalbbhqzceged`, fonctions `tutor` v31 et `billing` v2. Les versions viennent de `docs/plan-production-2026-12-09.md` et `docs/refonte-pedagogique-2026-12-09.md`.

Les branches non fusionnées sont prises en compte quand elles changent le constat.

**Aucune modification.** Pas de code, pas de déploiement, pas de fusion. Les seules requêtes vers la production étaient des lectures :
- chargement des pages ;
- `GET /auth/v1/settings` ;
- `OPTIONS` sur la fonction `tutor`.

**Niveau de preuve indiqué pour chaque point :**
- **[code]** : lu dans le dépôt ;
- **[CI]** : tests automatiques verts ;
- **[prod]** : constaté en production ;
- **[doc]** : rapporté par un document du dépôt, non revérifié aujourd'hui ;
- **[à vérifier]** : invisible depuis le dépôt, à contrôler dans un tableau de bord.

---

## Verdict

**Arbor ne peut pas être lancé publiquement dans son état actuel, mais il en est proche.** Le produit lui-même tient : CI verte sur `main` et sur les branches, pas d'erreur JavaScript sur les pages principales, paiement et base solides.

Ce qui bloque n'est presque jamais du code :
- **des pages légales absentes** ;
- **une vente Plus ouverte en mode Test** en production ;
- **une capacité d'IA en offre gratuite**, trop faible pour un public ;
- **l'envoi des e-mails de confirmation**, à vérifier.

| Scénario | Possible ? | Condition |
|---|---|---|
| **Bêta gratuite publique** | **Oui, après B1 à B4** | 2 à 5 jours de travail, presque tout en configuration et en rédaction. Aucune refonte. |
| **Bêta fermée** (une vingtaine de personnes invitées) | **Oui, après B1, B2 et B4** | La capacité d'IA gratuite peut suffire à cette échelle, à vérifier |
| **Vente de Learning Plus à 6,99 €** | **Non, pas avant B5** | Stripe LIVE, conditions générales de vente, droit de rétractation, statut de TVA |
| **Vente Business** | **Non** | Aucun paiement Business n'existe. Vente sur devis seulement. |

---

## 1. Fonctionnalités réellement opérationnelles

| Fonction | État | Preuve |
|---|---|---|
| Ouverture de l'app et du site, téléphone et ordinateur | ✅ Opérationnel | [prod] 200, pas d'erreur JS, pas de débordement horizontal, intro du téléphone affichée |
| Sujets, parties, fiches, points clés, exercices (sur l'appareil) | ✅ | [CI] suites student, foundations, app-* |
| Import PDF local (analyse rapide, sans OCR) | ✅ (PDF texte seulement) | [CI] groupe import |
| Révisions espacées FSRS, progression, maîtrise | ✅ | [CI] |
| Parcours d'une notion (fiche vérifiée) | ✅ | [CI] parcours, learn, fiche |
| Partage d'un parcours par lien, sauvegarde et export | ✅ | [CI] partage |
| Compte e-mail et mot de passe, confirmation par e-mail, mot de passe oublié | ✅ côté code. ⚠️ L'envoi d'e-mails dépend du SMTP (B4). | [CI] welcome. [prod] confirmation obligatoire (`mailer_autoconfirm: false`). |
| Connexion Google | ✅ activée | [prod] `external.google: true` |
| Suppression du compte (avec résiliation Stripe) | ✅ | [CI] maturite, db-rls. [doc] tutor v24+ déployé. |
| Synchronisation entre appareils (sur demande) | ✅ en test. Non vérifiée entre deux vrais appareils en production. | [CI] sync, avec deux navigateurs sur une vraie base. [doc] schéma de production identique au dépôt. |
| Tuteur Pousse (dialogue, enseigne-moi, mise en situation) | ✅ mais fragile (§ 4) | [doc] v31 en production, évaluation réelle 8/8 scénarios, 56/56 critères |
| Génération de fiches et de cours (serveur) | ✅ même fragilité que le tuteur | [CI] avec serveur simulé. [doc] |
| Abonnement Stripe | ✅ **en mode Test uniquement** | [doc] achat de bout en bout le 9/12. [code] |
| Espace Business (organisations, documents, preuves, ligue…) | ✅ en test. Pas d'usage réel connu. Pas de paiement. | [CI] groupe business |
| Application installable (PWA) | ✅ | [CI] |
| **Applications Windows et macOS** | ❌ **Non disponibles** | [prod] la page Télécharger appelle `api.github.com/.../releases/latest` → **404** ; aucune version publiée |
| Application iPhone | ❌ Essai sur simulateur seulement | [code] `mobile.yml` |
| OCR (PDF scannés) | ❌ Absent | [code] |
| « Analyse avancée des documents » (promise dans Plus) | ❌ **N'existe pas comme fonction Plus.** Plus ne change que les quotas. | [code] `handler.ts:80-84`, seule différence : `limitsFor` |

**Note sur les tests.** La CI est verte sur `main` (`0716a3d`), sur `claude/arbor-design-motion-system-xoegr3` et sur `onboarding-tel` :
- fonction tutor (Deno) ;
- base RLS (PostgreSQL 16) ;
- 4 groupes de tests navigateur.

---

## 2. Bugs et problèmes qui empêchent un lancement

Classement : **BLOQUANT / IMPORTANT / POST-LANCEMENT / NON NÉCESSAIRE.**

### B1 · Aucune page légale · **BLOQUANT** (même pour une bêta gratuite)

- **Constat [code, prod] :** aucune occurrence de « mentions légales », « conditions générales », « CGU », « CGV » ou « politique de confidentialité » dans le site ou l'app. La page `site/docs/donnees.html` est une explication, pas une politique de confidentialité.
- **Pourquoi c'est bloquant :**
  - les mentions légales sont obligatoires pour un site édité en France ;
  - Arbor collecte des adresses e-mail dès l'inscription : l'information prévue par l'article 13 du RGPD est due à ce moment-là (responsable du traitement, finalités, base légale, durées, droits, sous-traitants, transferts hors UE).
- **Correction :**
  - 3 pages (mentions légales, confidentialité, conditions d'utilisation), avec un lien dans le pied de page du site et sur l'écran d'inscription ;
  - le contenu dépend de toi : identité, statut, adresse, hébergeurs.
- **Effort :** court côté code, une fois les textes prêts. Les textes eux-mêmes sont à rédiger ou faire relire.
- Je ne prétends pas qu'une page suffirait à rendre Arbor « conforme au RGPD ».

### B2 · Vente de Plus ouverte en mode Test, en production · **BLOQUANT**

- **Constat :**
  - [doc] le 9/12, les quotas Plus ont été fixés (600/600), ce qui a ouvert la vente avec une clé `sk_test_`.
  - [code] `js/billing.js:169` affiche aux utilisateurs : « Mode test de Stripe : aucune carte réelle n'est débitée. Carte de test : 4242 4242 4242 4242 ».
  - [code] le webhook accepte les événements de test quand la clé est de test (`billing.ts`, contrôle `live !== keyMode`).
- **Effet :** **n'importe quel visiteur peut obtenir Learning Plus gratuitement** avec la carte de test.

  En parallèle, le site dit « Le paiement en ligne n'est pas encore ouvert » (`site/tarifs.html`). L'app vend, le site dit qu'on ne vend pas.
- **Correction, au choix, sans code :**
  - **(a)** refermer la vente en remettant les quotas Plus à leur valeur par défaut (secrets `PLUS_*` supprimés) : la fonction répond alors `offre_non_configuree` et l'écran affiche « Learning Plus ouvre bientôt » ;
  - **(b)** passer en LIVE (B5).
- **Pour une bêta gratuite : (a).** Effort : quelques minutes, sur ton autorisation.

### B3 · Capacité de l'IA en offre gratuite · **BLOQUANT pour un lancement public** (acceptable pour une bêta fermée)

- **Constat :**
  - [code] `supabase/functions/tutor/index.ts:3-5` : fournisseur par défaut Groq (« gratuite »), modèle `openai/gpt-oss-120b`, secours `gpt-oss-20b`.
  - [doc] seul `AI_API_KEY` est configuré, donc ce sont les valeurs par défaut.
  - [doc] `docs/benchmark-extraction.md:29` : « l'offre gratuite autorise **8 000 jetons par minute** », pour **tout le compte**.
  - [doc] `docs/pilote.md:50` : quotas par minute et par jour sur le compte entier.
  - [code] sur une limite de débit (429), la fonction attend jusqu'à 25 s puis répond « occupé ».
- **Effet :** un échange avec Pousse consomme plusieurs milliers de jetons (consignes, passages du cours, réponse). Avec **quelques personnes en même temps**, le tuteur et la génération de fiches attendent puis échouent.

  Promettre 600 échanges par mois avec Plus n'est pas tenable sur cette offre.
- **[à vérifier]** l'offre réelle de la clé actuelle et ses limites (console Groq). La propriétaire a changé de clé le 9/12.
- **Correction :** une décision de ta part.
  - **(a)** Passer le compte Groq en offre payante, à l'usage. C'est une nouvelle dépense, mais faible : de l'ordre de 0,15 $ par million de jetons en entrée et 0,60 $ en sortie, selon `docs/modele-economique.md`, tarif non revérifié.
  - **(b)** Rester gratuit et **limiter le lancement** : bêta fermée, quotas plus bas.

### B4 · E-mails de confirmation d'inscription · **BLOQUANT si le SMTP n'est pas configuré** [à vérifier]

- **Constat :**
  - [prod] la confirmation de l'e-mail est obligatoire (`mailer_autoconfirm: false`) ;
  - [doc] `supabase/README.md:95` : « un SMTP est nécessaire pour de vrais utilisateurs ; le service intégré de Supabase est très limité » ;
  - je n'ai trouvé **aucune trace** dans le dépôt qu'un SMTP ait été configuré pour l'authentification.
- **Effet si ce n'est pas fait :** les nouveaux inscrits ne reçoivent pas leur lien. Seule la connexion Google fonctionne.
- **Correction sans dépense :** Brevo est déjà utilisé pour les invitations (`BREVO_API_KEY`, `MAIL_FROM` présents [doc]). Son SMTP peut servir à Supabase Auth (Authentication → Emails → SMTP Settings). Il faut vérifier que l'offre gratuite de Brevo suffit au volume attendu.

### B5 · Stripe LIVE et cadre légal de la vente · **BLOQUANT pour vendre Plus** (pas pour une bêta gratuite)

| Élément | État | Preuve |
|---|---|---|
| Compte Stripe LIVE activé (identité, banque) | [à vérifier] | — |
| Clé `sk_live_`, prix LIVE (6,99 €/mois, 59 €/an), webhook LIVE et son secret, portail client LIVE | Absents. Seul le mode Test est configuré. | [doc] `docs/stripe-configuration.md` |
| `STRIPE_ALLOW_LIVE=oui` | Absent, donc LIVE refusé (garde-fou voulu) | [code] `billing.ts:247`, [doc] |
| **Conditions générales de vente**, acceptées au paiement | Absentes. Checkout ne demande aucune acceptation (`consent_collection` absent). | [code] `billing.ts:311-323` |
| **Droit de rétractation de 14 jours** (abonnement numérique vendu en ligne à un consommateur) | Rien de prévu : ni demande d'exécution immédiate avec renoncement exprès, ni procédure de remboursement | [code] |
| **TVA** : statut (franchise en base ou assujetti), mentions sur les factures | Non tranché. `automatic_tax` absent, prix fixes. | [code] |
| Âge minimum (public étudiant, mineurs possibles) | Rien dans le parcours d'inscription | [code] |

**Le code de facturation lui-même est solide :**
- [code, CI] vérification JWT, webhook signé (HMAC, tolérance 300 s), traitement unique de chaque événement ;
- anti-double abonnement, LIVE verrouillé, résiliation à la suppression du compte ;
- 110 tests Deno, B1 à B25 en navigateur.

Seule l'acceptation des conditions générales de vente demande un petit changement de code (`consent_collection` et une adresse des conditions dans Checkout).

---

## 3. Paiement et abonnement : synthèse

| # | Point | Classe |
|---|---|---|
| B2 | Vente ouverte en Test en production (Plus gratuit avec 4242) | **BLOQUANT** |
| B5 | LIVE, conditions générales de vente, rétractation, TVA | **BLOQUANT pour vendre** |
| P1 | **Plus ne contient que des quotas plus élevés** (60 → 600 échanges, 150 → 600 générations). Deux promesses de la page Tarifs ne sont pas tenues : « Analyse avancée des documents » n'existe pas ; « Synchronisation entre appareils, dès sa sortie » est **déjà gratuite pour tous**. | **IMPORTANT** (corriger le texte avant de vendre) |
| P2 | Quotas Plus de 600/600 incompatibles avec la capacité IA gratuite (B3) | **IMPORTANT** (lié à B3) |
| P3 | Business Équipe « 7 € par utilisateur actif » et « essai de 30 jours » : aucun paiement ni comptage des utilisateurs actifs codé. Vente possible seulement sur devis et facture manuelle. | **IMPORTANT** (le dire sur la page) |
| P4 | Historique des migrations vide en production : ne jamais lancer `supabase db push` | **POST-LANCEMENT** (`migration repair`, sans effet sur les données) |

---

## 4. Fiabilité du tuteur Pousse

| # | Constat | Preuve | Classe |
|---|---|---|---|
| T1 | Capacité IA gratuite partagée par tout le compte | voir B3 | **BLOQUANT (public)** |
| T2 | **Le code en production (tutor v31) n'est pas dans `main`.** Il vient de `claude/arbor-design-motion-system-xoegr3`, 21 commits non fusionnés. Un redéploiement depuis `main` ferait revenir un tuteur plus ancien, sans l'orchestrateur pédagogique ni les corrections. | [code] `git rev-list`, [doc] | **IMPORTANT** : fusionner xoegr3 dans `main`, sur ton autorisation |
| T3 | **Client en ligne (`main`) et serveur v31 n'ont pas été testés ensemble avec le vrai modèle.** La CI de xoegr3 teste son propre client, avec un serveur simulé. | [code] | **IMPORTANT** : un essai manuel du dialogue depuis le site en ligne |
| T4 | Phrase dupliquée dans les mini-cas (« Mini-cas : X. X : est-ce… ? ») visible en production. Correctif `joinCase` écrit et testé, **non déployé**. | [doc] `refonte-pedagogique-2026-12-09.md:120` | **IMPORTANT** |
| T5 | Réponses jusqu'à **20 s** lors d'une correction | [doc] ligne 100 | **IMPORTANT** (sentiment de panne) |
| T6 | Variété faible des questions de vérification | [doc] | **POST-LANCEMENT** |
| T7 | Clé d'IA refusée : arrêt immédiat avec un message clair (incident du 9/12 corrigé) | [doc] v25 | OK |
| T8 | Pas de protection contre la création de comptes en masse (pas de captcha). Chaque compte, et chaque organisation, consomme le quota IA partagé. | [code, prod] `disable_signup: false`, aucun captcha | **IMPORTANT** (Supabase propose un captcha gratuit) |
| T9 | Le mode « Dialogue » socratique est encore proposé, contre la direction pédagogique retenue | [code] `dialogue.js:48` | **POST-LANCEMENT** |

---

## 5. Sécurité, confidentialité, RGPD

**Ce qui est bien :**
- **Contrôle d'accès en base :** 59 politiques RLS, schéma de production identique au dépôt [doc], tests db-rls verts [CI].
- **Fonctions protégées :** jeton exigé ; CORS limité à `hmzr944.github.io` et Tauri [doc, prod : OPTIONS 204].
- **Secrets :** aucun secret dans le code actuel du dépôt (recherche des clés Stripe, Groq, Brevo et de service) [code]. L'historique Git n'a pas été fouillé.
- **Journal des appels IA (`ai_calls`) :** métadonnées seulement (modèle, jetons, coût), pas le contenu.
- **Effacement :** les tables personnelles sont effacées en cascade à la suppression du compte [code].
- **Liens externes :** limités au http(s) (`safeUrl`). Le markdown échappe le HTML avant mise en forme [code].

| # | Constat | Preuve | Classe |
|---|---|---|---|
| S1 | Pas de mentions légales ni de politique de confidentialité | B1 | **BLOQUANT** |
| S2 | **La page « Données et confidentialité » est inexacte :** « Ton apprentissage reste sur ton appareil », alors que la synchronisation, si on l'active, l'enregistre sur le serveur. Elle ne cite pas le fournisseur d'IA (**Groq, entreprise américaine**, donc un transfert hors UE à déclarer), ni Brevo, ni la suppression du compte. | [code] `site/src/docs/donnees.html`, `js/sync.js`, `tutor/index.ts` | **IMPORTANT** |
| S3 | **« Hébergement dans l'Union européenne »** (offre Entreprise) : la base est bien en UE (eu-west-1), mais les contenus envoyés à l'IA passent par Groq (États-Unis) | [code, doc] | **IMPORTANT** : reformuler |
| S4 | **Google Fonts** chargées depuis Google : l'adresse IP de chaque visiteur part chez Google sans consentement, ce que l'autorité allemande (2022) puis d'autres ont jugé contraire au RGPD. Même remarque, plus faible, pour les scripts sur cdnjs et jsDelivr. | [code] `index.html` | **IMPORTANT** : héberger les polices sur le site (gratuit) |
| S5 | Scripts tiers (pdf.js, GSAP) chargés **sans contrôle d'intégrité** (`integrity`). Pas de politique de sécurité du contenu (CSP). | [code] `index.html` | **IMPORTANT** |
| S6 | Création de comptes en masse sans captcha | T8 | **IMPORTANT** |
| S7 | Âge minimum non fixé (le consentement d'un mineur de moins de 15 ans demande l'accord parental en France) | [code] | **IMPORTANT** (à mettre dans les conditions d'utilisation) |
| S8 | Pas de durée de conservation définie pour `billing_events`, `feedback`, `audit_logs` | [code] | **POST-LANCEMENT** |
| S9 | Pas d'audit XSS exhaustif fait ici (plus de 150 `innerHTML`). Les entrées externes vues (markdown, liens, import par lien) sont échappées. | [code] | **POST-LANCEMENT** (revue ciblée) |
| S10 | Pas de traceur publicitaire ni de mesure d'audience trouvés. Seul le stockage local nécessaire au fonctionnement est utilisé, donc pas de bannière de cookies requise pour ça. | [code] | OK |

---

## 6. À corriger avant le lancement (bêta gratuite publique)

| # | Action | Code ? | Dépense ? | Classe |
|---|---|---|---|---|
| B1 | Mentions légales, confidentialité exacte (S2, S3), conditions d'utilisation avec âge minimum (S7), liens en pied de page et à l'inscription | Pages statiques | Non | **BLOQUANT** |
| B2 | Refermer la vente de Plus (secrets `PLUS_*`) | Non | Non | **BLOQUANT** |
| B3 | Décider de la capacité IA : offre Groq payante, ou bêta limitée | Non | Oui si offre payante | **BLOQUANT (public)** |
| B4 | Vérifier ou configurer le SMTP de l'authentification (Brevo) | Non | Non | **BLOQUANT si absent** |
| T2, T4 | Fusionner xoegr3 dans `main` après relecture ; redéployer tutor (`joinCase`) | Fusion | Non | **IMPORTANT** |
| T3 | Essai manuel du dialogue depuis le site en ligne | Non | Non | **IMPORTANT** |
| P1 | Corriger la page Tarifs : retirer « Analyse avancée », « Synchronisation dès sa sortie », « paiement pas encore ouvert » si on vend | Texte | Non | **IMPORTANT** |
| I6 | Page Télécharger : masquer les liens Windows et macOS, ou publier une version | Texte | Non | **IMPORTANT** |
| S4, S5 | Polices hébergées sur le site ; `integrity` sur les scripts tiers | Petit | Non | **IMPORTANT** |
| T8 | Captcha à l'inscription (Supabase + Cloudflare Turnstile, gratuits) | Petit | Non | **IMPORTANT** |

## 7. Ce qui peut attendre après le lancement

**POST-LANCEMENT :**
- simplification de la navigation (8 espaces) ;
- moteur de leçon unique ;
- programme depuis Explorer ;
- progression en 4 états ;
- socratique retiré du défaut ;
- latence du tuteur (au-delà du message d'attente) ;
- variété des vérifications ;
- OCR ;
- facturation Business ;
- applications Windows et macOS signées ;
- `migration repair` ;
- durées de conservation ;
- revue XSS ;
- README à jour (il mentionne encore une clé d'API Claude dans le navigateur, retirée du code : `store.js:127`).

**Prête mais non fusionnée :** la branche `onboarding-tel` (choix de compte à la fin de l'intro du téléphone). Elle peut partir avec la fusion T2, sur ton accord.

**NON NÉCESSAIRE maintenant :**
- ligue Business ;
- évolutions de Pousse ;
- nouvelles scènes 3D ;
- IA locale (WebLLM) ;
- offre Entreprise (SSO) ;
- App Store ;
- les nouveautés de la refondation V2 ;
- la mesure A/B intégrée.

## 8. Incohérences de l'expérience utilisateur

| # | Incohérence | Preuve | Classe |
|---|---|---|---|
| U1 | Le site dit « rien n'est facturé, paiement pas encore ouvert », l'app propose de payer, avec la carte de test affichée | `tarifs.html`, `billing.js:169` | **BLOQUANT** (B2) |
| U2 | Page Télécharger : boutons Windows et macOS vers une page de versions vide (erreur 404 en console) | [prod] | **IMPORTANT** |
| U3 | Plus promet deux choses qu'il ne donne pas (P1) | `tarifs.html`, `handler.ts` | **IMPORTANT** |
| U4 | « Ton apprentissage reste sur ton appareil » contredit la synchronisation | S2 | **IMPORTANT** |
| U5 | Au moins 6 façons d'« apprendre » qui ne se parlent pas ; 8 espaces sur ordinateur ; accueil chargé | `docs/arbor-v2-refondation.md` § 1.3 | **POST-LANCEMENT** |
| U6 | Mode « Dialogue » socratique proposé alors que Pousse doit enseigner d'abord | `dialogue.js:48` | **POST-LANCEMENT** |
| U7 | Sur téléphone, l'écran « Tout peut devenir un point de départ » apparaît après l'intro. Corrigé dans `onboarding-tel`, non fusionné. | branche | **POST-LANCEMENT** |
| U8 | Attente jusqu'à 20 s avec le tuteur | T5 | **IMPORTANT** |

---

## Recommandation

1. **Ne pas lancer publiquement aujourd'hui.**
2. **Lancer une bêta gratuite dès que B1 à B4 sont faits.** Cela représente quelques jours, surtout de la configuration et de la rédaction, sans refonte ni suppression de fonctionnalité.
   - Si tu ne veux aucune dépense, fais-en une **bêta fermée** de taille limitée, le temps de mesurer la consommation d'IA réelle.
3. **Traiter les points IMPORTANT dans les deux premières semaines**, en priorité :
   - T2 (fusion du code du serveur dans `main`) ;
   - P1 (page Tarifs honnête) ;
   - S2 (page confidentialité exacte) ;
   - S4 (polices).
4. **Ouvrir la vente de Plus seulement après B5.** Le contenu de Plus doit aussi correspondre à ce qui est promis (P1).

**Les actions qui demandent ton autorisation, une par une :**
- modifier les secrets Supabase (B2, B3) ;
- configurer le SMTP (B4) ;
- fusionner dans `main` (T2) ;
- redéployer `tutor` (T4) ;
- ajouter les pages légales et les petites corrections de code (B1, S4, S5, T8, P1, U2).
