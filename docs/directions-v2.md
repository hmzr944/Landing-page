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
- `js/tree3d.js`, `js/tree3d-app.js`, `js/seed3d.js`, `js/vendor/three.module.min.js` : 3D partagée par le site et l'app.
- `site/site-v2.css` : couche v2 de toutes les pages du site.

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
`site/src/index.html`, `site/home.css`, `site/home.js`, `js/seed3d.js`, `js/vendor/three.module.min.js` (déplacés dans `js/` pour être partagés avec l’app), images dans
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

## Toutes les interfaces en v2 (6 décembre 2026, deuxième passage)
Demande : « je ne veux pas que lorsque je clique sur le lien je me retrouve avec l'ancienne interface ».
- **Site, toutes les pages** (`site/site-v2.css`, chargé par `tools/build-site.js` après `site.css`) : navigation en
  îlot de verre fumé flottant, ouverture de chaque page en bandeau forêt et aurore (accueil, Mobile, Business,
  Télécharger, Tarifs, Sécurité, toute la documentation via `.doc-band`), cartes en dépoli dense, documentation opaque,
  pied de page forêt. GSAP (`site/site.js`) sur toutes les pages, sans boucle : titres mot à mot, blocs qui montent une
  fois (« Pousser »), barre de progression, léger relief au pointeur sur les cartes. Mouvement réduit : rien ne bouge.
- **Accueil du site** : l'ancien arbre SVG est remplacé par « Ton arbre de savoir » en Three.js (`js/tree3d.js`) :
  croissance pilotée par le défilement, la feuille survolée est nommée, trois pastilles mettent un état en avant.
  Exemple illustratif, dit sur la page.
- **Télécharger** : sans version publiée, les boutons ouvrent Arbor Web au lieu de pointer vers un fichier absent.
- **App web, grand écran (≥ 1200 px)** : le navigateur reprend la mise en page de l'application installée (barre
  latérale en verre + Bento) au lieu de l'ancien en-tête à onglets. `js/desktop.js` pose `is-browser` au lieu de
  `is-web` (les règles `html.is-web` de `styles.css` restent dans le fichier, inactives). En sombre : Graphite ; en clair :
  « Clairière » (crème, halos sève/aurore/bois fixes, barre en verre fumé clair, modules en voile, défi du jour en dépoli
  dense). L'aurore animée en boucle de l'ancienne canopée est arrêtée sur grand écran.
- **« Ton arbre » dans Ma connaissance** (`js/tree3d-app.js`) : bouton « Vue 3D » à côté de « Plan ». Three.js n'est
  chargé qu'au clic, après un test WebGL. L'arbre est construit à partir des vraies notions du sujet : une branche par
  chapitre (6 au plus), une feuille par notion (10 au plus par branche) ; couleur = état mesuré (maîtrisée ou exercée ·
  fragile ou à réviser · en cours, découverte ou à découvrir). Survol : nom et état ; clic : ouvre la notion. La pousse
  joue une fois (1,6 s) puis l'image ne se redessine qu'au pointeur. Mouvement réduit : déjà grand. Sans WebGL : le
  bouton est désactivé et l'explique. La vue Plan reste la référence au clavier. Test : `tests/tree3d-app.js`.
- Test ajusté : `tests/motion-system.js` L2 mesurait la limite haute sous une barre horizontale ; avec la barre
  latérale, la limite est 0.

Pas fait dans ce passage : mode Focus en Flip, raccourcis clavier supplémentaires (Ctrl/⌘ 1 à 8 et K existaient
déjà), balayage des cartes de révision sur téléphone au-delà du geste « Noter » existant, frise hebdomadaire mobile
dédiée (la semaine en frise de l'accueil téléphone existe), version iPhone native.

## Accueil v3 : on le manipule (6 décembre 2026, troisième passage)
Demande : rendu moderne en glassmorphism, interactions et animations originales, 3D, motion design, style très espacé,
« pas que du défilement », inspiré de Mobbin. Références Mobbin consultées : Grok (grand titre, faisceau de lumière),
Ghost (objet sur un horizon lumineux), Spline (« drag the cube »), Zaro (invite centrale et suggestions), Phantom
(cartes de verre aux objets flottants), sweetgreen et Framer (cartes qui se retournent ou s'ouvrent), Quizlet et
CapWords (carte de révision à glisser).
- **Hero** : la lumière suit le pointeur ; l'arbre de savoir 3D (exemple illustratif) pousse une fois puis se fait
  tourner à la main (glisser, élan amorti qui s'arrête, flèches du clavier) ; survol = nom et état d'une feuille ;
  invite en verre « Que veux-tu apprendre ? » avec trois suggestions qui s'écrivent au clic : valider ouvre Arbor Web
  sur Explorer avec la question déjà remplie (`#/explorer/<question>`, seul ajout dans l'app : `js/spaces.js`).
  Boutons aimantés (quelques pixels vers le pointeur).
- **« Une révision dure dix secondes »** : trois cartes d'exemple ; clic = retourner, glisser à droite = « Je savais »,
  à gauche = « À revoir » (la carte se teinte selon le côté), boutons et flèches du clavier ; bilan à la fin. Rien
  n'est enregistré, c'est écrit.
- **Bento de verre** : trois cartes sombres (forêt, aurore, braise) ; au pointeur, la carte s'incline et ses étiquettes
  de verre flottent à des profondeurs différentes.
- **États** : trois cartes qui se retournent (maîtrisée, fragile, à découvrir) avec la règle réelle de `js/mastery.js`.
- Couleurs 60 / 30 / 10 : crème et forêt, la sève réservée aux actions et aux états.
- Aucune boucle ; mouvement réduit : arbre déjà grand, aucune inclinaison ni flottement, cartes sans trajectoire.
- Tests : `tests/site-home.js` V1 à V8 (tourner l'arbre, suggestion, invite vers Explorer, retourner et glisser la carte,
  bilan, carte d'état, console).

## Vérifié, et ce qui ne l'est pas
- Vérifié : suite de tests du dépôt, `tests/surfaces.js`, captures 1440, 1200, 1920 et 390 px, clair et sombre,
  mouvement réduit, contraste élevé, WebGL logiciel (swiftshader) pour la 3D.
- Non vérifié : vrais iPhone et iPad, Safari, application Tauri réelle sous Windows et macOS, GPU faibles.

## v3 partout : les autres pages et l'app (6 décembre 2026)

Même règle que l'accueil v3 : chaque section répond à un geste (pointeur, glisser, clic, clavier), aucune boucle,
transform et opacité, mouvement réduit respecté. Couleurs 60/30/10 : crème, forêt, sève.

Références Mobbin consultées : Riverside (bascule mois/année), OpenTable et Dovetail (cartes de prix sur le bandeau),
Craft, TIDAL et hilos (choix de plateforme), Wabi (écrans en arc), Slush et Sana (téléphone objet), Grok (lumière).

| Page | Ce qu'on manipule | Données |
|---|---|---|
| Tarifs | bascule mois/année ; calculateur Business Équipe (curseur, un point par personne active) | prix publiés ; 7 € × personnes ; au-delà de 200 : « sur devis » |
| Télécharger | fenêtre Arbor à faire pivoter (glisser avec élan, flèches) ; clavier d'essai des raccourcis | les huit espaces de `Spaces.NAV`, les raccourcis de `js/desktop.js` ; lecture des versions inchangée |
| Mobile | téléphone à faire tourner (recto, verso) ; écrans en arc (glisser, toucher, flèches) ; choix iPhone/Android | captures réelles ; système reconnu, modifiable |
| Documentation | bandeau à faisceau ; recherche instantanée (touche `/`, sans accents, Entrée ouvre) | titres et rubriques des 15 pages |
| App (clair) | le défi du jour devient l'objet forêt dont la lumière suit le pointeur ; tuiles éclairées et inclinées (3° au plus) ; action principale aimantée ; onde de sève au clic | aucune donnée ni règle modifiée ; Graphite et Business inchangés |

Fichiers : `site/site-v3.css`, `site/site-v3.js` (toutes les pages), `js/v3-app.js` et la fin de `styles-v2.css` (app).
L'aurore du fond du site (`site.css`) tournait en boucle infinie : elle reste désormais posée.
Tests : `tests/site-v3.js` (22 contrôles), `tests/app-v3.js` (14 contrôles), ajoutés aux suites CI.

## App fonctionnelle, écrans et barre latérale (décembre 2026)

Retours : le thème « Nuit » ne s'appliquait pas, le parcours guidé affichait « erreur interne », l'interface restait trop plate.

| Sujet | Changement | Limite connue |
| --- | --- | --- |
| Thème | s'applique dès qu'on le choisit dans Réglages | — |
| Échec de génération | un 500 du serveur devient un message clair, avec le détail technique à part, « Réessayer » et le mode actif (sans serveur) | la cause côté serveur reste à lire dans les journaux Supabase ; le serveur n'est pas modifié |
| Parcours guidé | une seule colonne centrée (référence Mobbin : invites centrées Intercom, Contra), niveau et intention en pastilles (boutons radio natifs) | — |
| Écrans | grands titres, invites Explorer et Compagnon mises en avant, carte de révision agrandie ; entrée du titre à la première visite seulement | — |
| Barre latérale (≥ 1200 px) | panneau flottant, sections « Apprendre » et « S'exercer », pastille active qui glisse, voile de survol, bouton ‹ › qui la réduit en rail d'icônes avec bulles (choix gardé sur l'appareil) | sous 1200 px, la barre du haut et la barre du bas restent inchangées |

Fichiers : `styles-v3.css`, `js/v3-app.js`, `js/spaces.js` (sections), `js/learn.js`, `js/ai.js`, `js/tutor.js`, `js/app.js`.
Tests : `tests/app-fonction.js` (24 contrôles, serveur simulé), ajouté à la CI.

## Icônes embarquées, écrans ordinateur et téléphone réimaginés (décembre 2026)

- **Icônes** : Phosphor 2.1.1 (licence MIT) est servie par l'app (`assets/phosphor`, woff2 seulement, 456 Ko) au lieu d'unpkg. Les icônes s'affichent hors ligne, dans l'app installée et derrière un réseau qui bloque les CDN ; le service worker les met en cache. Le site utilise les mêmes fichiers.
- **Ordinateur** (références Mobbin : Remote, Stripe, Braintrust) : chaque espace a une icône d'espace, une colonne principale et un panneau « À côté » : à faire maintenant (révisions dues, notions fragiles, parcours à construire), la semaine de révisions, les autres espaces. Tout vient des données de l'appareil. Les états vides proposent une action : Studio et Pratiquer listent de vraies notions dont on peut construire le parcours.
- **Téléphone** (références Mobbin : Brainly, Atoms, Venmo, stoic.) : barre d'onglets forêt flottante à cinq entrées (Aujourd'hui, Mes cours, Apprendre au centre, Progression, Plus). « Plus » ouvre une feuille avec les huit espaces, Mode Focus et Réglages : avant, cinq espaces n'étaient pas accessibles depuis la barre du bas. La feuille se ferme avec Échap, le fond, la croix ou un glissé vers le bas, et rend le focus au bouton. Les cartes d'action passent en grille de deux.

Tests : `tests/app-ecrans.js` (18 contrôles), ajouté à la CI.
