# Arbor 5 · bilan du lot « mission globale »

Branche : `claude/arbor-design-motion-system-xoegr3`. `main` n'a pas été modifiée ; rien n'a été déployé ; aucune
donnée de production n'a été touchée. Les actions qui demandent ton compte Supabase sont dans
`docs/arbor-5-actions-proprietaire.md`.

## 1. État initial

Voir `docs/arbor-5-etat-et-backlog.md` § 1. En bref : la branche de travail contenait le Motion Design System du lot
précédent ; `arbor-5-maturite` (Arbor 4 + 5) y a été fusionnée sans réécriture d'historique (étiquette de sauvegarde
`sauvegarde/avant-fusion-arbor5`). Tests de départ : base 270 ✓, Deno 80 ✓.

## 2. Analyse des commits

| Commit | Contenu |
|---|---|
| `fa5c007`, `7d2fa8c` | Arbor 4 (refonte « verre naturel ») et Arbor 5 maturité (audit, accessibilité, suppression de compte), repris par fusion. |
| `9b762a4` | Fusion dans la branche de travail. A introduit deux défauts trouvés plus tard (R-01). |
| `581f2b1` | G-01 origines Desktop. |
| `d800cbe` | D-01b suppression du compte (migration 015) et correction de `deleteAccount`. |
| `da78a02`, `150db97`, puis le test « Le garder partout » | Synchronisation Learning (migration 016, moteur, panneau, tests). |
| `b032600` | B-02 quotas par offre (migration 017). |
| dernier commit de corrections | R-01 (CSS de la fusion, intro), transfert de propriété, état et backlog. |

## 3. Inventaire

`docs/arbor-5-etat-et-backlog.md` § 2 (complet, partiel, simulé, en attente, absent, avec fichiers et tests).

## 4. Backlog priorisé

`docs/arbor-5-etat-et-backlog.md` § 3 (ID, problème, preuve, fichier, solution, impact, effort, risque, dépendances,
critère d'acceptation, test, statut).

## 5. Corrections

| ID | Quoi | Pourquoi | Où | Testé par | Résultat | Limites |
|---|---|---|---|---|---|---|
| G-01 | Origines Desktop (`tauri://localhost`, `http://tauri.localhost`) autorisées par défaut ; secret `TUTOR_ORIGINS` nettoyé (espaces, doublons, `/` final). | Le Desktop était refusé par CORS. | `tutor/handler.ts` `parseOrigins`, `index.ts` | `origins.test.ts` (6) | ✓ | En production, le secret existant remplace la liste : à corriger ou supprimer (action propriétaire). |
| D-01b | Suppression du compte de la créatrice d'une organisation ou de l'autrice d'une transmission : propriété transmise à un autre administrateur actif (journalisé), sinon refus expliqué ; contenus gardés sans auteur. | La base refusait la suppression. | migration 015, `tutor/index.ts`, `js/app.js` | `db-rls` DEL4–DEL15, `maturite` M05 | ✓ | Transfert automatique vers l'admin le plus ancien : décision à confirmer. |
| D-01c | `deleteAccount` filtrait sur un rôle « owner » qui n'existe pas : **toute** suppression de compte aurait échoué en production. | Trouvé en lisant l'énumération `org_role`. | `tutor/index.ts` | DEL7–DEL11 (fonction SQL appelée) | ✓ | La fonction Edge elle-même n'est testée qu'avec des dépendances simulées. |
| R-01 | Fusion Arbor 4/5 : ouverture de commentaire CSS perdue (règle `.learn-stage` avalée : sur téléphone, la nouvelle étape passait sous la barre d'Arbor) ; commentaire orphelin en fin de fichier ; 4 courbes recopiées au lieu des tokens. Intro : le glisser natif de l'image annulait le glissement de page. | Défauts réels, masqués par des échecs « réseau » supposés. | `styles.css`, `js/intro.js` | `motion-system` 39/39, `intro` 18/18 | ✓ | — |
| — | Message de refus de suppression : il proposait « supprime l'organisation », action qui n'existe pas. | Parcours sans issue. | `js/app.js` | `maturite` M05 | ✓ | — |

## 6. Fonctionnalités

| ID | Quoi | Où | Testé par | Résultat | Limites |
|---|---|---|---|---|---|
| B-01 | Synchronisation Learning entre appareils (opt-in) : cours, mémoire, journal d'observations, profil, réglages ; fusion à trois voies ; copies de sécurité ; hors ligne puis reprise ; suppressions confirmées ; refus si autre compte. | `js/sync.js`, `js/sync-core.js`, migration 016, panneau Réglages → Compte | `sync-core` 19, `db-rls` SY0–SY13, `sync` 28 (deux navigateurs, vraies fonctions SQL) | ✓ | Non chiffrée de bout en bout ; pas testée sur Safari/iOS, Desktop, gros volumes, ni via l'API réelle de Supabase. Prod : migration 016 à appliquer. |
| B-02 | Quotas par offre côté serveur (`limitsFor`, table `entitlements`, tâche `usage`) ; « plus » = quotas gratuits tant que non configurés ; jamais en dessous du gratuit. | `tutor/handler.ts`, `index.ts`, migration 017 | `plans.test.ts` 5, `db-rls` EN0–EN4 | ✓ | Aucun paiement ; aucun prix ni offre modifié. |
| P-02 | « Transmettre la propriété » dans l'écran Équipe. | `js/org.js` | SQL : DEL14 | ✓ (SQL) | Bouton non testé de bout en bout. |

## 7. Parcours utilisateurs

- **Synchronisation** : 9 étapes documentées et testées (`docs/sync-learning.md`, tableau « Parcours utilisateur »).
- **Suppression de compte** : seul compte → supprimé ; propriétaire seule administratrice → message qui dit quoi faire
  (nommer un administrateur, Organisation → Équipe → rôle) ; propriétaire avec un autre admin → transfert puis suppression.
- **Transfert de propriété** : Équipe → « Transmettre la propriété » → confirmation → journal.
- Les parcours des lots précédents (`docs/user-flows.md`, `docs/parcours-utilisateurs.md`) restent valables ; aucun n'a été retiré.

## 8. Skills

Un seul skill ajouté : `caveman` (réponses courtes en conversation ; `SKILL.md` seul, inspecté, Apache-2.0, sans installateur ni télémétrie). Ceux du lot précédent (inspectés, licences gardées dans `.claude/skills/*/LICENSE.upstream`,
voir `docs/skills-design-motion.md`) couvrent le besoin. `skills.sh` reste injoignable depuis ce bac à sable : aucune
information d'installation n'a été inventée.

## 9. Tests lancés

| Suite | Résultat |
|---|---|
| `node tests/db-rls.js` (PostgreSQL 16, migrations 001→017) | tous ✓ (dont DEL0–DEL15, SY0–SY13, EN0–EN4) |
| `deno test supabase/functions/tutor/` | 91 ✓, 0 ✗ |
| `node tests/sync-core.js` | 19 ✓ |
| `node tests/sync.js` | 28 ✓ |
| `motion-system` | 39 ✓ (après R-01) |
| `intro` | 18 ✓ (après R-01) |
| `maturite` | 10 ✓ |
| `welcome` 77, `onboarding` 58, `home-adaptive` 15, `learning-flow` 21, `learn` 56, `responsive` 2, `spaces` 24, `universel` 17, `partage` 17, `fiche` 32, `mesure` 12, `actif` 10, `moteur` 27, `parcours` 42, `jeu-de-mesure` 32, `explore` 18, `motion` 12 | tous ✓ |
| `org` 27, `org-onboarding` 48, `org-shell` 52, `org-desktop` 51, `desk2` 19, `data-safety` 16, `site` 22 | tous ✓ |

Non lancées ici (échouent à l'identique sur le code d'origine faute de CDN) : `student-path`, `foundations`, `org-setup`,
`org-docs`. La CI les exécute avec le réseau.

## 10. Résultats

Voir § 9 : aucune suite lancée n'est en échec après les corrections. Seules les 4 suites dépendantes des CDN n'ont pas pu être vérifiées ici.

## 11. Commits

Voir § 2 ; tous poussés sur `claude/arbor-design-motion-system-xoegr3`.

## 12. Actions propriétaire

`docs/arbor-5-actions-proprietaire.md` : sauvegarde, secret `TUTOR_ORIGINS`, migrations 012 → 017 dans l'ordre,
redéploiement de `tutor`, contrôle après déploiement, quotas « plus » (seulement si tu le décides).

## 13. Limites

- Rien n'est en production : chaque fonction ci-dessus attend les actions du § 12.
- Synchronisation : pas de chiffrement de bout en bout, pas de purge des pierres tombales, région d'hébergement à vérifier.
- Pas de conformité RGPD ou de sécurité revendiquée.
- Non faits : retour en 5 parties (P-01), indicateur de synchro hors des Réglages (P-04), OCR et formules (P-05),
  embarquement des bibliothèques CDN (P-06), version Desktop publiée (D-02). Arbor n'est pas comparable à NotebookLM
  pour l'analyse documentaire.
- La fonction Edge `tutor` n'est testée qu'avec des dépendances simulées (Deno) ; les fonctions SQL qu'elle appelle sont
  testées sur un vrai PostgreSQL, pas sur Supabase lui-même.

## 14. Feuille de route proposée

1. Appliquer le § 12 (une demi-heure), puis le contrôle après déploiement.
2. Pilote de la synchronisation avec 3 à 5 personnes, deux appareils chacune ; décider E2E, purge, région.
3. P-04 indicateur de synchro, P-01 retour en 5 parties, P-06 bibliothèques embarquées (tests hors ligne fiables).
4. Décider des quotas « plus » et du moyen de paiement ; seulement ensuite, ouvrir l'offre.
5. P-05 OCR local, présenté avec son niveau de confiance.
