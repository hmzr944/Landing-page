# Arbor V2 · Refondation produit et pédagogique

> **Erratum du 10/12/2026 (après une vérification plus stricte), à lire en premier.** Plusieurs affirmations de différenciation de ce rapport étaient fausses ou n'étaient pas vérifiées :
> - **Gemini « study notebooks »** (juin 2026) construit déjà un programme à partir d'un objectif ou d'un cours, avec diagnostic, leçons courtes, quiz et tableau de bord.
> - **ALEKS** distingue déjà « Learned » (réussi en pratique) et « Mastered » (confirmé lors d'un contrôle ultérieur), avec des contrôles de rétention périodiques. Une explication consultée y coûte des points.
> - **Math Academy** commence chaque notion par un exemple résolu, respecte les prérequis et pratique la répétition espacée.
>
> **Aucune fonctionnalité d'Arbor n'est démontrée unique.** Les lignes corrigées sont marquées « (corrigé) ». Le détail et les sources sont dans `docs/arbor-v2-protocole-validation.md`, § 0. La direction « professeur d'un programme » est retenue comme **hypothèse produit**, pas comme stratégie validée.

**Rapport d'audit et de conception, 10 décembre 2026.** Il ne contient aucune modification de code. Rien n'est fusionné, déployé ou supprimé. Les décisions marquées « à valider » attendent l'accord du propriétaire.

**Base auditée :** branche `onboarding-tel` (commit 1785ec3), qui contient `main` (0716a3d) et le travail tuteur de `claude/arbor-design-motion-system-xoegr3`.

**Sources :** pages officielles des concurrents et études publiées, consultées le 10/12/2026. Elles sont listées à la fin. Quand une information n'a pas pu être vérifiée, c'est écrit.

---

## Résumé pour décider (1 page)

1. **Constat.** Arbor a un vrai moteur d'enseignement :
   - un parcours d'une notion déterministe et testé (`js/pedagogie/parcours.js`) ;
   - un orchestrateur de Pousse qui enseigne avant de questionner (`supabase/functions/tutor/pedagogy.ts`) ;
   - des niveaux de preuve honnêtes (`js/evidence.js`, `js/mastery.js`).

   Ce cœur est **noyé** :
   - 8 espaces sur ordinateur ;
   - 5 blocs sur l'accueil ;
   - **au moins 6 façons d'« apprendre »**, qui ne se parlent pas : parcours de notion, leçon d'un module, dialogue à 3 modes, Compagnon, Pratiquer, rédaction de cours ;
   - un jouet-mascotte, des évolutions, des trophées et de l'XP.

   La personne ne sait pas où apprendre, et Arbor ressemble à une « boîte à fonctionnalités ».
2. **Marché.** Ce qui est devenu une commodité, souvent gratuite :
   - le tuteur conversationnel guidé (ChatGPT Study Mode, Gemini Guided Learning) ;
   - les cartes et quiz tirés de ses documents (NotebookLM, Quizlet) ;
   - le résumé audio ;
   - la répétition espacée.

   Arbor ne gagnera **sur aucune de ces fonctions prise seule**.
3. **Science.** Les preuves les plus solides vont dans le sens du choix déjà fait par Arbor :
   - enseigner explicitement ;
   - montrer des exemples résolus aux débutants ;
   - pratiquer avec un retour ciblé ;
   - espacer et faire rappeler.

   Un tuteur IA bien **structuré** peut battre un cours actif (Kestin et al. 2025). Un chat **sans garde-fou** fait moins bien apprendre que pas d'IA du tout (Bastani et al. 2025). Un tuteur socratique que les élèves n'utilisent pas ne produit presque rien (essai Khanmigo, Oreopoulos et Low).
4. **Direction proposée, à valider.** Arbor devient **le professeur d'un programme** :
   - on lui donne un sujet, un cours ou un examen ;
   - il construit le programme, puis enseigne chaque notion dans l'ordre ;
   - il fait pratiquer, revient au bon moment ;
   - il montre honnêtement ce qui est **compris, appliqué et retenu**.

   L'interface se réduit à trois espaces : **Aujourd'hui · Mon programme · Mes progrès**. Pousse reste disponible partout, dans le contexte, sans être un mode à choisir.
5. **Promesse payante (hypothèse).** La formule visée : « Arbor t'enseigne ton programme, et te montre ce que tu sauras vraiment le jour J ».

   Public le plus probable : les personnes qui préparent **une échéance**, examen, concours ou certification. La date d'examen existe déjà dans le code.

   **Rien n'est démontré à ce jour en termes d'apprentissage.** L'évaluation du tuteur (56/56 critères) mesure un comportement, pas un apprentissage.
6. **Avant toute refonte**, tester 4 hypothèses risquées en 4 à 6 semaines :
   - **H1.** On choisit une leçon « qui enseigne » plutôt qu'un chat.
   - **H2.** La rétention à J+7 est meilleure qu'avec une lecture ou ChatGPT Study Mode.
   - **H3.** Les personnes reviennent pour les révisions.
   - **H4.** Le programme généré est juste et bien ordonné.

   Le protocole est au § 12.

---

## 1. Audit de l'Arbor actuel

### 1.1 Ce qu'Arbor est aujourd'hui, en chiffres

| Mesure | Valeur | Source |
|---|---|---|
| Fichiers JavaScript client | 68 (≈ 16 700 lignes), dont `app.js` 3 600 lignes | `wc -l js/*.js` |
| Espaces de navigation (ordinateur) | 8 : Mon espace, Explorer, Mon apprentissage, Studio pédagogique, Pratiquer, Ma connaissance, Compagnon Arbor, Progression | `js/spaces.js:11` |
| Onglets (téléphone) | 5 : Aujourd'hui, Mes cours, Apprendre (+), Progression, Plus | `js/app.js` |
| Blocs de l'accueil | 5 : bandeau web, carte du jour, graphiques, missions, « Apprendre autrement » (5 portes) | `js/app.js:337` |
| Fonctions serveur | `tutor` : 20 tâches environ (tuteur, rédaction, fiche, Business), `billing` | `supabase/functions` |
| Suites de tests | 64 fichiers dans `tests/`, dont 55 suites en CI, toutes vertes sur `onboarding-tel` | session du 10/12 |

### 1.2 Forces réelles (à garder et à mettre en avant)

1. **Parcours d'une notion fondé sur la recherche et testé** (`js/pedagogie/parcours.js`, `js/learn.js`).
   - Il suit la séquence situation → explication → exemple résolu pour le débutant → compréhension → application → transfert → bilan.
   - Règles codées : inversion d'expertise (R7, R8), remédiation par une autre représentation (R3, R4), refus d'inventer une question (R5), maîtrise avant bilan (R9).
   - C'est déjà de l'**enseignement explicite**, pas du socratique.
2. **Orchestrateur de Pousse déterministe** (`supabase/functions/tutor/pedagogy.ts`).
   - Gestes : `teach / explain / demonstrate / guided_practice / assess / correct / consolidate / review`.
   - Une réussite **aidée** est comptée comme telle (`support = indice / guide / reponse_donnee`).
   - Évaluation sur le vrai modèle : 8 scénarios sur 8, 56 critères sur 56 (`tests/eval/tuteur-reel.mjs`).
3. **Contenu sourcé et contrôlé.**
   - Une fiche n'est « vérifiée » qu'après le validateur (`js/pedagogie/fiche-validateur.js`).
   - Sans passage source, pas de fiche (`js/universel.js`).
   - Les sources ouvertes sont citées avec leur licence.
4. **Niveaux de preuve et maîtrise honnête.**
   - 7 niveaux : déclarée → reconnue → restituée → appliquée → démontrée → transférée → durable (`js/evidence.js`).
   - « Maîtrisé » demande une stabilité FSRS ≥ 21 jours (`js/mastery.js`).
   - (corrigé) Ce n'est pas unique : ALEKS et Math Academy ont des mécanismes comparables, sur un catalogue fermé.
5. **Répétition espacée FSRS-5** (`js/srs.js`) et **mesure de rétention J+7 / J+30** prête mais éteinte (`js/pedagogie/mesure.js`, `js/mesure-ui.js`).
6. **Tout peut s'éteindre sans redéployer** (`js/flags.js`). C'est l'outil idéal pour **masquer** sans supprimer.

### 1.3 Faiblesses (par ordre d'impact sur l'apprentissage)

| # | Faiblesse | Preuve dans le code | Effet sur l'apprenant |
|---|---|---|---|
| F1 | **Moteurs d'apprentissage fragmentés** : parcours de notion (`learn.js`), leçon de module Découvre/Retiens/Vérifie (`lesson.js`), dialogue à 3 modes (`dialogue.js` : socratique / enseigne-moi / mise en situation), Compagnon (`universel.js` + `spaces.js:302`), Pratiquer, rédaction de cours (`storm.js`, `course.js`), IA locale (`local-ai.js`) | 7 points d'entrée distincts | La personne ne sait pas *où* on apprend. Les preuves se dispersent : une réponse en dialogue et une réponse dans le parcours ne racontent pas la même chose. |
| F2 | **Pas de programme pour un sujet libre.** Explorer crée un sujet à **une seule notion racine** (`creerSujet`, `app.js:3516`) et ouvre directement son parcours. La décomposition en plan existe (`writeCourse` + `Storm.outline`, `app.js:1105`) mais n'est pas branchée sur Explorer. | `spaces.js:124` → `#/apprendre/sid/nid` | « Je veux apprendre l'économie » donne une fiche Wikipédia, pas un enseignement ordonné avec ses prérequis. C'est exactement ce qu'un professeur fait et que les chats font mal. |
| F3 | **Navigation chargée** : 8 espaces, et 5 blocs sur l'accueil dont 5 « portes » | `spaces.js:11`, `app.js:337` | Ne répond pas en 3 secondes à « qu'est-ce que je fais maintenant ? » |
| F4 | **Récompense de l'usage, pas de l'apprentissage** : XP et niveaux (`trophies.js`), 8 évolutions (`pousse-dex.js`), jouet-mascotte physique (`mascot.js`, 651 lignes), ligue Business (`league.js`) | — | Risque de confondre activité et progrès. Coût de maintenance élevé. |
| F5 | **Pousse socratique encore proposé** comme mode (`dialogue.js:48`) | — | Contredit la nouvelle philosophie. |
| F6 | **Défauts connus du tuteur réel** : réponses jusqu'à 20 s, faible variété des questions de vérification, correctif `joinCase` non déployé | `docs/refonte-pedagogique-2026-12-09.md` | Frustration, abandon. |
| F7 | **Aucune preuve d'apprentissage mesurée chez de vrais utilisateurs** : la mesure J+7 / J+30 est codée mais éteinte | `flags.js`, `mesure.js` | Impossible d'affirmer qu'Arbor fait mieux apprendre. |

---

## 2. Benchmark concurrentiel

*Vérifié sur les sources officielles quand elles existent. « Non vérifié » signifie que je n'ai pas trouvé de source fiable. Cela ne veut pas dire que la fonction est absente.*

### 2.1 Fiches concurrents

**ChatGPT Study Mode (OpenAI, juillet 2025)**
- **Public :** élèves et étudiants, tous les plans, y compris gratuit.
- **Promesse :** guider vers la réponse plutôt que la donner.
- **Fonctions vérifiées :**
  - des instructions système, pas un modèle dédié ;
  - questions socratiques, réponses découpées, adaptation au niveau ;
  - utilise les fichiers envoyés et la mémoire ;
  - activable ou désactivable à tout moment ;
  - absent des projets et des GPT.
- **Méthode :** questionnement guidé, réponses par étapes.
- **Avantage :** gratuit, déjà installé, couvre tous les sujets.
- **Limites :**
  - on sort du mode d'un clic ;
  - pas de programme persistant ;
  - suivi des progrès seulement « prévu » à l'annonce, état actuel non vérifié ;
  - aucune mesure de rétention.
- **À apprendre :** l'activation en un geste, à côté d'un usage existant.
- **À ne pas copier :** le socratique par défaut, le chat sans structure.

**Gemini Guided Learning (Google, août 2025, modèles LearnLM)**
- **Public :** élèves et étudiants.
- **Fonctions vérifiées :**
  - découpe un problème en étapes ;
  - réponses multimodales : images et schémas issus d'une base, vidéos YouTube, quiz interactifs ;
  - peut proposer un plan d'étude avant de dérouler.
- **Méthode :** guidage avec questions ouvertes.
- **Preuve :** préférences d'experts et un essai contrôlé en Sierra Leone (Fab AI, 8 semaines), **rapportés par Google lui-même**.
- **À apprendre :** le visuel au bon moment (Mayer), le plan d'étude.
- **À ne pas copier :** une preuve auto-déclarée présentée comme résultat.

**Khanmigo (Khan Academy)**
- **Public :** gratuit pour les enseignants ; 4 $/mois pour les apprenants et familles ; districts sur devis.
- **Fonctions :**
  - tuteur sur le catalogue Khan ;
  - outils enseignant (préparation de cours) ;
  - données pour les districts.
- **Méthode :** socratique, adossé à la pratique Khan.
- **Preuve indépendante :** essai randomisé sur 2 ans dans 18 collèges du Tennessee (Oreopoulos et Low, NBER) :
  - **+0,06 à 0,08 écart-type** ;
  - comparable à la pratique Khan *sans* IA ;
  - engagement faible : messages au tuteur dans 17 % des sessions avec erreur.
- **À apprendre :** un tuteur ne vaut que s'il est *dans* le parcours de pratique, et l'engagement est le goulot.
- **À ne pas copier :** attendre que l'élève sollicite un tuteur qui pose des questions.

**NotebookLM (Google)**
- **Public :** étudiants et professionnels, sur leurs propres sources.
- **Fonctions vérifiées :**
  - cartes et quiz générés depuis les sources ;
  - bouton « expliquer » avec citations ;
  - guide d'étude à partir des erreurs ;
  - « Learning Guide », un mode tuteur qui pose des questions ouvertes ;
  - résumés audio en plusieurs formats.
- **Quotas éducation 2026 :** 10 quiz par jour en gratuit, 20 en Pro, 100 en Education Plus (une seule source, à reconfirmer).
- **Avantage :** ancrage sur les sources, gratuité, qualité.
- **Limites :**
  - pas de programme ordonné ;
  - pas d'ordonnancement espacé vérifié ;
  - pas de maîtrise mesurée dans le temps (non vérifié comme absent).
- **À apprendre :** citer la source à chaque explication.
- **À ne pas copier :** multiplier les formats (audio, vidéo, carte mentale) sans parcours.

**StudyFetch (Spark.E)**
- **Public :** étudiants.
- **Fonctions :**
  - tuteur vocal et texte ancré sur les supports de cours ;
  - jeux d'étude ;
  - assistant de cours en direct (selon les tiers).
- **Prix (App Store US) :** 19,99 $/mois, 96 $/an, appels vocaux vendus à part. Aucune page de prix lisible trouvée.
- **Limites :**
  - gratuit très restreint ;
  - aucune preuve publique d'efficacité trouvée.
- **À apprendre :** la voix pour expliquer.
- **À ne pas copier :** la tarification opaque, les add-ons.

**Quizlet**
- **Fonctions :**
  - mode Learn avec répétition adaptative ;
  - Q-Chat avec modes « Teach me / Quiz me / Apply my knowledge » ;
  - Magic Notes (cartes à partir de notes) ;
  - nouveaux outils IA annoncés en février 2026.
- **Prix :** Plus ≈ 7,99 $/mois selon des tiers, à confirmer.
- **Avantage :** une base immense de jeux de cartes, et l'habitude.
- **Limites :** centré sur le rappel de faits, faible sur la compréhension et le transfert.
- **À apprendre :** le mode « Apply my knowledge ».
- **À ne pas copier :** la carte comme unité d'apprentissage.

**Google Learn Your Way (recherche, septembre 2025)**
- Manuel scolaire réécrit par l'IA, personnalisé, avec plusieurs représentations.
- Étude sur 60 lycéens, 40 minutes :
  - **78 % contre 67 %** en rétention à 3–5 jours ;
  - contre une lecture PDF.
- Résultat préliminaire et auto-publié.
- **Intérêt pour Arbor :** c'est le concurrent le plus proche d'une philosophie « enseigner d'abord ». Il compare à une **lecture**, ce qui est la bonne référence à battre.

**Brainscape**
- Répétition espacée par confiance déclarée, création de cartes par IA.
- Pro ≈ 8 à 20 $/mois selon les sources, contradictoires.
- **Référence :** prix d'un outil de mémorisation pur.

### 2.2 Matrice comparative

Légende : ● présent et vérifié · ◐ partiel ou annoncé · ○ non trouvé, ce qui ne prouve pas l'absence · — hors sujet

| Capacité | ChatGPT Study | Gemini Guided | Khanmigo | NotebookLM | StudyFetch | Quizlet | Learn Your Way | **Arbor (code actuel)** |
|---|---|---|---|---|---|---|---|---|
| Explique et enseigne directement | ◐ (guidage, souvent questions) | ● | ◐ (socratique) | ● (explain) | ● | ◐ | ● | ● (parcours, Pousse « teach ») |
| Exemple résolu pour débutant, codé | ○ | ◐ | ◐ | ○ | ○ | ○ | ◐ | ● (R7) |
| Programme ordonné d'un sujet libre, avec prérequis (corrigé : Gemini study notebooks ●, juin 2026) | ◐ (dans le chat) | ● (study notebooks : objectifs, diagnostic, leçons, tableau de bord) | ● (catalogue Khan) | ○ | ○ | ○ | — | ◐ (existe dans « rédiger le cours », pas depuis Explorer) |
| Ancré sur les sources de l'apprenant, cité | ◐ | ○ | — | ● | ● | ◐ | ● (manuel) | ● |
| Quiz et cartes générés | ● (quiz 08/2026, cartes 09/2026) | ● | ● | ● | ● | ● | ● | ● |
| Répétition espacée planifiée | ○ | ○ | ◐ | ○ | ◐ | ● | ○ | ● (FSRS-5) |
| Distingue réussite aidée et autonome (corrigé : ALEKS ◐, une explication consultée coûte des points) | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ● |
| Maîtrise exigeant une rétention différée (corrigé : ALEKS ●, Math Academy ●, Khan ◐) | ○ | ○ | ◐ (maîtrise Khan) | ○ | ○ | ◐ | ○ | ● |
| Mesure de rétention différée intégrée | ○ | ○ | ○ | ○ | ○ | ○ | (étude) | ◐ (codée, éteinte) |
| Voix | ● | ● | ◐ | ● (audio) | ● | ○ | ● | ○ |
| Prix pour l'apprenant | Gratuit | Gratuit | 4 $/mois | Gratuit (quotas) | ≈ 20 $/mois | ≈ 8 $/mois | Gratuit (recherche) | 6,99 €/mois prévu (Stripe en test) |
| Preuve d'efficacité **indépendante** | ○ | ○ | ● (petit effet) | ○ | ○ | ○ | ○ | ○ |

---

## 3. Commodités du marché

Ce qui suit ne justifie **plus** un abonnement, parce que c'est gratuit ou intégré ailleurs :

- un chat tuteur « qui guide », sur n'importe quel sujet ;
- des cartes, quiz et résumés générés à partir d'un PDF ;
- un résumé audio ou vidéo d'un document ;
- l'explication d'une erreur avec citation ;
- la répétition espacée seule (Anki gratuit, Quizlet, Brainscape) ;
- une mascotte, des séries de jours, de l'XP.

**Conséquence :** dans Arbor, ces briques restent **utiles mais invisibles comme argument**. Les mettre en avant, comme les 5 « portes » de l'accueil, positionne Arbor face à des concurrents gratuits.

---

## 4. Différenciations possibles

Chaque proposition est passée au crible : **le problème résolu, le caractère durable et la possibilité de le démontrer.**

| Différenciation | Statut | Pourquoi | Durabilité |
|---|---|---|---|
| **D1. Un programme enseigné dans l'ordre** : sujet, cours ou examen → carte des notions et prérequis → chaque notion enseignée (explication, exemple résolu, pratique, transfert) | **Potentielle, non unique (corrigé).** Briques présentes (`Storm.outline`, `parcours.js`), non reliées | Gemini study notebooks le fait déjà (juin 2026). Math Academy et ALEKS le font sur leur catalogue. | Moyenne : copiable, mais demande un moteur de parcours et un contrôle qualité qu'un chat généraliste n'a pas intérêt à faire |
| **D2. Une progression honnête : compris, appliqué seul, transféré, retenu**, avec preuve visible | **Potentielle, non unique (corrigé).** Moteur présent (`evidence.js`, `mastery.js`), affichage à simplifier | ALEKS (Learned / Mastered avec contrôles de rétention) et Math Academy le font sur leur catalogue. Gemini ne l'indique pas. | Faible seule ; forte seulement si elle s'appuie sur des résultats mesurés |
| **D3. Le rendez-vous de consolidation** : Arbor revient au bon moment et sur la bonne notion avant l'échéance | **Potentielle.** FSRS et date d'examen présents | Les outils d'IA attendent qu'on les sollicite. C'est le goulot vu chez Khanmigo. | Moyenne |
| **D4. Contenu vérifié et sourcé** | **Démontrée techniquement** (validateur, tests), **pas pour l'usager** | NotebookLM le fait aussi sur les sources | Faible seule, mais renforce D1 |
| D5. « Personnalisation » / « IA adaptative » | Commodité | Tout le monde le promet | Nulle comme argument |
| D6. Gamification (mascotte, évolutions) | Commodité | — | Nulle |
| **D7. Business : preuve de maîtrise des règles internes** | Potentielle | La preuve vaut de l'argent pour une organisation (conformité, intégration) | Forte, mais c'est un autre produit |

**Démontrée aujourd'hui :**
- La conformité du comportement du tuteur à sa méthode : 56 critères sur 56 sur le vrai modèle.
- La robustesse du code : 55 suites vertes.

**Aucune différenciation n'est démontrée sur l'apprentissage, et aucune fonctionnalité n'est démontrée unique (corrigé).**

---

## 5. Nouvelle philosophie pédagogique

> **Arbor enseigne d'abord. Les questions servent à vérifier et à exercer, jamais à faire deviner ce qu'on n'a pas encore appris.**

### 5.1 Ce que dit la recherche, et ce qu'elle ne dit pas

| Décision | Mécanisme | Preuve | Limites | Statut pour Arbor |
|---|---|---|---|---|
| **Enseigner explicitement** avant de questionner un débutant | Mémoire de travail limitée. Chercher sans schéma consomme la ressource qui devrait construire le schéma (théorie de la charge cognitive, Sweller). | Effet de l'exemple résolu en mathématiques, **g = 0,48** (méta-analyse Barbieri et al. 2023). Principes de Rosenshine 2012. *How People Learn II* (2018) : on construit sur les connaissances antérieures. | Inversion d'expertise : l'exemple résolu **gêne** qui sait déjà (Kalyuga 2007). La résolution de problème avant instruction (« productive failure », Kapur) peut aider la compréhension conceptuelle dans certaines conditions. | Validé (à adapter au niveau) |
| **Ne pas imposer l'auto-explication** systématique | Une sollicitation de plus peut surcharger | Barbieri et al. 2023 : les consignes d'auto-explication **réduisent** l'effet des exemples résolus en mathématiques | Effet variable selon les domaines et la qualité des consignes | À tester : la proposer, pas l'imposer |
| **Exemples concrets, comparaison d'exemples** (y compris des non-exemples) | L'abstraction naît de la comparaison | Weinstein, Madan et Sumeracki 2018 : exemples concrets, élaboration, double codage, pratique espacée, entrelacement, rappel | Des exemples mal choisis induisent de fausses généralisations | Validé |
| **Pratique guidée puis autonome, avec retour ciblé** | Corriger tôt une erreur évite de la consolider | Rosenshine 2012. Méta-analyse du feedback : d ≈ 0,48, avec une forte variabilité (Wisniewski, Zierer et Hattie 2020) | Un retour vague ou centré sur la personne n'aide pas | Validé |
| **Rappel actif et espacement** | Récupérer en mémoire renforce la trace. Espacer après un début d'oubli est plus efficace. | Carpenter, Pan et Butler 2022 (*Nature Reviews Psychology*) ; Dunlosky et al. 2013 | Pas d'intervalle universel. Le rappel ne remplace pas la compréhension initiale. | Validé |
| **Entrelacement** pour discriminer des notions voisines | Apprendre à choisir la méthode | Rohrer et al. (mathématiques) | Utile après l'acquisition, pas pendant | Validé pour la consolidation |
| **Principes multimédia** : cohérence, signalement, segmentation, pré-apprentissage | Deux canaux, capacité limitée | Mayer, *Multimedia Learning* | Effets dépendants du contenu et du public | Validé (le schéma au bon moment, pas la décoration) |
| **Tuteur IA structuré** | Rythme individuel, réponses immédiates, étapes guidées | Kestin et al. 2025 (*Scientific Reports*) : essai randomisé croisé, 194 étudiants de Harvard en physique. Effet **0,63 écart-type** (0,73 à 1,3 en régression quantile). Médiane de 49 min contre 60 min. | **Post-test immédiat seulement, pas de rétention différée.** Solutions écrites par des experts pour chaque question, vidéos, plateforme qui impose l'ordre des étapes. Un seul cours. | Validé pour un tuteur **structuré et préparé**. Non transférable à un chat libre. |
| **Garde-fous** contre la réponse donnée | La béquille supprime l'effort de récupération | Bastani et al. 2025 (*PNAS*), environ 1 000 lycéens : chat libre **+48 %** en séance mais **−17 %** à l'examen sans IA. Tuteur avec garde-fous : **+127 %** en séance et **0** à l'examen. | Un seul pays, une seule matière, IA nouvelle à l'époque | Validé : la réponse donnée ne compte pas comme preuve (déjà fait) |
| **Les systèmes tutoriels intelligents aident, modestement** | Pratique adaptative et feedback | Létourneau et al. 2025 (*npj Science of Learning*), 28 études : effets positifs mais **atténués face à des systèmes non intelligents**. Méta-analyse aux États-Unis : g ≈ 0,27 (prépublication). | Études courtes, quasi-expérimentales | Validé : ne pas sur-promettre |
| **Le socratique comme mode central** | — | Khanmigo : faible usage, effet comparable à la pratique sans IA (Oreopoulos et Low) | — | **Rejeté comme défaut.** Gardé comme geste ponctuel pour qui sait déjà. |

### 5.2 Les 6 principes d'Arbor V2

1. **Enseigner, puis vérifier.** Une notion nouvelle est d'abord expliquée et montrée. On ne demande jamais de définir un terme qu'on n'a pas encore enseigné.
2. **Adapter le geste au type de connaissance et au niveau** (§ 6.2), pas suivre un script unique.
3. **Faire pratiquer tôt, en passant de guidé à seul.** Une réussite aidée n'est pas une réussite autonome.
4. **Corriger précisément**, puis, si l'erreur revient, **réexpliquer autrement**.
5. **Faire transférer** : appliquer la notion à une situation nouvelle, de surface différente.
6. **Revenir plus tard** : la rétention se prouve après un délai, pas le jour même.

---

## 6. La méthode d'enseignement de Pousse

### 6.1 La boucle de base d'une notion

Elle existe déjà presque telle quelle dans `parcours.js` et `pedagogy.ts`.

```
1. SITUER      : pourquoi cette notion, où elle se place dans le programme, ce qu'elle permet
2. ENSEIGNER   : explication courte et structurée (une idée par écran), avec un exemple concret et un schéma si utile
3. MONTRER     : exemple résolu étape par étape (débutant) / comparaison de deux cas proches (pour discriminer)
4. VÉRIFIER    : 1 à 2 questions de compréhension (pas de définition à réciter)
5. PRATIQUER   : guidé (indice disponible, compté comme aidé), puis seul
6. CORRIGER    : retour ciblé sur l'erreur ; 2e erreur → autre explication / autre représentation
7. TRANSFÉRER  : un cas nouveau, d'une autre surface
8. BILAN       : ce que tu sais faire maintenant ; ce qui reste fragile ; quand Arbor reviendra
9. CONSOLIDER  : plus tard (FSRS), rappel + variante ; entrelacement avec les notions voisines
```

### 6.2 Adapter le geste au type de connaissance

| Type de connaissance | Exemple | Geste principal | Pratique | Transfert |
|---|---|---|---|---|
| **Notion / concept** | inflation, photosynthèse | Explication + exemples **et non-exemples**, puis comparaison avec une notion voisine | Classer des cas : est-ce X ? pourquoi ? | Reconnaître X dans un contexte inattendu |
| **Phénomène / mécanisme** | la tension superficielle, un réflexe | Chaîne causale pas à pas, avec un schéma (Mayer : segmentation, signalement) | Prédire : « que se passe-t-il si… » | Expliquer un autre phénomène par le même mécanisme |
| **Relation entre savoirs** | offre et demande, prix et quantité | Carte des relations, comparaison de deux situations | Compléter une relation, repérer la variable qui change | Appliquer la relation à un nouveau marché |
| **Méthode / procédure** | résoudre une équation, une dissertation | **Exemple résolu**, puis exemple à compléter (estompage), puis exercice | Exercices variés, guidés puis seuls | Problème de surface différente, choisir la méthode (entrelacement) |
| **Compétence d'application** | rédiger une clause, diagnostiquer une panne | Démonstration commentée, critères de réussite explicites | Cas pratiques avec retour sur critères | Cas réel ou proche du terrain |
| **Faits / vocabulaire** | dates, termes | Présentation organisée (regroupements, lien au sens) | Rappel actif court | Utiliser le terme en contexte |

### 6.3 Quand Pousse fait quoi (règles de décision)

| Situation détectée | Geste | Déjà dans le code ? |
|---|---|---|
| Notion nouvelle, niveau « je découvre » | **Expliquer directement**, puis exemple résolu | Oui : R1, R7, `teach` |
| Niveau « j'ai des bases » | **Mesure de placement** (1 question d'application) ; réussie → pratique directe | Oui : R8 |
| Prérequis manquant (échec à la mesure ou erreur liée au prérequis) | **Décomposer** : mini-explication du prérequis, puis retour | **Non** → à ajouter (§ 11, lot 3) |
| Notion abstraite | **Illustrer** : cas concret, analogie, schéma | Partiel (représentations de la fiche) |
| Deux notions confondues | **Comparer** deux situations côte à côte | Partiel (confusions connues, R3) |
| Erreur avec confusion connue | **Corriger** la confusion précise | Oui : R3 |
| 2e erreur | **Réexpliquer autrement** (autre représentation) | Oui : R4 |
| Demande « donne-moi la réponse » | Montrer la résolution, **compter la réussite comme aidée**, puis donner un exercice jumeau | Oui : `give_answer` → `reponse_donnee` |
| Réussite autonome | **Transférer** vers une situation nouvelle | Oui : étape transfert, `variety.ts` |
| Notion réussie il y a quelques jours | **Consolider** : rappel et variante, entrelacé | Oui : FSRS ; entrelacement partiel |

**À retirer comme défaut :**
- le mode « Dialogue (socratique) » de `dialogue.js` ;
- toute ouverture par « Comment définirais-tu… ? ».

---

## 7. Audit complet des fonctionnalités

**Décisions :** GARDER · FUSIONNER · SIMPLIFIER · MASQUER (via `flags.js`, sans rien supprimer) · PLUS TARD · RETIRER.

**Aucune suppression n'est proposée sans validation.** « RETIRER » n'est utilisé nulle part : le plus fort est MASQUER.

Abréviations des colonnes :
- **Val. app. :** valeur pour l'apprenant.
- **Val. péda. :** valeur pédagogique.
- **Redond. :** redondance.
- **Complex. UX :** complexité pour l'utilisateur.
- **Avant. conc. :** avantage concurrentiel.
- **Coût tech. :** coût technique.

### 7.1 Apprentissage

| Fonction | Description réelle | Fichiers | Val. app. | Val. péda. | Redond. | Complex. UX | Avant. conc. | Coût tech. | **Décision** |
|---|---|---|---|---|---|---|---|---|---|
| Parcours d'une notion | Situation → explication → exemple résolu → compréhension → application → transfert → bilan, sur une fiche vérifiée | `learn.js`, `pedagogie/parcours.js`, `correction.js`, `fiche-validateur.js` | Haute | **Haute** | Avec `lesson.js` | Moyenne | **Oui** | Moyen | **GARDER : moteur unique de la leçon** |
| Leçon d'un module (Découvre / Retiens / Vérifie) | Une idée par écran, extraite automatiquement du cours | `lesson.js` | Moyenne | Moyenne | **Forte** avec le parcours | Moyenne | Non | Faible | **FUSIONNER** dans le parcours (ses écrans « une idée » deviennent l'étape ENSEIGNER) |
| Dialogue avec Pousse, 3 modes | Socratique / Enseigne-moi / Mise en situation, sur une notion | `dialogue.js`, `tutor/pedagogy.ts` | Moyenne | Haute (orchestrateur) | Forte avec parcours et Compagnon | **Haute** (choisir un mode) | Partiel | Élevé (latence, coût IA) | **FUSIONNER** : Pousse devient l'aide *dans* la leçon (« explique autrement », « montre un exemple », « je ne comprends pas »), sans choix de mode. Socratique MASQUÉ. |
| Compagnon (questions sur mes cours) | Réponse sourcée ou « information absente » | `universel.js`, `spaces.js` | Moyenne | Faible à moyenne | Avec le dialogue | Faible | Non (NotebookLM) | Moyen | **FUSIONNER** avec « Demander à Pousse », contextuel |
| Pratiquer + révisions FSRS | Révisions dues, exercices | `srs.js`, `app.js`, `spaces.js` | Haute | **Haute** | — | Moyenne (espace séparé) | Oui, avec D2 | Faible | **GARDER**, mais déplacé dans **Aujourd'hui** (« 3 rappels du jour ») ; l'espace Pratiquer est MASQUÉ |
| Explorer « Que veux-tu apprendre ? » | Crée un sujet à une seule notion, puis ouvre le parcours | `spaces.js:124`, `app.js:3516` | Haute | Faible aujourd'hui | — | Faible | **Oui si programme** | Moyen | **GARDER + TRANSFORMER** : produit un programme (§ 11, lot 3) |
| Rédaction de cours (plan + notions) | Plan Wikibooks / Wikiversité / Wikipédia, puis rédaction notion par notion | `storm.js`, `course.js`, `app.js:1105` | Haute | Moyenne | Avec Explorer | Cachée | Oui (D1) | Moyen | **GARDER (invisible)** comme moteur de programme |
| Fiches sourcées + validateur | Fiche générée par le serveur, contrôlée par le client | `universel.js`, `pedagogie/*`, `tutor/generate.ts` | Haute (confiance) | Haute | — | Invisible | Oui (D4) | Moyen | **GARDER** |
| IA locale (WebLLM Qwen) | Modèle dans le navigateur | `local-ai.js` | Faible | Faible | Avec le serveur | Haute (téléchargement lourd) | Non | Élevé | **MASQUER**, réglage avancé sur ordinateur |
| Import PDF local | Titres et structure extraits localement, sans OCR | `pdf-import.js`, `doc-classify.js` | Haute | Moyenne | — | Moyenne | Commodité | Élevé | **GARDER** comme porte « mon cours » ; **PLUS TARD** pour l'OCR |
| Mesure de rétention J+7 / J+30 | Sondes différées, résultats locaux | `pedagogie/mesure.js`, `mesure-ui.js` | Moyenne | **Haute** | — | Faible | **Oui** (preuve) | Faible | **GARDER**, intégrée aux rappels du jour. Activation **soumise à ton accord** (données locales, pas de suivi). |
| « Que faire maintenant » | Recommandation expliquée | `adaptive.js`, `mastery.js` | **Haute** | Haute | Avec les missions | Faible | Oui | Faible | **GARDER** : devient *le* bouton « Continuer » |

### 7.2 Progression et motivation

| Fonction | Fichiers | Décision | Raison |
|---|---|---|---|
| Niveaux de preuve et états de maîtrise | `evidence.js`, `mastery.js`, `pedagogie/moteur.js` (BKT) | **GARDER** | Cœur de D2 |
| Progression, graphiques | `charts.js`, `app.js` | **SIMPLIFIER** : 4 états honnêtes (§ 9) | Lisibilité |
| Ma connaissance : arbre, carte d'exploration, cernes | `explore.js`, `insight.js`, `cernes.js`, `tree3d-app.js` | **FUSIONNER** dans « Mon programme » (la carte *est* le programme) ; arbre 3D **MASQUÉ** derrière un bouton (déjà à la demande) | Une seule carte |
| XP, niveaux, trophées | `trophies.js` | **SIMPLIFIER** : remplacer l'XP par des jalons de preuve (« 1ʳᵉ notion transférée », « 1ʳᵉ notion retenue à J+7 ») | L'XP récompense l'activité, pas l'apprentissage |
| Mascotte-jouet (physique, caresses) | `mascot.js` | **SIMPLIFIER** : Pousse garde un visage et des émotions (encouragement, réflexion) ; le jouet est **MASQUÉ** | 651 lignes au service du jeu, pas de l'enseignement |
| Évolutions de Pousse (8 formes) | `pousse-dex.js` | **MASQUER / PLUS TARD** | Distraction |
| Confettis à la maîtrise | `fx.js` | **GARDER** | Réservés au moment rare et mérité |
| Ligue Business | `league.js` | **PLUS TARD** | Classer des apprenants peut nuire. À évaluer avec des clients. |

### 7.3 Accueil, navigation, entrée

| Fonction | Fichiers | Décision |
|---|---|---|
| Intro téléphone 3 pages (feuilles 3D) | `intro.js`, `scene3d.js` | **GARDER** (validée par toi) |
| Accueil et compte | `welcome.js` | **GARDER** |
| Onboarding « n'importe quel point de départ » (5 portes : parler, scanner, discuter, tester, importer) | `onboarding.js`, `app.js` (`doorsPanel`) | **SIMPLIFIER** : une seule question (« Qu'est-ce que tu veux apprendre, et pour quand ? ») + 2 choix (un sujet / mon cours) ; portes **MASQUÉES** |
| Missions (≤ 3) | `app.js` (`missionsPanel`) | **FUSIONNER** dans Aujourd'hui |
| Bandeau web | `app.js` (`webBand`) | **SIMPLIFIER** |
| Studio pédagogique | `spaces.js` | **MASQUER** pour l'apprenant (outil d'auteur, garder pour Business et enseignants) |
| Mode Focus, Mon plan, date d'examen | `app.js` | Date d'examen **GARDER** (centrale, § 10) ; Mon plan **FUSIONNER** dans Aujourd'hui ; Focus **GARDER** |
| Partage par lien | `partage.js` | **GARDER** (dans le menu, pas en avant) |
| Graine et arbre 3D du site | `seed3d.js`, `tree3d.js` | **GARDER** sur le site, hors application |

### 7.4 Plateforme et Business (hors périmètre de la refonte apprenant)

| Fonction | Décision |
|---|---|
| Synchronisation (`sync.js`, `sync-core.js`) | **GARDER** |
| Abonnement Stripe en test (`billing.js`, `functions/billing`) | **GARDER** ; aucun changement LIVE |
| Retours pilote (`feedback.js`) | **GARDER** pour les tests du § 12 |
| PWA, bureau Tauri | **GARDER** |
| Suite Business (`org-*.js`, `desk2.js`) | **PLUS TARD** : audit dédié. Elle profitera du moteur unifié (même leçon, mêmes preuves). « Découverte » (`org-discover.js`) est à revoir pour qu'aucune donnée simulée ne passe pour réelle. |

**Bilan :** environ 12 fonctions visibles passent derrière un drapeau ou dans le parcours. Aucune donnée ni aucun code n'est supprimé.

---

## 8. Architecture UX simplifiée

### 8.1 Trois espaces, une aide

| Espace | Répond à | Contenu |
|---|---|---|
| **Aujourd'hui** | *Que dois-je faire maintenant ?* | 1 bouton « Continuer » (prochaine notion, avec sa raison) · « 3 rappels du jour » (révisions et sondes de rétention) · compte à rebours de l'échéance si elle existe |
| **Mon programme** | *Qu'est-ce que j'apprends, et pourquoi ?* | La carte des notions ordonnées (prérequis → notion), chacune avec son état · « Ajouter » (un sujet / mon cours) |
| **Mes progrès** | *Qu'ai-je compris ? Quelle suite ?* | Les 4 états (§ 9) avec leurs preuves · ce qui est fragile · le prochain rendez-vous |
| **Pousse** (partout, contextuel) | *Je bloque* | Dans une leçon : « Explique autrement », « Montre un exemple », « Je ne comprends pas ». Ailleurs : une question sur mes cours, avec sa source. |

- **Téléphone :** 3 onglets et un réglage (avatar). Le « + » central disparaît : « Ajouter » vit dans Mon programme.
- **Ordinateur :** les mêmes 3 entrées dans la barre latérale, plus Réglages. Business garde sa propre navigation.

### 8.2 L'écran de leçon répond aux 5 questions

```
┌───────────────────────────────────────────────┐
│ Économie › Le marché › ● L'élasticité-prix   │ ← qu'est-ce que j'apprends (place dans le programme)
│ Pour : comprendre pourquoi une taxe ne baisse │ ← pourquoi (objectif / à quoi ça sert ensuite)
│ pas toujours la consommation                  │
├───────────────────────────────────────────────┤
│  [Étape 2/6 · Exemple résolu]                 │ ← où j'en suis
│  …contenu…                                    │
│                                               │
│  (Explique autrement) (Montre un exemple)     │ ← Pousse, dans le contexte
├───────────────────────────────────────────────┤
│        [ Continuer → ]                        │ ← quoi faire maintenant (un seul bouton)
└───────────────────────────────────────────────┘
Bilan : « Tu sais calculer une élasticité seul. Fragile : l'interpréter. Je te le redemande jeudi. » ← compris / suite
```

### 8.3 Mise en œuvre sans casse

- Tout passe par `flags.js`, avec un drapeau `v2nav` éteint par défaut.
- Les anciennes routes (`#/pratiquer`, `#/compagnon`, `#/connaissance`…) redirigent vers le bon espace, donc aucun lien ne casse.
- Aucune donnée n'est migrée : les états se lisent depuis `state` tel quel.

---

## 9. Nouvelle logique de progression

### 9.1 Ce qui est mesuré (interne, déjà presque en place)

| Étape | Preuve exigée | Niveau `evidence.js` |
|---|---|---|
| Découverte | Explication et exemple vus | (aucune preuve, juste « vu ») |
| Compréhension initiale | Questions de compréhension réussies **sans aide** | reconnue / restituée |
| Pratique guidée | Exercice réussi **avec** indice ou guidage | appliquée (aidée), qui ne suffit pas pour avancer |
| Application autonome | 2 exercices réussis seul, dans 2 contextes différents | appliquée → démontrée |
| Transfert | Cas nouveau, de surface différente, réussi seul | transférée |
| Rétention | Réussite seul **après au moins 7 jours** ; « retenu » quand la stabilité FSRS est ≥ 21 j | durable |

**Règles :**
- **Une bonne réponse ne fait jamais passer au-delà de « en cours ».**
- Une réussite aidée n'est pas une réussite autonome.
- Une notion « retenue » peut redevenir « à revoir » : l'oubli est montré, pas caché.

### 9.2 Ce qui est affiché (simple et honnête)

| Badge affiché | Correspond à | Phrase montrée |
|---|---|---|
| ○ **À découvrir** | rien | « Pas encore commencé » |
| ◐ **En cours** | compréhension et/ou pratique guidée | « Tu as compris l'idée ; il te reste à l'appliquer seul » |
| ● **Sait appliquer** | application autonome (+ transfert) | « Tu l'appliques seul, même dans un cas nouveau » |
| ★ **Retenu** | rétention prouvée à au moins 7 jours | « Encore juste après 9 jours » |

- **Le pourcentage du programme** est calculé sur les notions « Retenu », complété en clair par « Sait appliquer ». Ce n'est jamais un pourcentage d'activité.
- **Le « pourquoi » de chaque badge** est la liste des preuves, avec leur date. Elle s'ouvre d'un tap.

**Fichiers :** `mastery.js` (correspondance), `app.js` / `charts.js` (affichage), `evidence.js` (inchangé).

---

## 10. Proposition de positionnement (à valider)

**Phrase :** *« Arbor t'enseigne ton programme, notion par notion, et te montre ce que tu sauras vraiment le jour J. »*

> (corrigé) **Il manquait le concurrent le plus proche : Gemini study notebooks.** Il construit déjà un programme à partir d'un objectif ou d'un cours. Face à lui, Arbor ne peut pas s'appuyer sur le « programme » seul. Il ne pourra s'appuyer que sur un **résultat mesuré** : rétention à J+7 et transfert. C'est ce que teste `docs/arbor-v2-protocole-validation.md`.

| Question | Réponse proposée | Statut |
|---|---|---|
| Pourquoi Arbor plutôt que ChatGPT Study Mode ? | ChatGPT répond à ta question du moment. Arbor **tient ton programme** : il ordonne, enseigne, revient, et distingue ce que tu as compris de ce que tu as retenu. | Hypothèse (H1, H2) |
| Plutôt que NotebookLM ? | NotebookLM fait des quiz sur tes sources. Arbor **enseigne** ces sources dans l'ordre, fait appliquer et transférer, et planifie les rappels. | Hypothèse |
| Plutôt que StudyFetch ? | Même public, prix 3 fois plus bas, progression honnête plutôt que volume de contenu | Hypothèse |
| Problème résolu mieux | « J'ai beaucoup d'outils, mais je ne sais pas si je saurai le jour de l'examen, ni quoi faire ce soir » | À confirmer en entretiens |
| Avantage durable | Moteur de parcours et de preuves, déterministe et testé + données de rétention propres à Arbor, si on les mesure | Potentiel |
| Valeur démontrable | Rétention à J+7 et transfert, comparés à la lecture et à un chat (§ 12) | À démontrer |
| Promesse qui justifie un abonnement | Le programme enseigné jusqu'à l'échéance, et les rendez-vous de consolidation | Hypothèse (H5) |
| Public le plus susceptible de payer | **1.** Étudiants et adultes avec une **échéance** (examens de licence, concours, certifications professionnelles) : besoin aigu et daté, habitude de payer (Quizlet, StudyFetch). **2.** Organisations (Business) : la preuve de maîtrise a une valeur de conformité. | Hypothèse ; segment 1 recommandé pour la V2 apprenant |

**À ne plus dire :**
- « IA adaptative » ;
- « personnalisé » ;
- « apprends n'importe quoi » ;
- « Arbor fait mieux apprendre », tant que la mesure n'est pas faite.

---

## 11. Feuille de route priorisée

Ordre fixé par le critère final : *comprendre, apprendre, appliquer, retenir, en simplifiant.*

Échelle de complexité :
- **S** : moins de 3 jours ;
- **M** : 1 à 2 semaines ;
- **L** : plus de 2 semaines.

### Lot 0 · Valider avant de refondre (4 à 6 semaines, **prioritaire**)

- **Contenu :**
  - un prototype « leçon unifiée » sur 3 programmes (une matière scientifique, une matière littéraire ou de sciences sociales, une certification professionnelle) ;
  - il réutilise `parcours.js` et les fiches existantes, derrière un drapeau ;
  - tests H1 à H5 (§ 12).
- **Fichiers :** `js/flags.js`, `js/learn.js` (mode prototype), `docs/` (protocole).
- **Complexité :** M.
- **Risques :** petit échantillon ; biais de sélection des testeurs.
- **Critères d'acceptation :**
  - protocole écrit et validé par toi ;
  - au moins 12 tests d'utilisabilité ;
  - au moins 30 participants à la comparaison J+7 ;
  - résultats publiés, y compris négatifs.
- **Justification :** aucune preuve d'apprentissage aujourd'hui (F7). Kestin 2025 n'a mesuré que l'immédiat.

### Lot 1 · Navigation en 3 espaces (derrière le drapeau `v2nav`)

- **Fichiers :** `js/spaces.js` (NAV), `js/app.js` (accueil : `todayPanel`, `missionsPanel`, `doorsPanel`, routes), `js/v3-app.js` (indicateur de navigation), `styles.css`, `sw.js` (version), tests `web-site-shell`, `student-path`, `welcome`.
- **Changements :**
  - 3 espaces + Pousse contextuel ;
  - redirection des anciennes routes ;
  - masquage via les drapeaux.
- **Complexité :** M.
- **Risques :** les utilisateurs actuels perdent leurs repères. Parade : le drapeau, et un message « ce qui a changé ».
- **Critères d'acceptation :**
  - test d'utilisabilité où 5 personnes sur 5 trouvent « quoi faire maintenant » en moins de 5 s ;
  - aucune route morte ;
  - les 55 suites restent vertes, et on ajoute un test sur les 3 espaces.
- **Justification :** F3 ; Mayer (cohérence : retirer le superflu).

### Lot 2 · Un seul moteur de leçon

- **Fichiers :** `js/learn.js`, `js/lesson.js` (ses écrans deviennent l'étape ENSEIGNER), `js/dialogue.js` (aide contextuelle sans choix de mode), `js/universel.js` (Compagnon → « Demander à Pousse »), `supabase/functions/tutor/pedagogy.ts` (socratique retiré du défaut), tests `parcours`, `dialogue`, `pedagogy.test.ts`.
- **Complexité :** L.
- **Risques :**
  - régression du tuteur réel, d'où une nouvelle passe de `tests/eval/tuteur-reel.mjs` ;
  - latence jusqu'à 20 s, à traiter dans ce lot : réponses en flux, pré-génération de la fiche.
- **Critères d'acceptation :**
  - une seule route `#/apprendre/...` ;
  - toutes les preuves passent par `evidence.js` ;
  - évaluation réelle au moins 56/56, avec des critères de variété ajoutés ;
  - temps jusqu'au premier contenu ≤ 3 s (fiche en cache) et ≤ 8 s (génération).
- **Justification :** F1, F5, F6 ; Bastani 2025 (un parcours structuré plutôt qu'un chat libre) ; Kestin 2025 (étapes imposées dans l'ordre).

### Lot 3 · Le programme depuis Explorer

- **Fichiers :** `js/spaces.js` (Explorer), `js/app.js` (`creerSujet` → `writeCourse` en mode plan), `js/storm.js` (plan + prérequis), `js/insight.js` (ordre et prérequis), `js/pedagogie/parcours.js` (geste « décomposer un prérequis »), `supabase/functions/tutor/generate.ts` (tâche « programme »), nouveaux tests.
- **Changements :**
  - sujet + niveau + échéance → 5 à 15 notions ordonnées, chacune avec ses prérequis ;
  - mesure de placement optionnelle ;
  - première notion prête.
- **Complexité :** L.
- **Risques :**
  - plan faux ou mal ordonné (H4) ;
  - coût IA.

  Parade : validateur de programme (pas de cycle de prérequis, notions sourcées) et revue par un expert de 20 programmes.
- **Critères d'acceptation :**
  - au moins 80 % des programmes jugés « utilisables tels quels » par un expert du domaine ;
  - 0 cycle ;
  - chaque notion a au moins une source réelle.
- **Justification :** F2 ; *How People Learn II* (les connaissances antérieures) ; D1.

### Lot 4 · Progression honnête et rendez-vous de consolidation

- **Fichiers :** `js/mastery.js`, `js/charts.js`, `js/app.js` (Mes progrès, Aujourd'hui), `js/srs.js`, `js/pedagogie/mesure.js` + `mesure-ui.js` (sondes intégrées aux rappels), `js/trophies.js` (jalons de preuve).
- **Complexité :** M.
- **Risques :**
  - un affichage plus sévère peut démotiver. Parade : montrer le progrès dans les étapes, pas seulement l'état final ;
  - activer la mesure demande **ton autorisation**. Elle reste locale, sans envoi.
- **Critères d'acceptation :**
  - aucune notion « Retenu » sans réussite à au moins 7 jours ;
  - test : une seule bonne réponse ne dépasse pas « En cours » ;
  - 5 testeurs sur 5 savent expliquer ce que veut dire leur badge.
- **Justification :** Carpenter et al. 2022 ; Bastani 2025 (la performance en séance n'est pas l'apprentissage).

### Lot 5 · Allègement de la motivation

- **Fichiers :** `js/mascot.js`, `js/pousse-dex.js`, `js/trophies.js`, `js/flags.js`.
- **Changements :** jouet et évolutions masqués ; XP remplacée par des jalons de preuve.
- **Complexité :** S.
- **Risque :** perte d'attachement pour les utilisateurs actuels. Parade : garder le visage et les émotions de Pousse.
- **Critère d'acceptation :** aucune fonction supprimée ; tout est réactivable par un drapeau.

### Lot 6 · Positionnement et page de prix (après le lot 0)

- **Fichiers :** `index.html` (site), `docs/modele-economique.md`. Aucun changement Stripe LIVE.
- **Condition :** n'affirmer que ce qui a été mesuré.

**Plus tard :** voix, OCR, audit Business, ligue.

---

## 12. Plan de validation

### 12.1 Ne pas confondre les trois choses mesurées

| Dimension | Exemples d'indicateurs | Ce qu'elle **ne prouve pas** |
|---|---|---|
| **Usage** | sessions, notions ouvertes, retours à J+2 / J+7 / J+30 | qu'on apprend |
| **Satisfaction** | note, « je recommanderais », verbatims | qu'on apprend (on aime souvent ce qui est facile) |
| **Apprentissage** | score à un test **différé** (J+7), **transfert** (items isomorphes et éloignés), gain pré → post | que le produit est adopté |

### 12.2 Les hypothèses les plus risquées

Elles sont rangées de la plus risquée à la moins risquée.

| # | Hypothèse | Pourquoi risquée | Test | Seuil de décision |
|---|---|---|---|---|
| **H2** | La leçon Arbor donne une meilleure **rétention à J+7** et un meilleur **transfert** que (a) lire la source, (b) ChatGPT Study Mode, à temps égal | C'est toute la promesse. Kestin n'a mesuré que l'immédiat. | Étude intra-sujet ou entre groupes, 30 à 60 adultes, 3 notions, prétest → séance de 25 min → test immédiat → **test J+7** avec 50 % d'items de transfert | Arbor ≥ lecture + 10 points au J+7 et ≥ Study Mode. Sinon, revoir la méthode avant la refonte. |
| **H1** | Les gens **finissent** une leçon qui enseigne et la **préfèrent** à un chat | Les usages actuels sont conversationnels | 12 tests modérés à voix haute ; taux de complétion ; préférence déclarée après avoir essayé les deux | Au moins 70 % finissent ; au moins 50 % préfèrent ou jugent équivalent |
| **H3** | Les gens **reviennent** pour les rappels | Engagement faible observé chez Khanmigo | Pilote de 3 semaines, 20 à 30 personnes avec une échéance réelle ; retours J+2 et J+7 | Au moins 40 % font les rappels à J+7 |
| **H4** | Le **programme généré** est juste et bien ordonné | Erreurs factuelles, prérequis inversés | Revue par un expert de 20 programmes sur 5 domaines, avec une grille (exactitude, ordre, couverture, sources) | Au moins 80 % « utilisables tels quels », 0 erreur grave |
| **H5** | Le public « échéance » **paierait** environ 7 €/mois | Concurrence gratuite | 15 entretiens (prix acceptable / trop cher, méthode Van Westendorp) ; intention déclarée en fin de pilote. **Aucune transaction réelle.** | Au moins 30 % prêts à payer au prix visé |

### 12.3 Mesures transversales

- **Compréhension.** Items de compréhension écrits par une personne qui n'a pas conçu la leçon, comme chez Kestin, pour éviter de tester ce qu'on a enseigné mot pour mot.
- **Frustration.** Échelle de 1 à 5 à la fin de chaque leçon, plus les moments de blocage notés pendant les tests modérés ; latence perçue.
- **Abandon.** L'étape où l'on quitte la leçon, en pilote et **avec consentement**.
- **Réutilisation.** Retour spontané à J+2, J+7 et J+30.
- **Conversion.** Seulement en intention déclarée ; aucun paiement, aucun Stripe LIVE.

### 12.4 Garde-fous du protocole

- **Aucun suivi ajouté sans ton autorisation.**
  - Les pilotes utilisent des participants volontaires, qui ont consenti.
  - Les données sont locales (`mesure.js`) ou passent par le formulaire pilote existant (`feedback.js`, migration 010).
  - Les tests sont modérés.
- **Résultats publiés tels quels**, négatifs compris, dans `docs/`.
- **Pas de « prouvé »** dans le produit ou sur le site avant H2.

---

## Ce que je te propose de valider maintenant

1. **La direction :** « le professeur d'un programme », avec 3 espaces et une progression honnête (§ 8 à 10).
2. **La philosophie :** enseigner d'abord, socratique retiré du défaut (§ 5 et 6).
3. **L'ordre :** **lot 0 (validation) avant toute refonte**, puis les lots 1 → 2 → 3 → 4 → 5.
4. **Le segment cible de la V2 :** les personnes qui préparent une échéance.
5. **Tes autorisations nécessaires plus tard :**
   - activer la mesure de rétention locale pour les pilotes ;
   - recruter des testeurs ;
   - toute fusion dans `main`.

---

## Sources

**Concurrents**
- OpenAI, *Introducing study mode*, https://openai.com/index/chatgpt-study-mode/ ; aide, https://help.openai.com/en/articles/11780217-study-mode
- Google, *Guided Learning in Gemini*, https://blog.google/outreach-initiatives/education/guided-learning/ ; https://blog.google/products/gemini/guided-learning-google-gemini/
- Google, NotebookLM, *6 ways to use NotebookLM*, https://blog.google/technology/google-labs/notebooklm-student-features/ ; quotas éducation, https://services.google.com/fh/files/misc/gemininotebook_gfe_one_pager.pdf
- Khanmigo, prix : https://khanmigo.ai/pricing , https://khanmigo.ai/learners , https://khanmigo.ai/teachers
- Oreopoulos et Low, *One Click Away: AI Tutoring with Khanmigo in a Two-Year School Experiment*, NBER w35620, https://www.nber.org/papers/w35620
- StudyFetch, App Store, https://apps.apple.com/us/app/6663574866
- Quizlet, nouveautés IA (THE Journal, février 2026), https://thejournal.com/articles/2026/02/13/quizlet-adds-ai-powered-tools-for-active-practice-notetaking.aspx
- Google Research, *Learn Your Way*, https://research.google/blog/learn-your-way-reimagining-textbooks-with-generative-ai/ ; https://arxiv.org/abs/2509.18664
- Brainscape (prix contradictoires selon les agrégateurs) : https://www.g2.com/products/brainscape/pricing

**Science**
- Kestin, Miller, Klales, Milbourne et Ponti (2025), *AI tutoring outperforms in-class active learning*, *Scientific Reports* 15:17458, https://pmc.ncbi.nlm.nih.gov/articles/PMC12179260/
- Bastani et al. (2025), *Generative AI without guardrails can harm learning*, *PNAS* 122(26), https://ideas.repec.org/a/nas/journl/v122y2025pe2422633122.html
- Carpenter, Pan et Butler (2022), *The science of effective learning with spacing and retrieval practice*, *Nature Reviews Psychology* 1, 496–511, https://www.nature.com/articles/s44159-022-00089-1
- Weinstein, Madan et Sumeracki (2018), *Teaching the science of learning*, *Cognitive Research: Principles and Implications* 3, https://cognitiveresearchjournal.springeropen.com/articles/10.1186/s41235-017-0087-y
- National Academies (2018), *How People Learn II: Learners, Contexts, and Cultures*, National Academies Press
- Barbieri, Miller-Cotto, Clerjuste et Chawla (2023), *A meta-analysis of the worked examples effect on mathematics performance*, *Educational Psychology Review* 35:11, https://link.springer.com/article/10.1007/s10648-023-09745-1
- Sweller (1988 ; 2011), théorie de la charge cognitive ; Kalyuga (2007), inversion d'expertise
- Mayer (2021), *Multimedia Learning*, 3ᵉ éd., Cambridge University Press
- Létourneau et al. (2025), *A systematic review of AI-driven intelligent tutoring systems in K-12 education*, *npj Science of Learning*, https://pmc.ncbi.nlm.nih.gov/articles/PMC12078640/
- Leite et al. (2025, prépublication), méta-analyse des systèmes tutoriels intelligents aux États-Unis, https://arxiv.org/abs/2511.04997
- Rosenshine (2012), *Principles of Instruction*, *American Educator* ; Dunlosky et al. (2013) ; Wisniewski, Zierer et Hattie (2020), *The power of feedback revisited*, *Frontiers in Psychology*

**Limites de ce rapport**
- Les fonctions des concurrents évoluent vite. Ce qui est marqué ○ n'a pas été trouvé, ce qui ne prouve pas son absence.
- Les prix de StudyFetch, Quizlet et Brainscape viennent de tiers ou de magasins d'applications, et doivent être reconfirmés.
- Certaines valeurs n'ont pas été relues dans le texte intégral : la taille d'effet de la « productive failure » (Kapur) et la méta-analyse Leite et al. (prépublication).
