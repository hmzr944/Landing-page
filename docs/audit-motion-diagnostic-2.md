# Arbor · diagnostic motion, second passage (6 décembre 2026)

Suite de `docs/audit-motion-diagnostic.md` et `docs/audit-motion-rapport.md` (premier passage, 7,5/10) : rien n'est
refait, on mesure ce qui reste. Rien n'a été modifié pour ce diagnostic. Méthode : comptages par script sur
`styles.css`, `site/site.css`, `js/*.js` ; captures réelles à 1440 × 900 (Playwright, données simulées) ;
inspection en direct des animations (`getAnimations`, tweens GSAP).

## 1. Acquis du premier passage (vérifiés aujourd'hui)

| | Avant | Aujourd'hui |
|---|---|---|
| Courbes `cubic-bezier` en dur dans `styles.css` | 13 | **0** |
| Usages de tokens `var(--d-…)`, `var(--ease…)`, `var(--mo-…)` | 169 | 290 |
| Boucles infinies | 49 | 37 |
| Moteurs sur la modale | 2 | 1 |
| Élément animé à la fois par CSS et GSAP (Business, changement d'écran, mesuré) | modale | aucun |

## 2. Ce qui reste

### Application (Learning, Business)

1. **Durées éparpillées : 372 valeurs en dur** dans `styles.css` (les courbes sont réglées, pas les durées).
   Valeurs voisines qui disent la même chose : 150, 160, 180, 200, 220, 250, 260, 280, 300, 320, 360, 380, 400,
   420 ms. Il y a 7 tokens de durée ; la plupart de ces valeurs devraient en être un.
2. **79 transitions sur des courbes génériques** (`ease`, `linear`, `ease-in-out` du navigateur) au lieu des tokens
   Arbor ; la plupart sont des changements de couleur au survol (acceptable : le skill `animate` met `ease` pour la
   couleur), mais pas toutes.
3. **Courbes en dur dans le JavaScript** : la carte de révision (`js/app.js`) sort avec `cubic-bezier(0.4, 0, 1, 1)`
   (une accélération, hors système) et révèle la réponse avec un flou (`filter: blur`, repeint à chaque image).
4. **Une feuille jaillit à chaque appui sur un bouton** (`js/motion.js`, trois sur les gros boutons) : un décor sur
   le geste le plus fréquent de l'application. Le principe de fréquence du système (`docs/motion-design-system.md`,
   § 1) le réserve aux gestes rares.
5. **Boucles encore discutables** (hors Pousse, chargements et aurore verrouillée) : rotation du bouton « + »
   (`.plus-orb`, 5 s), reflet des médailles (`.m-shine`, 4,5 s), disque platine qui tourne, pulsation du rang
   actuel, halo de la carte Pousse active, épingle de la zone recommandée, deux flammes de série. Chacune tourne
   tant que l'écran est ouvert.
6. **Trois animations de mise en page** : barre latérale Business (`width`, `padding-left`), points de pagination
   (`width` avec dépassement), un repère (`left`, 520 ms).
7. **Bulle « Trophée débloqué » sur ordinateur** : elle descend à 70 px du haut, par-dessus les onglets de Learning
   (capture : elle cache « Studio »). Sur téléphone, cet emplacement est libre ; sur ordinateur, non.

### Constaté au passage, hors mouvement (à décider)

8. **Icônes absentes de la barre latérale Business** : les 8 balises d'icône sont vides (0 px de haut, mesuré). Le
   test `org-desktop` A4 vérifie qu'elles existent, pas qu'elles sont visibles.
9. **Learning et Business n'ont pas la même navigation sur ordinateur** (onglets en haut / barre latérale). C'est
   un choix de structure, pas d'animation : hors de ce passage sans ton accord.

### Site public et prototype

10. `site/site.css` : 25 durées en dur, 2 boucles (halo de l'arbre, aurore) : déjà lentes et coupées en mouvement
    réduit.
11. Prototype : deux systèmes de révélation (`.rv` et `.mo`) ; contenu aligné à gauche sur très grand écran ;
    version téléphone = version ordinateur réduite.

## 3. Skills : ce qui a changé

| | État |
|---|---|
| GSAP (core, timeline, scrolltrigger, performance) | disponibles |
| `animate`, `emil-design-eng`, `review-animations`, `animation-performance`, `fix-layout-shift` | disponibles |
| `web-design-guidelines`, `fixing-accessibility`, `frontend-design` | disponibles |
| **Mobbin** | connecté ; refusé d'abord (offre payante requise), puis utilisable après passage à l'offre Pro le 6 décembre. 3 recherches (réussites, cartes de révision, barres latérales), voir § 5 |
| React Bits, Impeccable, Three.js Skills | toujours non installés (lus auparavant en lecture seule) ; `arbor-threejs-scenes` créé, non installé |

## 4. Plan proposé

1. **Échelle de durées** : remplacer les durées en dur par les tokens quand l'écart est un oubli (150/160 →
   `--d-fast`, 200/220/250 → `--d-ui`, 260/280/300 → `--d-enter`, 380/400/420 → `--d-sheet`, 500/520 →
   `--d-reveal`) ; garder et commenter les durées narratives (boucles lentes, aurore, séquences). Contrôle
   automatique pour que le nombre ne remonte pas.
2. **Carte de révision** : sortie sur `--ease-exit`, révélation sans flou, valeurs lues dans les tokens.
3. **Feuille à l'appui** : seulement sur les choix rares (onboarding, accueil) ; plus sur chaque bouton.
4. **Boucles** : arrêter celles du point 5 après une ou deux répétitions (elles attirent l'œil une fois, puis se
   taisent) ; garder Pousse, chargements, micro en écoute, aurore.
5. **Mise en page** : points de pagination en `transform: scaleX` ; barre Business en `transform` si la mise en page
   le permet sans risque, sinon documentée.
6. **Bulle de trophée** : sur ordinateur, sous la barre du haut ou en bas à droite, hors des onglets.
7. **Icônes Business** (point 8) : corriger et rendre le test exigeant (icône visible) — si tu l'acceptes, car ce
   n'est pas une animation.
8. **Prototype** : un seul système de révélation, contenu centré sur très grand écran.
9. Tests existants + nouveaux contrôles, captures réelles, audit final, rapport et score.

Hors périmètre sans ton accord : `main`, déploiement, Supabase, APIs, authentification, règles métier, identité
verrouillée, structure de navigation (point 9).

## 5. Références Mobbin (recherches du 6 décembre 2026)

| Sujet | Écrans | Ce qu'Arbor en retient |
|---|---|---|
| Réussite débloquée | [SchoolAI](https://mobbin.com/screens/0820a022-1e11-4d5d-bc00-216cd6d04ff4), [Canva](https://mobbin.com/screens/9f7aa36b-bb58-4c16-8ea8-221a7ba81939), [Circle](https://mobbin.com/screens/6e6d81bc-8d87-4ff3-81e8-9955d81d0a00), [Brilliant](https://mobbin.com/screens/859877f8-362f-4efd-834c-9792e5bbc3c2) | un trophée est un message en bas de l'écran qui ne couvre ni la navigation ni le contenu ; le plein écran est réservé aux grandes étapes |
| Carte de révision | [Gemini Notebook](https://mobbin.com/screens/34c51558-a1fa-4db3-a2c6-2ec7ef560b06), [raccourcis](https://mobbin.com/screens/7dc4f9af-e719-46e1-8376-667390c7bb68), [The Leap](https://mobbin.com/screens/fbf8c18d-c9bd-43b5-8968-83721a4d88b7) | la carte prend la couleur de la note avant de partir ; la correction s'affiche sur place ; raccourcis visibles (Arbor les affiche déjà : `kbd`) |
| Barre latérale | [HoneyBook](https://mobbin.com/screens/45bc05e0-e55f-4da9-a6b0-67ea0661d47e), [Copilot](https://mobbin.com/screens/ec7052a9-b8da-422c-99e3-a2e3ca742fb1), [Sprig](https://mobbin.com/screens/8c3fa874-81ce-4318-9023-97fc954942e5), [Canny](https://mobbin.com/screens/85ad4765-0a53-48d3-830b-6c30efe3725b) | icône + libellé par rubrique (Arbor l'a déjà ; voir rapport : les icônes manquaient seulement dans l'environnement de test) |
