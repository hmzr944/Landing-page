# Refonte du moteur pédagogique de Pousse (9 décembre 2026)

## Problèmes constatés (causes dans le code d'avant)
- Le tuteur interrogeait avant d'enseigner : chaque mode commençait par une question (`buildPrompt` : « Commence le dialogue par une première question ouverte »).
- Socratique à l'excès : la consigne système interdisait de donner la réponse et limitait chaque message à 80 mots, ce qui empêchait d'enseigner.
- « Enseigne-moi » faisait construire le cours par l'étudiant, même sur une notion nouvelle.
- Une réponse vague ou imprécise était traitée comme une erreur conceptuelle : le verdict ne pouvait pas exprimer « trop général » ou « mal formulé », et toute « confusion » rendait la notion fragile côté client.
- Rien ne réagissait à « apprends-moi », « je ne comprends pas » ou à la frustration.
- Les citations étaient exigées « chaque fois » et affichées en entier.
- Une réussite obtenue avec un indice comptait comme une réussite autonome.

## Nouvelle méthode
Le cycle suivi est ENSEIGNER → ILLUSTRER → ACCOMPAGNER → VÉRIFIER → CORRIGER → CONSOLIDER.

Un orchestrateur déterministe (`supabase/functions/tutor/pedagogy.ts`) choisit le geste **avant** l'appel au modèle : `teach`, `explain`, `demonstrate`, `guided_practice`, `assess`, `correct`, `consolidate` ou `review`. Le modèle écrit ensuite le contenu de ce geste.

| Situation | Geste |
|---|---|
| Notion nouvelle ou fragile, début | enseigner (format court en 5 temps), puis une seule question |
| Notion maîtrisée, début | un diagnostic léger (une question) |
| « Apprends-moi » | enseigner tout de suite, ou ré-expliquer autrement si c'est déjà fait |
| « Je ne comprends pas » | simplifier avec un nouvel exemple ; la 2e fois, exemple résolu pas à pas |
| « Un exemple » | nouvel exemple relié à la définition |
| « Donne-moi la réponse » | la réponse et son pourquoi, sauf en évaluation stricte (`strict`) : un indice |
| Frustration (« bah », « non ? », « marre »…) | changer de méthode, ton apaisé, pas de question ouverte |
| Réponse de l'étudiant | corriger ou consolider selon sa qualité |
| Deux questions de suite sans réussite | ré-expliquer, pas de 3e question |
| Échange long (10 tours) | synthèse et arrêt proposé |

La qualité d'une réponse est classée sans confusion possible : `juste`, `incomplete`, `trop_generale`, `mal_formulee`, `erreur_conceptuelle`, `hors_sujet` ou `aucune` (une demande n'est pas notée). Seule `erreur_conceptuelle` donne une « confusion » et fragilise la notion.

Garde-fous appliqués côté serveur :
- au plus une question, posée à part du texte ;
- au plus une citation courte, toujours vérifiée mot pour mot ;
- `done` refusé après un indice ou une réponse donnée ;
- le geste déclaré par le modèle doit faire partie de ceux autorisés.

Fidélité au cours :
- un complément extérieur est signalé (« En dehors de ton cours : … ») ;
- une information absente du cours est dite comme telle (`course_gap`).

## Maîtrise : FSRS, BKT et preuves conservés
- Le serveur indique l'aide reçue avant la réponse (`support`) : `autonome`, `indice`, `guide` ou `reponse_donnee`.
- Une réussite aidée est journalisée avec `aide` et un niveau de preuve 2 (`reconnue`) au lieu de 3. Elle n'incrémente pas `ev.ok` et ne répare pas une confusion. Le BKT la traite comme une réponse à forte probabilité de deviner (0,5).
- Une réponse répétée après que Pousse l'a donnée est notée « insuffisant » : elle ne prouve rien.
- Une réponse partielle ne fait pas baisser l'estimation, et une erreur ne remet pas tout à zéro (BKT inchangé).

## Projets open source étudiés (aucun code copié, idées seulement)
| Projet | Licence | Ce qui a été retenu |
|---|---|---|
| Célestin (eschnou/celestin) | MIT | Une leçon guidée à partir du cours, pas un chat |
| DeepTutor (HKUDS) | Apache-2.0 | Un noyau pédagogique séparé des extensions, avec une trace des gestes |
| OATutor (CAHLR) | MIT pour le code, CC BY 4.0 pour le contenu | BKT (déjà utilisé) ; pas de crédit plein après un indice |

Le BKT d'Arbor utilisait déjà les formules standard de Corbett et Anderson, celles d'OATutor.

## Compatibilité
Une interface ancienne, encore en cache, n'envoie pas `ui: 2` : la question lui est alors rendue à la fin du texte. Les champs `verdict`, `misconception` et `citations` sont conservés.

## Tests
- `supabase/functions/tutor/pedagogy.test.ts` : les scénarios 1 à 8, plus la compatibilité. Ils vérifient les décisions et les garde-fous, sans IA.
- `tests/tutor.js` G1–G6 : affichage, raccourcis, réponse partielle non fragilisante, réussite avec indice non autonome.
- `tests/moteur.js` M10b : une réussite aidée compte moins dans le BKT.
- `tests/eval/tuteur-reel.mjs` : évaluation sur le vrai modèle, lancée à la main avec `ARBOR_JWT`. Elle consomme du quota et n'a pas été exécutée ici.

## Limites
- La détection d'intention repose sur des expressions françaises courantes et peut manquer des formulations rares. Les raccourcis couvrent les cas principaux.
- La qualité réelle des explications dépend du modèle. Seule l'évaluation réelle (`tests/eval/tuteur-reel.mjs`) la mesure.
- L'aide est déduite de l'historique envoyé par le client, qui est plafonné à 12 tours.
