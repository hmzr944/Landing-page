# Arbor · audit de maturité produit (branche `arbor-5-maturite`)

Date : 3 décembre 2026. Base auditée : `arbor-4` @ `fa5c007` (Nature, intro téléphone, 3D, motion du site).

**Méthode.** Chaque constat a une preuve : capture, sortie d'outil ou ligne de code. Sans preuve, c'est une hypothèse, et elle est signalée comme telle.

**Outils**
- **Parcours réels** avec Playwright (`scratchpad/audit/walk.js`).
  - 103 écrans, 214 interactions consignées.
  - Profils : téléphone, Web, ordinateur, Business (deux rôles) et site.
  - Aucun appel réel au serveur d'IA : Supabase est coupé, sauf pour Business, qui passe par la maquette `tests/fixtures/org-mock.js`.
- **Accessibilité** : axe-core 4.10.2 (WCAG 2.2 A/AA) sur chaque écran.
- **Contrastes** : calculés sur chaque nœud texte (`contrast.js`).
- **Relecture** du code, des migrations et des fonctions Edge.

**Grille des portes bloquantes** (skill jezweb) :
- erreur JavaScript ou 5xx → critique ;
- axe *critical* → critique ;
- axe *serious*, 403/404 sur page authentifiée, mise en page cassée → élevé.

## 0. Synthèse chiffrée (avant corrections)

| Mesure | Résultat |
|---|---|
| Erreurs JavaScript (103 écrans) | **0** |
| Écrans bloquants (rien de cliquable, écran blanc) | **0** |
| Réponses 5xx | **0** |
| 404 | 3 (2 RPC de la migration 013 absente en production, 1 dernière version GitHub inexistante) |
| axe *critical* | 1 règle, 1 écran (`.quad`, Business, angles) |
| axe *serious* | contraste sur 91 écrans ; lien non distinguable sur 21 ; contrôles imbriqués sur 3 ; attribut ARIA interdit sur 1 |
| Régression (41 suites + `intro`) | 2 suites rouges après l'intro (`data-safety`, `org`) : test non mis à jour, pas l'application (voir E-01) |

## 1. Constats

**Sévérité** : C = critique, H = élevée, M = moyenne, B = basse.
**Effort** : S < 1 h, M < 1 jour, L > 1 jour.
**Colonne P** : priorité d'exécution.

### A — Opérationnel, vérifié

Rien à corriger dans cette section : ce sont des parcours passés de bout en bout avec preuve.

- **Premier lancement sur téléphone** : intro en 3 pages, compte invité, premier sujet, première leçon.
- **Révisions espacées** (FSRS, `srs.js`) et moteur de maîtrise (BKT, `pedagogie/moteur.js`).
- **Export et restauration locale** : Réglages, `exportJSON` et `#impAll` ; suite `data-safety`.
- **Partage de parcours** par lien (suite `partage`).
- **Business** : accueil, équipe, angles, documents et moteurs sur maquette (suites `org*`).
- **Site statique** : génération par `tools/build-site.js`, suite `site`.

### B — Partiel

| ID | Sév. | Constat | Preuve | Impact | Correction | Effort | Dép. | P |
|---|---|---|---|---|---|---|---|---|
| B-01 | H | Pas de synchronisation entre appareils | `docs/desktop-origines-et-synchronisation.md` ; données Learning seulement dans `localStorage` et IndexedDB | Un utilisateur qui change d'appareil repart de zéro s'il n'exporte pas | Ne rien promettre : le texte du site dit déjà « en préparation » (index l. 83). Rendre la sauvegarde visible dans le produit. | S | — | P1 |
| B-02 | M | « Learning Plus » ne débloque rien aujourd'hui : quotas identiques pour tous côté serveur | `handler.ts` l. 199/263 : une seule limite par fonction, sans notion d'offre | L'offre ne peut pas être vendue en l'état | Documenter : la page Tarifs dit déjà « paiement pas encore ouvert ». Aucun faux paiement. | S | E | P2 |

### C — Simulé

| ID | Sév. | Constat | Preuve | Impact | Correction | Effort | Dép. | P |
|---|---|---|---|---|---|---|---|---|
| C-01 | B | La découverte Business (« Client Mystère ») est une simulation | `decouverte.ts`, commentaire `handler.ts` l. 285 | Acceptable, car le produit l'annonce comme démonstration | Garder le mot « démonstration » visible | — | — | — |

### D — Incomplet

| ID | Sév. | Constat | Preuve | Impact | Correction | Effort | Dép. | P |
|---|---|---|---|---|---|---|---|---|
| D-01 | **H** | Pas de suppression de compte | `grep` : aucun chemin de suppression dans `js/` ni dans `tutor/` | Droit à l'effacement non outillé ; obstacle à une présentation en entreprise | Point d'entrée serveur `delete_account` dans `tutor` (service role), bouton dans Réglages, refus si l'utilisateur est seul propriétaire d'une organisation | M | — | P1 |
| D-02 | M | Pas de version publique du Desktop | 404 sur `api.github.com/.../releases/latest` depuis la page Télécharger | Le bouton du site mène à une page sans fichier | Message honnête quand aucune version n'existe (déjà en place), à vérifier | S | — | P2 |

### E — Bugs

| ID | Sév. | Constat | Preuve | Impact | Correction | Effort | Dép. | P |
|---|---|---|---|---|---|---|---|---|
| E-01 | M | 5 suites ouvraient l'écran de compte sans passer l'intro : 2 tombaient en échec | `nr6/data-safety.txt` : « intro-page … intercepts pointer events » | Faux rouge en régression | Drapeau `arbor:intro` posé dans les 5 suites ; l'intro a sa propre suite. **Fait.** | S | — | P0 |
| E-02 | **H** | Sur Desktop, « Continuer avec Google » quitte l'application | `tutor.js` l. 217 `location.assign(...redirect_to=SITE)`, sans garde Desktop dans `welcome.js` l. 105 | La fenêtre Tauri navigue vers le site Web et l'utilisateur ne revient jamais dans l'app | Masquer Google sur Desktop ; le code à 6 chiffres fonctionne | S | — | P1 |
| E-03 | M | Le toast de trophée recouvre la navigation | capture `p7-tel/trophees` | Bouton de navigation masqué 3 s | Toast placé sous la barre du haut | S | — | P2 |

### F — Frictions UX

| ID | Sév. | Constat | Preuve | Impact | Correction | Effort | Dép. | P |
|---|---|---|---|---|---|---|---|---|
| F-01 | M | Les gros boutons principaux sont tantôt vert-bleu, tantôt mousse (« Commencer », « C'est parti ») | captures `p1-tel-nouveau/*`, `p2-web-nouveau/lecon` | Incohérence de marque | Un seul dégradé mousse pour `.btn.big` | S | — | P2 |
| F-02 | B | « Lancer mon défi du jour » passe sur deux lignes, avec une coupure maladroite, sur téléphone | capture `p7-tel/accueil` | Lisibilité | `text-wrap: balance` | S | — | P3 |

### G — Sécurité et vie privée

| ID | Sév. | Constat | Preuve | Impact | Correction | Effort | Dép. | P |
|---|---|---|---|---|---|---|---|---|
| G-01 | **C** (propriétaire) | `TUTOR_ORIGINS` de production n'accepte pas `tauri://localhost` ni `http://tauri.localhost` | Sondage CORS (lot Arbor 4) | Sur Desktop : compagnon, Pousse et Business hors service | Action du propriétaire : `https://hmzr944.github.io,tauri://localhost,http://tauri.localhost` | S | — | P0 |
| G-02 | **C** (propriétaire) | Migrations 012 et 013 non appliquées en production | 404 sur `rpc/claim_memberships` et `org_access_rules` | Accès par domaine, passes d'équipe et transmission indisponibles | Action du propriétaire : appliquer 012 puis 013 | S | — | P0 |
| G-03 | B | `arbor_private.pass_attempts` est la seule table sans RLS (39 sur 40) | analyse des migrations | Schéma non exposé par l'API et aucun droit accordé : risque faible. Défense en profondeur. | `enable row level security` dans 013 (pas encore appliquée) | S | G-02 | P2 |
| G-04 | M | Learning et Business sont séparés côté client par `in-org`, côté serveur par RLS (`org_id` et appartenance) | `tests/db-rls.js` | À revérifier à chaque migration | Lancer `db-rls` dans la régression | S | — | P1 |
| G-05 | — | Aucune conformité RGPD revendiquée | `grep rgpd` : aucune occurrence | Correct : ne pas en ajouter | — | — | — | — |

### H — Performance

| ID | Sév. | Constat | Preuve | Impact | Correction | Effort | Dép. | P |
|---|---|---|---|---|---|---|---|---|
| H-01 | B | three.js (≈ 160 ko gzip) est chargé depuis jsDelivr sur l'accueil et l'intro | `scene3d.js` | Premier rendu non bloqué (import dynamique) ; 3D absente hors ligne, avec repli image | Rien, ou l'embarquer plus tard | — | — | P3 |

### I — Incohérences entre interfaces

| ID | Sév. | Constat | Preuve | Impact | Correction | Effort | Dép. | P |
|---|---|---|---|---|---|---|---|---|
| I-01 | M | La direction artistique du prompt (Outfit, Inter) diffère de la direction Nature en place (Geist, Satoshi), validée par le propriétaire au lot précédent | `styles.css` `--font` | Refonte typographique sans justification produit | **Ne pas changer** sans décision du propriétaire ; signalé | — | décision | — |
| I-02 | B | Le Desktop n'est pas « Business d'abord » : la barre latérale Learning est la vue par défaut | `tests/desk2.js` | Conforme à la demande | — | — | — | — |
| I-03 | — | Demande « Desktop inspiré de Courseon » (sombre graphite et lime) en attente | message du propriétaire | Contredit la règle « pas de refonte d'identité » | En attente de confirmation | — | décision | — |

### J — Modèle économique

Voir `docs/modele-economique.md`.

| ID | Sév. | Constat | Preuve | Impact | Correction | Effort | Dép. | P |
|---|---|---|---|---|---|---|---|---|
| J-01 | M | Les quotas ne dépendent pas de l'offre | voir B-02 | — | Documenté | — | — | — |

### K — Inutile ou redondant

| ID | Sév. | Constat | Preuve | Impact | Correction | Effort | Dép. | P |
|---|---|---|---|---|---|---|---|---|
| K-01 | B | Les formes `span.m-shape` débordent de 0 px (simple signal) | `DÉBORDEMENTS` dans `r1.txt` | Rien de visible | — | — | — | — |

### L — Dette bloquante

Aucune dette ne bloque un pilote. La dette notable est l'absence de synchronisation (B-01), qui demande une architecture serveur pour les données Learning.

### Accessibilité (WCAG 2.2) et système visuel

| ID | Sév. | Constat | Preuve | Impact | Correction | Effort | P |
|---|---|---|---|---|---|---|---|
| X-01 | **H** | `--text-3` `#6B7A71` sur le verre clair `#EEF2EA`–`#F8F8F2` donne un contraste de 3,98 à 4,39 (exigé : 4,5) | `contrast.txt` ; axe sur 91 écrans | Notes, légendes, métadonnées, `#xpNum` | `#56645B` (5,1 à 5,9) | S | P1 |
| X-02 | **H** | Ambre `#B7791F` / `#B07D1E` sur ambre pâle : environ 3 | `contrast.txt` (`.d2-pill.amber`, `.tag.amber`, `.warn`) | Étiquettes d'état illisibles | Texte ambre `#8A5A0B` (4,7 à 5,1) ; le remplissage des graphiques ne change pas | S | P1 |
| X-03 | M | Rouge `#C2412D` sur rouge pâle : 4,19 | `contrast.txt` (`.tag.red`, `.rel`) | Idem | `#A8321F` (5,5) | S | P1 |
| X-04 | **H** | Liens dans le texte repérables par la seule couleur | axe `link-in-text-block`, 21 écrans | Utilisateurs daltoniens | Soulignement des liens dans les paragraphes | S | P1 |
| X-05 | **H** | `.ktree` : bouton dans un élément interactif | axe `nested-interactive`, 3 écrans | Lecteurs d'écran | Retirer le rôle interactif du conteneur | S | P1 |
| X-06 | **H** | `g[data-tip]` porte `aria-label` sans rôle (graphique jours) | axe `aria-prohibited-attr` | Lecteurs d'écran | `role="img"` sur chaque marque | S | P1 |
| X-07 | **C** | `.quad` : rôle sans les enfants requis | axe `aria-required-children`, Business angles | Lecteurs d'écran | Corriger les rôles | S | P1 |

## 2. Ordre d'exécution

1. **P0**
   - E-01 (fait).
   - G-01 et G-02 : actions du propriétaire, aucune modification de production depuis cette branche.
2. **P1**
   - Contrastes : X-01, X-02, X-03.
   - ARIA : X-04, X-05, X-06, X-07.
   - E-02 (Google sur Desktop).
   - D-01 (suppression de compte).
   - B-01 (sauvegarde visible et texte honnête).
3. **P2**
   - E-03 (toast) et F-01 (boutons).
   - G-03 (RLS de `pass_attempts`).
   - B-02, J-01 et D-02.
4. **P3** : F-02, H-01.

## 3. État après le lot (vérifié)

**Corrigé**

| ID | Correction | Preuve |
|---|---|---|
| E-01 | Les 5 suites passent l'intro | `data-safety`, `org`, `org-onboarding`, `partage`, `responsive` au vert |
| E-02 | Google masqué sur Desktop | `tests/maturite.js` M01 et M02 |
| E-03 | Toast placé 28 px au-dessus de la barre d'onglets (l'écart n'était que de 4 px) | M08 |
| F-01 | Boutons principaux en mousse `#237A50` → `#1F6B45` ; contraste du blanc 5,29:1 (le dégradé vert-bleu hérité donnait 4,69:1) | M06, M07 |
| F-02 | `text-wrap: balance` sur les gros boutons | — |
| X-01 à X-03 | `--text-3` `#56645B`, ambre `#8A5A0B`, rouge `#A8321F` en clair ; `.tb-tag.warn` `#6E4706` | `contrast.js` : 0 paire sous 4,5:1 ; axe : 0 *serious* sur les 103 écrans (r2 et r3) |
| X-04 | Liens soulignés dans les textes (site et application) | axe `link-in-text-block` : 0 |
| X-05 | Arbre de savoir : `svg role="group"` | axe `nested-interactive` : 0 |
| X-06 | Marques des graphiques : `role="img"`, groupe nommé | M09 ; axe `aria-prohibited-attr` : 0 |
| X-07 | Matrice : `role="group"` | axe *critical* : 0 |
| D-01 | Suppression du compte : endpoint `tutor` `delete_account` (confirmation « SUPPRIMER », refus si seule propriétaire), bouton dans Réglages, migration 014 (références facultatives en `set null`) | Deno : 80 tests réussis ; `db-rls` DEL0 à DEL4 ; navigateur M03 à M05 |
| G-03 | RLS de `arbor_private.pass_attempts` (migration 014) | `db-rls` DEL2 |
| B-01 | Page Télécharger : « Tes cours personnels restent sur chaque appareil » | `site/src/telecharger.html` |

**Reste ouvert**

| ID | Sév. | Constat | Prochaine action |
|---|---|---|---|
| G-01 | C | `TUTOR_ORIGINS` en production | Propriétaire : ajouter `tauri://localhost,http://tauri.localhost` |
| G-02 | C | Migrations 012 et 013 absentes en production (puis 014) | Propriétaire : appliquer 012 → 013 → 014, puis redéployer `tutor` |
| D-01b | M | La personne qui a **créé** une organisation (`organizations.created_by` obligatoire), ou l'autrice d'une transmission (`author`), ne peut pas supprimer son compte même après avoir quitté l'équipe : la base refuse, rien n'est effacé, et le message renvoie vers le support | Décider : rendre ces colonnes facultatives (la trace reste dans `audit_logs`) ou réattribuer à la propriétaire en place |
| B-01 | H | Pas de synchronisation | Chantier serveur, hors pilote |
| B-02, J-01 | M | Pas de quota par offre | Avant d'ouvrir le paiement |
| I-01, I-03 | — | Direction artistique du prompt (Outfit, Inter) et demande Courseon | Décision du propriétaire |
