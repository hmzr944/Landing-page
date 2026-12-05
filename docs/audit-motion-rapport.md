# Arbor · rapport de l'optimisation motion (décembre 2026)

Diagnostic de départ : `docs/audit-motion-diagnostic.md`. Système de référence mis à jour :
`docs/motion-design-system.md`. Branche `claude/arbor-design-motion-system-xoegr3` ; `main` non modifiée, rien
déployé.

## 1. État initial

Deux moteurs d'animation concurrents dans l'application (`js/motion.js` en CSS, `js/anim.js` en GSAP), dont un
recouvrement sur la modale ; 13 courbes écrites en dur hors des tokens ; courbes GSAP prédéfinies (`power3`,
`back.out`) ; 49 boucles infinies, dont un reflet publicitaire sur les boutons et des halos flous qui se déformaient
en continu ; mode calme ignoré par les confettis et la mascotte. Prototype du site : trop zoomé puis dézoomé selon
l'écran, hero animé uniquement au défilement, animations presque toutes « au scroll ».

## 2. Skills réellement utilisés

`gsap-core`, `gsap-timeline`, `gsap-scrolltrigger` (scroller interne, `scrollerProxy`, `batch`), `gsap-performance`,
`animate` et `emil-design-eng` (fréquence, but, courbes, pas de rebond sur l'interface fréquente),
`animation-performance` (repaints des halos), `web-design-guidelines` / `fixing-accessibility` (mouvement réduit,
aria, focus), et le skill maison `arbor-threejs-scenes` (créé pour l'arbre 3D, non installé).

## 3. Skills indisponibles

React Bits et Impeccable : non installés (dépôts lus en lecture seule auparavant ; React Bits ne s'applique pas à
un projet sans React). Three.js Skills (CloudAI-X) : non installés, lus. « Design Motion Principles » et
« Micro-interactions » : aucun skill de ce nom ; couverts par `animate`, `emil-design-eng`, `review-animations`.
Mobbin : inaccessible (compte nécessaire).

## 4. Fichiers modifiés

| Fichier | Changement |
|---|---|
| `styles.css` | 13 courbes en dur → tokens ; durées de ces animations → tokens ; reflet en boucle retiré ; 6 halos et formes figés ; pastille d'onglet sans rebond |
| `js/anim.js` | courbes et durées lues dans les tokens ; plus d'animation de la modale ; toasts sans rebond |
| `js/fx.js`, `js/mascot.js` | mode calme pris en compte |
| `site/site.css` | dernière courbe en dur du bouton → token |
| `tests/motion-system.js` | contrôles T4 à T8 |
| `prototypes/arbor-site/index.html` | échelle, hero, micro-interactions, révélations (voir 5 et 6) |
| `docs/motion-design-system.md`, `docs/audit-motion-*.md` | documentation |

## 5. Animations ajoutées (prototype)

- Hero de l'accueil : la pousse grandit à l'arrivée (1,3 s, `--ease-out`, après le titre), rejouée au survol de la
  tranche et en revenant sur l'accueil ; **plus aucun pilotage au défilement**.
- Tous les heros : arrivée de l'illustration (520 ms), inclinaison 3D légère vers le pointeur, lueur sève qui suit
  le pointeur (souris seulement).
- Boutons magnétiques (quelques pixels vers le pointeur, propriété `translate` pour ne pas casser l'appui).
- Titres de section mot à mot, blocs qui montent par petits groupes à l'entrée (280 ms, décalage 45 à 60 ms).
- Arbre de savoir en 3D (Three.js) : croissance liée au défilement, survol des feuilles, légende interactive.

## 6. Animations améliorées

- Modale de l'application : un seul moteur (éclosion depuis le point touché sur ordinateur, panneau du bas sur
  téléphone), `--d-sheet` + `--ease-out-expo` / `--ease-drawer` au lieu de courbes à dépassement improvisées.
- Écran qui change : cascade sur `--d-sheet`, `--ease-out-expo`, `--mo-stagger`, `--mo-shift`.
- Toasts : montée simple `--d-enter`, `--ease-out` (le rebond reste réservé à la marque et aux réussites).
- Réussites (bonne réponse, choix d'onboarding, arbre de connaissance) : `--ease-overshoot` via le token.
- Prototype : échelle 1:1 jusqu'à 1 600 px, zoom doux (≤ 1,2) au-delà, zoom réduit sous 1 440 px ; les
  déclencheurs de défilement restent calés à toutes les largeurs (mesuré à 390, 1 280 et 1 899 px).

## 7. Animations supprimées, et pourquoi

| Retiré | Pourquoi |
|---|---|
| Reflet sur le bouton principal toutes les 6,5 s | boucle sans but, effet « template SaaS » ; le reflet reste au survol |
| Déformation + rotation des halos (`.orb`, `.lvl-orb`, `.ls-orb`, `.t-blob`, `.m-shape`) | décoratif, permanent, repaint d'un flou à chaque image ; les éléments restent visibles, figés |
| Animation GSAP de la modale dans `anim.js` | doublon de `motion.js` sur le même élément |
| Croissance de la pousse au défilement (prototype) | demandé : pas de scroll sur le hero ; remplacée par une arrivée |

## 8. Performances

Boucles infinies de `styles.css` : 49 → 37 (celles qui restent : Pousse et sa marque, indicateurs d'attente,
aurore lente, coupées en mouvement réduit). Plus de flou déformé en continu. GSAP ne mesure plus de transforms sur
des pages masquées (bug trouvé : il réinsérait des nœuds et déplaçait les espaces des titres). Rendu 3D seulement
quand la scène est visible.

## 9. Accessibilité

Mode calme aligné sur « réduire les animations » partout ; prototype : rien ne bouge en mouvement réduit (états
finaux directs), titres découpés gardent leur texte en `aria-label`, scène 3D en `role="img"` décrite, légende en
boutons `aria-pressed`.

## 10. Tests et build

Pas d'étape de build dans le projet (JavaScript servi tel quel). Lancés après modification, tous verts :
`motion-system` (dont T4 à T8 nouveaux), `data-safety` 16/16, `learning-flow` 21/21, `home-adaptive` 15/15,
`org-shell` 52/52, `org-desktop` 51/51, `site` 22/22, `responsive` (6 largeurs × 17 écrans). Prototype : 5 pages
parcourues jusqu'en bas à 1 899 et 390 px, aucun élément resté invisible, aucune erreur ; séquence du hero mesurée
image par image.

## 11. Audit final

- Cohérence visuelle : toutes les courbes de l'application passent par 6 tokens ; GSAP et CSS parlent la même
  langue ; plus de rebond sur les gestes fréquents.
- Cohérence fonctionnelle : chaque animation restante a un déclencheur réel (action, arrivée, réussite) ; la
  modale n'a qu'une source ; aucune animation ne masque l'information (vérifié : tous les blocs finissent visibles).
- Cohérence technique : observateurs et tweens créés une fois ; scène 3D libérée (`dispose`) ; défilement calé.

## 12. Problèmes restants

- 251 durées en millisecondes encore écrites en dur dans `styles.css` (les courbes sont réglées, les durées le sont
  seulement pour les animations touchées) : passe dédiée à faire.
- Barre latérale Business et pastilles de pagination animées en `width` / `padding-left` (180 ms, à l'action) :
  conservées, l'alternative en `transform` demande de revoir la mise en page.
- Prototype : deux déclencheurs de révélation (`.rv` et `.mo`) aux mêmes valeurs ; contenu aligné à gauche sur les
  très grands écrans ; version téléphone = version ordinateur réduite.
- Modale de l'application translucide dans le navigateur de test (identique avant et après cette passe) : à
  vérifier dans un vrai navigateur.
- GSAP et three.js de l'application viennent de CDN ; illustrations Lottie (600 ms à 2,1 s) toujours en attente de
  validation.
- Non testé : vrais téléphones, Safari, appareils lents.

## 13. Score de cohérence motion : 7,5 / 10

Courbes unifiées, un moteur par élément, boucles inutiles retirées, mode calme complet, tests qui l'empêchent de
régresser. Il manque la normalisation des durées en dur, le passage des deux dernières animations de mise en page
en `transform`, une version mobile du prototype et une vérification sur de vrais appareils.
