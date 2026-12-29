# Arbor V2 : direction artistique

Version 2, 22 décembre 2026. La première version, à plat, a été jugée monotone, carrée et sans identité. Celle-ci suit la demande du propriétaire :
un style moderne, proche d'iOS, avec du verre et des dégradés sur la navigation et les boutons.

## L'idée : lumière et verre, et une couleur par programme

- **Lumière.** La page est une lumière douce, verte, bleue et abricot. Sans elle, le verre n'aurait rien à filtrer.
- **Verre.** La navigation et les commandes flottent au-dessus. Elles seules sont en verre.
- **Contenu.** Tout ce qui se lit est posé sur des cartes opaques et arrondies.
- **Couleur.** Chaque programme a la sienne, avec son icône. On la retrouve dans la barre latérale, sur sa carte et dans la carte du jour.
- **Signature.** L'arbre : une feuille par notion, calculée depuis les réponses de l'apprenant (il remplace les cernes depuis le 29 décembre).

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
| Retour d'une réponse (téléphone) | La feuille monte du bas | 340 ms |
| Titre dans la barre (téléphone) | Fondu et 6 px | 180 à 220 ms |
| Arbre du jour | Se trace une fois par session | 700 ms au total |

Sur le site, les titres et les blocs ne sont plus cachés puis révélés au défilement.

## Accessibilité du verre

Trois replis : « réduire la transparence », « augmenter le contraste », et navigateur sans flou. Le verre devient alors opaque. « Réduire les animations »
retire les déplacements.

## Téléphone (28 décembre 2026)

Écrans d'iPhone étudiés sur Mobbin, et la décision que chacun a inspirée. Rien n'est copié.

| Référence | Décision dans Arbor |
|---|---|
| [ElevenLabs](https://mobbin.com/screens/67cbbe26-95bc-4408-8029-3f9126b859a3), [Cal AI](https://mobbin.com/screens/61178e40-0dea-465d-8537-64da93a26343) | Barre d'onglets flottante et bouton « + » rond à côté |
| [The Outsiders](https://mobbin.com/screens/ee550909-e4d5-4508-83ec-8275853dbff9), [Crouton](https://mobbin.com/screens/b3ad203f-f9c3-492d-baf6-55d4e1e788b0) | Grand titre, sans logo ; il passe dans la barre quand on défile |
| [Monzo, accueil](https://mobbin.com/screens/af8c8652-b2d3-453c-9ced-b0e0b9d82124) | Boutons du haut réunis dans une capsule de verre |
| [Monzo, cours](https://mobbin.com/screens/3de45a06-2a6b-412c-8d28-c129deeffa68), [Acorns](https://mobbin.com/screens/c50e439a-6caf-49f2-b34b-028fa4e87eac) | Listes groupées : icône, titre, détail, chevron |
| [Alan](https://mobbin.com/screens/0beb6ddd-93bb-49de-bb61-ce71c2017e76), [Quizlet](https://mobbin.com/screens/4f303c97-3a12-49ee-83ab-97254c04e17b), [Speechify](https://mobbin.com/screens/b8dd9a51-9814-4b51-80a4-3b180ce9f88c) | Le retour d'une réponse s'ouvre par le bas, avec « Continuer » en pleine largeur |
| [Quizlet, accueil](https://mobbin.com/screens/15f84fb7-e67c-4483-b5d5-c5650540b051) | Champ en capsule, une seule reprise mise en avant |
| [Mindvalley, progrès](https://mobbin.com/screens/cce2d6e8-e3ab-4ba5-bec6-ac64814b2243) | À éviter : une grille de compteurs d'activité. Arbor montre trois anneaux de preuves |

Règles propres au téléphone : 44 px au moins pour toute action, textes d'onglet à 12 px, contenu qui passe sous la barre avec un flou progressif,
aucune information donnée par la seule couleur.

## Le thème d'Arbor (29 décembre 2026)

- **Un paysage et une couleur par espace.** Aujourd'hui est vert, Mon programme bleu, Mes progrès ambre. Le haut de l'écran, l'onglet actif et les
  collines disent où l'on est. Elles sont dessinées en SVG, sans image à charger.
- **L'arbre.** Feuille vide : à découvrir. Claire : en cours. Pleine : retenue. Orange : à revoir. L'état est aussi écrit, jamais porté par la couleur seule.
- **Le sombre est une forêt**, pas un noir : `#0A1C15`, `#122B21`, `#1B3A2D`.
- **Règle technique.** Le réglage « Automatique » ne pose pas `data-theme`. Toute règle sombre existe donc aussi dans `prefers-color-scheme: dark`.

Mobbin, écrans étudiés pour cette passe, pour leurs principes et sans copie : parcours d'accueil de
[Nibble](https://mobbin.com/flows/5df9112e-cba3-41a0-bad1-cf6ea08161e6) et [Brilliant](https://mobbin.com/flows/30231b26-5284-4891-b613-193a16c55b2e) ;
premières étapes chez [Strava](https://mobbin.com/screens/9e550f02-8d7a-4e05-be89-aae812901ec4) et
[Monarch](https://mobbin.com/screens/368e875d-7f7c-4cf2-8ede-a3e5d222f127) ; paysage chez
[Pi](https://mobbin.com/screens/36fcfab3-65c9-49e6-8678-40c3c42180ba) et [Calm](https://mobbin.com/screens/6f7e7e51-41d1-4694-bc72-0202e7aac5c1) ;
cartes de parcours chez [Ahead](https://mobbin.com/screens/1ae37391-2ea3-4ad8-89dc-e146f731fce7) et
[Noom](https://mobbin.com/screens/7328d9ae-184b-4cbf-8941-d5ed2d74a1a4).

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
