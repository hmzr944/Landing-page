# Arbor V2 : architecture de l'expérience

## Trois espaces

| Espace | Question | Contenu |
|---|---|---|
| **Aujourd'hui** `#/` | Que faire maintenant ? | Une action, ce qui vient ensuite, commencer un sujet |
| **Mon programme** `#/cours` | Qu'est-ce que j'apprends ? | Les programmes, leurs chapitres et notions, la leçon, Pousse |
| **Mes progrès** `#/progression` | Qu'est-ce que je sais ? | Ce qui est compris, appliqué, retenu ; ce qui faiblit ; l'activité, à part |

Sur ordinateur, la barre latérale liste aussi les programmes. Sur téléphone : les trois espaces, « Plus », et un bouton « + » pour apprendre un sujet.

**Barre du haut sur téléphone et tablette.** Les trois espaces sont des racines : grand titre, recherche et réglages. Partout ailleurs, un bouton
retour mène au niveau au-dessus (une notion ramène à son chapitre). Dans « Mon programme », la capsule contient « Importer un PDF » et « Nouveau
programme » ; les réglages restent dans « Plus ». Pendant une révision ou une leçon, la barre d'onglets disparaît.

## Où sont passés les huit anciens espaces

| Ancien | Nouvel accès | Route |
|---|---|---|
| Mon espace | Aujourd'hui | `#/` |
| Explorer | « Nouveau programme », et le champ d'Aujourd'hui | `#/explorer` |
| Mon apprentissage | Mon programme | `#/cours` |
| Studio pédagogique | Mon programme, « Construire un parcours » | `#/studio` |
| Pratiquer | Aujourd'hui, « S'entraîner librement » | `#/pratiquer` |
| Ma connaissance | Mes progrès, « Voir l'arbre » | `#/connaissance` |
| Compagnon Arbor | « Chercher dans mes cours », Ctrl ou ⌘ + K | `#/compagnon` |
| Progression | Mes progrès | `#/progression` |

Les adresses et les raccourcis Ctrl ou ⌘ + 1 à 8 ne changent pas.

## Aujourd'hui

L'ordre de priorité existant (`homeFocus()`) est conservé : révisions dues, difficulté durable, leçon suivante, session, reprise, exploration.
Il s'écrit maintenant en une phrase, avec les notions concernées, la durée estimée et un bouton. Viennent ensuite trois suites au plus, en
liste, puis le champ « Apprendre autre chose ».

## Premier jour et aide (29 décembre 2026)

- L'accueil guidé demande d'abord le sujet. Objectif et niveau sont facultatifs.
- « Comment ça marche » : trois étapes, cochées d'après l'activité réelle. Le bloc disparaît quand elles sont acquises.
- Un bouton « Aide » sur chaque écran dit à quoi il sert et quoi y faire.
- Le nom dans le menu est celui de la page : Nouveau sujet, Créer un parcours, S'entraîner, Mon arbre, Chercher dans mes cours.

- Un onglet se fond, un écran plus profond arrive de la droite, un retour repart vers la droite. L'arbre fait le lien entre une liste et son programme.

## Programme et notion

Un programme s'ouvre sur son **sommaire** : chapitres, notions et leur état en toutes lettres. Une notion s'ouvre sur la prochaine étape et ce
qu'il faut retenir. Les notes, exercices et réglages suivent.

Pousse est proposé dans la notion et commence par expliquer. Se faire interroger reste un choix, jamais le passage obligé.

## La leçon

Une colonne de lecture, une barre d'avancement avec le nom de l'étape, un bouton. Les indicateurs internes sont repliés sous « Détails du parcours ».

## Compris, appliqué, retenu

Trois faits distincts, lus dans le journal de preuves, et non une note :

| Colonne | Condition réelle |
|---|---|
| Comprise | Au moins deux réponses justes, sans aide |
| Appliquée | Au moins un exercice d'application réussi |
| Retenue | Deux rappels justes à 7 jours d'écart ou plus, sans confusion ouverte (`Mastery.proven`) |

Finir une leçon ne coche rien. La série, l'XP et les trophées sont regroupés sous « Activité », avec la mention que ce n'est pas de la maîtrise.

## Décisions sur les idées de fonctionnalités

| Idée | Existe ? | Décision |
|---|---|---|
| Knowledge Engine | Oui (arbre, FSRS, preuves) | Garder |
| Prerequisite Detector | En partie (ordre du cours) | Garder ; graphe réel : plus tard, les données manquent |
| Lesson Engine | Oui | Améliorer maintenant |
| Pousse contextuel | Oui | Améliorer maintenant |
| Memory Engine | Oui | Garder |
| Memory Radar | En partie (prévisions, courbe) | Intégré à Mes progrès |
| Scenario Engine | Oui (mise en situation) | Garder |
| Confidence Check | Oui (révision) | Garder |
| Blind Spot Radar | En partie (fausses certitudes) | Dit dans « À reprendre » |
| Adaptive Difficulty | Oui (niveau, étayage) | Garder |
| Teach Back | Oui (« Enseigne-moi ») | Garder, mieux nommé |
| Exam Mode | Non (date d'examen seulement) | Plus tard : il faut assez de questions vérifiées |
| Course Health Check | Non | Plus tard |
| Source Integrity | Oui (sources, contrôle des fiches) | Garder |
| Learning Recovery | Oui (reprise, remèdes) | Garder |

Aucune fonctionnalité pédagogique nouvelle dans cette refonte.
