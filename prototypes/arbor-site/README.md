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

Bibliothèques incluses (`vendor/`) : GSAP 3 et ScrollTrigger (licence standard GreenSock, gratuite),
lottie-web (MIT), three.js r170 (MIT).
