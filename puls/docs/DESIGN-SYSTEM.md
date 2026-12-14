# PULS : système de design

Source unique : `puls/tokens.css`, chargé par le site public et par l'application. `site.css` et `app/puls.css` ne définissent aucune couleur : ils renvoient aux jetons.

## Règle des 3 couleurs

| Couleur | Valeur | Rôle |
|---|---|---|
| Ivoire | `#F7F3EC` | Fond et surfaces |
| Bordeaux | `#7A1D2B` | Signature : action principale, urgence, action recommandée |
| Charbon | `#1D1B19` | Texte, structure, surfaces sombres |

Toute autre teinte est un mélange de ces trois couleurs (`color-mix`) ou une transparence. Il n'y a ni blanc, ni noir pur, ni gris indépendant. L'ancien « papier » mélangé au blanc et la crème `#EFE8DC` du site, deux couleurs cachées, ont été supprimés : la surface la plus claire est désormais l'ivoire pur, réservé aux éléments surélevés, et le fond de page est l'ivoire teinté de 3 % de charbon.

Cette palette est celle demandée explicitement dans le brief (ivoire et crème, bordeaux profond, noir presque charbon). Elle n'est donc pas un choix par défaut.

### Dérivés et contrastes mesurés (WCAG 2.1)

| Jeton | Composition | Usage | Contraste |
|---|---|---|---|
| `--surface-raised` | ivoire | cartes, champs, menus | |
| `--surface-page` | charbon 3 % | fond de page | |
| `--surface-sunken` | charbon 6 % | zones en retrait, onglets | |
| `--surface-strong` | charbon 10 % | survol, pistes | |
| `--text-1` | charbon | texte principal | 15,5:1 sur ivoire |
| `--text-2` | charbon 74 % | texte secondaire | 6,9:1 sur ivoire |
| `--text-3` | charbon 68 % | **minimum pour tout texte** | 5,6:1 sur ivoire, 5,0:1 sur surface en retrait |
| `--text-on-dark-2` | ivoire 70 % sur charbon | texte secondaire sur fond sombre | 8,1:1 |
| `--accent` | bordeaux | texte et boutons d'action | 9,3:1 sur ivoire |
| `--accent-wash` | bordeaux 8 % | fond d'alerte | bordeaux dessus : 8,1:1 |
| `--accent-on-dark` | bordeaux 45 % | accent sur fond charbon | 6,4:1 |
| `--line-1`, `--line-2` | charbon 12 % et 22 % transparents | traits décoratifs | non soumis au contraste du texte |

Correction apportée : les textes secondaires étaient à 58-60 % de charbon (4,1 à 4,4:1), sous le seuil AA de 4,5:1. Ils passent à 68 % minimum.

### Règles d'usage
- **Bordeaux** : une seule action principale par écran ; urgence et criticité ; le losange de l'action recommandée. Jamais en décoration de fond étendue.
- **Charbon** : structure (tuiles sombres, bulles d'information). Un seul bloc sombre par composition.
- **Les trois niveaux de vérité** se distinguent par la forme, jamais par une quatrième couleur : pastille pleine (fait vérifié), pastille pointillée (risque estimé), losange bordeaux (action recommandée).
- **Thème clair uniquement**, choix de marque. Un thème sombre devra dériver des mêmes trois couleurs.

## Typographie
- **Outfit** pour les titres : graisse 400 à 500, approche serrée (-0,035 à -0,045 em).
- **GT Walsheim** pour le texte et les boutons (licence à déposer dans `fonts/`), avec Figtree en repli.
- **Accent dans un titre** : même famille, graisse 500, en bordeaux. Jamais de changement de police.
- **Titre du hero** : 2 lignes maximum, `clamp(42px, 5.3vw, 78px)`.

## Formes
Les boutons et les puces sont en pilule. Les champs ont un rayon de 10 à 12 px, les cartes 18 px, les cadres produit 22 px.

## Mouvement
| Surface | Intensité | Règle |
|---|---|---|
| Application | 3 / 10 | Retours locaux de 150 à 200 ms, aucune transition plein écran |
| Site | 6 / 10 | GSAP (ScrollTrigger, SplitText), chaque animation est justifiée dans `motion.js` |

Animations du site et leur raison :
- **Titres révélés par lignes** (hiérarchie) : le message passe avant le reste.
- **Produit qui se redresse au défilement** (narration) : l'outil passe au premier plan.
- **Frise de l'incident qui progresse** (narration) : chaque étape s'allume quand la ligne l'atteint.
- **Moteurs en cascade** (hiérarchie) : dans l'ordre de lecture du bento.
- **Visite épinglée sur grand écran** (narration) : la capture reste fixe pendant que les repères défilent.
- **Pouls qui se trace** (identité) : une fois dans le hero, au défilement dans l'appel final.
- **Lignes du simulateur recalculées** (retour d'état) : on voit que le changement a été pris en compte.

Garde-fous :
- Les états de départ sont posés par GSAP. Sans la bibliothèque, ou avec `prefers-reduced-motion`, rien n'est masqué.
- Aucun écouteur `scroll` : tout passe par ScrollTrigger.

## Contrôle anti-slop (skill design-taste-frontend)
Vérifié sur le site :
- Aucun tiret cadratin.
- Aucune étiquette en surtitre, aucune numérotation de section.
- Aucun indicateur de défilement, aucune pastille décorative.
- Une seule intention par libellé d'action (« Demander une démonstration », « Essayer la démo en ligne », « Découvrir la plateforme »).
- Captures réelles du produit, aucune fausse interface en `div`.
- Le hero tient dans l'écran.
