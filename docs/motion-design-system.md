# Motion Design System d'Arbor

Le mouvement d'Arbor sert trois choses, dans cet ordre : **comprendre** (où je suis, ce qui a changé, pourquoi),
**sentir que l'action a été prise en compte** (retour immédiat), **sentir la progression** (on avance, on retient).
La décoration n'est pas un objectif. Ce document complète l'identité validée (`docs/site-design.md`) sans la remplacer ;
les règles viennent des skills installés (`docs/skills-design-motion.md`), adaptées à Arbor.

Source de vérité : les variables CSS de `:root` dans `styles.css` (bloc « Mouvement »). Contrôle automatique :
`tests/motion-system.js`.

## 1. Les cinq règles

1. **Fréquence d'abord.** Avant toute animation, on se demande combien de fois par jour on la verra.

   | Fréquence | Exemples Arbor | Mouvement |
   |---|---|---|
   | Des centaines de fois | raccourcis clavier (Entrée, 1-4 pour noter), saisie | **aucun** |
   | Des dizaines de fois | boutons, choix, onglets, retour sur un écran déjà vu | très court (120 à 220 ms), sans rebond |
   | Quelques fois | modales, panneaux, toasts, nouvelle étape d'une leçon | standard (220 à 420 ms) |
   | Rarement | premier lancement, notion maîtrisée, compétence débloquée, objectif du jour | la place du plaisir (jusqu'à 700 ms, rebond permis) |

2. **Un but nommé.** Retour d'action, continuité spatiale, changement d'état, éviter une rupture, explication, ou
   (rarement) plaisir. Sans but nommé, pas d'animation.
3. **`transform` et `opacity`.** `clip-path` est toléré ; `width`, `height`, `top`, `left`, `margin` jamais pour un
   mouvement (une barre de progression utilise `scaleX`, pas `width`). Le flou (`filter: blur`) est réservé aux
   entrées rares, jamais à une boucle.
4. **Toujours des tokens.** Une courbe ou une durée écrite en dur dans un composant est un défaut (test T2).
5. **Mouvement réduit et mode calme livrés avec l'animation.** On garde les repères (défilement vers la nouvelle
   étape, focus, couleurs, barre de progression), on retire le déplacement.

## 2. Tokens

### Courbes

| Token | Valeur | Usage |
|---|---|---|
| `--ease-out` | `cubic-bezier(0.23, 1, 0.32, 1)` | défaut : entrée, sortie, retour d'action |
| `--ease-in-out` | `cubic-bezier(0.77, 0, 0.175, 1)` | déplacement d'un élément déjà visible (pastille d'onglet) |
| `--ease-out-expo` | `cubic-bezier(0.16, 1, 0.3, 1)` | pages, panneaux, révélations longues, barre de progression (`--spring` en est l'alias historique) |
| `--ease-drawer` | `cubic-bezier(0.32, 0.72, 0, 1)` | tiroirs et panneaux du bas (courbe iOS) |
| `--ease-exit` | `cubic-bezier(0.4, 0, 0.2, 1)` | page qui sort pour laisser la place |
| `--ease-overshoot` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | **marque et réussite seulement** : logo, Pousse, déblocage, bonne réponse en onboarding |

Jamais `ease-in` sur l'interface (il retarde l'instant que l'on regarde). `linear` seulement pour une progression
continue (minuteur Focus).

### Durées

| Token | Valeur | Usage |
|---|---|---|
| `--d-press` | 120 ms | appui (`:active`) |
| `--d-fast` | 160 ms | survol, couleur, infobulle |
| `--d-ui` | 220 ms | menus, onglets, retour d'une réponse, retour d'un bouton, modale (sur ordinateur) |
| `--d-enter` | 280 ms | contenu qui entre : étape, carte, élément de liste |
| `--d-sheet` | 420 ms | panneau, page |
| `--d-reveal` | 520 ms | révélation pédagogique, barre de progression, grille de cartes |
| `--d-celebrate` | 700 ms | réussite rare |

### Distances, échelles, décalages

| Token | Valeur | Usage |
|---|---|---|
| `--mo-shift` | 8 px | entrée d'un contenu |
| `--mo-shift-lg` | 22 px | entrée d'un panneau ou d'une page |
| `--mo-nudge` | 4 px | secousse d'une réponse fausse |
| `--mo-press` | 0.97 | appui sur un élément cliquable |
| `--mo-enter-scale` | 0.96 | apparition (jamais `scale(0)` : rien ne sort de nulle part) |
| `--mo-stagger` | 40 ms | décalage entre éléments d'une liste ; 8 à 10 éléments au plus, ensuite tout entre ensemble |

### Ressorts

Pas de moteur de ressort dans Arbor (pas de bibliothèque). L'effet ressort de la marque est obtenu par
`--ease-overshoot`. Si un geste continu arrive (glisser une carte de révision pour la noter), il utilisera des
transitions CSS interrompables (elles repartent de la valeur courante), pas des keyframes.

### Sorties

Une sortie est plus courte que l'entrée (environ 60 %) et va dans le sens d'où l'élément est venu : la page qui part
utilise `--ease-exit` sur 320 ms, la nouvelle `--ease-out-expo` sur 420 ms ; un panneau du bas redescend.

## 3. Composants

| Composant | Mouvement | Tokens | Où |
|---|---|---|---|
| Bouton | appui `scale(var(--mo-press))` en `--d-press`, retour en `--d-ui` `--ease-out` ; **plus de retour élastique de 420 ms** | press, ui | `styles.css`, bloc motion |
| Bouton principal | reflet lent sur le grand bouton de l'accueil : met en évidence la prochaine action | — | existant, gardé |
| Carte, tuile | « pousse » à la **première visite** d'un écran dans la session ; ensuite les cartes sont là tout de suite | reveal, expo, stagger | `js/motion.js` |
| Grille de cartes (`.bento`) | une seule animation d'entrée, sans relance à la fin d'une transition de vue | reveal, expo, stagger | `styles.css` |
| Modale | naît du point touché (ordinateur), panneau qui monte (téléphone), 220 ms | ui, out | `js/motion.js` |
| Menu, infobulle | `opacity` + `scale(var(--mo-enter-scale))`, origine au déclencheur | fast | à suivre pour tout nouveau menu |
| Onglets | la pastille glisse et s'étire (« goutte ») | in-out | `js/motion.js` |
| Barre de progression | `scaleX` depuis la valeur précédente | reveal, expo | leçon, session |
| Toast | entre par le bas ; une réussite projette quelques feuilles | sheet | `js/fx.js`, `js/motion.js` |
| Squelette de chargement | dégradé statique en mode calme | — | existant |
| Réussite | gerbe de feuilles (succès) ; confettis aux moments rares : niveau, objectif du jour, fin de session, fin de leçon, trophée (jamais en mode calme) | celebrate, overshoot | existant |
| Erreur | secousse d'une fois, 4 à 6 px, puis la bonne réponse s'éclaire | nudge, ui | onboarding, diagnostic, leçon |
| Onboarding | titres mot à mot, choix qui rebondit une fois coché | overshoot | existant |

## 4. Mouvement pédagogique

Chaque animation pédagogique répond à une question de l'apprenant.

| Moment | Question de l'apprenant | Mouvement | État |
|---|---|---|---|
| Nouvelle étape d'une notion | « Où commence la suite ? » | la carte revient en haut de l'écran, le focus va sur la question, le contenu entre en léger décalé (40 ms), la barre avance | **fait** (`js/learn.js`, `enchainer`) |
| Réponse donnée | « Ai-je juste ? Pourquoi ? » | le choix faux secoue une fois, la bonne réponse s'éclaire 200 ms après, le retour apparaît dessous et reste lisible sans défiler ; la question **ne réapparaît pas** | **fait** |
| Progression d'une leçon | « Combien il en reste ? » | barre dans la carte (`scaleX`, jamais en arrière) + étape du rail qui s'allume | **fait** |
| Bilan | « Qu'ai-je prouvé ? » | les trois mesures (compréhension, application, transfert) arrivent l'une après l'autre | **fait** |
| Révélation d'une explication | « Qu'est-ce qui compte ? » | points clés révélés après la tentative (prétest flouté) | existant |
| Révision : carte retournée | « Qu'est-ce que j'avais oublié ? » | retournement, mot manquant qui se remplit | existant |
| Maîtrise | « Est-ce que je progresse ? » | anneau de mémoire et arbre de savoir qui s'allument | existant |
| Déblocage d'une compétence | « Qu'est-ce que ça ouvre ? » | réussite rare : `--d-celebrate`, `--ease-overshoot` | à brancher sur les tokens |
| Réactivation | « Pourquoi revoir ça ? » | carte « à revoir » mise en avant sur l'accueil (pas de mouvement en boucle) | existant |

Ce qui est volontairement **sans** mouvement : la saisie d'une réponse, la notation au clavier, la navigation dans
l'arbre d'un cours (dizaines de fois par session).

## 5. Marque

- **Pousse** (mascotte existante) : animation Lottie de croissance au premier lancement, réactions courtes, se range
  pendant le défilement sur téléphone, disparaît pendant une leçon. Pas de nouvelle mascotte ni de nouvelle animation
  décorative.
- **Logo** : bol, tige et feuilles qui se déploient une fois (rebond de marque).
- **Chargement** : squelettes sobres ; un indicateur court rassure plus qu'un long.
- **Présentation des fonctionnalités** (site) : un seul moment fort par section, arbre dessiné au défilement.

## 6. Défauts corrigés dans cette passe (preuves : `tests/motion-system.js`)

| Défaut | Effet pour l'apprenant | Correction |
|---|---|---|
| Sur téléphone, une nouvelle étape de leçon s'affichait au défilement de l'étape précédente : haut de la question coupé (jusqu'à 49 px sous la barre) | arriver au milieu d'une question | retour en haut de la carte (`scroll-margin-top`), test L2 |
| Sur téléphone, le bouton « Continuer » d'un retour restait caché sous la barre de navigation flottante | action suivante invisible | le retour remonte au-dessus de la barre, test L5 |
| Après « Continuer », le focus retombait sur la page | clavier et lecteur d'écran perdus | focus sur la question, test L3 |
| Chaque réponse rejouait l'entrée de toute la carte, y compris en mode calme | la question et les choix « réapparaissent » au clic | entrée seulement au changement d'étape, test L8 et R1 |
| Pas de retour animé dans le moteur « Apprendre », alors qu'il existe en onboarding et en diagnostic | retour moins lisible | secousse / éclat / apparition du retour, test L7 |
| Au retour sur « Mes cours », les cartes jouaient deux entrées de suite (opacité 0,77 → 0 → 1) | clignotement | une seule règle d'entrée, test G3 |
| Les cartes « poussaient » (760 ms + 60 ms par carte, flou, rebond) à chaque visite | écran fréquent ralenti | première visite seulement, 520 ms, 40 ms par carte, test G2 |
| Bouton : retour élastique de 420 ms, enfoncé à 0,95 | action fréquente qui traîne | 0,97 en 120 ms, retour 220 ms, test B1 |
| 20 courbes différentes, dont 27 copies de la courbe à rebond | incohérence | 6 tokens ; 13 courbes de marque historiques restent (Pousse, feuilles), plafonnées par le test T2 |
| Site : dessin de l'arbre recalculé à chaque événement de défilement, même loin de l'arbre et après dessin complet | travail inutile pendant tout le défilement | écoute seulement près de l'arbre, arrêt une fois dessiné |

### Audit de décembre 2026 (`docs/audit-motion-diagnostic.md`, `docs/audit-motion-rapport.md`)

- **Une seule source par élément** : la modale n'est plus animée que par `js/motion.js` (avant : `js/anim.js` en
  GSAP par-dessus). Test T6.
- **GSAP lit les tokens** : `js/anim.js` construit ses courbes depuis `--ease-out`, `--ease-out-expo` et ses durées
  depuis `--d-enter`, `--d-sheet`, `--mo-stagger`, `--mo-shift` (plus de `power3`, ni de `back.out` sur les toasts).
  Test T5.
- **Zéro courbe en dur** hors de `:root` (avant : 13). Test T4.
- **Boucles retirées** : reflet des boutons toutes les 6,5 s, halos et formes qui se déformaient et tournaient en
  continu (rayon de bordure flouté redessiné à chaque image). Les éléments restent, figés. Test T7.
- **Mode calme** = « réduire les animations » aussi pour les confettis et la mascotte. Test T8.
- **Onglets** : la pastille ne rebondit plus (des dizaines de fois par jour) : `--d-enter`, `--ease-in-out`.

## 7. Performance

- Propriétés composées seulement pour tout nouveau mouvement ; aucune boucle `requestAnimationFrame` sans condition
  d'arrêt ; aucun calcul de mise en page dans un écouteur de défilement sans IntersectionObserver.
- CLS mesuré sur tout le parcours « Apprendre » : 0 (test L6).
- Animations en boucle existantes (Pousse qui respire, flamme de série, orbes) : pausées en mode calme ; à surveiller
  sur les téléphones d'entrée de gamme (mesure à faire sur un vrai appareil, non faite ici).

## 8. Relire un changement de mouvement

1. Fréquence et but (règles 1 et 2).
2. Tokens seulement (règle 4) ; `node tests/motion-system.js` passe.
3. Tester à vitesse réduite (DevTools, Animations, 10 %) puis en mouvement réduit et en mode calme.
4. Skill `review-animations` sur le diff ; `animation-performance` si une trame saute.
