# Arbor · les sept parcours, documentés et testés

**Comment c'est testé**
- Chaque parcours est joué avec Playwright, par de vrais clics, frappes et glissements, sur la branche `arbor-5-maturite`.
- Deux sources de preuve :
  - le passage d'audit `walk.js`, avec ses captures et son manifeste d'interactions (214 actions horodatées) ;
  - les suites du dépôt (`tests/*.js`).

**Limites communes, dites franchement**
- **Le modèle d'IA réel n'est jamais appelé.** Supabase est coupé pour Learning ; pour Business, il est remplacé par la maquette `tests/fixtures/org-mock.js`. Les réponses de Pousse et les générations sont donc vérifiées sur leur forme et leurs garanties (suites `tutor` et `ai-server`, tests Deno), pas sur la qualité pédagogique d'une réponse réelle.
- **Desktop est simulé dans Chromium** (marqueur Tauri injecté). Le binaire Tauri signé n'a pas été lancé dans ce lot.

| # | Parcours | Étapes jouées | Preuves | Résultat |
|---|---|---|---|---|
| 1 | **Nouvel utilisateur Learning** (téléphone et Web) | Intro en 3 pages (glisser, flèches, boutons) → écran de compte → « Essayer sans compte » → choix du chemin → premier sujet → première action | `walk.js` : p1-tel-nouveau (intro, « Essayer sans compte », portes d'entrée), p2-web-nouveau (clic sur la première action) ; premier sujet créé de bout en bout par les suites `intro` (I01–I18), `welcome`, `onboarding`, `student-path` | Réussi, 0 erreur JavaScript |
| 2 | **Apprendre un sujet** | Explorer → ouvrir une notion → leçon en 6 étapes (exemple, explication, compréhension, application, transfert, bilan) → réponse juste ou fausse → retour | `walk.js` lecon-demo, lecon-demo-suite (téléphone, Web, ordinateur) ; suites `learning-flow`, `learn`, `parcours`, `fiche` | Réussi |
| 3 | **Pratique** | Pratiquer → révisions dues (FSRS) → jeu de mesure → correction → mise à jour de la maîtrise (BKT) | `walk.js` pratiquer, reviser ; suites `moteur`, `actif`, `jeu-de-mesure`, `mesure`, `foundations` | Réussi |
| 4 | **Desktop** | Barre latérale Learning par défaut (pas Business d'abord) → 14 écrans → Réglages (sans la connexion Google, qui ferait quitter l'app) → raccourcis Ctrl+1…8 | `walk.js` p4-app ; suites `desk2`, `responsive`, `maturite` M01 | Réussi en simulation. **En production, l'IA et Business restent coupés sur Desktop tant que `TUTOR_ORIGINS` n'est pas corrigé (G-01).** |
| 5 | **Collaborateur Business** | Rejoindre par invitation → accueil de l'organisation → apprendre les règles de l'équipe → répondre avec un niveau de confiance | `walk.js` p56-biz-bob : les 9 écrans visités avec le rôle de membre ; invitation, apprentissage et réponse avec confiance joués par les suites `org-learn`, `org-onboarding`, `org` | Réussi sur maquette |
| 6 | **Administrateur Business** | Créer l'organisation → importer un document → valider des connaissances → Studio → Angles (matrice certitude et réalité) → Preuves → Transmission → Équipe → Paramètres | `walk.js` p56-biz-ana : les 9 écrans visités avec le rôle de propriétaire ; création, import, validation et décisions joués par les suites `org-setup`, `org-docs`, `org-engines`, `org-insight`, `org-changes`, `org-shell`, `org-desktop` | Réussi sur maquette. **Accès par domaine et passes d'équipe indisponibles en production tant que 012 et 013 ne sont pas appliquées (G-02).** |
| 7 | **Utilisateur qui revient** | Relance avec des données : accueil adapté (révisions dues, reprise), trophées, progression, sauvegarde et restauration, suppression du compte | `walk.js` p7-web, p7-tel ; suites `home-adaptive`, `data-safety`, `league`, `maturite` M03–M05 | Réussi. **Sans synchronisation : sur un autre appareil, il faut une sauvegarde (B-01).** |

## Mesures transverses du passage d'audit

| Mesure | Avant le lot (r1) | Après le lot (r2 et r3) |
|---|---|---|
| Écrans visités | 103 | 103 |
| Erreurs JavaScript | 0 | 0 |
| Écrans bloquants | 0 | 0 |
| axe, *critical* | 1 | **0** |
| axe, *serious* | 117 écrans en défaut (contraste 91, liens 21, imbrication 3, ARIA 1, plus le cas *critical*) | **0** (après la dernière correction de `.tb-tag.warn`, vérifiée par r3) |
| Paires de couleurs sous 4,5:1 (`contrast.js`) | 142 lignes de rapport | **0** |
| 404 restants | 3 | 3, attendus : migration 013 absente en production, et aucune version publique du Desktop (la page le dit) |
