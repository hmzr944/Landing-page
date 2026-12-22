# Arbor V2 : direction artistique

## L'idée : la coupe de bois

On lit l'âge et la santé d'un arbre dans sa coupe. Arbor montre un programme de la même façon : **un cerne par notion**, du cœur vers
l'écorce. Un trait épais tient dans la mémoire, un trait fin s'efface, un pointillé reste à découvrir. Ce dessin existait déjà dans un coin de la page Progression
(`js/cernes.js`) ; il devient la signature du produit. Il est toujours calculé depuis les réponses de l'apprenant. Sans donnée, il n'y a pas de cerne.

- **Produit.** Un programme d'apprentissage qui enseigne, fait pratiquer et revient au bon moment.
- **Caractère.** Posé, précis, vivant.
- **Monde.** L'atelier d'un forestier : écorce, lichen, craie de marquage couleur brique.
- **Moment fort.** L'action du jour, seule surface colorée de l'écran.
- **Signature.** Les cernes.

## Couleur

Le fond est un gris à peine vert, pas un crème. Une seule surface colorée par écran : **lichen**, réservé à l'action principale. **Forêt** sert aux
boutons et aux liens. **Brique**, la craie du forestier, dit une seule chose : « à reprendre ».

| Jeton | Clair | Sombre | Rôle |
|---|---|---|---|
| `--a-fond` | `#F3F5F1` | `#0F1411` | Page |
| `--a-surface` | `#FFFFFF` | `#171E1A` | Champs, fenêtres, feuille de leçon |
| `--a-creux` | `#E7ECE4` | `#202924` | Survol, sélection |
| `--a-trait` | `#D5DCD2` | `#2C3731` | Séparation, bord de champ |
| `--a-encre` | `#16211A` | `#E8EEE9` | Texte |
| `--a-encre-2` | `#47554C` | `#B4C0B8` | Texte secondaire |
| `--a-encre-3` | `#5F6D64` | `#8F9D94` | Légendes |
| `--a-foret` | `#1B5A3E` | `#BFDDA0` | Action, lien, sélection |
| `--a-lichen` | `#D3E3BF` | `#22382B` | L'action du jour |
| `--a-brique` | `#AF3F19` | `#F0916A` | À reprendre |

Contrastes calculés : le plus faible des couples texte et fond prévus ici est à 4,54:1 (légende sur `--a-creux`), au-dessus du seuil de 4,5.
Le sombre a ses propres valeurs, il n'est pas une inversion.

## Typographie

**Schibsted Grotesk**, une seule famille variable (licence SIL OFL), dessinée pour un groupe de presse : des titres qui ont du poids et un texte
qui se lit longtemps. Hébergée avec l'application : plus aucun appel à Google ni à Fontshare.

| Rôle | Taille / interligne | Graisse |
|---|---|---|
| Titre d'écran | 2,25 rem / 1,12 (téléphone 1,75) | 650 |
| Titre de section | 1,25 rem / 1,3 | 620 |
| Texte de leçon | 1,1875 rem / 1,6 | 400 |
| Texte | 1 rem / 1,5 | 400 |
| Légende | 0,875 rem / 1,45 | 450 |

Colonne de lecture : 66 caractères au plus. Pas d'italique, pas de capitales, pas de chasse fixe, pas de surtitre.

## Espace, formes, relief

- Pas de 4 : 4, 8, 12, 16, 24, 32, 48, 72.
- Rayons : 6 (contrôles), 10 (surfaces), 16 (action du jour, fenêtres). Le rond complet est réservé aux points d'état.
- Relief : aucune ombre à plat. Une seule ombre, pour ce qui flotte (fenêtre, menu, notification). Ni verre, ni flou, ni halo.
- Une liste est une liste : lignes séparées par un trait, pas des cartes.
- Points de rupture : 700 (téléphone, tablette) et 1024 (barre latérale).

## Icônes et images

- Phosphor, déjà présent, en 20 px. Une icône accompagne une action ou un état ; jamais un titre.
- Une image doit expliquer. La première est un **levier à manipuler**, dessiné en SVG pour la leçon de démonstration : on déplace le point
  d'appui et l'effort change selon la vraie formule. `js/visuels.js` permet d'en ajouter d'autres, notion par notion.
- Aucune photo d'ambiance, aucune image générée : un générateur payant demanderait une dépense.
- Pousse reste présent là où il aide : dans la notion et la leçon.

## Mouvement

Courbe de sortie `cubic-bezier(0.23, 1, 0.32, 1)` ; panneaux `cubic-bezier(0.32, 0.72, 0, 1)`.

| Quand | Quoi | Durée |
|---|---|---|
| Appui sur un bouton | Échelle 0,97 | 140 ms |
| Changement d'écran | Fondu, sans glissement | 160 ms |
| Étape de leçon | La barre avance, le contenu arrive de 6 px | 240 ms |
| Réponse | Le retour s'ouvre sous le choix | 200 ms |
| Cernes du jour | Se tracent du cœur vers l'écorce, une fois par session | 700 ms au total |

Rien au défilement, rien au clavier, rien en boucle. Retirés : reflet sous la souris, inclinaison, bouton aimanté, onde, fond qui dérive.
Avec « réduire les animations », il reste les changements de couleur.

GSAP reste chargé pour l'espace professionnel et la présentation d'accueil ; ces besoins-ci tiennent en CSS.

## Références étudiées

Écrans vus sur Mobbin le 22 décembre 2026. Rien n'est copié ; voici ce que chacun a appris.

| Référence | Leçon |
|---|---|
| [Brilliant, exercice](https://mobbin.com/screens/f332bf9f-b059-4b2d-89aa-c9226ace3557) et [aide](https://mobbin.com/screens/fa56eca9-cb28-4ed8-bc7b-115d4531df04) | Une barre, un objet, un bouton. L'aide s'ouvre sans quitter l'exercice |
| [Headspace, programme](https://mobbin.com/screens/32da2a59-dfc5-4531-8399-cca202fc29b3) | La suite des séances et une seule action en bas |
| [Canva, sommaire](https://mobbin.com/screens/44bd0c7c-0a81-45a4-9e7e-5c1e9a92ff72) | Un sommaire en lignes se parcourt mieux qu'une grille |
| [Evernote](https://mobbin.com/screens/51d8de51-7e4c-4775-9a55-d78faf93b199) et [Superhuman Docs](https://mobbin.com/screens/9aca0c6e-f9a2-4f36-8e24-92dcb051e5f7) | Barre latérale neutre, le document domine |
| [Imprint, niveaux](https://mobbin.com/screens/ad06f5e2-6510-4da9-bda6-6adfacedb21a) | À éviter : des barres identiques qui ne disent pas quoi faire |
| [Mindvalley, leçon](https://mobbin.com/flows/eb6c75f4-9434-44ec-9568-92e31acc1de0) (15 écrans, 5 vus) | À éviter : « terminé » coché par l'utilisateur, sans preuve |
| [Gemini, apprentissage guidé](https://mobbin.com/flows/a4a5c915-14f6-4b95-88cb-b06992f9989c) (5 écrans, 3 vus) | Une conversation seule ne laisse ni plan ni trace de progrès |

Limite : les deux images d'exemples « à éviter » citées par la directive n'étaient pas lisibles ici ; seules leurs listes écrites ont servi.
