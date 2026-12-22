# Arbor V2 : direction artistique

Version 2, 22 décembre 2026. La première version, à plat, a été jugée monotone, carrée et sans identité. Celle-ci suit la demande du propriétaire :
un style moderne, proche d'iOS, avec du verre et des dégradés sur la navigation et les boutons.

## L'idée : lumière et verre, et une couleur par programme

- **Lumière.** La page est une lumière douce, verte, bleue et abricot. Sans elle, le verre n'aurait rien à filtrer.
- **Verre.** La navigation et les commandes flottent au-dessus. Elles seules sont en verre.
- **Contenu.** Tout ce qui se lit est posé sur des cartes opaques et arrondies.
- **Couleur.** Chaque programme a la sienne, avec son icône. On la retrouve dans la barre latérale, sur sa carte et dans la carte du jour.
- **Signature.** Les cernes : un cerne par notion, calculé depuis les réponses de l'apprenant. Sans donnée, pas de cerne.

## Les six skills retenus, et leur rôle

| Skill | Rôle ici |
|---|---|
| Unslop | Règles de design et d'espacement (grille de 4, rayon intérieur = rayon extérieur moins la marge) |
| Apple Design (Emil Kowalski) | Gestes, matières, mouvement |
| Liquid Glass | Construction du verre et ses replis |
| Gstack `design-review` | Audit visuel noté, puis corrections |
| Apple Featuring | Préparation à l'App Store |
| Playwright CLI | Vérification dans un vrai navigateur |

**Conflit assumé.** Unslop et Gstack déconseillent le verre et les boutons en dégradé. Le propriétaire les a demandés. Ils sont donc limités à la
navigation, aux boutons, à la carte du jour et aux grands panneaux du site. Liquid Glass fixe la limite : du verre sur les commandes, jamais sous un texte long.

## Jetons

Source : `styles-arbor.css` (application) et `site/site-verre.css` (site).

| Jeton | Clair | Sombre | Rôle |
|---|---|---|---|
| `--a-fond` | `#EEF3EF` | `#0A0F0D` | Page, sous la lumière |
| `--a-surface` | `#FFFFFF` | `#161D1A` | Cartes, champs |
| `--a-encre`, `-2`, `-3` | `#16211A` `#47554C` `#5F6D64` | `#E8EEE9` `#B4C0B8` `#8F9D94` | Texte, secondaire, légende |
| `--a-foret` | `#15694A` | `#7FD9A8` | Lien, sélection |
| `--a-bouton` | `#23835D` vers `#0F5236` | `#9BECC0` vers `#4DB881` | Bouton principal, onglet actif |
| `--a-brique` | `#AF3F19` | `#F0916A` | « À reprendre », et rien d'autre |
| `--a-verre` | blanc à 66 % | vert nuit à 62 % | Navigation, avec flou de 28 px et saturation de 180 % |
| `--a-reflet` | dégradé à 135° | idem | Liseré de lumière, inégal comme un vrai bord de verre |

Contraste du texte sur le bouton principal, au point le plus clair : 4,69:1 en clair, 6,40:1 au plus bas en sombre.

Couleurs des programmes : vert, rose, orange, sarcelle, bleu, violet, sapin, olive. Elles sont ravivées **à l'affichage** (`js/v2.js`) ; la couleur
enregistrée par l'apprenant ne change pas.

## Formes et espace

- Rayons : 12 (petits éléments), 20 (listes), 28 (cartes), 36 (carte du jour), capsule complète pour les boutons.
- Espacement : pas de 4. Marge de page 16 sur téléphone, 32 et plus sur ordinateur.
- Zones tactiles : 44 px pour les actions. Exceptions : boutons compacts à 36 px et petites icônes de liste à 32 px.
- Listes groupées, à la manière des Réglages d'iOS : une carte, des filets fins.

## Typographie

Dans Safari (iPhone, iPad et Mac) : la police du système, San Francisco. Ailleurs : **Schibsted Grotesk**, hébergée avec Arbor. Titre d'écran 40 px, 32 px
sur téléphone, graisse 700 ; texte 16 à 17 px. Ni l'application ni le site n'appellent plus Google Fonts ou Fontshare.

## Mouvement

| Quand | Quoi | Durée |
|---|---|---|
| Appui sur un bouton | Échelle 0,96 | 160 ms |
| Changement d'onglet (téléphone) | La pastille glisse vers l'onglet choisi | 380 ms |
| Feuille du bas | Suit le doigt ; un geste vif la ferme ; vers le haut, elle résiste | selon le geste |
| Étape de leçon, réponse | La barre avance, le retour s'ouvre | 200 à 240 ms |
| Cernes du jour | Se tracent du cœur vers l'écorce, une fois par session | 700 ms au total |

Sur le site, les titres et les blocs ne sont plus cachés puis révélés au défilement.

## Accessibilité du verre

Trois replis : « réduire la transparence », « augmenter le contraste », et navigateur sans flou. Le verre devient alors opaque. « Réduire les animations »
retire les déplacements.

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
