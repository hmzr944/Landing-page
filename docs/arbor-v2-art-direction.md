# Arbor V2 : direction artistique

Version 3, 29 décembre 2026. Les versions précédentes (à plat, puis lumière et verre, puis un paysage par espace) ont été écartées par le propriétaire :
trop de couleurs, et des motifs en fond qui n'apportaient rien. Celle-ci suit sa demande : un seul thème clair, une couleur et sa teinte, du mouvement utile.

## L'idée : un vert, sa teinte claire, et un arbre

- **Une couleur.** Le vert `#15694A` porte les actions et ce qui est acquis. Sa teinte claire porte la page et les repos. Le rouge brique ne sert qu'aux
  erreurs et à « à revoir ».
- **Fonds unis.** Aucun motif, aucun halo, aucun dégradé de fond. La hiérarchie vient de trois plans : la page teintée, la carte blanche, la carte verte.
- **Une seule carte verte par écran** : la prochaine action.
- **Un seul thème, clair.** Il n'y a plus de mode sombre, même sur un téléphone réglé en sombre.
- **Verre.** Seulement sur la barre d'onglets et les commandes du haut, sur téléphone.
- **Signature.** L'arbre : une feuille par notion, calculée depuis les réponses. Il relie les écrans et grandit en fin de leçon.

## Les six skills retenus, et leur rôle

| Skill | Rôle ici |
|---|---|
| Unslop | Règles de design et d'espacement (grille de 4, rayon intérieur = rayon extérieur moins la marge) |
| Apple Design (Emil Kowalski) | Gestes, matières, mouvement |
| Liquid Glass | Construction du verre et ses replis |
| Gstack `design-review` | Audit visuel noté, puis corrections |
| Apple Featuring | Préparation à l'App Store |
| Playwright CLI | Vérification dans un vrai navigateur |

**Conflit assumé.** Unslop et Gstack déconseillent le verre et les boutons en dégradé. Le propriétaire les a demandés. Depuis le
29 décembre, les dégradés sont partis et le verre se limite à la navigation du téléphone. Liquid Glass fixe la limite : du verre sur les commandes, jamais sous un texte long.

## Jetons

Source : `styles-arbor.css` (application) et `site/site.css` (site, une seule feuille).

| Jeton | Valeur | Rôle |
|---|---|---|
| `--a-foret` | `#15694A` | Boutons, liens, sélection, acquis |
| `--a-fond` | `#EDF6F0` | Page |
| `--a-creux` | `#DCEDE3` | Bouton secondaire, icône, piste, sélection douce |
| `--a-surface` | `#FFFFFF` | Cartes, champs |
| `--a-encre`, `-2`, `-3` | `#10231A` `#42564B` `#566A5F` | Texte, secondaire, légende |
| `--a-brique` | `#AF3F19` | Erreur et « à revoir », et rien d'autre |

« Comprise », « Appliquée » et « Retenue » sont trois forces du même vert, de la plus claire à la plus foncée, toujours avec leur nom écrit.

La couleur qu'un apprenant avait choisie pour un programme reste dans ses données, mais elle ne s'affiche plus, et son choix est masqué. L'icône reste.

## Formes et espace

- Rayons : 12 (petits éléments), 20 (listes), 28 (cartes), 36 (carte du jour), capsule complète pour les boutons.
- Espacement : pas de 4. Marge de page 16 sur téléphone, 32 et plus sur ordinateur.
- Zones tactiles : 44 px pour les actions. Exceptions : boutons compacts à 36 px et petites icônes de liste à 32 px.
- Listes groupées, à la manière des Réglages d'iOS : une carte, des filets fins.

## Typographie

Dans Safari (iPhone, iPad et Mac) : la police du système, San Francisco. Ailleurs : **Schibsted Grotesk**, hébergée avec Arbor. Titre d'écran 40 px, 32 px
sur téléphone, graisse 700 ; texte 16 à 17 px. Ni l'application ni le site n'appellent plus Google Fonts ou Fontshare.

## Mouvement

Un mouvement répond à une question : d'où je viens, ou qu'est-ce qui vient de changer. Rien ne bouge tout seul, rien n'apparaît au défilement.

| Quand | Quoi | Durée |
|---|---|---|
| Changer d'onglet | Fondu court, la pastille glisse ; les barres ne bougent pas | 240 ms |
| Ouvrir un programme, une leçon | L'écran arrive de la droite ; au retour, il repart vers la droite | 300 à 340 ms |
| De la liste au programme, et retour | L'arbre fait le trajet d'un écran à l'autre | 420 ms |
| Premier affichage de l'arbre du jour | Le tronc monte, les branches se tracent, les feuilles s'ouvrent depuis leur attache | 1,5 s au plus, une fois par session |
| Une notion change d'état | Sa feuille seule s'ouvre à nouveau | 620 ms |
| Leçon | La carte suivante vient de la droite ; juste : elle se pose ; faux : elle dit non | 260 à 320 ms |
| Fin de leçon | L'arbre du programme, avec les feuilles que l'on vient de gagner (il remplace le trophée doré et les confettis) | 620 ms par feuille |
| Mes progrès | Les anneaux se remplissent une fois | 700 ms |
| Appui sur un bouton | Échelle 0,96 | 160 ms |
| Feuille du bas | Suit le doigt ; un geste vif la ferme | selon le geste |

`transform` et `opacity` seulement, sauf le tracé des branches et des anneaux. « Réduire les animations » et le mode calme coupent tout. Sans l'API
View Transitions (anciens navigateurs), l'écran change sans trajet.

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

## Le site (29 décembre 2026)

Demande : tout changer, simple et moderne, verre pour les boutons et la barre, dégradé, animations GSAP.

- **Un seul dégradé**, du vert profond à la page. Il porte l'ouverture, la fin et le panneau d'équipe. Le reste est uni, sans motif.
- **Le verre** sert à ce qui flotte ou se touche : la barre, les boutons, l'invite, le menu. Le contenu reste à plat.
- **Une idée par écran** : l'accueil passe de douze sections à huit. Les extraits, les mesures et la méthode sont réunis ; les trois cartes de définition sont devenues la légende de l'arbre.
- **Couleurs** : un vert et sa teinte claire ; le brique dit seulement « fragile ». L'arbre 3D suit la même règle.

| Mouvement (GSAP) | Ce qu'il montre |
|---|---|
| Ouverture | L'ordre de lecture, une fois ; l'invite est là tout de suite |
| Écran de l'accueil | Il se redresse quand on descend vers lui |
| Scène de l'arbre | Quatre étapes ; l'arbre pousse avec le défilement, puis les notions fragiles restent seules en couleur |
| Surlignage | Les mots retrouvés dans la source |
| Équipes | Proposée, relue, validée, dans cet ordre |
| Barre et boutons | La pastille et le reflet suivent le pointeur |

GSAP 3.15.1 est servi par le site (`site/vendor/`), sans service tiers. Mouvement réduit ou script absent : tout est visible, les quatre étapes sont affichées l'une sous l'autre.

## Lire l'arbre

Feuille vide : à découvrir. Vert moyen : en cours. Pleine : retenue. Contour rouge : à revoir. L'état est aussi écrit, jamais porté par la couleur seule.

Mobbin, écrans étudiés pour cette passe, pour leurs principes et sans copie : parcours d'accueil de
[Nibble](https://mobbin.com/flows/5df9112e-cba3-41a0-bad1-cf6ea08161e6) et [Brilliant](https://mobbin.com/flows/30231b26-5284-4891-b613-193a16c55b2e) ;
premières étapes chez [Strava](https://mobbin.com/screens/9e550f02-8d7a-4e05-be89-aae812901ec4) et
[Monarch](https://mobbin.com/screens/368e875d-7f7c-4cf2-8ede-a3e5d222f127) ; fonds chez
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
