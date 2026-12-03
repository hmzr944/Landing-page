# Arbor 3 · Le moteur d'apprentissage, et pourquoi il est fait ainsi

Arbor n'est pas un énième outil d'apprentissage : il **apprend** à un étudiant ou à un collaborateur. Il décide à chaque
moment de ce qu'il faut faire ensuite, dit pourquoi, et ne déclare jamais une notion « maîtrisée » sans preuve.
Ce document relie chaque règle du code à une source publique : rapports officiels, méta-analyses, et moteurs ouverts
étudiés sur GitHub.

## 1. Sources officielles et synthèses

| Source | Ce qu'elle établit | Dans Arbor |
|---|---|---|
| **Institute of Education Sciences (ministère américain de l'Éducation)**, guide *Organizing Instruction and Study to Improve Student Learning*, Pashler et al., 2007 (NCER 2007-2004), [PDF officiel](https://ies.ed.gov/ncee/WWC/Docs/PracticeGuide/20072004.pdf) | Sept recommandations : espacer l'apprentissage ; alterner exemples résolus et exercices ; associer schémas et explications ; relier abstrait et concret ; se tester pour apprendre (avec la bonne réponse en retour) ; aider l'élève à juger ce qu'il sait (« illusion de savoir ») ; poser des questions d'explication profondes | Révisions espacées (FSRS) ; exemple résolu (R7) ; exemple concret avant le vocabulaire (R1) ; rappel actif avec correction ; calibration de la confiance ; questions de transfert |
| **Conseil scientifique de l'éducation nationale** (présidé par S. Dehaene depuis 2018) ; les « quatre piliers de l'apprentissage » (Dehaene, *Apprendre !*, 2018) : attention, engagement actif, retour sur erreur, consolidation | L'apprentissage demande une attention dirigée, une participation active, un retour immédiat sur l'erreur et une consolidation dans le temps | Une seule action par écran ; on répond avant de voir ; correction immédiate qui nomme la confusion (R3) ; révisions espacées |
| **Education Endowment Foundation** (Royaume-Uni), *Teaching and Learning Toolkit*, [métacognition](https://educationendowmentfoundation.org.uk/education-evidence/teaching-learning-toolkit/metacognition-and-self-regulation) | Parmi les leviers les plus efficaces et les moins coûteux : métacognition et autorégulation (de l'ordre de + 7 à + 8 mois de progrès selon les mises à jour), retour (« feedback », + 6 mois), apprentissage par la maîtrise (+ 5 mois) | Confiance déclarée et fausses certitudes ; correction expliquée ; maîtrise avant d'avancer |
| **Dunlosky et al., 2013**, *Psychological Science in the Public Interest* | Sur dix techniques d'étude, deux ont une utilité « élevée » : se tester (rappel actif) et espacer ; relire et surligner sont « faibles » | Rappel actif partout ; aucun « relire » présenté comme apprendre |
| **Rawson, Dunlosky et al.** (réapprentissage successif, 2013 et 2018) | Retrouver une réponse une fois dans chacune de trois séances espacées tient bien mieux que trois fois dans la même séance (68 % contre 26 % une semaine plus tard) | Maîtrise prouvée seulement par des rappels justes à des jours différents, espacés d'au moins 7 jours |
| **Brunmair et Richter, 2019**, *Psychological Bulletin* (59 études) | L'entrelacement aide en moyenne (g = 0,42), surtout pour distinguer des catégories proches ; il nuit pour des listes de mots (g = − 0,39) | Révisions mélangées entre sujets ; nouvelles notions dans l'ordre du cours |
| **Sweller ; Kalyuga, 2007** (exemple résolu, inversion d'expertise) | Un exemple résolu aide le débutant et ralentit celui qui sait déjà | R7 (débutant : exemple résolu) et R8 (bases vérifiées : explication épargnée) |
| **Bloom, 1968 ; Kulik, Kulik et Bangert-Drowns, 1990** (apprentissage par la maîtrise) | Ne pas avancer tant que le préalable n'est pas acquis améliore nettement les résultats | Carte « Prochaine étape » : la notion qui précède et reste fragile est proposée d'abord |
| **Butterfield et Metcalfe, 2001** (hypercorrection) | Une erreur commise avec assurance, corrigée tout de suite, est mieux retenue ensuite | Une fausse certitude passe avant tout le reste (action « Lever une confusion ») |
| **Corbett et Anderson, 1995** (traçage bayésien des connaissances) | Le modèle des tuteurs cognitifs : chaque réponse met à jour la probabilité que la compétence soit acquise | Estimation de maîtrise de chaque notion (js/pedagogie/moteur.js) |

## 2. Moteurs ouverts étudiés sur GitHub

| Dépôt | Ce qu'on en retient |
|---|---|
| [CAHLR/OATutor](https://github.com/CAHLR/OATutor) (UC Berkeley, tuteur open source) | Mise à jour bayésienne (`BKT-brain.js`) ; seuil de maîtrise 0,95 ; on choisit l'exercice de la compétence la moins maîtrisée |
| [ArnaudGuiovanna/tutor-mcp](https://github.com/ArnaudGuiovanna/tutor-mcp) (MIT) | « L'IA explique, un moteur déterministe gouverne la progression » ; BKT + FSRS + graphe de prérequis ; sélecteur d'action par seuils (0,30 / 0,70 / 0,85) ; une estimation haute ne certifie jamais seule la maîtrise |
| [chuma-beep/mathua](https://github.com/chuma-beep/mathua) | Pas d'avancée sans le prérequis maîtrisé ; FSRS pour ne rien oublier |
| [open-spaced-repetition/fsrs4anki](https://github.com/open-spaced-repetition/fsrs4anki) | Planificateur de révisions déjà utilisé par Arbor (FSRS-5) |
| [CAHLR/pyBKT](https://github.com/CAHLR/pyBKT), [pykt-team/pykt-toolkit](https://github.com/pykt-team/pykt-toolkit) | Références de traçage des connaissances ; les modèles profonds demandent beaucoup de données : Arbor garde un modèle simple et explicable |

Le même choix qu'eux : **l'IA rédige et explique, le moteur décide**. Les règles sont dans le code, testées, et
ne dépendent d'aucune consigne donnée à un modèle de langage.

## 3. Ce que fait le moteur

1. **Estimation de la maîtrise** (traçage bayésien) : P(L) part de 0,1 (« je découvre ») ou 0,4 (« j'ai des bases »),
   et chaque réponse la met à jour. Deviner compte : un QCM juste pèse moins qu'une réponse construite (chance de
   deviner 0,25 contre 0,05). Une mesure (positionnement, diagnostic) ne compte pas comme une occasion d'apprendre.
2. **Prochaine étape** pour chaque notion, expliquée : révision due → retrouver de mémoire ; confusion ou fausse
   certitude → la lever ; P(L) < 0,30 → découvrir avec un exemple ; < 0,70 → s'exercer ; < 0,85 → consolider par un
   rappel ; sinon transférer à un cas nouveau, puis entretenir.
3. **Maîtrise avant d'avancer** : si la notion qui précède dans le chapitre reste fragile, Arbor le dit et propose de
   la consolider d'abord (sans bloquer : l'apprenant reste libre).
4. **Parcours d'une notion** : exemple concret (rien à deviner) ; niveau déclaré ; R7 exemple résolu pour qui
   découvre ; R8 positionnement pour qui a des bases ; pratique variée avec retour immédiat ; R3 à R5 remédiation
   sans jamais inventer de question ; R9 une ou deux questions de plus tant que l'estimation reste sous 0,95.
5. **Preuves** : l'estimation n'est jamais une preuve. « Maîtrisée » demande toujours des rappels justes espacés
   dans le temps, et une application et un transfert réussis par des réponses construites.

## 4. Pour Business

Les mêmes règles servent aux collaborateurs : les connaissances viennent des documents validés de l'entreprise, la
progression est mesurée par des preuves (rappel, mise en situation, transfert), et les fausses certitudes sur des
règles sensibles sont signalées en priorité, parce que ce sont elles qui coûtent le plus sur le terrain.

## 5. Limites, dites honnêtement

- Les paramètres du traçage (apprentissage 0,2, inattention 0,1, chance de deviner) sont ceux des tuteurs publiés ;
  ils ne sont pas encore ajustés sur les données d'Arbor. Ils le seront quand assez de réponses seront collectées.
- Les tests vérifient que le moteur applique ses règles, pas encore qu'il fait mieux apprendre : cela demande une
  mesure sur de vrais apprenants (rétention à 7 et 30 jours), prévue.
- Le pré-test (deviner avant d'apprendre, Kornell et al. 2009) a des résultats modestes et dépend des conditions :
  Arbor ne demande plus jamais de deviner avant d'avoir montré un exemple.
