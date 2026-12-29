# Arbor V2 · Protocole de validation (4 à 6 semaines)

**Statut : proposition, à valider avant de commencer.** Rien n'est lancé.

- Aucun code n'est modifié.
- Aucun suivi n'est ajouté.
- Aucun participant n'est recruté.
- Aucune dépense n'est engagée.

Ces actions demandent ton autorisation explicite. Elles sont listées au § 9.

**Cadre fixé par le propriétaire (10/12/2026).** « Arbor, professeur d'un programme » est une **hypothèse produit prometteuse, pas une stratégie validée**. Ce protocole sert à la confirmer ou à l'infirmer.

**Éléments à conserver quel que soit le résultat :**
- Arbor enseigne un programme structuré à partir d'un sujet, d'un cours ou d'un objectif.
- Pousse pratique l'enseignement explicite.
- L'expérience est simplifiée.
- La progression distingue compréhension, application et rétention.
- Aucune fonctionnalité n'est supprimée sans validation.

---

## 0. Vérification renforcée de la différenciation

Avant de tester, il fallait savoir **contre quoi** Arbor se distingue. La vérification du 10/12/2026 contredit plusieurs affirmations du rapport `arbor-v2-refondation.md` : elles sont corrigées ici et dans ce rapport.

### 0.1 Ce que les concurrents font déjà (vérifié sur leurs pages)

| Capacité qu'Arbor revendiquait | Qui le fait déjà | Source et niveau de vérification |
|---|---|---|
| **Programme structuré à partir d'un objectif ou d'un cours, avec diagnostic et prochaine étape** | **Gemini, « study notebooks »** (25 juin 2026) : l'objectif est découpé en « plus de 100 objectifs d'apprentissage », regroupés en thèmes. Un quiz diagnostic est généré à partir des documents du cours, puis des leçons courtes avec quiz. Un tableau de bord étiquette chaque objectif « Strengths / Focus areas / Not started » et recommande la prochaine leçon. Déploiement mondial « dans toutes les langues ». Prix non indiqué. | Billet officiel Google, lu en entier |
| **Exemple résolu avant la pratique** | **Math Academy** : « every knowledge point starts with a fully worked out example » | Pages officielles lues |
| **Prérequis respectés avant d'avancer** | **Math Academy** (graphe de connaissances), **ALEKS** (sujets « verrouillés » jusqu'à l'acquisition des prérequis) | Pages officielles lues |
| **Répétition espacée** | **Math Academy**, Quizlet (Learn), Brainscape, Anki | Pages officielles (Math Academy), sources secondaires pour les autres |
| **Distinguer « appris en pratique » et « retenu plus tard »** | **ALEKS** : « Learned » = réussi en pratique ; « Mastered » = confirmé lors d'un contrôle ultérieur. Des contrôles de rétention périodiques renvoient les sujets oubliés dans le parcours. **Math Academy** : quiz chronométrés, sans accès aux leçons. **Khan Academy** : niveaux Familiar / Proficient / Mastered, avec rétrogradation. | ALEKS et Math Academy : pages officielles lues. Khan : pages d'aide inaccessibles (erreur 403), seulement des résumés de recherche, **à vérifier**. |
| **Une aide utilisée pèse sur la progression** | **ALEKS** : 2 points pour 2 bonnes réponses d'affilée « sans utiliser la page d'explication » | FAQ officielle ALEKS |
| Quiz et cartes dans un assistant généraliste | **ChatGPT** : quiz interactifs (14/08/2026) et cartes (22/09/2026), selon les notes de version. Aucun suivi de progression ni planification espacée trouvé dans ces notes. | Notes de version OpenAI, en partie lues mot à mot, en partie via un résumé de l'outil : **à relire** |

### 0.2 Conclusion honnête

- **Aucune fonctionnalité d'Arbor n'est démontrée unique.**
  - Le programme structuré existe chez Gemini, pour n'importe quel cours.
  - L'exemple résolu, les prérequis, la répétition espacée et la distinction « appris / retenu » existent chez Math Academy et ALEKS (mathématiques et quelques matières scientifiques ou de gestion).
- **Ce qui n'a pas été trouvé** dans les produits vérifiés, sans que cela prouve l'absence : une **combinaison**, pour **n'importe quel sujet** et **en français**, de :
  - l'enseignement explicite avec exemple résolu avant la pratique ;
  - la séparation entre réussite aidée et réussite autonome ;
  - une maîtrise affichée seulement après une **réussite différée**.

  Gemini couvre tous les sujets, mais sa page ne mentionne ni exemple résolu, ni espacement, ni critère de rétention. ALEKS et Math Academy ont ces mécanismes, mais sur un catalogue fermé.
- **Cette combinaison est copiable**, notamment par Google, qui a déjà le programme et le diagnostic. Elle ne constitue pas un avantage durable en soi. **Le seul argument défendable serait un résultat mesuré**, une meilleure rétention et un meilleur transfert, que ce protocole cherche justement à établir, ou à infirmer.
- **Conséquence pour le test.** Gemini study notebooks devient le concurrent le plus proche de l'hypothèse « programme ». Il est ajouté au protocole en comparaison qualitative (§ 3, étude B).

---

## 1. Questions auxquelles le protocole répond

| # | Question du propriétaire | Hypothèse testée | Étude |
|---|---|---|---|
| Q1 | Les apprenants **terminent-ils une leçon** ? | H1 : une leçon qui enseigne se termine | A (contrôlée) + B (réelle) |
| Q2 | **Compréhension immédiate** ? | H2a | A |
| Q3 | **Application dans un contexte nouveau** ? | H2b (transfert) | A |
| Q4 | **Rétention à J+7** ? | H2c (**critère principal**) | A |
| Q5 | **Retour spontané** dans Arbor ? | H3 | B |
| Q6 | **Intérêt réel pour Plus à 6,99 €/mois** ? | H5 | C (en fin de B, et à la fin de A) |
| (Q7) | Le **programme généré** est-il juste et bien ordonné ? | H4 | D (revue d'experts) |
| (Q8) | L'interface actuelle est-elle trop complexe ? (mesure de référence avant simplification) | — | E (tests d'utilisabilité) |

**Usage, satisfaction et apprentissage sont mesurés séparément.** Seule l'étude A mesure l'apprentissage. Une bonne note de satisfaction ne compensera jamais un mauvais score à J+7.

---

## 2. Public test

### 2.1 Choix et raisons

| Étude | Public | Pourquoi |
|---|---|---|
| **A · efficacité** (contrôlée) | Adultes de 18 ans et plus, francophones, étudiants (L1 à M1) ou actifs, **n'ayant pas étudié l'économie après le lycée**, ayant déjà utilisé ChatGPT au moins une fois | Notions **nouvelles pour eux**, pour éviter l'effet plafond observé chez Kestin et al. 2025. L'expérience préalable de ChatGPT limite l'effet de nouveauté dans le bras ChatGPT. |
| **B · usage réel** | Adultes de 18 ans et plus avec **une échéance réelle dans 3 à 8 semaines** : moitié étudiants (partiels, concours), moitié actifs (certification professionnelle) | C'est le segment visé par le positionnement (« le jour J »). On y mesure le retour spontané et l'intérêt pour Plus là où le besoin est réel. Les deux moitiés montrent lequel des sous-segments réagit le mieux, de façon descriptive (effectifs faibles). |
| **D · qualité des programmes** | 2 relecteurs experts par domaine (enseignants ou formateurs), indépendants de l'équipe | Juger l'exactitude et l'ordre demande une compétence du domaine |
| **E · utilisabilité** | 12 personnes : 6 issues de A, 6 issues de B | Mesure de référence sur l'interface actuelle |

**Exclus :**
- les mineurs ;
- les proches de l'équipe ;
- les personnes ayant déjà utilisé Arbor plus d'une fois, pour limiter le biais.

### 2.2 Effectifs

| Étude | Recrutés | Attendus jusqu'au bout | Justification |
|---|---|---|---|
| **A** | **66** | **≥ 52** à J+7 (20 % de perte prévue) | Comparaison appariée Arbor contre lecture : détecter un effet **d_z = 0,4** (environ 10 points sur 100 si l'écart-type des différences vaut 25), α = 0,05 bilatéral, puissance 0,80, demande n ≈ 52. |
| **B** | **30** | ≥ 22 actifs jusqu'à la semaine 3 | Suffisant pour estimer un taux de retour à ±18 points environ (IC 95 %). Ce n'est pas assez pour comparer finement des sous-groupes. |
| **C** | Participants de B (30) + de A (66) | — | Intérêt pour Plus : le public B compte le plus (besoin réel). A sert de comparaison. |
| **D** | 20 programmes × 2 experts, dont 3 fiches relues par programme (60 fiches) | — | Assez pour repérer un taux d'erreurs graves supérieur à environ 10 % |
| **E** | 12 | — | Les tests d'utilisabilité qualitatifs révèlent l'essentiel des problèmes majeurs avec 5 à 12 personnes |

**Ce que la taille de A ne permet pas.** Conclure que Arbor **n'est pas inférieur** à ChatGPT Study Mode demanderait environ 100 personnes, avec une marge de 5 points. La comparaison avec ChatGPT est donc **exploratoire** : elle est estimée avec son intervalle de confiance, et elle **n'est pas un critère de décision ferme**. Elle le deviendrait dans une seconde vague si la première est encourageante.

---

## 3. Déroulé et tâches

### Étude A · efficacité de la leçon (contrôlée, intra-sujet)

**Plan.** Chaque participant apprend **3 notions**, chacune avec une méthode différente :

1. **Arbor** : leçon de notion actuelle, avec une fiche préparée et figée.
2. **Lecture** : le texte source seul, prise de notes autorisée.
3. **ChatGPT Study Mode** : le même texte source collé, avec la consigne de départ « Aide-moi à apprendre [notion] à partir de ce texte ».

L'association notion ↔ méthode et l'ordre sont **contrebalancés** : 6 séquences en carré latin, attribuées au hasard.

**Notions proposées.** Introduction à l'économie (niveau L1), trois types de connaissance différents :

| Notion | Type | Pourquoi |
|---|---|---|
| L'élasticité-prix de la demande | Méthode et concept (calcul puis interprétation) | Teste l'exemple résolu |
| Coût marginal et coût moyen | Relation entre deux notions | Teste la comparaison de situations |
| L'effet multiplicateur | Mécanisme causal | Teste l'explication pas à pas |

*Alternative de repli :* 3 notions du jeu de mesure existant (`docs/pedagogie/jeu-de-mesure.json`, par exemple S03 chiffrement, S06 intérêts composés, S16 offre et demande). Ses questions sont déjà écrites et contrôlées, mais elles sont de niveau collège-lycée : **risque de plafond** chez des adultes.

**Équité du matériel**
- Une seule source par notion, sous licence ouverte : Wikipédia ou Wikiversité, environ 1 000 à 1 500 mots.
- Elle sert aux trois méthodes.
- La fiche Arbor est **générée par Arbor** à partir de cette source, contrôlée par son validateur, puis **figée**. Elle est partagée aux participants par le lien de partage existant (`js/partage.js`), sans modification de code.
- Un expert ne corrige **que les erreurs factuelles**, et chaque correction est consignée. On teste le produit, pas un contenu retouché à la main.

**Séance** : 1 h 45, en visio, groupes de 6 au maximum, un animateur.

| Étape | Durée | Détail |
|---|---|---|
| Accueil, consentement, questionnaire de profil | 10 min | Âge, études, usage de ChatGPT |
| **Prétest** | 6 min | 3 questions par notion (niveau de départ) |
| Notion 1 / méthode X | ≤ 25 min | Temps réel enregistré. On peut finir plus tôt. |
| Test immédiat notion 1 | 5 min | Sans notes |
| Pause | 3 min | |
| Notion 2 / méthode Y, puis test | ≤ 30 min | idem |
| Notion 3 / méthode Z, puis test | ≤ 30 min | idem |
| Questionnaire de fin | 6 min | Agacement et effort (1 à 5) par méthode, préférence, questions ouvertes. Questions d'intérêt pour Plus en version courte (voir C). |

**Tests**
- **Test immédiat**, par notion, 7 questions :
  - 3 de **compréhension** (expliquer une cause ou un mécanisme, jamais réciter une définition) ;
  - 2 d'**application** (calcul ou décision dans un cas proche) ;
  - 2 de **transfert** : un cas **nouveau, de surface différente**, avec une réponse ouverte courte notée selon des critères 0, 1 ou 2, au format `criteres` du jeu de mesure.
- **Test différé à J+7** (± 1 jour), en ligne, chronométré, sans notes. **Forme parallèle** : 7 questions différentes de même difficulté et de même répartition. Les formes A et B sont attribuées en contrebalançant.

**Qualité des questions**
- Elles sont rédigées par **une personne extérieure à l'équipe Arbor**, un enseignant d'économie, à partir des objectifs d'apprentissage et **sans voir la fiche Arbor**, comme chez Kestin et al.
- Elles sont relues par un second expert, puis essayées auprès de 5 personnes. Cible : prétest moyen inférieur à 40 % pour éviter le plafond.
- Les réponses ouvertes sont notées par **2 correcteurs qui ignorent la méthode** utilisée. Accord visé : κ ≥ 0,7. Les désaccords sont tranchés par discussion.

**Complétion (Q1)** : dans le bras Arbor, atteindre le **bilan** de la leçon dans les 25 minutes. Cela se constate à l'écran partagé, sans aucun suivi.

### Étude B · usage réel avec une échéance (3 semaines)

1. **Jour 0, 30 min en visio.** Consentement, puis le participant crée son programme dans Arbor à partir de **son** cours (import PDF) ou de **son** objectif, avec les fonctions existantes (« Rédiger le cours », parcours de notion). L'animateur n'aide qu'en cas de blocage, et chaque blocage est noté.
2. **Jours 1 à 21.** Usage libre. **L'équipe n'envoie aucune relance.** Seuls les rappels intégrés au produit agissent.
3. **Jour 21, entretien de 40 min.**
   - Retour d'expérience, agacements.
   - Partie C, intérêt pour Plus.
   - **Comparaison qualitative avec Gemini study notebooks** : 15 minutes pour créer le même programme dans Gemini, puis « lequel utiliserais-tu pour ton examen, et pourquoi ? ». Ce point est à confirmer selon la disponibilité de Gemini en France et sans coût pour le participant.
4. **Après l'examen.** Une question facultative : « Arbor t'a-t-il aidé, et pour quoi ? » La note obtenue est déclarative et ne sert pas de mesure d'apprentissage.

**Mesure du retour spontané (Q5)** : deux options, **à toi de choisir** (§ 9).
- **Option 1 (recommandée).** Le participant active la synchronisation existante (`js/sync.js`). Il accepte **par écrit** que l'équipe lise **ses seules dates d'activité** (leçons commencées et terminées, révisions faites) pendant 21 jours. Aucun nouveau suivi n'est ajouté : on lit, avec consentement, des données que la synchronisation conserve déjà.
- **Option 2 (sans aucun accès aux données).** Le participant envoie chaque semaine une capture de son écran Progression et répond à 3 questions. C'est moins fiable, par mémoire et par biais de déclaration.

### Étude C · intérêt réel pour Plus (6,99 €/mois)

Elle est conduite à la fin de B (principale) et en version courte à la fin de A. **Aucune transaction n'a lieu.** Stripe LIVE n'est pas utilisé.

1. **Présentation neutre de l'offre :**
   - ce que contient Plus, selon `docs/modele-economique.md` ;
   - le prix de 6,99 €/mois ;
   - les alternatives gratuites, citées honnêtement.
2. **Sensibilité au prix (Van Westendorp).** Quatre questions : à partir de quel prix c'est trop bon marché pour être sérieux, une bonne affaire, cher, trop cher.
3. **Choix forcé au lancement :**
   - je m'abonne à 6,99 €/mois ;
   - je reste sur la version gratuite ;
   - je n'utiliserais plus Arbor.
4. **Engagement nominatif, sans paiement.** « Être prévenu au lancement de Plus » : le participant laisse son adresse et le plan choisi. C'est facultatif, avec consentement, et l'adresse est supprimée après le lancement ou au bout de 6 mois.
5. **Question ouverte :** « Qu'est-ce qui te ferait payer, ou t'en empêcherait ? »

*Un signal plus fort, comme une précommande remboursable, demanderait une vraie transaction. Il est **exclu** de ce protocole, sauf décision contraire de ta part.*

### Étude D · qualité des programmes générés (en parallèle)

- **20 programmes** générés avec le circuit existant (« Rédiger le cours » : plan puis notions), sur :
  - 10 objectifs réels des participants de B, anonymisés ;
  - 10 sujets de L1 dans 5 domaines (économie, droit, biologie, informatique, histoire).
- **2 experts indépendants** par domaine notent chaque programme avec une grille :
  - exactitude ;
  - ordre et prérequis ;
  - couverture de l'objectif ;
  - granularité des notions ;
  - sources réelles et citées.

  Ils notent aussi **3 fiches tirées au hasard par programme** : erreurs factuelles, graves ou mineures.
- **Coût :** les appels IA passent par l'infrastructure existante. Aucune dépense nouvelle n'est prévue, **à confirmer** avec toi.

### Étude E · utilisabilité de l'interface actuelle (référence)

**12 séances modérées de 45 minutes** à voix haute, sur l'application actuelle. Cinq tâches :

| Tâche | Ce qu'elle mesure |
|---|---|
| T1 « Commence à apprendre [sujet] » | Trouver l'entrée qui enseigne |
| T2 « Que dois-tu faire aujourd'hui ? » | Prochaine action |
| T3 « Qu'as-tu compris, et qu'est-ce qui reste fragile ? » | Lisibilité de la progression |
| T4 « Tu n'as pas compris : obtiens une autre explication » | Aide contextuelle |
| T5 « Quelle est la notion suivante de ton programme ? » | Programme visible |

**Mesures :**
- réussite de chaque tâche ;
- temps ;
- erreurs de navigation ;
- facilité perçue, de 1 à 7, après chaque tâche ;
- score SUS en fin de séance.

Le même scénario resservira plus tard sur la V2, ce qui permettra une comparaison avant / après.

---

## 4. Métriques et seuils de décision

**Les seuils sont fixés ici, avant toute donnée**, et seront enregistrés par un commit daté.

| # | Mesure | Définition exacte | ✅ Succès | 🟧 Zone grise | ❌ Échec |
|---|---|---|---|---|---|
| **Q1a** | Complétion contrôlée (A) | % de participants qui atteignent le bilan Arbor en ≤ 25 min | ≥ 80 % | 60 à 79 % | < 60 % |
| **Q1b** | Complétion réelle (B) | Leçons terminées / leçons commencées, sur 21 jours | ≥ 60 % | 40 à 59 % | < 40 % |
| **Q2** | Compréhension immédiate (A) | Score moyen aux 3 questions de compréhension, bras Arbor | ≥ 70 % **et** ≥ lecture | 55 à 69 %, ou < lecture de moins de 5 points | < 55 %, ou < lecture de plus de 5 points |
| **Q3** | Application nouvelle (A) | Score aux 2 questions de transfert (immédiat et J+7 regroupés), Arbor − lecture | ≥ +10 points, IC 95 % > 0 | 0 à +10 points | ≤ 0 |
| **Q4** ★ | **Rétention J+7 (A), critère principal** | Score total J+7 (7 questions), Arbor − lecture, ajusté sur le prétest | ≥ **+10 points**, IC 95 % > 0 | +3 à +10 points, ou IC qui contient 0 | ≤ +3 points |
| Q4-bis | J+7 contre ChatGPT Study Mode (exploratoire) | Arbor − ChatGPT, avec IC 95 % | Différence ≥ 0 | −5 à 0 | < −5 (signal d'alerte, pas d'échec automatique) |
| **Q5** | Retour spontané (B) | % de participants actifs au moins 1 jour entre J+3 et J+10, sans relance | ≥ 40 % | 25 à 39 % | < 25 % |
| Q5-bis | Usage durable (B) | % actifs en semaine 3 ; médiane des jours actifs sur 21 | ≥ 30 % ; médiane ≥ 4 j | 15 à 29 % | < 15 % |
| **Q6** | Intérêt pour Plus (C, public B) | (a) % qui jugent 6,99 € « acceptable » (ni « trop cher ») ; (b) % « je m'abonne » ; (c) % d'engagement nominatif | (a) ≥ 40 % ; (b) ≥ 20 % ; (c) ≥ 15 % | Entre la moitié du seuil et le seuil | Moins de la moitié des seuils |
| Q7 | Qualité des programmes (D) | % jugés « utilisables tels quels » par les 2 experts ; erreurs graves dans les fiches | ≥ 80 % ; 0 erreur grave | 60 à 79 % ; ≤ 2 erreurs graves sur 60 fiches | < 60 %, ou > 2 erreurs graves |
| Q8 | Utilisabilité actuelle (E) | Réussite des tâches T1 à T5 ; SUS | ≥ 80 % ; SUS ≥ 70 | — | En dessous, la simplification est justifiée (c'est la mesure de référence) |
| — | Agacement | Moyenne de 1 à 5 par méthode (A), plus les blocages observés (B, E) | ≤ 2,5, et blocage technique dans < 10 % des séances | — | > 3, ou ≥ 10 % de séances bloquées |

**Notes sur la mesure de l'intérêt pour Plus**
- Les intentions déclarées **surestiment** généralement l'achat réel.
- Ces seuils sont donc des **conditions nécessaires, pas suffisantes**. Un succès autorise un test de prix réel plus tard, il ne le remplace pas.

**Analyse**
- **Critère principal unique : Q4.** Modèle mixte avec la méthode en effet fixe, le participant en effet aléatoire, et le prétest et la notion en covariables. En complément, un test apparié simple.
- **Critères secondaires :** correction de Holm.
- **Analyse en intention de traiter :** les absents à J+7 sont signalés, avec une analyse de sensibilité.
- **Toutes les données agrégées et anonymisées sont publiées** dans `docs/`, résultats négatifs compris.

---

## 5. Critères de décision

| Résultat | Décision |
|---|---|
| **Q4 ✅ + Q1 ✅ + Q5 ✅ (+ Q7 ✅)** | **Hypothèse renforcée.** On lance la refonte par lots (navigation, moteur unique, programme, progression), chaque lot derrière un drapeau. Q6 décide du lancement de Plus. |
| **Q4 ✅, mais Q1 ou Q5 ❌** | La méthode fait apprendre, mais **le produit n'est pas utilisé**. Priorité à la simplification et aux rendez-vous de consolidation, puis nouveau test de Q1 et Q5 avant tout le reste. |
| **Q4 🟧** | Résultat non concluant. On analyse les questions et les notions, on corrige la leçon, et on refait une vague A plus grande (environ 100 personnes, avec la comparaison ChatGPT décisive). **Pas de refonte majeure.** |
| **Q4 ❌** (Arbor ≤ lecture + 3 points) | **La leçon n'apporte pas plus qu'une lecture.** Arrêt de la refonte. On revoit la méthode : contenu des fiches, durée, place de la pratique. On ne communique aucune promesse d'efficacité. |
| **Q4-bis < −5 points** (ChatGPT nettement meilleur) | L'avantage pédagogique revendiqué est **contredit**. On repense la différenciation (par exemple : programme, échéance et preuve plutôt que qualité de la leçon) avant d'investir. |
| **Q7 ❌** | La génération de programme n'est pas prête. Le lot « programme depuis un sujet libre » est reporté. La V2 se recentre sur **le cours de l'apprenant** (import), dont la qualité dépend moins de la génération. |
| **Q6 ❌ avec Q4 et Q5 ✅** | Le produit vaut quelque chose, mais pas ce prix-là ou pas pour ce public. On étudie l'autre sous-segment, le prix et Business. **La direction pédagogique n'est pas remise en cause.** |
| **Entretiens : Gemini study notebooks préféré par la majorité** | Signal fort que l'hypothèse « programme » seule ne suffit pas. On l'examine avant tout investissement dans le lot « programme ». |

---

## 6. Calendrier (6 semaines, avec la coupure des fêtes)

| Semaine | Dates indicatives | Contenu |
|---|---|---|
| **S0 · préparation** | 14 au 19 décembre 2026 | Choix des notions ; questions rédigées par l'enseignant extérieur et relues ; fiches générées et figées ; notice et consentement ; protocole et seuils enregistrés (commit daté) ; essai complet avec 3 personnes ; début du recrutement |
| *Coupure* | 21 décembre au 3 janvier | Le recrutement continue en ligne, sans séance |
| **S1** | 4 au 8 janvier 2027 | A, vague 1 (33 personnes) ; E (6 séances) ; B, jour 0 (30 personnes) |
| **S2** | 11 au 15 janvier | A, vague 2 (33) ; J+7 de la vague 1 ; D (génération et envoi aux experts) ; E (6 séances) |
| **S3** | 18 au 22 janvier | J+7 de la vague 2 ; B se poursuit ; retours des experts D |
| **S4** | 25 au 29 janvier | B, jour 21 : entretiens, C, comparaison Gemini |
| **S5** | 1er au 5 février | Analyse, rapport, réunion de décision |

**Risque de calendrier.** Début janvier, beaucoup d'étudiants passent leurs partiels.
- **Étude A :** recruter aussi des actifs.
- **Étude B :** viser les échéances de fin janvier à mars (second semestre, concours, certifications).

Sinon, tout décaler de 2 semaines (début le 18 janvier).

---

## 7. Limites méthodologiques

1. **Petits effectifs.**
   - A ne détecte que des effets moyens ou grands (d ≥ 0,4).
   - B et C sont descriptifs.
   - La comparaison avec ChatGPT n'est pas concluante à cette taille.
2. **Validité externe.**
   - A porte sur 3 notions d'économie, en 25 minutes, en séance.
   - Ce n'est ni un programme entier, ni d'autres domaines, ni un usage sur plusieurs semaines.
3. **Rétention courte.**
   - J+7 n'est pas J+30.
   - La rétention à long terme et l'effet des révisions espacées ne sont pas mesurés.
4. **Produit testé = produit actuel**, pas la V2.
   - L'étude E et la complétion mesurent l'interface d'aujourd'hui.
   - C'est voulu (mesure de référence), mais un échec en usage ne dit pas si la V2 ferait mieux.
5. **Biais de l'expérimentateur.**
   - L'équipe Arbor conçoit le test.
   - Parades : questions écrites par une personne extérieure, correcteurs qui ignorent la méthode, seuils fixés d'avance, publication intégrale.
6. **Effet de nouveauté et de contexte.**
   - Arbor est nouveau pour les participants, ChatGPT non.
   - En séance, l'attention est meilleure que chez soi.
7. **Bras ChatGPT hétérogène.**
   - Le modèle, l'interface et l'accès à Study Mode varient selon les comptes.
   - Une source non vérifiée signale que le mode a été masqué pour certains utilisateurs en 2026. L'animateur vérifie qu'il est actif.
8. **Volontaires.**
   - Les participants sont probablement plus motivés que la moyenne, ce qui surestime la complétion et le retour.
9. **Intérêt déclaré ≠ achat.** Q6 mesure une intention, pas une conversion.
10. **Qualité de la fiche.**
    - Le résultat d'Arbor dépend de la fiche générée pour ces 3 notions.
    - Une fiche particulièrement bonne ou mauvaise biaise le résultat. C'est la raison pour laquelle on teste 3 notions de types différents et on consigne toute correction.
11. **Retour spontané.**
    - L'option 1 lit des dates d'activité. Si un participant n'active pas la synchronisation, sa donnée manque.
    - L'option 2 dépend de la mémoire des participants.

---

## 8. Éthique et données

- **Consentement écrit et éclairé** avant toute participation : objectif, durée, données, droit de se retirer à tout moment sans justification.
- **Majeurs uniquement.**
- **Minimisation des données :**
  - pas de nom dans les fichiers d'analyse (identifiants P01, P02…) ;
  - l'adresse e-mail ne sert qu'à envoyer le test J+7 et les prises de rendez-vous ;
  - suppression des données identifiantes au plus tard 6 mois après l'étude.
- **Aucun suivi ajouté au produit.** Aucune donnée n'est lue sans consentement (option 1 de B).
- **Je ne prétends pas que ce protocole est conforme au RGPD.**
  - La notice d'information et le registre doivent être relus par toi, ou par un conseil, avant le lancement.
  - Si un outil de formulaire externe est utilisé, il faut vérifier où il héberge les données.

---

## 9. Autorisations nécessaires avant de commencer

| # | Décision | Options | Ma recommandation |
|---|---|---|---|
| 1 | **Lancer le recrutement** (66 + 30 + 12 personnes, 2 experts par domaine) | Oui / non / taille réduite | Oui |
| 2 | **Dédommagement des participants** : dépense externe | Aucun (plus de pertes et de biais) / bon d'achat d'environ 20 € (A) et 30 € (B), soit environ 2 200 € / crédit de cours via une université partenaire | À toi de décider ; sans dédommagement, prévoir environ 30 % de pertes en plus |
| 3 | **Rémunération des experts** (questions de A, revue de D) : dépense externe | Bénévolat / forfait | À toi de décider |
| 4 | **Mesure du retour spontané** (B) | Option 1 : lecture des dates d'activité synchronisées, avec consentement / Option 2 : auto-déclaration | Option 1 |
| 5 | **Outil de formulaires** pour les tests et questionnaires | Formulaire hébergé en Europe (à choisir) / formulaire pilote existant (`feedback.js`, limité) | Un outil hébergé en Europe |
| 6 | **Générer 20 programmes et les fiches de A** avec le serveur actuel | Oui / non | Oui (aucune modification de code) |
| 7 | **Comptes de test** dans l'application de production pour les participants | Comptes réels avec consentement / environnement séparé (demande du travail technique, donc ton accord) | Comptes réels, avec consentement |
| 8 | **Comparaison Gemini study notebooks** dans les entretiens de B | Oui / non | Oui, si c'est gratuit pour les participants |
| 9 | **Notions de l'étude A** | Économie L1 (proposé) / jeu de mesure existant (risque de plafond) / autre domaine | Économie L1 |
| 10 | **Calendrier** | Début le 4 janvier / début le 18 janvier | Début le 4 janvier, avec recrutement d'actifs |

**Une fois ces points validés,** je prépare les documents de S0 dans `docs/` :
- notice et consentement ;
- grille des experts ;
- guide de l'animateur ;
- consignes des 3 méthodes ;
- enregistrement des seuils.

**Aucun de ces documents ne modifie le code.**

---

## Sources de la vérification du § 0

- Google, *5 ways to learn with study notebooks in the Gemini app* (25/06/2026), https://blog.google/innovation-and-ai/products/gemini-app/gemini-study-notebooks/
- Math Academy, https://mathacademy.com/how-it-works ; https://mathacademy.com/pedagogy
- ALEKS, *FAQ for Students*, https://www.mheducation.com/support/aleks-support-center/knowledge/aleks-what-is-the-difference-between-mastered-and-learned-topics.html
- Khan Academy, niveaux de maîtrise (pages d'aide inaccessibles, erreur 403, lors de la vérification : **à revérifier**), https://support.khanacademy.org/hc/en-us/articles/115002552631
- OpenAI, *ChatGPT release notes*, https://help.openai.com/en/articles/6825453-chatgpt-release-notes (entrées du 14/08/2026 et du 22/09/2026 : **à relire mot à mot**)
- Kestin et al. (2025), *Scientific Reports* 15:17458, https://pmc.ncbi.nlm.nih.gov/articles/PMC12179260/ (indépendance des questions, effet plafond)
