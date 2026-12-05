# Arbor · diagnostic motion (phase 1, avant toute modification)

5 décembre 2026. Rien n'a été modifié pour ce diagnostic. Méthode : lecture du code (`styles.css`, `js/*.js`,
`site/`, `prototypes/arbor-site/`), comptages par script, tests existants lancés.

## 1. Ce qu'est le projet

| Partie | Techno | Système de mouvement actuel |
|---|---|---|
| Application Arbor Learning + Business (`index.html`, `js/`, `styles.css`, 5 290 lignes) | JavaScript sans framework, PWA, Tauri pour le bureau | **deux systèmes en parallèle** : `js/motion.js` (classes CSS, transitions) et `js/anim.js` (GSAP 3.12.5 depuis cdnjs) ; plus `js/mascot.js` (WAAPI + boucles CSS), `js/fx.js` (confettis canvas), `js/scene3d.js` (three.js depuis jsDelivr) |
| Site public (`site/`) | HTML + `site.css` + `site.js` | CSS + IntersectionObserver, arbre dessiné au défilement |
| Prototype v4 (`prototypes/arbor-site/`, issu du canevas Claude) | HTML autonome, GSAP + ScrollTrigger, lottie-web, three.js r170 | GSAP timelines, ScrollTrigger, Lottie, scène 3D de l'arbre |

Le dépôt a déjà un Motion Design System documenté (`docs/motion-design-system.md`) : tokens `--ease-*`, `--d-*`,
`--mo-*` dans `:root` de `styles.css`, et un test (`tests/motion-system.js`).

## 2. Inventaire mesuré

| | `styles.css` | `site/site.css` |
|---|---|---|
| `transition:` | 175 | 13 |
| `animation:` | 180 | 10 |
| `@keyframes` | 111 | 6 |
| `cubic-bezier(` écrits en dur hors tokens | 13 (sur 19) | 4 |
| durées en ms écrites en dur | 264 | 41 |
| usages de tokens `var(--d-…)` / `var(--ease…)` | 169 | 17 |
| boucles `infinite` | 49 | 2 |
| transitions sur `width`/`left`/`padding` | 4 | 1 |
| blocs `prefers-reduced-motion` | 32 | 4 |
| `transition: all`, `ease-in` | 0 | 0 |

Tests lancés avant modification : `tests/motion-system.js` **tout vert**, `tests/site.js` **tout vert**,
`tests/responsive.js` **tout vert** (6 largeurs × 17 écrans).

## 3. Problèmes trouvés

### Application (Learning, Business)

1. **Deux moteurs animent la même modale.** `#modal` est à la fois animée par `js/anim.js` (GSAP, échelle .96, 380 ms,
   `power3.out`) et par `js/motion.js` (classe `mo-pop`, 520 ms, courbe à dépassement `cubic-bezier(.2,.9,.25,1.1)`).
   Les deux se superposent à chaque ouverture : c'est le cas le plus net de systèmes concurrents.
2. **Les toasts rebondissent** (`back.out(1.6)` dans `anim.js`) alors que le système réserve le dépassement à la
   marque et aux réussites ; un message d'erreur rebondit lui aussi.
3. **Courbes hors système** : `anim.js` utilise `power3.out` et `back.out` (courbes GSAP) au lieu de `--ease-out` /
   `--ease-out-expo` ; 13 courbes `cubic-bezier` en dur dans `styles.css` (mots, pop, éclosion, feuille, goutte,
   bonne réponse, mascotte, arbre de connaissance) et un `--ease` local (l. 4302).
4. **264 durées en dur** dans `styles.css` : le système a 7 tokens de durée, mais la majorité des valeurs ne les
   utilise pas (dérive : 640 ms, 820 ms, 900 ms, 1 000 ms, 9 s…).
5. **Boucles permanentes** : 49 animations infinies. Celles de Pousse (mascotte) font partie de la marque, mais
   d'autres relèvent de l'effet « template » : reflet qui passe sur les gros boutons toutes les 6,5 s
   (`btn-sheen`), orbes qui tournent ou se déforment (15 à 20 s), flamme de série, halo des médailles.
6. **Mode calme incomplet** : `fx.js` (confettis) et `mascot.js` testent seulement `prefers-reduced-motion`, pas le
   mode calme d'Arbor ; le document de référence dit que les deux doivent avoir le même effet.
7. **Propriétés de mise en page animées** : barre latérale Business (`width`, `padding-left`, 180 ms), points de
   pagination (`width`), un repère (`left`, 520 ms).
8. **Dépendances réseau pour le mouvement** : GSAP (cdnjs) et three.js (jsDelivr) chargés depuis des CDN ; le repli
   existe (rien ne casse hors ligne), mais le mouvement n'est pas le même selon le réseau.

### Site public (`site/`)

9. Halo infini sur l'arbre (`halo 2.6s infinite`), aurore de fond de 50 s en boucle : acceptables (lents,
   coupés en mouvement réduit), à garder sous contrôle.
10. Pastille du sélecteur segmenté : se déplace en `transform` ; seule sa largeur suit en `width` (identique d'un
    bouton à l'autre, sauf au redimensionnement). Correction du premier relevé, qui disait `left`.

### Prototype v4 (ce que tu vois sur GitHub)

11. **Largeur** : la mise en page est dessinée pour 1 440 px. Agrandie, elle paraissait trop zoomée ; affichée telle
    quelle sur un écran de 1 900 px, elle paraît dézoomée (texte petit, grands vides). Il faut une vraie mise à
    l'échelle douce **et** un contenu centré avec une largeur maximale.
12. **Hero sans vie au chargement** : le seul mouvement du hero de l'accueil est piloté par le défilement (la pousse
    grandit en scrollant). Tu n'en veux pas : il faut une chorégraphie d'arrivée et des interactions (pointeur,
    survol), pas du scroll.
13. **Trop de mouvement du même type** : la passe ajoutée hier est presque entièrement « au scroll » (titres, blocs,
    parallaxe). Monotone ; il manque des micro-interactions (boutons, cartes, onglets, tarifs, FAQ, carrousel) et des
    transitions de section variées.
14. Deux systèmes de révélation coexistent dans le prototype (`.rv` en CSS et `.mo` via ScrollTrigger.batch).
15. Les illustrations Lottie (600 ms à 2,1 s) attendent toujours ta validation (exception au « moins de 300 ms »).

## 4. Skills : ce qui est réellement disponible

| Demandé | État |
|---|---|
| GSAP Skills | **disponibles** (`gsap-core`, `gsap-timeline`, `gsap-scrolltrigger`, `gsap-performance`) |
| Web Interface Guidelines | **disponible** (`web-design-guidelines`) + `fixing-accessibility` |
| Motion Performance | **disponible** (`animation-performance`) |
| Design Motion Principles / Micro-interactions | pas de skill de ce nom ; couverts par **`animate`**, **`emil-design-eng`**, **`review-animations`** (Emil Kowalski) |
| Impeccable | pas installé ; dépôt `pbakaus/impeccable` déjà inspecté et utilisé dans une session précédente (lecture seule) |
| React Bits | pas installé ; dépôt inspecté en lecture seule. Arbor n'utilise pas React : les techniques (texte mot à mot, flou à l'entrée, magnétisme) sont transposables, pas les composants |
| Three.js Skills | pas installé ; dépôt `CloudAI-X/threejs-skills` lu (MIT), et le skill `arbor-threejs-scenes` créé hier (non installé) |
| Mobbin | inaccessible : demande ton compte connecté |

## 5. Plan proposé (phases 3 à 9)

1. **Un seul système** : les tokens de `styles.css` deviennent la source unique ; `anim.js` lit les mêmes courbes
   (CustomEase / fonctions de Bézier construites depuis les tokens), plus de `power3`/`back.out` ; la modale n'a
   plus qu'un moteur ; les toasts ne rebondissent plus (sauf succès).
2. **Durées** : remplacer les durées en dur par les tokens quand l'écart est un oubli ; garder (et documenter)
   celles qui sont narratives.
3. **Boucles** : retirer le reflet des boutons et les rotations d'orbes ; garder les boucles de Pousse, coupées en
   mouvement réduit et mode calme ; mode calme branché sur `fx.js` et `mascot.js`.
4. **Mise en page** : barre Business et pastilles en `transform`.
5. **Prototype** : échelle douce + contenu centré (fin du dézoom) ; hero de l'accueil avec une chorégraphie
   d'arrivée (le logo pousse, le titre mot à mot, la tranche se pose et se tourne vers le pointeur) sans aucun
   pilotage au scroll ; micro-interactions variées (boutons magnétiques discrets, cartes qui se soulèvent,
   pastille d'onglet, FAQ, prix qui change, carrousel) ; un seul système de révélation.
6. **Vérifications** : tous les tests existants, nouveaux contrôles (une seule source de mouvement par élément,
   tokens, mouvement réduit), captures réelles, puis audit final et rapport avec score.

Hors périmètre sans ton accord : `main`, déploiement, Supabase, APIs, authentification, règles métier, identité
verrouillée.
