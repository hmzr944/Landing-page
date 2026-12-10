# Arbor Web relié au site (9 décembre 2026)

Demande : sur ordinateur, l'application web doit appartenir au même monde que le site. Même thème, une identité forte,
un positionnement compris tout de suite, sans rien perdre de l'utile.

## Ce qui a été fait (et ce qui ne l'a pas été)

Le flux de travail demandé comporte cinq étapes. Voici ce qui a été réellement fait à chacune.

1. **Références.**
   - Mobbin : fait. Écrans d'accueil d'applications d'apprentissage en mode sombre, et invites centrales d'outils IA.
   - Awwwards et Behance : **non consultés**. Ces deux sites sont bloqués par le réseau de cette session (erreur DNS).
     Il faut autoriser `www.awwwards.com` et `www.behance.net` dans les réglages réseau de l'environnement pour les utiliser.
2. **Figma : non utilisé.** Aucun connecteur Figma n'est branché.
   La direction artistique a été construite directement dans le code. Elle a été validée sur captures réelles
   à 1440, 1100 et 390 px, puis décrite ci-dessous.
3. **Spline, Blender, Recraft : non utilisés.** Aucun de ces outils n'est disponible ici.
   L'objet d'identité est un SVG dessiné par le code à partir des données réelles de l'utilisateur (voir « L'arbre »).
4. **Mouvement.** Fait en CSS (transform et opacité uniquement), sans bibliothèque ajoutée :
   - la pastille de l'onglet actif glisse d'un onglet à l'autre ;
   - les feuilles éclosent une seule fois par session ;
   - rien ne bouge en mouvement réduit.
5. **Intégration.** Faite dans le dépôt :
   - `styles-web.css`, `js/app.js` (`webBand`, `arbreSvg`), `js/v3-app.js` et `js/spaces.js` ;
   - tests dans `tests/web-site-shell.js` (17 contrôles), ajoutés à la CI.

## Références retenues (Mobbin)

| Référence | Ce qu'on en garde |
|---|---|
| [Lindy](https://mobbin.com/screens/64ba27a8-14d8-404e-bf28-34a6b90c2573), [Emergent](https://mobbin.com/screens/b43bf6b2-4424-490c-9495-ff780534568d) | Une invite centrale posée sur un fond d'ambiance : l'application s'ouvre sur une intention, pas sur un tableau de bord. |
| [Perplexity](https://mobbin.com/screens/6ee91718-b057-4e8e-a8b8-ac384fda7b3a), [Copilot](https://mobbin.com/screens/ababd41c-bdce-441b-9fbe-c13ed2dff0e5) | Une question, puis des suggestions en pastilles. |
| [Uxcel](https://mobbin.com/screens/d6544543-94de-4b94-906a-24196d7eb45c) | « Continuer » reste la première action visible. |
| [Duolingo web](https://mobbin.com/screens/08132fb0-0d2c-42e7-8220-d9e7dc431284) | L'objet d'identité est au centre de l'accueil, et c'est lui qui montre la progression. |
| Le site Arbor lui-même | La barre en verre forêt, les bandeaux forêt sur fond crème, la typographie Satoshi + Geist, les couleurs crème / forêt / sève. |

## Direction

- **Navigateur, grand écran (≥ 1024 px) :**
  - L'application quitte la barre latérale de type tableau de bord. Elle reprend la barre en pastille de verre forêt du site.
  - Les huit espaces sont en ligne. L'espace ouvert montre son nom ; les autres gardent leur icône, avec leur nom en infobulle
    et pour les lecteurs d'écran. Tous les noms s'affichent à partir de 1680 px.
  - Le bouton sève « Apprendre un sujet » est placé à droite.
- **Application installée (Windows, macOS) :** elle garde sa barre latérale.
- **Téléphone :** il garde la barre d'onglets du bas.
- **Accueil :** il s'ouvre sur le bandeau du site.
  - À gauche, la promesse « Apprends n'importe quoi. Garde-le. » et la même question que sur le site (« Que veux-tu apprendre ? »),
    qui ouvre Explorer avec le sujet.
  - À droite, l'arbre de l'utilisateur.
  - La carte du jour chevauche le bas du bandeau : l'action principale reste visible sans défiler.
- **Espaces :** chaque espace (Explorer, Pratiquer…) ouvre sur un bandeau forêt pleine largeur, titre en crème, comme les pages du site.
- **Business, « Voyez Arbor en action » :** écran partagé, comme les écrans de connexion.
  À gauche, le bandeau forêt avec la promesse ; à droite, le formulaire.

## L'arbre (objet d'identité, données réelles)

- Il y a une branche par sujet (6 au plus) et une feuille par notion (12 au plus par sujet).
- La couleur de chaque feuille vient de l'état mesuré par `Mastery` :
  - sève : maîtrisée ;
  - or : fragile ou due ;
  - menthe pâle : à découvrir.
- La légende reprend celle du site (Maîtrisée, Fragile, À découvrir) avec les vrais décomptes.
  La description lue par les lecteurs d'écran donne les mêmes nombres.
- L'arbre grandit avec l'apprentissage. Avec peu de notions, c'est une jeune pousse ; il atteint sa taille complète vers 40 notions.
- Rien n'est inventé : sans sujet, l'accueil vide d'origine reste affiché.

## Ce qui ne change pas

- Aucune règle métier, aucune donnée, aucune route, aucun appel serveur.
- Le thème sombre (Graphite) garde ses cartes.
- L'espace professionnel garde sa barre latérale, sauf l'écran de découverte Business décrit plus haut.

## Corrections faites pendant la validation

- **Barre stable au chargement :** la classe `is-browser` ou `is-desktop-app` est posée dès le `<head>`.
  Avant, la barre s'affichait d'abord dans son ancienne forme puis sautait en pilule (décalage de mise en page 0,27 ; il est maintenant de 0,0003).
- **Accueil plus compact :** le bandeau est moins haut et la promesse tient sur deux lignes.
  Sur un écran de 1440 × 900, le bouton « Lancer mon défi du jour » est visible sans défiler.
- **Arbre 3D (Ma connaissance) :** la scène occupe maintenant toute la largeur, donc les feuilles y sont petites.
  Survoler à moins de 22 px d'une feuille la désigne désormais : avant, il fallait toucher sa forme exacte.
- **Tests mis à jour, avec leur raison :**
  - `learn` L10 attend la barre en pilule du site, et non plus la barre latérale.
  - `app-fonction` F16 à F24 vérifient la barre latérale dans l'application installée (simulée), où elle existe toujours.
  - `app-v3` A01 et A02 : sur le web, l'objet forêt est le bandeau. A02b vérifie le contraste de la carte claire posée dessous.
  - `tree3d-app` fait défiler la scène pour l'amener à l'écran, puis balaie plus finement.
