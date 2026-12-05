# Arbor 5 · état initial, inventaire et backlog (phases A et B)

Ce document **ne refait pas** les audits précédents (`audit-maturite.md`, `parcours-utilisateurs.md`,
`modele-economique.md`, `arbor-3-moteur.md`, `arbor-2-vision.md`, `arbor-plateformes.md`,
`desktop-origines-et-synchronisation.md`) : il les relie à l'état du code au 5 décembre 2026 et classe ce qui reste.

## 1. État Git de départ

| Élément | Constat |
|---|---|
| Branche de travail | `claude/arbor-design-motion-system-xoegr3` (seule branche où ce lot écrit ; `main` jamais modifiée) |
| `main` | `f6af093` « Arbor 3 : moteur d'apprentissage… » |
| `arbor-5-maturite` | `main` + `fa5c007` (Arbor 4 · Nature) + `7d2fa8c` (Arbor 5 maturité). `arbor-4` y est contenue ; `arbor-3` = `main` (fusion écrasée). |
| Branches non reprises | `ux-multisupport-v52` (1 commit de documentation), `claude/eager-clarke-db7g6z` (6 anciens commits, PULS) : antérieures, hors périmètre, non fusionnées. |
| Point de départ de ce lot | `3595ffd` (Motion Design System, lot précédent) ; `arbor-5-maturite` fusionnée par `9b762a4` (étiquette de sauvegarde `sauvegarde/avant-fusion-arbor5` posée avant). Conflits `styles.css` et `ci.yml` résolus en gardant les deux côtés. |
| Base de référence des tests | `db-rls` 270 ✓ ; Deno 80 ✓ ; suites navigateur : `student-path`, `foundations`, `org-setup`, `org-docs` échouent **à l'identique sur le code d'origine** : le bac à sable bloque les CDN (pdf.js, GSAP, icônes, polices) ; la CI (réseau ouvert) les exécute. `intro` (I08–I13) et `motion-system` (T2, L2) échouaient aussi à l'identique sur le commit de fusion, mais c'étaient de vrais défauts (R-01), corrigés. |

## 2. Inventaire des fonctions

Légende : **complet** (fait, testé) · **partiel** · **simulé** (interface sans fonctionnement réel, annoncé comme tel) ·
**attente** (prêt, demande une action de la propriétaire) · **absent**.

| Domaine | Fonction | État | Fichiers | Tests |
|---|---|---|---|---|
| Learning | Cours en arbre, notes, import JSON/sauvegarde | complet | `js/store.js`, `js/app.js` | `data-safety`, `student-path` |
| Learning | Import PDF local (titres, 2 colonnes, tableaux 2 colonnes, provenance page + extrait) | partiel | `js/pdf-import.js`, `js/textpdf.js` | `pdf-structure`, `pdf-mixed`, `corpus-metier` |
| Learning | OCR des PDF scannés, formules | absent | — | — |
| Learning | Parcours situation → explication → compréhension → application → transfert → bilan | complet | `js/learn.js`, `js/pedagogie/parcours.js` | `learn`, `parcours`, `learning-flow` |
| Learning | FSRS (mémoire), BKT (estimation de maîtrise, jamais une preuve) | complet | `js/srs.js`, `js/pedagogie/moteur.js` | `moteur`, `actif` |
| Learning | Retour de correction en 3 temps (juste / manque ou confusion / suite) | complet | `js/pedagogie/correction.js` | `fiche`, `learn` |
| Learning | Retour en 5 parties demandé par la mission | partiel (3 sur 5) | idem | — |
| Learning | Recommandation « que faire et pourquoi » | complet | `js/adaptive.js` | `home-adaptive` |
| Learning | Mesure J+7 / J+30 (rétention, A/B intra-sujet, interrupteur éteint par défaut) | complet | `js/pedagogie/mesure.js`, `js/mesure-ui.js` | `mesure`, `jeu-de-mesure` |
| Learning | Tuteur Pousse (IA) | attente | `supabase/functions/tutor` | Deno (91) |
| Learning | Suppression du compte | complet (prod : attente) | `tutor`, migrations 014–015 | Deno, `db-rls` DEL0–DEL15, `maturite` M03–M05 |
| Learning | **Synchronisation entre appareils** | complet sur la branche (prod : attente 016) | `js/sync.js`, `js/sync-core.js`, migration 016 | `sync-core` (19), `db-rls` SY0–SY13, `sync` (28) |
| Learning | Trophées, séries, objectif du jour (sans pression) | complet | `js/trophies.js` | `maturite` (M08), `responsive` |
| Business | Organisations, rôles, RLS, journal d'audit | complet | migrations 003–011 | `db-rls` |
| Business | Accès par domaine, passes d'équipe, transmission | attente (012–013 en prod) | migrations 012–013 | `db-rls` AC*, TR* |
| Business | Découverte « Client Mystère » | simulé (annoncé « démonstration ») | `tutor/decouverte.ts` | Deno |
| Business | Indicateurs d'équipe | partiel (calculés sur des preuves réelles, aucun chiffre inventé) | `js/org-insight.js` | `org-insight` |
| SaaS | Offres et quotas par offre | partiel : quotas par offre prêts (017), **aucun paiement** | `tutor/handler.ts` `limitsFor` | Deno `plans.test.ts`, `db-rls` EN0–EN4 |
| Desktop | Application Tauri 2 | attente (origines G-01, pas de version publiée D-02) | `desktop/`, `tutor` | Deno `origins.test.ts`, `org-desktop`, `desk2` |
| Design | Motion Design System, jetons, réduit/calme | complet | `styles.css`, `js/motion.js`, `js/anim.js` | `motion-system` (39), `motion` |

## 3. Backlog priorisé

Effort : S (< ½ j), M (1–2 j), L (> 2 j). Risque : B/M/H. « Fait » = livré dans ce lot sur la branche de travail.

| ID | Problème | Preuve | Fichier | Solution | Impact | Effort | Risque | Dépend. | Critère d'acceptation | Test | Statut |
|---|---|---|---|---|---|---|---|---|---|---|---|
| G-01 | Desktop refusé par CORS en prod | audit G-01 | `tutor/handler.ts`, `index.ts` | Origines Tauri par défaut, secret nettoyé | Desktop utilisable | S | B | secret prod | pré-vol `tauri://localhost` → même origine | `origins.test.ts` (6) | **Fait** ; prod : action propriétaire |
| G-02 | Migrations 012–014 absentes en prod | 404 `rpc/claim_memberships` | `supabase/migrations` | Ordre 012→017 documenté, rejouable | Accès, transmission, suppression | S | M | accès Supabase | toutes appliquées, `tutor` redéployée | `db-rls` (rejeu de chaque migration) | Prêt ; action propriétaire |
| D-01b | Suppression impossible pour créatrice d'organisation / autrice | `organizations_created_by_fkey` | migration 015, `index.ts` | Références obligatoires → `set null` ; transfert de propriété à un autre admin (journalisé) ou refus | Droit à l'effacement | M | M | 015 | suppression OK, contenu et audit gardés | DEL4–DEL15 | **Fait** |
| D-01c | `deleteAccount` filtrait sur un rôle « owner » inexistant → échec systématique | énumération `org_role` | `tutor/index.ts` | Appel de `account_deletion_prepare` | Suppression fonctionne réellement | S | B | 015 | — | DEL7–DEL11 (base) ; Deno (handler) | **Fait** (trouvé pendant ce lot) |
| B-01 | Pas de synchronisation | audit B-01 | `js/sync*.js`, 016 | Fusion à trois voies, opt-in, copies de sécurité | Changement d'appareil sans perte | L | M | 016 en prod | 2 appareils convergent, rien d'écrasé | `sync-core`, SY*, SE* | **Fait** ; prod : action propriétaire |
| B-02/J-01 | Quotas identiques pour toutes les offres | `handler.ts` | `handler.ts`, 017 | `limitsFor` + `entitlements` ; « plus » = gratuit tant que non configuré | Offre vendable plus tard | M | B | 017, décision prix | aucun changement sans configuration | `plans.test.ts` (5), EN* | **Fait** (sans paiement) |
| P-01 | Retour en 5 parties (mission §7) | `correction.js` = 3 temps | `js/pedagogie/correction.js` | Ajouter « pourquoi » (principe) et « niveau de preuve atteint » | Feedback plus explicable | M | M | — | chaque correction affiche 5 blocs, sans compliment avant erreur | `fiche`, `learn` | À faire |
| P-02 | Transfert de propriété volontaire sans bouton | `transfer_ownership` en base seulement | `js/org.js` | « Transmettre la propriété » dans Équipe (propriétaire seulement, confirmation) | Autonomie | S | B | 015 | transfert visible au journal | SQL : DEL14 ; bouton : non testé de bout en bout | **Fait** |
| P-03 | Synchro : purge des pierres tombales, E2E chiffré, région UE | `docs/sync-learning.md` | 016 | Décisions propriétaire | Conformité, volume | M | M | décisions | — | — | Décision |
| P-04 | Indicateur de synchro hors des Réglages | panneau seulement dans Compte | `js/app.js` | Pastille discrète dans l'en-tête (état + dernière synchro) | Confiance | S | B | — | état visible sans ouvrir les Réglages | `sync` | À faire |
| P-05 | OCR des PDF scannés, formules | absent | `js/pdf-import.js` | OCR local (Tesseract.js) ou serveur ; jamais présenté comme équivalent à NotebookLM | Documents réels | L | H | coût, CDN | page scannée → texte + avertissement de confiance | corpus scanné | À faire |
| R-01 | Régressions de la fusion Arbor 4/5 : règle `.learn-stage` avalée (commentaire CSS cassé), 4 courbes hors tokens ; glissement de l'intro annulé par le glisser natif de l'image | `motion-system` 35/39, `intro` 12/18 | `styles.css`, `js/intro.js` | Commentaire rétabli, tokens, `draggable="false"` | Étapes sous la barre sur téléphone ; intro bloquée à la souris | S | B | — | suites vertes | `motion-system` 39/39, `intro` 18/18 | **Fait** |
| P-06 | Suites dépendantes des CDN non vérifiables hors ligne | `student-path`, `intro`… | `index.html` | Embarquer pdf.js, GSAP, icônes (ou repli) | Robustesse hors ligne et tests | M | M | licence (MIT/Apache) | suites vertes sans réseau | toutes | À faire |
| D-02 | Pas de version Desktop publiée | 404 releases | `site/src/telecharger.html` | Publier une version signée | Distribution | M | M | certificats | lien de téléchargement valide | `site` | Action propriétaire |
| I-01/I-03 | DA du prompt vs DA Nature validée ; demande « Courseon » | audit I-01, I-03 | `styles.css` | Aucune refonte sans décision | — | — | — | décision | — | — | Décision propriétaire |

## 4. Ce qui n'a pas été fait dans ce lot, et pourquoi

- **Paiement, prix, offres** : interdits sans validation ; seuls les quotas par offre sont prêts, inertes par défaut.
- **Analyse documentaire avancée (OCR, formules)** : chantier L à risque élevé ; listé P-05, aucune parité NotebookLM revendiquée.
- **Retour en 5 parties** (P-01) et **engagement quotidien** : l'existant (3 temps, objectif du jour, séries sans
  pression, trophées) est conservé ; aucune mécanique de culpabilisation ajoutée.
- **Métriques Business** : rien de nouveau affiché ; les indicateurs existants restent calculés sur des preuves réelles.
- **Conformité** : aucune conformité RGPD ou sécurité certifiée n'est revendiquée.
