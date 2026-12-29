# Arbor V2 : rapport de réalisation

28 décembre 2026, branche `arbor-v2-design`. Rien n'est fusionné ni déployé. `?flags=-v2` rend l'ancienne interface de l'application.

![Téléphone](img/v2-mobile-avant-apres.webp)

![États](img/v2-mobile-etats.webp)

Autres comparaisons : [ordinateur](img/v2-avant-apres-bureau.webp), [téléphone, première version](img/v2-avant-apres-telephone.webp), [site](img/v2-avant-apres-site.webp).

## Ce qui a changé

| Zone | État | Détail |
|---|---|---|
| Aujourd'hui | Terminé | Une carte du jour verte, avec l'arbre du programme, trois suites au plus, un champ pour commencer |
| Mon programme | Terminé | Une carte par programme : son arbre, son état, la notion suivante |
| Mes progrès | Terminé | Compris, appliqué, retenu : trois anneaux sur téléphone, trois cartes sur ordinateur. L'activité est à part |
| Notion, sommaire, carte | Terminé | L'essentiel d'abord, le reste replié |
| Leçon et révision | Terminé | Plein écran sur téléphone ; le retour s'ouvre par le bas, la bonne réponse reste visible |
| Navigation | Terminé | Barre latérale blanche (ordinateur) ; barre d'onglets, retour et titre replié (téléphone) |
| Explorer, Studio, Pratiquer, Compagnon, Arbre, Trophées, Abonnement, Méthode | Partiel | Même style et même navigation ; leur contenu n'a pas été repensé |
| Site public | Terminé | 19 pages au nouveau style, 14 captures réelles refaites |
| Espace professionnel | Non fait | Garde son apparence ; seule la police change |

Sur le site, une section et un bandeau de l'accueil ont été retirés, car leur contenu existait déjà ailleurs sur la page. Aucune fonctionnalité de
l'application n'a été supprimée ni désactivée.

## Fichiers

- `js/v2.js` : les trois espaces, la barre du haut, l'arbre, les anneaux. `js/visuels.js` : le levier à manipuler.
- `js/app.js`, `js/learn.js`, `js/v3-app.js` : branchements, feuille de retour, feuille « Plus » qui suit le doigt.
- `styles-arbor.css` : jetons, puis une couche `arbor` qui neutralise les anciennes feuilles, puis les écrans. Cette couche utilise `!important`, car les
  anciennes feuilles en contiennent plus de 700 ; c'est une dette, à solder en retirant les anciennes feuilles.
- `site/site.css` : le style du site (une seule feuille depuis le 29 décembre).

## Skills

| Skill | Usage |
|---|---|
| Unslop | Lu. Règles d'espacement et de rayons ; passes de correction |
| Apple Design (Emil Kowalski) | Lu. Geste de la feuille, matières, durées |
| Liquid Glass | Lu. Construction du verre et ses trois replis |
| Gstack `design-review` | Lu en partie (phases 1 à 6). Méthode appliquée à la main : l'outil n'est pas installé, aucune note chiffrée n'a été produite |
| Apple Featuring | Lu. Bilan ci-dessous |
| Playwright CLI | Lu et lancé (ouverture, taille, console) ; l'essentiel des captures vient de scripts Playwright |
| Web Design Guidelines (Vercel) | Lu en entier. Audit ci-dessous |

Aussi lus : Impeccable, Taste, `review-animations`. Lus en partie : GSAP, HyperFrames, FuturizeRush. HyperFrames n'est pas intégré : aucun besoin de vidéo ici.

## Audit Vercel

- `js/app.js`, `js/onboarding.js` : quatre champs de date ou d'heure sans `autocomplete`. Corrigé.
- `js/v2.js` : `scroll-margin-top` manquant sous la barre du haut. Corrigé.
- `index.html`, `manifest.webmanifest` : `theme-color` différent du fond. Corrigé.
- `js/spaces.js` : « ? » isolé en fin de titre. Corrigé.
- `transition: all`, zoom bloqué, `touch-action`, `color-scheme`, image sans dimensions visibles : rien à signaler.
- Écart assumé : les titres et boutons gardent les majuscules du français, pas le « Title Case » américain.

## Références et ressources

Mobbin a été consulté les 22 et 28 décembre ; les écrans et ce qu'ils ont inspiré sont dans [la direction artistique](arbor-v2-art-direction.md).
Police Schibsted Grotesk (licence SIL OFL) et icônes Phosphor, hébergées avec Arbor. Aucune image générée ni achetée.

## Vérifications

56 suites automatiques passées le 28 décembre, dont `v2` (32 contrôles) et `responsive` (17 écrans à 320, 360, 390, 768, 1024 et 1440 px : 0 défaut, contre
248 avant cette passe, dont 240 pour des textes d'onglet trop petits). `learning-flow` a d'abord échoué : la barre d'onglets restait cachée à la fin d'une
révision. Le défaut est corrigé et la suite relancée. Les suites touchées par les dernières retouches ont été relancées ; les autres ne l'ont pas été.
Non lancées : `db-rls`, `ai-server`, `production`, `benchmark` et `desktop-shots`, qui demandent un serveur ou un environnement à part.

Contrastes mesurés sur 18 écrans, en clair et en sombre, à 390 et 1440 px (22 décembre) : rien sous 4,5:1, sauf la touche « Entrée » dessinée dans un
bouton, corrigée depuis. Carte du jour remesurée au pixel sur téléphone le 28 décembre : 4,84:1 au plus bas. Navigation au clavier : 22 arrêts vérifiés par largeur, tous avec un contour visible.

**Non vérifié** : un vrai iPhone, Safari, la police San Francisco, VoiceOver, les performances sur un téléphone ancien. Les captures viennent de Chromium.

## App Store : où en est Arbor

Arbor est une application web installable. Un essai iOS existe (simulateur, `.github/workflows/mobile.yml`), jamais signé ni publié.

**Bloquant**
- Compte développeur Apple payant : dépense à décider.
- Abonnement vendu par Stripe : Apple encadre l'achat de contenus numériques dans une application. Règle à vérifier pour la France avant tout envoi.
- Pages légales et politique de confidentialité absentes. L'App Store demande une adresse de politique de confidentialité.
- Risque de refus pour « simple site emballé » : l'application doit apporter plus que le site.
- Aucun essai sur un vrai iPhone.

**À renforcer**
- Taille de texte du système (Dynamic Type) non suivie.
- Notifications de révision natives, widget « révisions du jour ».
- Textes en français seulement.
- iPad : la mise en page fonctionne à 768 px mais n'exploite pas la largeur.

**Atout** : l'arbre, calculé depuis les vraies réponses. C'est une identité, pas une preuve d'unicité.

## Passe « parcours » du 29 décembre 2026 (branche `arbor-v2-parcours`)

Audit de tous les écrans, puis correction des 17 points relevés : voir `arbor-parcours-utilisateur-audit.md`. Les 57 suites automatiques ont été lancées
ensemble ; celles qui échouaient et celles touchées par les dernières retouches ont été relancées et passent, comme `responsive` (17 écrans, 6 largeurs).
Contraste mesuré en clair et en sombre à 390 et 1440 px : rien sous 4,5:1. `production` a été lancée contre une copie locale, après adaptation de ses
contrôles d'ordinateur à la barre latérale. Non lancées : `db-rls`, `ai-server`, `benchmark`, `desktop-shots`.

## Passe « une couleur, du mouvement » du 29 décembre 2026 (même branche)

Demande du propriétaire : plus de mode sombre, plus de motifs en fond, deux couleurs, du motion design, contrôle par les règles d'interface de Vercel.

**Terminé**
- Mode sombre retiré des styles, des réglages et de la barre du navigateur. L'ancien réglage « Nuit » reste dans les données, sans effet.
- Un vert et sa teinte claire dans l'application et sur le site. Rouge brique pour l'erreur et « à revoir » seulement. Paysages, halos, particules et
  dégradés de fond retirés. Trophées et étapes aux mêmes verts.
- Mouvement : passages entre écrans selon la profondeur, arbre partagé entre la liste et le programme, croissance de l'arbre, leçon, anneaux.
- Fin de leçon : l'arbre du programme remplace le trophée et les confettis. Le trophée gagné reste annoncé et visible dans « Trophées ».
- 14 captures du site refaites dans la vraie application, avec des données d'exemple. Celle de la page Mobile montrait un accueil disparu : remplacée.

**Défauts trouvés et corrigés en route**
- La barre n'était opaque, en contraste élevé (ancienne interface), que grâce à une règle du mode sombre.
- Une mauvaise réponse gardait un contour vert.
- L'étape suivante d'une leçon s'ouvrait parfois déjà défilée.
- La légende de « Mon arbre » oubliait les notions découvertes : son total ne correspondait pas aux feuilles.

**Règles Vercel, relues le 29 décembre et passées sur les fichiers modifiés** : pas de `transition: all`, focus visible (corrigé sur une réponse
sélectionnée), mouvement réduit respecté, `transform` et `opacity`, SVG animés sur un groupe avec `fill-box`, animations interruptibles, `theme-color`
égal au fond, listes déroulantes à fond explicite, `overscroll-behavior` dans les panneaux, chiffres alignés, titres équilibrés. Écarts qui restent :
la mascotte a une animation continue (coupée par le mode calme et par « réduire les animations ») et l'aperçu d'une photo choisie n'a pas de dimensions.

**Choix à connaître** : le choix de couleur d'un programme est masqué, car il n'aurait plus d'effet. Les données ne changent pas.

**Vérifications sur la version finale** : 56 suites automatiques passent ; `responsive` passe (lancée en trois parties) ; `production` passe contre une
copie locale ; contraste d'au moins 4,5:1 sur 18 écrans à 390 et 1440 px. Non lancées : `db-rls`, `ai-server`, `benchmark`, `desktop-shots`. Non jugé :
la fluidité sur un vrai iPhone (contrôles faits dans Chromium). Tests du mode sombre remplacés par : l'application reste claire sur un appareil sombre.

## Passe « site vitrine » du 29 décembre 2026 (même branche)

- **Terminé** : les 19 pages du site ont le nouveau style (`site/site.css`, qui remplace cinq feuilles empilées). L'accueil est réécrit ; Tarifs, Télécharger, Mobile et la documentation gardent leur contenu et leurs interactions.
- **Retiré de l'accueil** : la scène 3D de la graine et la tranche de bois. Leur propos est repris par la scène de l'arbre. `js/seed3d.js` et les images restent dans le dépôt.
- **Skills lus** : Vercel Web Interface Guidelines, GSAP (ScrollTrigger, performance).
- **Vérifié** : contraste mesuré sur les pixels et débordements, 6 pages à 1440, 1280, 768, 390 et 375 px ; tests du site mis à jour pour la nouvelle structure ; sans JavaScript ; mouvement réduit.
- **Partiel** : jugé dans Chromium seulement, pas dans Safari ni sur un iPhone.

## Problèmes restants

- Bloquants de lancement de l'audit du 11 décembre : pages légales, vente de Plus en mode test, offre Groq, envoi des e-mails.
- Le parcours n'a pas été observé avec de vrais utilisateurs. Le tuteur et la synchronisation n'ont pas été rejoués contre le vrai serveur.
- La police et le flou n'ont pas été jugés sur un vrai appareil Apple.
