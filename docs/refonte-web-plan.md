# Arbor Web, de A à Z : audit et plan de refonte

Date : 7 décembre 2026. Branche : `claude/arbor-design-motion-system-xoegr3`.

## 1. Audit : ce qui existe et fonctionne déjà sur de vrais services

| Étape du parcours | État actuel | Fichiers |
|---|---|---|
| Site vitrine | 5 pages + docs, nav en verre, hero 3D, tarifs, FAQ dans les docs | `site/`, `tools/build-site.js` |
| Compte | Inscription, connexion par mot de passe ou code, mot de passe oublié, réinitialisation, déconnexion, erreurs en clair (Supabase Auth) | `js/tutor.js`, `js/welcome.js` |
| Onboarding | Bienvenue, choix de l'espace (étudiant / pro), premier sujet par thème, question, document ou dictée | `js/welcome.js`, `js/onboarding.js`, `js/journey.js` |
| Mon espace | Accueil adaptatif (séance du jour, révisions dues, notions fragiles) | `js/app.js`, `js/surfaces.js` |
| Explorer / Studio | Sujet par question, import PDF (pdf.js), génération de cours | `js/explore.js`, `js/pdf-import.js`, `js/spaces.js` |
| Apprendre | Moteur de parcours : Exemple → Explication → Compréhension → Application → Transfert → Bilan, remédiation, maîtrise estimée | `js/learn.js`, `js/pedagogie/*` |
| Pratiquer / Réviser | Répétition espacée (SRS), séance rapide, mode actif sans IA | `js/srs.js`, `js/app.js` |
| Ma connaissance / Progression | Arbre 3D sur données réelles, courbe d'oubli, mesure | `js/tree3d-app.js`, `js/spaces.js` |
| Compagnon | Recherche dans les cours de l'utilisateur, réponse IA fondée sur les passages, avec citations ; refuse d'inventer | `js/spaces.js`, `js/universel.js`, `supabase/functions/tutor` |
| Paramètres | Thème, objectifs, compte, export, suppression du compte | `js/app.js` |
| Abonnement | Quotas par offre côté serveur (table `entitlements`) ; **aucun paiement n'est branché** | `supabase/` |

Persistance : `localStorage` (state `arbor:v1`) + synchronisation Supabase pour les comptes. Aucune dépendance à installer : app en JS natif, sans build.

## 2. Écarts avec la demande

1. **Ruptures de parcours** : le site n'a qu'un bouton « Ouvrir Arbor Web » ; pas d'entrée directe « Se connecter » ni « Commencer gratuitement ».
2. **Apprendre** : la progression est une liste numérotée ; pas de lecture plein écran ; le Compagnon n'est pas accessible depuis la notion en cours.
3. **Compagnon** : une page de recherche classique (champ + résultats), sans identité.
4. **Écrans de compte et onboarding** : complets mais visuellement proches d'un formulaire générique ; le rythme d'apprentissage n'est pas demandé.
5. **Site** : pas de démonstration du parcours pédagogique, FAQ seulement dans la documentation.
6. **Abonnement** : rien à vendre tant qu'aucun paiement n'est branché ; on affiche les quotas réels, sans faux bouton d'achat.

## 3. Plan en lots (chacun testé, poussé, sans casser l'existant)

- **Lot 1 (fait dans cette passe)** : entrées `#/connexion` et `#/inscription` reliées au site ; Apprendre : tige de progression, plein écran, Compagnon contextuel (panneau latéral sur la notion en cours, sources numérotées) ; page Compagnon avec identité propre ; erreur « clé d'IA refusée » expliquée.
- **Passe Tarifs, connexion et mouvement (faite)** : Tarifs refaits (cartes sous le bandeau, 4 / 2 / 1 colonnes, boutons alignés, coches, bordure animée sur l'offre mise en avant) ; écrans de compte en écran partagé sur grand écran (formulaire à gauche, méthode Arbor animée à droite), inspirés de références Mobbin (SchoolAI, Clay, Motion pour la connexion ; Searchable, Relume, Coda pour les tarifs) ; halos, reflets et apparitions au défilement sur le site, tous coupés en mouvement réduit. Tests T01–T04 et A01–A02 dans `tests/web-lot1.js`.
- **Lot 2** : écrans de compte et onboarding (rythme et objectif, principes Arbor en 3 écrans courts) ; « Mon espace » recomposé autour de la prochaine action.
- **Lot 3** : site vitrine (démonstration interactive du parcours en 6 étapes, FAQ, sections Web et Mobile, CTA cohérents).
- **Lot 4** : Pratiquer / Réviser en plein écran, Paramètres et page « Mon offre » (quotas réels).
- **Lot 5** : passe responsive tablette et mobile web sur chaque écran, mouvement réduit, audit d'accessibilité.

## 4. Règles tenues

Pas de nouvelle API, pas de changement d'authentification, de paiement, de permissions ni de base de données. Pas de données fictives : le Compagnon ne répond qu'à partir des cours de l'utilisateur et le dit quand il ne trouve rien. Une action qui n'a pas de service derrière n'a pas de bouton.

## 5. Action requise de la propriétaire ou du propriétaire du projet

L'erreur `openai/gpt-oss-120b : 401 "Invalid API Key"` vient du fournisseur (Groq par défaut) : la clé `AI_API_KEY` enregistrée dans Supabase est refusée. Créer une nouvelle clé sur console.groq.com, puis Supabase → Edge Functions → Secrets → `AI_API_KEY`. Si la clé est d'un autre fournisseur (OpenAI, OpenRouter…), renseigner aussi `AI_BASE_URL` et `AI_MODEL` correspondants.
