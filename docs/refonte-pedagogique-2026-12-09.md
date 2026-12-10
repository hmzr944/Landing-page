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

## Évaluation sur le modèle réel (10 décembre 2026)
Script : `tests/eval/tuteur-reel.mjs` (un appel par scénario, sans nouvel essai). 14 échanges consommés au total, sur le compte du propriétaire.

| Passage | Version | Résultat | Défauts trouvés |
|---|---|---|---|
| 1 (8 scénarios) | tutor v28 | 4/8 scénarios, 49/53 critères | voir la liste ci-dessous |
| 2 (scénarios 1, 2, 4, 5, 6) | v29 | 4/5, 38/39 | « Tu confonds » toujours en ouverture ; la relance fait reformuler au lieu d'appliquer |
| 3 (scénario 5) | v30 | 1/1, 9/9 | — |

Défauts du passage 1 :
- markdown et émojis « 1️⃣ » affichés bruts ;
- « je ne comprends pas » ressortait le gabarit en 5 temps, plus long (environ 190 mots) ;
- ouverture sèche « Tu confonds… » ;
- question finale parfois hors de ce qui venait d'être enseigné ;
- bug d'orchestration : une question sans réponse suivie d'un indice comptait comme deux échecs.

Corrections :
- nettoyage en texte brut côté serveur (`plainText`) ;
- consigne « expliquer » distincte du format Enseigner (90 mots, une analogie nouvelle) ;
- ouverture « Tu confonds X avec Y. » réécrite côté serveur en « Attention, X et Y sont deux choses différentes. » ;
- relance par mini-cas ;
- le compteur d'échecs ne compte que les réponses évaluées.

Journaux de la fonction (dernière heure) : 18 requêtes, 18 succès, aucune erreur ni avertissement ; temps de réponse jusqu'à 20 s.

État final mesuré (dernier passage de chaque scénario) : 8/8 scénarios, 56/56 critères (3, 7 et 8 du passage 1 ; 1, 2, 4 et 6 du passage 2 ; 5 du passage 3). Les scénarios 3, 7 et 8 n'ont pas été relancés après les corrections v29-v30, qui ne changent pas leur geste.

Défauts restants observés :
- Le mini-cas de la relance reprend parfois l'exemple que Pousse vient de donner (plaquettes de frein) : c'est trop facile pour un vrai transfert.
- Réponses lentes (jusqu'à 20 s) lors d'une correction : le modèle raisonne en effort moyen.
- La question de vérification du premier message porte souvent sur la différence avec la mécanique : c'est juste, mais peu varié d'une notion à l'autre.

## Variété des cas de vérification (10 décembre 2026, après la v30)
Défaut mesuré : le cas de vérification reprenait l'exemple qui venait d'être expliqué (« un mécanicien change les plaquettes de frein » puis « un technicien change les plaquettes de frein : ingénierie ou mécanique ? »). L'élève pouvait reconnaître l'exemple sans appliquer la notion.

Règle (`supabase/functions/tutor/variety.ts`, déterministe) :
- **Contexte nouveau.** Un terme « reconnaissable » est un mot porteur de sens présent dans un exemple déjà donné, mais absent du cours. Le vocabulaire du cours peut revenir, puisque c'est la compétence testée ; les mots de consigne (définition, étape…) sont ignorés. Le cas est refusé s'il reprend 2 termes reconnaissables ou plus.
- **Même compétence.** Un vrai cas (12 mots ou plus) doit employer le vocabulaire du cours ou de la notion.
- **En cas de refus :** un seul second appel, court, réécrit uniquement le cas en disant pourquoi l'original est refusé. Si ce second cas échoue aussi, le repli est sûr : l'élève invente son propre exemple dans un autre contexte. L'échange ne compte qu'une fois dans le quota, avec les jetons des deux appels cumulés.
- **Pratique guidée exclue :** y reposer la même question avec un indice est voulu.

Contrôle sur les 14 réponses réelles déjà collectées : seul le défaut réel est refusé (1 sur 14), aucun faux refus, donc aucun second appel inutile.

Tests : `supabase/functions/tutor/variety.test.ts`, 9 tests, dont le cas réel, un nouveau contexte accepté, un hors-sujet refusé, l'absence de faux refus, et la fonction (second appel, un seul échange compté, repli). Évaluation réelle : `ONLY=5,9 node tests/eval/tuteur-reel.mjs`, soit 2 échanges.

### Mesure réelle de la variété des cas (tutor v31, 10 décembre 2026)
2 échanges consommés, sans nouvel essai : `ONLY=5,9`. Résultat : 2/2 scénarios, 20/20 critères, aucun second appel, aucun repli.
- **Scénario 5** (erreur conceptuelle) : l'exemple expliqué est « un mécanicien change l'huile », le cas de vérification « un technicien remplace les plaquettes de frein d'une berline ». Aucun élément reconnaissable n'est repris, et la compétence est la même (distinguer ingénierie et mécanique).
- **Scénario 9** (transfert après une réponse juste) : l'exemple enseigné est « le moteur hybride d'un SUV, les capteurs », le cas « un ingénieur développe le système de freinage d'un nouveau modèle ». Le contexte est nouveau, la compétence la même.
- **Défaut d'affichage relevé** : la phrase du mini-cas apparaissait deux fois (« Mini-cas : X. X : est-ce… ? »). Elle est corrigée dans le code (`joinCase`, avec un test), mais **pas déployée** : en production, c'est toujours la v31.
- **Journaux (une heure)** : 10 requêtes sur `tutor`, dont 8 réussies et 2 refus 401 volontaires (contrôles sans jeton). Aucune erreur serveur, aucun avertissement, temps de réponse maximal 4,2 s. Aucune requête sur `billing`.
