# Arbor · rapport motion, second passage (6 décembre 2026)

Suite du premier rapport (`docs/audit-motion-rapport.md`, 7,5/10). Diagnostic de ce passage :
`docs/audit-motion-diagnostic-2.md`. Branche `claude/arbor-design-motion-system-xoegr3` ; `main` non modifiée,
rien déployé, aucune modification de Supabase, des APIs, de l'authentification ou des règles métier.

## 1. État initial (début de ce passage)

Courbes unifiées depuis le premier passage, mais 372 durées écrites en dur dans `styles.css` (valeurs voisines
150 à 420 ms), courbe et flou en dur sur la carte de révision, une feuille qui jaillissait à chaque appui sur un
bouton, 8 boucles décoratives permanentes, deux animations de mise en page, bulle de trophée par-dessus les
onglets sur ordinateur, deux systèmes de révélation dans le prototype et contenu collé à gauche sur grand écran.

## 2. Skills réellement utilisés

`animate` (fréquence, but, propriétés, courbes), `emil-design-eng`, `animation-performance` (flou, `left`),
`gsap-core` / `gsap-scrolltrigger` (prototype), `web-design-guidelines` / `fixing-accessibility` (mouvement réduit,
mode calme). **Mobbin** : 3 recherches après ton passage à l'offre Pro (références dans le diagnostic, § 5).

## 3. Skills indisponibles

React Bits, Impeccable, Three.js Skills : non installés (lus auparavant en lecture seule). Mobbin : refusé avant
l'offre Pro (message « requires a paid plan »), utilisable ensuite.

## 4. Fichiers modifiés

| Fichier | Changement |
|---|---|
| `styles.css` | 180 durées → tokens `--d-*` ; 8 boucles limitées à 2 passages ; pousse du formulaire d'avis en `transform` ; points de pagination sans rebond ; bulle de trophée en bas à droite sur ordinateur |
| `js/app.js` | carte de révision : réponse sans flou, sortie sur `--ease-exit`, couleur de la note avant de partir ; `moTok` / `moMs` lisent les tokens ; mode calme compté comme « réduire les animations » |
| `js/motion.js` | feuille à l'appui réservée aux choix rares |
| `tests/motion-system.js` | contrôles T9 à T13 |
| `tests/motion.js` | A3 mis à jour (la feuille ne vole plus sur une carte de cours : changement voulu) |
| `prototypes/arbor-site/index.html` | un seul système de révélation, centrage sur grand écran, courbes des tokens pour le pointeur |
| `docs/audit-motion-diagnostic-2.md`, `docs/audit-motion-rapport-2.md` | documentation |

## 5. Animations ajoutées

- Carte de révision : la carte prend la couleur de la note (anneau sève pour « Bien », rouge pour « Oublié ») au
  moment où elle part, comme le geste de glisser le faisait déjà (inspiré de Gemini Notebook, Mobbin).

## 6. Animations améliorées

- Durées : 180 valeurs passent par les 7 tokens (120 → `--d-press` ; 150 à 180 → `--d-fast` ; 200 à 250 →
  `--d-ui` ; 260 à 300 → `--d-enter` ; 380 à 450 → `--d-sheet` ; 500 à 550 → `--d-reveal` ; 700 →
  `--d-celebrate`). Écarts de 20 à 40 ms au plus, imperceptibles ; les délais et les durées narratives (boucles
  lentes, aurore, séquences de 600 ms à 9 s) restent écrits et assumés.
- Réponse révélée : sans `filter: blur` (repeint à chaque image), `--d-enter`, `--ease-out`, `--mo-shift`.
- Sortie de carte : `--d-ui` + `--ease-exit` au lieu d'une accélération écrite en dur.
- Bulle « Trophée débloqué » : sur ordinateur, monte en bas à droite (plus par-dessus les onglets ; même place
  que SchoolAI, Mobbin) ; inchangée sur téléphone.
- Pousse du formulaire d'avis : se déplace en `transform` (largeur de la piste en `cqw`), plus en `left`.
- Points de pagination : sans rebond (le dépassement reste réservé à la marque et aux réussites).
- Prototype : les blocs rejoignent la révélation `.rv` (un seul observateur, mêmes valeurs, rejouée à chaque
  page) ; titres mot à mot sans flou ; suivi du pointeur sur `--ease-out` au lieu de `power3` ; contenu centré
  sur une colonne de 1 440 px au-delà de 1 600 px, fonds pleine largeur conservés.

## 7. Animations supprimées, et pourquoi

| Retiré | Pourquoi |
|---|---|
| Feuille à chaque appui sur bouton, carte, onglet | geste le plus fréquent de l'application : un décor répété des dizaines de fois par jour ; l'appui reste marqué (`--mo-press`), la feuille reste sur les choix rares (accueil, premiers pas, objectifs) |
| Répétition sans fin de 8 boucles (bouton « + », reflet et disque des médailles, rang actuel, halo Pousse, épingle recommandée, deux flammes) | attirent l'œil une fois, puis se taisent : 2 passages au lieu d'une boucle permanente |
| Révélation `.mo` + `ScrollTrigger.batch` du prototype | doublon de `.rv` |

## 8. Performances

Plus de flou animé sur la carte de révision ni sur les titres du prototype ; un déplacement en `left` de moins ;
boucles infinies de `styles.css` : 37 → 29 (restent : Pousse et sa marque, chargements, micro en écoute, aurore
verrouillée). Un seul observateur de révélation dans le prototype.

## 9. Accessibilité

`reducedMotion()` de `js/app.js` compte aussi le mode calme (la carte de révision ne bouge plus en mode calme) ;
toutes les nouveautés sont coupées en mouvement réduit ; aucune information n'est cachée (vérifié : tous les blocs
du prototype finissent visibles, aux trois largeurs).

## 10. Tests et build

Pas d'étape de build (JavaScript servi tel quel). Lancés après modification, tous verts : `motion-system` (dont
T9 à T13 nouveaux), `motion` 12/12, `data-safety` 16/16, `learning-flow` 21/21, `home-adaptive` 15/15,
`org-shell` 52/52, `org-desktop` 51/51, `site` 22/22, `responsive`, `feedback` 25/25, `learn` 56/56.
Prototype : 5 pages parcourues jusqu'en bas à 2 560, 1 440 et 390 px, aucun bloc resté invisible, aucune erreur.

Vérifié à l'œil sur captures réelles (1 440 × 900, animations actives) : bulle de trophée en bas à droite, carte
de révision qui part avec l'anneau sève ; prototype centré à 2 560 px. Non vérifié par capture : la pousse du
formulaire d'avis (couverte par `feedback` 25/25).

## 11. Audit final

- Cohérence visuelle : courbes et durées d'interface passent par les tokens (contrôles T4 et T9) ; plus de
  rebond hors marque et réussites ; le prototype et l'application utilisent les mêmes valeurs.
- Cohérence fonctionnelle : chaque mouvement restant suit une action, une arrivée ou une réussite ; les décors
  permanents se taisent après deux passages ; la bulle de trophée ne masque plus la navigation.
- Cohérence technique : un moteur par élément, un observateur de révélation, pas de flou animé, `transform` et
  `opacity` partout sauf les deux exceptions documentées.

## 12. Problèmes restants

- Icônes : elles viennent d'unpkg (Phosphor). Bloqué dans l'environnement de test, d'où les icônes vides sur les
  captures ; **ce n'était pas un bug de l'application** (correction de ce que j'avais annoncé). Une copie locale
  rendrait l'application indépendante de ce serveur (et du réseau) : à décider.
- Barre latérale Business (`width`, `padding-left`) et points de pagination (`width`) : toujours animés en
  largeur, au geste, 160 à 220 ms ; le passage en `transform` demande de revoir la mise en page.
- Durées narratives écrites en dur (600 ms à 58 s) et délais : volontaires, pas des oublis.
- Prototype : version téléphone = version ordinateur réduite.
- Learning et Business n'ont pas la même navigation sur ordinateur (structure, hors de ce passage).
- Lottie (600 ms à 2,1 s) : toujours en attente de ta validation.
- Non testé : vrais téléphones, Safari, appareils lents.

## 13. Score de cohérence motion : 8,5 / 10

+1 depuis le premier passage : durées d'interface unifiées et contrôlées, carte de révision alignée sur le
système, décors fréquents retirés, boucles tues, un seul système de révélation, prototype centré. Il manque la
barre Business en `transform`, une vraie version mobile du prototype et des essais sur appareils réels.

## Ce qui a été…

- **Implémenté et testé** : points 4 à 9 ci-dessus.
- **Seulement analysé** : barre Business en `transform`, navigation commune Learning/Business, copie locale des
  icônes.
- **Reste à faire** : point 12.
