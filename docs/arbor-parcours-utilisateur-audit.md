# Audit du parcours utilisateur, écran par écran

> Mise à jour du même jour : le mode sombre et les paysages décrits plus bas ont ensuite été retirés à la demande du propriétaire. Voir `arbor-v2-art-direction.md`.

29 décembre 2026. Parcours d'un nouveau visiteur sur téléphone (390 × 844), sans compte puis avec données, en clair et en sombre, relevé dans un vrai
navigateur sur la version en ligne (`a7ad264`). Gravité : **A** bloque ou perd la personne, **B** gêne, **C** détail.

## Le parcours

```
Introduction (3 pages) ─ compte ou « Essayer sans compte »
  └ Accueil guidé : comment ? → objectif → précisions → enfin, quel sujet ?
      └ Aujourd'hui ─ leçon ─ révision ─ fin de séance
          ├ Mon programme ─ sommaire ─ notion ─ carte / révision
          ├ Mes progrès ─ arbre, trophées, mesure
          └ Plus ─ Explorer, Studio, Pratiquer, Ma connaissance, Compagnon, Focus, Réglages
```

## Constats

| # | Écran | Ce qui se passe | Gravité | Correction |
|---|---|---|---|---|
| 1 | Introduction | En mode sombre, textes clairs sur fond clair : titre et boutons illisibles | A | Version sombre complète |
| 2 | Introduction | « Une expérience vivante », « Progresse durablement » : des slogans, rien sur le fonctionnement | A | Trois pages qui expliquent : choisir, comprendre, retenir |
| 3 | Accueil guidé | On choisit *comment* apprendre, puis un objectif, puis des précisions. Le sujet n'arrive qu'à la 4e étape | A | Le sujet d'abord ; le reste est facultatif |
| 4 | Aujourd'hui, champ « Que veux-tu apprendre ? » | On tape un sujet, on valide, et un autre formulaire redemande de valider | A | La recherche part tout de suite |
| 5 | Même champ, sans compte | Programme vide créé, puis un écran qui demande un compte, sans barre ni sortie claire | A | Cours construit depuis Wikipédia, comme à l'accueil |
| 6 | Aujourd'hui, premier jour | « Découper le sujet » en grand titre, sans dire que c'est une leçon ni pourquoi | A | L'action est écrite : « Ta première leçon » |
| 7 | Programme d'exemple | Textes périmés (« clé API Claude », « Je maîtrise → statut ») et leçon vide de sens (« Les chapitres du cours ») | A | Réécrit : il apprend à se servir d'Arbor |
| 8 | Aujourd'hui | Pastille rouge « 6 » dès la première seconde, avant d'avoir rien appris | B | Seules les révisions dues comptent |
| 9 | Partout | Les cernes demandent une légende (« en brique », « en pointillé ») | B | Un arbre : une feuille par notion |
| 10 | Menu Plus | Les noms ne correspondent pas aux titres : Explorer / « Que veux-tu apprendre ? », Studio / « Construis tes parcours », Compagnon / « Pose ta question » | B | Le menu dit ce que la page fait |
| 11 | Partout | Rien n'explique à quoi sert l'écran | B | Un bouton « ? » sur chaque écran |
| 12 | Partout | Les espaces se ressemblent ; en sombre tout est presque noir | B | Une couleur et un paysage par espace |
| 13 | Arbre | « Survole une feuille, clique » sur un écran tactile | B | Texte adapté |
| 14 | Mes progrès, vide | Trois anneaux vides, sans dire comment les remplir | B | Première étape indiquée |
| 15 | Réglages | L'avis et la version se trouvent dans « Apparence » | C | Regroupés dans « À propos » |
| 16 | Version | « 53 » affiché en dur | C | Reprend la version publiée |
| 17 | Espace pro hors connexion | Affiche « Mise en route » comme si l'entreprise était vide | B | Dit qu'il n'y a pas de connexion |

Écrans vérifiés sans défaut de compréhension notable : création de compte, révision, leçon d'essai, abonnement, méthode.

## État des corrections (29 décembre 2026)

Les 17 points sont corrigés sur la branche `arbor-v2-parcours`. Deux défauts de plus, trouvés par les tests, sont corrigés : une erreur au double
appui sur « Terminer » en fin de leçon, et l'écran « Rejoindre une équipe » trop large sur téléphone.

Ce que voit maintenant une personne qui arrive : introduction → compte ou essai → « Que veux-tu apprendre ? » → sa première leçon → l'accueil, qui
propose l'étape suivante. L'objectif et le niveau restent disponibles, sans être imposés.

Vérifié par `tests/v2.js` (V33 à V42) : contraste de l'introduction en sombre automatique, pastille, couleur de chaque espace, aide de neuf écrans, noms
du menu, création depuis l'accueil, absence de source, version, première leçon jusqu'au bout. Espace pro hors connexion : `tests/desk2.js` (K07, K08).

## Limites

Relevé fait par moi, pas par de vrais utilisateurs : la compréhension se juge en regardant deux ou trois personnes s'en servir. Les actions
qui demandent un compte (tuteur, génération, synchronisation) n'ont pas été rejouées contre le vrai serveur.
