# Directions artistiques v2 : ce qui est implémenté

Validées le 6 décembre 2026 (planche « Arbor · trois directions artistiques », version 2). Branche
`claude/arbor-design-motion-system-xoegr3`, rien sur `main`, rien en production.

## Amendement du Design Lock : le verre
Avant, le verre fumé était réservé à la navigation, à Pousse et à la barre Desktop. Il devient un système à
quatre niveaux, un seul matériau :

| Niveau | Valeurs | Où |
|---|---|---|
| Verre fumé | flou 28 px, saturation 180 %, dégradé blanc 11 → 3 %, bord 1 px blanc 13 %, reflet interne | navigation, Pousse, fenêtres, toasts, infobulles, légendes 3D du site |
| Voile | remplissage 3 à 8 %, **sans flou** | modules d'ambiance du Bento (objectif, série, semaine, graphiques, portes) |
| Dépoli dense | opaque à 94 %, sans flou | ce qu'on étudie : défi du jour, carte de révision, question |
| Opaque | 100 % | lecture longue, éditeur, cartes empilées (pile du téléphone) |

Règles : au plus trois couches de verre fumé visibles à la fois ; contraste 4,5:1 minimum sur le verre ;
« transparence réduite », « contraste élevé » et navigateurs sans `backdrop-filter` passent en opaque.

Le reste du Design Lock ne change pas : logo, bande forêt et aurore, 3D mate sans sphère, courbes `--ease-out` et
`--ease-drawer`, interface sous 300 ms, pas de surtitres, de numéros décoratifs, d'italique ni de texte en dégradé.

## Fichiers
- `styles-v2.css` : chargé après `styles.css` ; retirer sa ligne dans `index.html` revient à l'état précédent.
- `js/surfaces.js` : pose `html.graphite` ; règle « sève après une séance ».
- `js/cernes.js` : cernes de maîtrise et pile de matières (fonctions pures, données de `js/mastery.js`).
- `js/app.js` : deux insertions seulement (pile sur l'accueil, carte « Tes cernes » dans Progression).
- `prototypes/arbor-site/index.html` : séquence « La graine » (`buildSeed`, `initSeed`, `mountSeed`).
- `tests/surfaces.js` : 27 vérifications.

## « Graphite » (grand écran)
- Application installée (Tauri) et navigateur, à partir de 1200 px, quand le thème résolu est sombre (« Sombre », ou
  « Automatique » avec un système sombre). Choisir « Clair » garde l'apparence claire actuelle. Business ne change pas.
  (Étendu au navigateur le 6 décembre 2026, à la demande : il n'était d'abord visible que dans l'application installée.)
- Fond graphite #16191B, trois halos fixes (sève derrière la barre, aurore, braise), aucune boucle.
- Corrigé au passage : en sombre, le nom « Arbor », le niveau et les boutons du bas de la barre latérale étaient
  écrits en sombre sur sombre.
- Reflet au pointeur : celui qui existait (`.glass::after`, `js/app.js`), teinté sève et visible au survol seulement.
  Tuiles : +2 px au survol (souris).
- Sève : l'anneau du jour et les barres de la semaine se remplissent au premier affichage et au retour d'une séance,
  en 280 ms au plus ; le reste du temps la valeur est là tout de suite.

## Mouvement : les quatre gestes
Ils existaient déjà presque tous dans l'app, ils n'ont pas été réécrits :
- Éclore : modales nées du point touché (`js/motion.js`).
- Pousser : entrée en cascade à la première visite d'un écran (`js/motion.js`, `js/anim.js`).
- Sève : anneau et barres ; nouvelle règle Desktop ci-dessus.
- Noter : touches 1 à 4 ou glisser, la carte prend la couleur de la note et part de son côté en 220 ms (`js/app.js`).

Pas fait : le mode Focus en Flip (la grille qui se replie vers la carte de révision). Le bouton « Focus » actuel
ouvre le minuteur ; changer son rôle est une décision produit à prendre d'abord. GSAP reste en 3.12.5 (pas de
passage à 3.13 dans ce lot : aucun plugin 3.13 n'était nécessaire).

## Site officiel (`site/index.html`) : nouvel accueil
Depuis le 6 décembre 2026, l'accueil du site reprend le prototype en vraie page responsive (le prototype, dessiné pour
1440 px puis rétréci, était illisible sur téléphone) : hero « Apprends n'importe quoi. Garde-le. » avec la pousse qui
sort de la tranche (une fois, à l'arrivée), « La graine » en 3D pilotée par le défilement, « Ce qu'Arbor sait de toi,
cerne par cerne », les six temps d'une notion, « Ce qu'on mesure, et ce qu'on ne prétend pas ». Les sections suivantes
de l'ancien accueil (méthode, supports, étapes avec captures, arbre, sources, Business) restent. Fichiers :
`site/src/index.html`, `site/home.css`, `site/home.js`, `site/seed3d.js`, `site/vendor/three.module.min.js`, images dans
`site/img/`. Test : `tests/site-home.js` (débordement et lisibilité de 390 à 1920 px, défilement, liens, mouvement réduit).

## Site (prototype) : « La graine »
Section épinglée juste après le hero (le hero validé ne bouge pas au défilement). Le défilement pilote la scène :
- 0 à 40 % : la graine s'ouvre, la tige pousse ;
- 40 à 70 % : les feuilles se déplient, les légendes en verre fumé apparaissent ;
- 70 à 100 % : les nervures s'allument, leurs pointes deviennent les notions (maîtrisée, fragile, à découvrir), puis
  le lien « Voir une notion de bout en bout » mène à la démo.

Three.js r170 (déjà embarqué) chargé à l'approche, test WebGL, rendu seulement à la demande, résolution plafonnée à 2×.
Sans WebGL : dessin fixe. Mouvement réduit : plante déjà grande et immobile, seuls les textes changent.

## Téléphone
- Accueil : la semaine en frise fine tout en haut, défi du jour plus compact, puis « Mes matières » en pile de
  cartes opaques (la plus urgente devant, chaque carte ouvre sa matière).
- Progression : « Tes cernes », un cerne par notion, du cœur (maîtrisé, épais) vers l'écorce (à découvrir, pointillé),
  avec une phrase lisible par les lecteurs d'écran.

Pas fait : jardin de l'année, pousse de séance, séance du soir avec compteurs, haptique (app iPhone seulement,
plugin Tauri à confirmer).

## Vérifié, et ce qui ne l'est pas
- Vérifié : suite de tests du dépôt, `tests/surfaces.js`, captures 1440, 1200, 1920 et 390 px, clair et sombre,
  mouvement réduit, contraste élevé, WebGL logiciel (swiftshader) pour la 3D.
- Non vérifié : vrais iPhone et iPad, Safari, application Tauri réelle sous Windows et macOS, GPU faibles.
