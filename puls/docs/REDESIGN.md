# Refonte PULS : audit, recherche, décisions

## 1. Audit de départ

- **Architecture conservée** : site statique généré par `site-src/build.py`, application PWA en JavaScript (`app/puls.js`, `app/shell.js`), module Configuration en TypeScript (`app/src/config`), base Supabase avec isolation par entreprise (RLS), fonction serveur IA. Aucune de ces couches n'a été réécrite.
- **Problèmes visuels relevés** : palette ivoire et bordeaux où le bordeaux servait à la fois de marque, d'action et d'urgence ; effets décoratifs permanents (grain, halo, pouls animé, sceau) ; recommandation de geste présentée en cartes sans comparaison des coûts ; aucune palette de commandes ni centre de notifications ; module « Intelligence » absent.
- **Risques** : ne pas casser les règles de délégation, le journal d'audit et les tests d'isolation ; ne rien afficher comme mesuré qui ne l'est pas.

## 2. Recherche (Mobbin)

| Référence | Motif retenu | Où dans PULS |
|---|---|---|
| Linear, liste groupée ([écran](https://mobbin.com/screens/ed670cda-0527-4716-a1a6-0159f12c4f42)) | file groupée par priorité, compteur par groupe | file d'urgence |
| Linear, panneau de propriétés ([écran](https://mobbin.com/screens/f00cc4fb-4083-43fc-a0fb-703a6c4ef771)) | colonne de propriétés à droite du contenu | dossier |
| Expensify, approbation ([écran](https://mobbin.com/screens/7d1e453d-ba51-4419-ad26-393ec10d0d11)) | bandeau d'approbation, fil d'activité | décision, chronologie |
| Remote, règles ([écran](https://mobbin.com/screens/5b8c1fc5-a2a0-4064-9eec-3e22ee6b6596)) | règles en phrases lisibles | politiques de délégation |
| Stripe, transactions ([écran](https://mobbin.com/screens/f706524f-2964-47a5-ba06-4fdf75779e0f)) | puces de filtre, tableaux sobres | filtres, registre Intelligence |
| Tines et Dovetail, palette ([écran](https://mobbin.com/screens/4dfb85c6-2603-4587-aa3b-ae572baea5dd), [écran](https://mobbin.com/screens/2063cf39-0f28-4f52-8856-b7c01edaf704)) | palette groupée, touches en pied | Ctrl K |

## 3. Décisions

- Palette neutre et accents désaturés (voir `DESIGN-SYSTEM.md`), logo noir.
- Geist et Geist Mono à la place d'Outfit et GT Walsheim.
- Le moteur de décision compare huit interventions : coût, délai, éligibilité, validation requise. La recommandation suit la politique et l'échéance du client, pas le coût le plus bas ; l'écran l'explique.
- Un dossier envoyé en validation reste dans la file (filtre « En validation ») au lieu de disparaître.
- Le site raconte : problème, coût caché, limites du ticketing, déroulé en cinq temps, moteurs, secteurs, démonstration, ce que PULS mesure, intégrations, sécurité.

## 4. Vérification avec le skill design-taste-frontend

Contrôles passés : aucun tiret cadratin ni demi-cadratin, aucun sur-titre, aucun indicateur de défilement, un seul libellé par intention d'appel à l'action, hero sur deux lignes avec un sous-titre de 17 mots, images réelles (captures de l'application), mouvement justifié et désactivé en mouvement réduit.

Écarts assumés :
- Pas de mode sombre : le brief de refonte définit une palette claire.
- Le bandeau « PULS en bref » aligne trois colonnes de texte, sans cartes, pour répondre en dix secondes à « quoi, pour qui, ce qui change ».
- Le skill exclut les tableaux de bord de son périmètre : l'application suit le système de design ci-dessus plutôt que ses règles de page marketing.

## 5. Limites

- Les outils demandés « GSAP skill », « Motion Design », « UNSLOP », « Awesome Design », « Hallmark » et « Canvas Design » ne sont pas installés sur ce compte. GSAP est utilisé directement (bibliothèque officielle) ; les autres ont été remplacés par le skill design-taste-frontend et la recherche Mobbin.
- Aucune photographie produit : le générateur d'images disponible consomme des crédits Figma, non utilisé sans accord.
