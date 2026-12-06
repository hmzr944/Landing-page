# Arbor · prototype du site (design v4)

Prototype interactif exporté du canevas de design : nav en verre, cinq pages (accueil, méthode, business, tarifs,
télécharger), carrousel, illustrations Lottie et l'arbre de savoir en 3D (Three.js + GSAP ScrollTrigger).

- Ce n'est pas le site en production et rien ici n'est branché au produit (pas d'API, pas de compte, pas de paiement).
  Les textes et offres viennent du site actuel ; les écrans montrent des données d'exemple.
- Mise en page conçue pour 1440 px : sur un écran plus large, la page occupe simplement la fenêtre (pas d'agrandissement) ;
  plus étroit, elle est réduite (zoom CSS) et les animations au scroll restent calées (proxy ScrollTrigger).
  Sur téléphone, c'est la version ordinateur réduite.
- À ouvrir via un serveur http (les modules ES ne se chargent pas en `file://`) :
  `python3 -m http.server` à la racine du dépôt, puis `http://localhost:8000/prototypes/arbor-site/`.

Directions v2 (6 décembre 2026) : juste après le hero, une section épinglée « La graine » (`#wseed`, `buildSeed` et
`initSeed`, scène `mountSeed`). Le défilement pilote la croissance (0 à 40 % la graine s'ouvre et la tige pousse, 40 à
70 % les feuilles se déplient et les légendes en verre fumé apparaissent, 70 à 100 % les nervures s'allument et leurs
pointes deviennent les notions), puis un lien mène à la démo « Les six temps d'une notion ». Le hero ne change pas.
Three.js n'est chargé qu'à l'approche de la section, avec test WebGL ; sans WebGL, un dessin fixe reste. Mouvement réduit :
la plante est déjà grande et immobile, seuls les textes changent (fondu). Non testé sur iPhone, Safari ni GPU faibles.

Bibliothèques incluses (`vendor/`) : GSAP 3 et ScrollTrigger (licence standard GreenSock, gratuite),
lottie-web (MIT), three.js r170 (MIT).
