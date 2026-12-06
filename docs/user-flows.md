# User Flows d'Arbor : cartes actuelles, problèmes, cartes optimisées (décision D18)

Relevé du 3 décembre 2026 sur le code de la branche (`js/app.js` `route()`, `js/welcome.js`, `js/onboarding.js`,
`js/learn.js`, `js/org-*.js`, `site/`), vérifié dans un navigateur (Playwright, téléphone 390 px et ordinateur
1280 px). Les audits antérieurs ne sont pas refaits : leurs conclusions sont reprises et leur application vérifiée
(colonne « État »). Le parcours décide du design et du mouvement, pas l'inverse : chaque changement de mouvement de
`docs/motion-design-system.md` est rattaché ici à une étape de parcours.

Légende de l'état : **vérifié** = rejoué dans le navigateur pendant cette passe ; **test** = couvert par une suite
automatique (nom donné) ; **audit** = constat d'un document antérieur, non rejoué ici.

## 1. Priorités

| Rang | Parcours | Pourquoi | Indicateur principal |
|---|---|---|---|
| 1 | Learning : apprendre une notion | cœur pédagogique, détermine la rétention | taux de bilans atteints / notions commencées |
| 2 | Quotidien : revenir et réviser | rétention et mémoire | part des révisions dues faites le jour même |
| 3 | SaaS : arrivée → première valeur | activation | temps jusqu'à la première réponse juste |
| 4 | Business : manager qui découvre | conversion B2B | temps jusqu'à la première simulation |
| 5 | SaaS : conversion et abonnement | revenu | (aucun chemin de paiement aujourd'hui, § 5) |

## 2. Parcours Learning : apprendre une notion

### Carte actuelle

```mermaid
flowchart TD
  A[Accueil « Aujourd'hui »] -->|Reprendre / leçon suivante| B{La notion a une fiche vérifiée ?}
  C[Mes cours → notion] --> B
  B -->|oui| D[Exemple concret + « Où en es-tu ? »]
  B -->|non, compte| U[Construire le parcours : niveau, intention, fiche écrite par le serveur et contrôlée]
  B -->|non, sans compte| M[Mode actif : de mémoire → le cours → explique → ne pas confondre → bilan]
  U --> D
  D -->|Je découvre| E[Explication simple] --> F[Exemple résolu] --> G[Comprendre l'exemple] --> H[Compléter une étape]
  D -->|J'ai des bases| P[Positionnement : réussi → Application]
  H --> I[Compréhension] --> J[Vérifier une confusion]
  J -->|erreur| R[Remédiation : autre représentation] --> I
  J --> K[Application] --> L[Transfert] --> Z[Bilan : compréhension, application, transfert]
  P --> K
  Z -->|Terminer| C
  Z -.->|le jour même, plus tard| Q[Rappel en révision]
```

### Problèmes détectés

| # | Problème | Preuve | Impact | État |
|---|---|---|---|---|
| L-1 | Sur téléphone, une nouvelle étape s'affiche au défilement de l'étape précédente : le haut de la question est coupé (jusqu'à 49 px sous la barre), on arrive au milieu | **vérifié** (sonde : `stageTop` −25 à −49 px après « Continuer ») | perte de contexte à chaque étape (une vingtaine par notion) | **corrigé**, test `motion-system` L2 |
| L-2 | Après « Continuer », le focus retombe sur la page | **vérifié** (`activeElement` = `body`) | clavier et lecteur d'écran perdus | **corrigé**, L3 |
| L-3 | Répondre rejoue l'entrée de toute la carte (question et choix réapparaissent), même en mode calme | **vérifié** | feedback brouillé, mode calme non respecté | **corrigé**, L8, R1 |
| L-4 | Pas de retour animé ni de mise en évidence de la bonne réponse dans ce moteur (alors qu'ils existent en onboarding et diagnostic) | **vérifié** | retour moins lisible | **corrigé** (secousse, éclat, retour), L7 |
| L-5 | Aucune indication de progression une fois la carte défilée sur téléphone (le rail est au-dessus) | **vérifié** (captures) | « combien il en reste ? » | **corrigé** : barre dans la carte, jamais en arrière, L4 |
| L-8 | Sur téléphone, le bouton « Continuer » du retour finissait sous la barre de navigation flottante | **vérifié** (capture) | il faut deviner qu'on doit défiler | **corrigé** : le retour remonte au-dessus de la barre, L5 |
| L-6 | Une vingtaine d'étapes pour la démonstration (21 « Continuer », 13 réponses) | **vérifié** | longueur ressentie | **non modifié** : chaque étape est voulue par le moteur (remédiation, réserve, transfert) ; ne pas raccourcir sans mesure (§ 7) |
| L-7 | Notions trop grosses à l'import, questions de localisation majoritaires, colonnes de PDF mélangées | audit (`docs/audit-student.md` 13 à 16) | qualité des questions | non corrigé (hors de cette passe) |

### Carte optimisée (en place)

```mermaid
flowchart LR
  S[Étape n] -->|Continuer| T[Étape n+1 : carte en haut de l'écran · focus sur la question · barre +1 · entrée 280 ms]
  T -->|réponse| F[Choix faux : secousse · bonne réponse : éclat 200 ms après · retour lisible sans défiler]
  F -->|Continuer| S2[Étape n+2]
  T -.->|mode calme / mouvement réduit| T2[mêmes repères, sans mouvement]
```

## 3. Parcours quotidien : revenir et réviser

### Carte actuelle

```mermaid
flowchart TD
  O[Ouverture] --> H{État de retour}
  H -->|révisions dues| R1[« N révisions t'attendent » · Lancer mon défi du jour]
  H -->|difficulté ouverte| R2[« On reprend ce point ensemble ? » → notion]
  H -->|notion ouverte < 14 j / leçon suivante| R3[Reprendre mon apprentissage]
  H -->|à jour| R4[Explorer mes cours · cinq portes]
  R1 --> S[Session : rappel → réponse cachée → confiance → noter 1-4]
  S -->|oublié| S
  S --> E[Fin de session : bilan, prochaine leçon proposée]
  R1 -. Choisir autre chose .-> P[Cinq portes]
```

### Problèmes et état

| # | Problème | Preuve | État |
|---|---|---|---|
| Q-1 | Une seule action principale par état, missions sans doublon | audit `docs/ux-v51.md` ; **vérifié** : un seul bouton principal au-dessus de la ligne de flottaison (« Lancer mon défi du jour ») | en place, tests `home-adaptive`, `learning-flow` |
| Q-2 | L'accueil ne lançait jamais la session (0 révision en 20 jours) | audit `docs/audit-student.md` n° 2 | corrigé avant cette passe, test `student-path` B1-B4 |
| Q-3 | Retour sur « Mes cours » : les cartes clignotent (deux entrées de suite) et rejouent 1,2 s d'animation à chaque visite | **vérifié** | **corrigé**, tests G2, G3 |
| Q-4 | Sur téléphone, la bulle de Pousse (« Attrape-moi et lance-moi ») recouvre le bloc « Apprendre autrement » à l'arrivée | **vérifié** (capture) | **non modifié** : effet de la mascotte validée ; recommandé : n'afficher l'astuce qu'après la première session terminée |
| Q-5 | L'appui sur chaque bouton durait 420 ms (retour élastique) | **vérifié** (CSS) | **corrigé**, test B1 |

## 4. Parcours SaaS : arrivée → première valeur

### Carte actuelle

```mermaid
flowchart TD
  W[Site : « Arbor t'apprend n'importe quel sujet »] -->|Commencer sur le Web| A0[Application : premier lancement]
  W -->|Windows et macOS| DL[Télécharger] --> A0
  W -->|Tarifs| T[Tarifs : Learning, Learning Plus, Business Équipe, Business Entreprise]
  A0 --> X[Accueil : « Tout peut devenir un point de départ » · cinq portes · Commencer · Se connecter · Essayer sans compte]
  X -->|Commencer| C[Créer un compte → confirmer l'e-mail → choisir son espace]
  X -->|Essayer sans compte| I[Introduction : une porte (question, ce que tu sais, document, photo, problème)]
  C --> I
  I --> V[Première notion → première réponse = première valeur]
```

### Problèmes et état

| # | Problème | Preuve | État |
|---|---|---|---|
| S-1 | Neuf écrans avant d'apprendre par la porte « document » | audit `docs/audit-student.md` n° 17 | non corrigé ; recommandé : démonstration jouable (`#/apprendre/demo`) proposée dès l'accueil, avant l'import |
| S-2 | « Essayer sans compte » était sous la ligne de flottaison | audit n° 5 | corrigé avant, **vérifié** (visible à 844 px), test `student-path` A1 |
| S-3 | Deux entrées vers la connexion au premier écran (« Connexion » en haut, « Se connecter » en bas) | **vérifié** (capture) | non modifié ; mineur |
| S-4 | Le site ne montre pas la démonstration jouable Learning (il montre celle de Business) | **vérifié** (liens de `site/tarifs.html`) | recommandé : un lien « Essayer une notion en 2 minutes » vers `#/apprendre/demo` |

## 5. Parcours SaaS : conversion, abonnement, rétention

| # | Constat | Preuve | Conséquence | Recommandation |
|---|---|---|---|---|
| C-1 | **Aucun chemin de paiement** : « Learning Plus » (6,99 €/mois) mène à « Commencer gratuitement » ; Business à la démonstration | **vérifié** (`site/tarifs.html`, aucun module de paiement dans `js/` ni `supabase/`) | impasse pour qui veut payer ; conversion non mesurable | décision produit et juridique requise (prestataire de paiement, TVA) : non implémenté, aucune dépense engagée |
| C-2 | Pas d'écran de gestion d'abonnement | idem | — | à concevoir avec C-1 : état de l'offre, quota restant, résiliation en deux clics, sans dark pattern |
| C-3 | Découverte des fonctions avancées : le quota de génération et le compagnon exigent un compte, ce qui est dit au moment utile | code `learn.js` (`compte`), `docs/onboarding.md` | correct | garder : proposer Plus seulement quand le quota bloque, jamais par interruption |

## 6. Parcours Business

### Carte actuelle (après `docs/ux-v51.md` et `docs/business-v2.md`)

```mermaid
flowchart TD
  N[Créer une organisation] --> D1[Secteur + une situation proposée]
  D1 --> D2[Simulation de démonstration : 6 réponses au plus, rien d'enregistré]
  D2 --> D3[Débrief : décisions, citations exactes, oublis, compétences]
  D3 --> D4{Rendre fidèle à vos procédures}
  D4 -->|importer| K[Base de savoir : extraction → connaissances à confirmer → confirmées]
  D4 -->|écrire une règle| K
  D4 -->|plus tard| SP[Nom de l'espace, secteur déjà coché]
  K --> SK[Compétences] --> INV[Inviter l'équipe]
  INV --> CO[Collaborateur : Accueil, Canopée, Explorer, Mon parcours]
  CO --> EV[Preuves datées]
  EV --> CK[Cockpit manager : à renforcer, revalidations, actions]
  CK --> ACT[Actions correctives assignées] --> CO
```

### Problèmes et état

| # | Problème | Source | État |
|---|---|---|---|
| B-1 | Configuration avant toute valeur | audit `ux-v51` n° 1-2 | corrigé avant (découverte d'abord), test `org-onboarding` |
| B-2 | Navigation par module technique (11 entrées) | audit `business-v2` A1 | corrigé avant (5 rubriques), test `org-shell` |
| B-3 | La découverte exige le redéploiement de la fonction `tutor` | `ux-v51` § 6 | non vérifiable ici (pas d'accès au serveur) |
| B-4 | Reporting : radar et matrice calculés dans le navigateur ; « voile » d'interface seulement | `business-v2` A1 | choix documenté, non modifié |
| B-5 | Tests de dépôt de document Business en échec **dans ce conteneur** (jsPDF et pdf.js via CDN bloqués) | **vérifié** : même échec sur le code d'origine | environnement, pas une régression ; à confirmer en CI |

Aucun changement Business dans cette passe : les écrans Business héritent des tokens (boutons, modales, cartes) ; leurs
suites (`org`, `org-onboarding`, `org-shell`, `org-learn`, `org-engines`, `org-docs`, `org-insight`, `org-changes`,
`org-desktop`, `desk2`) sont rejouées pour la non-régression.

## 7. Métriques à suivre

Aucune mesure d'usage n'est collectée aujourd'hui (données d'apprentissage sur l'appareil). Les métriques ci-dessous se
calculent localement ou avec un consentement explicite ; elles ne doivent pas devenir des objectifs de manipulation.

| Métrique | Parcours | Définition | Pourquoi |
|---|---|---|---|
| Temps jusqu'à la première réponse juste | SaaS / activation | premier lancement → première réponse « juste » | première valeur |
| Taux de bilans atteints | Learning | bilans / notions commencées, par étape d'abandon | détecter l'étape qui fait abandonner (L-6) |
| Étape d'abandon | Learning | dernière étape vue avant de quitter | raccourcir là où c'est justifié |
| Révisions dues faites le jour même | Quotidien | faites / dues | mémoire et rétention |
| Retour J+1, J+7 | Quotidien | au moins une session | rétention |
| Fiabilité de la confiance | Learning | déjà calculée (« certain » → juste ≥ 80 %) | calibration |
| Mode calme, mouvement réduit | Motion | part des sessions | vérifier que le mouvement ne gêne pas |
| INP, CLS, images perdues | Performance | Web Vitals sur la leçon et l'accueil | fluidité (CLS du parcours : 0, test L6) |
| Temps jusqu'à la première simulation | Business | création → débrief | activation manager |
| Conversion Plus | SaaS | impossible tant que C-1 n'est pas tranché | — |

## 8. Ce qui a été implémenté et testé dans cette passe

| Changement | Fichiers | Test |
|---|---|---|
| Continuité entre étapes (défilement, focus, barre, entrée) et retour de réponse animé | `js/learn.js`, `styles.css` | `tests/motion-system.js` L1-L8, R1 (téléphone, ordinateur, mouvement réduit, mode calme) |
| Suppression de l'entrée rejouée à chaque réponse | `styles.css` | L8, R1 |
| Cartes : première visite seulement, plus de clignotement | `js/motion.js`, `styles.css` | G1-G3 (G2 et G3 échouent sur le code d'origine) |
| Tokens de mouvement, courbes inventées remplacées, appui des boutons | `styles.css` | T1-T3, B1 |
| Site : arbre dessiné sans écoute continue du défilement | `site/site.js` | `tests/site.js` + vérification du dessin complet (normal et mouvement réduit) |
