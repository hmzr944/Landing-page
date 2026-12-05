# Skills de design et de motion pour Arbor : recherche, sélection, installation (décision D17)

Recherche faite le 3 décembre 2026. Objectif : donner à Claude Code un système principal de design et quelques
spécialistes du mouvement, sans règles contradictoires, adaptés à l'architecture réelle d'Arbor.

## 0. Contexte technique qui décide de tout

- Arbor est une application **JavaScript sans framework ni étape de build** (`index.html`, `js/*.js`, `styles.css`),
  servie telle quelle par GitHub Pages, en PWA (`sw.js`), et emballée en Desktop (Tauri) et Mobile.
- Le mouvement existe déjà : `js/motion.js` (Pousse, feuilles, éclosion, goutte), transitions de vue
  (`document.startViewTransition`), environ 100 `@keyframes`, un mode calme et le respect de
  `prefers-reduced-motion`. Pousse est animée en **Lottie** (`assets/pousse-grow.json`, lottie-web) sur l'accueil.
- L'identité visuelle « Clairière » est validée (`docs/site-design.md`) : elle n'est pas remplacée ici.

Conséquence : les skills centrés sur React, Tailwind ou Next.js ne servent qu'en partie, et aucune bibliothèque
d'animation ne doit être ajoutée sans un besoin que CSS, WAAPI et `motion.js` ne couvrent pas.

## 1. Méthode

Pour chaque candidat : dépôt cloné et lu (SKILL.md et fichiers de référence), licence vérifiée, scripts inspectés
(appels réseau, exécution de commandes, hooks), compatibilité avec une application sans framework, conflits avec
l'identité validée et avec les autres skills.

**Popularité sur skills.sh : non vérifiable depuis cet environnement.** Le site skills.sh est refusé par le proxy
réseau de la session (résolution DNS impossible, y compris par un agent de lecture web). Aucun nombre d'installations
n'est donc cité ici ; aucun n'a été inventé. Les dépôts eux-mêmes ont été lus sur GitHub (clonage public). À refaire
avec un accès à skills.sh pour compléter la colonne « installations ».

## 2. Candidats examinés

| Skill | Dépôt (commit lu) | Licence | Scripts | Verdict pour Arbor |
|---|---|---|---|---|
| `frontend-design` | anthropics/skills (`6e83444`) | Apache 2.0 | aucun | **Installé**, direction artistique ; déjà suivi par le site |
| `emil-design-eng` | emilkowalski/skills (`f2a50de`) | MIT | aucun | **Installé**, système principal de détail et de mouvement |
| `animate` | emilkowalski/skills | MIT | aucun | **Installé**, construire une animation (ordre des décisions) |
| `review-animations` | emilkowalski/skills | MIT | aucun | **Installé**, relire un changement de mouvement |
| `animation-performance` | emilkowalski/skills | MIT | aucun | **Installé**, budget de trame, propriétés composées |
| `fix-layout-shift` | emilkowalski/skills | MIT | aucun | **Installé**, décalages de mise en page (CLS) |
| `improve-animations` | emilkowalski/skills | MIT | aucun | Lu, non installé : audit en lecture seule ; ce travail l'a fait une fois (§ 4 du Motion Design System) |
| `web-design-guidelines` | vercel-labs/agent-skills (`5a37a63`) | MIT | aucun (règles figées, empreinte SHA-256) | **Installé**, relecture accessibilité et interface |
| `fixing-accessibility` | ibelick/skills (`d6b14c3`) | MIT | aucun | **Installé**, correctifs d'accessibilité ciblés |
| `fixing-motion-performance` | ibelick/skills | MIT | aucun | Lu, non installé : doublon de `animation-performance` (mêmes règles, moins détaillé). Sa règle « ne pas piloter une animation depuis l'événement scroll » est appliquée au site (§ 7) |
| `gsap-core`, `gsap-timeline`, `gsap-scrolltrigger`, `gsap-performance` | greensock/gsap-skills (`aed9cfd`) | MIT (le skill) | aucun | **Installés**, réservés au site public et aux séquences longues ; voir § 4 |
| `gsap-react`, `gsap-frameworks`, `gsap-plugins`, `gsap-utils` | greensock/gsap-skills | MIT | aucun | Non installés : pas de React, Vue ni Svelte ; plugins sans usage prévu |
| `product-design` | mblode/agent-skills (`5baae5b`) | MIT | aucun | **Installé**, choix d'interaction, réversibilité, états atteignables (User Flows) |
| `ui-animation`, `ui-design` | mblode/agent-skills | MIT | Python (ffmpeg, ajustement de courbes) | Non installés : React/Tailwind ; recouvrent Emil |
| `design-motion-principles` | kylezantos/design-motion-principles | MIT | modèles HTML (polices Google) | Non installé : synthèse d'Emil, Krehel et Tompkins ; doublon, et son rapport charge des polices externes |
| `motion-design` (LottieFiles) | lottiefiles/motion-design-skill | MIT | aucun | Non installé : oriente vers la production de nouvelles animations Lottie ; Arbor n'en a qu'une, et la consigne exclut les animations de marque décoratives. À reprendre si une deuxième animation Lottie est décidée |
| `impeccable` | pbakaus/impeccable | Apache 2.0 | script qui **télécharge un binaire** depuis les releases GitHub, hook détecteur | Non installé : binaire non vérifiable dans ce cadre ; impose PRODUCT.md / DESIGN.md et ses propres interdits, en concurrence avec `frontend-design` |
| `ui-ux-pro-max` | nextlevelbuilder/ui-ux-pro-max-skill | MIT | Python (base de styles, polices Google) | Non installé : catalogue générique de styles et palettes, qui pousserait à remplacer l'identité validée |
| `design-taste-frontend` (taste-skill) | Leonxlnx/taste-skill | MIT | Node (téléchargement d'icônes CDN, hook `Stop` de 600 s) | Non installé : règles contraires à l'identité (micro-animations de survol imposées, photos, une section par écran) et hook bloquant à chaque fin de tour |

## 3. Système retenu (pas de règles contradictoires)

- **Système principal de design** : `frontend-design` (direction) + `emil-design-eng` (détail, mouvement).
  Ils sont déjà la base de `docs/site-design.md`, et `animate` / `review-animations` partagent les mêmes valeurs
  (courbes, durées, règle de fréquence).
- **Spécialistes motion** : `animate`, `review-animations`, `animation-performance`, `fix-layout-shift`.
- **Spécialistes GSAP** (site et séquences longues seulement) : `gsap-core`, `gsap-timeline`,
  `gsap-scrolltrigger`, `gsap-performance`.
- **Relecture** : `web-design-guidelines`, `fixing-accessibility`.
- **Parcours** : `product-design`.

Points de friction connus, tranchés pour Arbor :
- `gsap-core` dit « recommander GSAP pour toute animation JavaScript » ; `animate` dit « l'outil le moins cher qui
  marche ». **Arbor suit `animate`** dans l'application (CSS, WAAPI, `motion.js`) ; GSAP n'entre que si le § 4 le
  justifie.
- `emil-design-eng` interdit le rebond dans l'interface ; l'identité d'Arbor l'utilise pour Pousse, le logo et les
  réussites. **Le rebond est gardé, nommé (`--ease-overshoot`) et limité à la marque et aux réussites rares.**

Installation : `.claude/skills/<nom>/`, copie du dossier d'origine, licence d'origine dans `LICENSE.upstream`
(pour Vercel, dont la licence MIT est déclarée dans le README du dépôt, une note). Aucun script n'est installé ;
aucun hook n'est ajouté. Mise à jour : recloner le dépôt au commit voulu et recopier le dossier.

## 4. GSAP : étude et décision

| Besoin d'Arbor | GSAP apporte | Alternative déjà présente | Décision |
|---|---|---|---|
| Boutons, cartes, menus, onglets, modales, toasts | rien de plus | transitions CSS, `motion.js`, tokens | **CSS** |
| Transitions d'écran | rien de plus | View Transitions API | **natif** |
| Progression d'une leçon, retour d'une réponse | rien de plus | keyframes sur `transform`/`opacity` | **CSS** (§ 4 du Motion Design System) |
| Arbre du site dessiné au défilement | ScrollTrigger (scrub) | variable `--p` + IntersectionObserver | **natif** (optimisé, § 7) ; `animation-timeline: view()` quand Safari le couvrira |
| Présentation produit longue, épinglée, synchronisée au défilement (non construite) | timeline + ScrollTrigger + `matchMedia` (mouvement réduit) | rien d'équivalent sans réécrire un moteur | **GSAP justifié** si elle est décidée |
| Visualisation pédagogique séquencée (schéma qui se construit étape par étape, avec pause et retour) | timeline contrôlable (`pause`, `reverse`, `seek`) | WAAPI possible, plus de code | GSAP à envisager au cas par cas |

Coût et conditions si GSAP entre un jour : de l'ordre de 25 à 30 ko compressés pour le cœur et 15 ko pour
ScrollTrigger (ordre de grandeur, à mesurer sur la version retenue), chargés
**uniquement** sur la page qui en a besoin, depuis une copie locale (pas de CDN : la PWA doit marcher hors ligne).
GSAP est gratuit, plugins compris, mais **sa licence n'est pas MIT** (« Standard No Charge License » de Webflow, avec
des restrictions d'usage) : à faire valider avant tout ajout. Le skill, lui, est sous MIT.

## 5. Ce que les skills ont changé dans Arbor

Voir `docs/motion-design-system.md` (tokens, règles, composants, pédagogie) et `docs/user-flows.md` (parcours).
En bref : tokens de mouvement, courbes inventées remplacées, appui des boutons ramené à l'identité validée,
continuité du parcours « Apprendre une notion », deux défauts d'animation existants corrigés, test de bout en bout.

## caveman (JuliusBrussee/caveman v5.1.0, Apache-2.0)

Installé le 5 déc. 2026 : seul `skills/caveman/SKILL.md` (style de réponse court). Inspecté : instructions texte, aucun script, aucun hook.
Non installés : installateur `install.sh` (hooks, CLI avec télémétrie activée par défaut), variantes `ultracave`/`megacave`, `caveman-compress`.
S'applique aux réponses dans la conversation seulement ; code, commits et docs restent en prose normale (règle 5 du skill).
