# PULS : système de design (version 2)

Source unique : `puls/tokens.css`, chargé par le site public et par l'application. `site.css`, `app/puls.css` et `app/app.css` ne contiennent aucune couleur en dur ; un test l'impose (`site-src/test-site.cjs`, contrôle « palette »).

La version 2 remplace la règle des 3 couleurs (ivoire, bordeaux, charbon) par une palette neutre et des accents désaturés, à la demande du brief de refonte. Les anciens noms de variables (`--bordeaux`, `--cream`, `--ink-*`) restent des alias vers les nouveaux jetons pour ne casser aucun module.

## Principes

1. **Le noir agit, le gris nuance, la couleur signale.** Les actions principales et le logo sont noirs. Les accents ne servent qu'aux états (succès, attention, critique, information), jamais à décorer.
2. **Un état ne repose jamais sur la couleur seule.** Chaque statut a aussi un libellé ou une icône (« Responsable », « Délégation », « Mesuré », « Non mesuré »).
3. **La nature d'une information est toujours visible** : fait vérifié, risque estimé, action recommandée, simulé, non mesuré.

## Palette

### Neutres

| Jeton | Valeur | Usage |
|---|---|---|
| `--n-0` | `#FFFFFF` | surfaces surélevées : cartes, champs, menus |
| `--n-50` | `#F8F8F6` | fond de page |
| `--n-100` | `#F2F1ED` | zones en retrait, survol, rail de navigation |
| `--n-200` | `#EAE9E5` | pistes, élément actif sur mobile |
| `--n-300` | `#E6E5E0` | bordures principales |
| `--n-400` | `#DAD9D3` | bordures de champs et de boutons secondaires |
| `--n-500` | `#858580` | **décoratif uniquement** (icônes inactives) : 3,7:1, insuffisant pour du texte |
| `--n-600` | `#696964` | texte discret minimum : 5,5:1 sur blanc, 4,9:1 sur `--n-100` |
| `--n-700` | `#555653` | texte secondaire : 7,4:1 |
| `--n-900` | `#171717` | texte, logo, action principale : 17,9:1 |
| `--n-925` / `--n-950` | `#222320` / `#171816` | surfaces sombres |

Écart avec le brief : le gris `#858580` proposé pour le texte discret n'atteint pas le contraste AA (3,5 à 3,7:1). Il est conservé pour le décor et remplacé par `#696964` pour le texte.

### États

| Rôle | Texte | Fond | Contraste | Libellé associé |
|---|---|---|---|---|
| Critique (rouge éteint) | `#8C4339` | `#F5EDEA` | 6,1:1 | « Prioritaire », « Responsable » |
| Attention (ambre) | `#7A5E28` | `#F5F0E4` | 5,3:1 | « Validation requise », « En attente » |
| Succès (sauge) | `#55654F` | `#EDF0EA` | 5,4:1 | « Délégation », « Mesuré », « Confiance élevée » |
| Information (bleu-gris) | `#5B6873` | `#ECEFF1` | 5,0:1 | « Détecté », « Estimé », « Simulé » |
| Pierre | `#8A8378` | | | barres de graphiques uniquement |

Sur fond sombre : texte `#F8F8F6` (16,8:1), texte secondaire `#A3A39E` (7,0:1).

## Logo

Le cercle noir contenant le tracé du pouls, en blanc, et le mot PULS en noir. Sur fond sombre (page de connexion), la version inverse : cercle blanc, tracé noir. Aucun dégradé, aucune variante colorée. Le tracé n'est pas animé dans l'application.

## Typographie

- **Geist** pour les titres et le texte, **Geist Mono** pour les chiffres, références et horodatages (chiffres tabulaires activés partout).
- Ce choix remplace Outfit et GT Walsheim : une seule famille, plus compacte, mieux adaptée à une interface dense. GT Walsheim n'était de plus pas chargé (police commerciale sans fichier dans le projet).
- Application : 14 px de base, titres de vue 14 px en gras, titre de dossier 22 px. Site : titres 36 à 60 px, poids 500, interlettrage serré.
- Emphase dans un titre : même famille, couleur graphite (`--n-700`), jamais une autre police.

## Géométrie

| Élément | Rayon |
|---|---|
| Étiquettes, touches | 4 px (`--radius-xs`) |
| Boutons, champs, lignes de liste | 6 px (`--radius-sm`) |
| Cartes et panneaux de l'app | 8 px (`--radius-md`) |
| Cadres du site, captures | 12 px (`--radius-lg`) |
| Puces de filtre | pilule |

Ombres réservées aux couches réellement superposées (menus, palette, notifications) : `--shadow-3`. Les cartes posées sur la page n'ont qu'une bordure.

## Mouvement

| Jeton | Durée | Usage |
|---|---|---|
| `--dur-instant` | 100 ms | survol, appui |
| `--dur-fast` | 160 ms | menus, palette, bandeaux |
| `--dur-base` | 220 ms | apparition d'un bloc, sortie d'un dossier de la file |
| `--dur-slow` | 320 ms | barres de score |
| `--dur-reveal` | 700 ms | révélations du site uniquement |

Courbes : `--ease-standard`, `--ease-out` (entrées), `--ease-exit` (sorties). Aucun rebond.

Règles :
- **Application** : retours locaux seulement. Pas d'animation continue, pas de transition plein écran. Un dossier résolu glisse hors de la file ; un dossier envoyé en validation reste en place, marqué.
- **Site** (GSAP, ScrollTrigger, SplitText, dans `motion.js`) : titre du hero révélé mot à mot, chronologie de l'incident éclairée au défilement, moteurs révélés dans l'ordre de lecture. Chaque animation a sa raison écrite en commentaire. Aucun détournement du défilement.
- `prefers-reduced-motion` : tout est visible et statique (testé sur le site et dans l'app).

## Composants de l'application

- **Coquille** : rail groupé (Opérations, Pilotage, Espace), fil d'Ariane, déclencheur de palette (Ctrl K), centre de notifications, menu utilisateur. Sur mobile : barre de navigation basse.
- **Palette de commandes** : modules, dossiers ouverts, actions ; navigation au clavier, `aria-activedescendant`.
- **Notifications** : uniquement dérivées de l'état (validations en attente, dossiers détectés, expéditions à risque). Aucune notification fictive.
- **Concierge Desk** : file groupée par priorité avec exposition financière, dossier en deux colonnes (contenu, propriétés), criticité en quatre axes séparés avec bloc de confiance, moteur de décision en tableau, réponse, chronologie en huit étapes.
- **Intelligence** : registre d'indicateurs où chaque ligne dit sa nature (Mesuré, Simulé, Non mesuré) et sa source.

## Accessibilité

- Cible WCAG 2.2 AA. Contrastes ci-dessus mesurés.
- Focus visible partout (`--focus`), lien d'évitement, dialogues natifs, menus fermables par Échap avec retour du focus.
- Raccourcis : Ctrl K, `/`, J et K, 1 à 5, G puis D, T, P, C, I, F.
