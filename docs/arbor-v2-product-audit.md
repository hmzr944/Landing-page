# Arbor V2 : audit du produit

22 décembre 2026. Branche `arbor-v2-design`, partie de `arbor-v2-refondation`. Établi en lisant le code et en regardant l'application
tourner en local (Playwright, 1440 et 390 px, données d'essai). L'état de la production et les blocages de lancement sont dans
`audit-lancement-2026-12-11.md` ; ils ne sont pas répétés ici.

## 1. Architecture

| Couche | Réalité |
|---|---|
| Interface | PWA en JavaScript simple, sans étape de compilation. `index.html` charge une soixantaine de scripts globaux dans l'ordre |
| Navigation | Par `#/…`, dans `route()` (`js/app.js`). 17 routes personnelles, plus l'espace professionnel (`#/org/…`) |
| Styles | Quatre feuilles qui se corrigent : `styles.css` (470 Ko), `-v2`, `-v3`, `-web`. Au total : 728 `!important`, 214 dégradés, 86 flous, 127 animations nommées |
| Données | Sur l'appareil (`localStorage` et IndexedDB). Synchronisation facultative par Supabase, protégée par règles d'accès |
| Compte | Supabase Auth |
| Paiement | Stripe en mode test, par la fonction `billing` |
| IA | Fonction `tutor` (Groq). Sans compte, l'application fonctionne sans IA |
| Mémoire | FSRS (`js/srs.js`) ; états des notions dans `js/mastery.js` ; journal de preuves daté |
| Polices | Six familles chargées chez Google et Fontshare : chaque visite leur transmet l'adresse IP |

## 2. Ce que fait l'application

« Vérifié » : vu fonctionner en local ou couvert par une suite de tests. « Serveur » : demande un compte et l'IA ; le code est lu et testé
avec un serveur simulé, pas avec le vrai modèle pendant cet audit.

| Fonction | Où | État | Décision |
|---|---|---|---|
| Créer un sujet (thème, question, objectif) | `#/explorer` | Vérifié | Garder, une seule porte d'entrée |
| Import PDF (texte, pas les scans) | fenêtre | Vérifié | Garder |
| Dicter, photographier, discuter, se tester | portes d'entrée | Vérifié en partie | Garder, présenter en second |
| Fiche d'une notion, points clés, notes, exercices | `#/s/…` | Vérifié | Améliorer : tout y a le même poids |
| Carte du sujet | `#/s/…/carte` | Vérifié | Garder |
| Parcours guidé (situation, explication, exemple, pratique, transfert, bilan) | `#/apprendre/…` | Vérifié avec la fiche d'essai ; génération : serveur | Améliorer : c'est le cœur |
| Mode actif sans compte | `#/apprendre/…` | Vérifié | Garder |
| Révision espacée, confiance, indices | `#/reviser` | Vérifié | Garder |
| Pousse (dialogue, enseigne-moi, mise en situation) | fiche | Serveur | Fusionner dans la notion |
| Compagnon (cherche dans les cours, cite) | `#/compagnon` | Vérifié (recherche) ; rédaction : serveur | Fusionner sous « Chercher dans mes cours » |
| Pratiquer | `#/pratiquer` | Vérifié | Fusionner dans Aujourd'hui, route gardée |
| Studio | `#/studio` | Vérifié | Fusionner dans Mon programme, route gardée |
| Arbre de savoir, vue 3D | `#/connaissance` | Vérifié | Fusionner dans Mes progrès, route gardée |
| Progression, cernes, courbe d'oubli | `#/progression` | Vérifié | Refaire : activité et maîtrise y sont mêlées |
| Mesure de rétention (7 et 30 jours) | `#/mesure` | Vérifié | Garder, lien depuis Mes progrès |
| XP, niveaux, trophées, série | partout | Vérifié | Masquer de la barre, garder dans Mes progrès |
| Partage d'un parcours | lien | Vérifié | Garder |
| Synchronisation | réglages | Testé (serveur simulé) | Garder |
| Abonnement | `#/abonnement` | Mode test | Garder tel quel |
| Business | `#/org/…` | Testé (serveur simulé) | Hors du périmètre visuel |

## 3. Problèmes d'expérience

1. **Huit espaces pour une seule activité.** « Mon espace », « Explorer », « Mon apprentissage », « Studio pédagogique », « Pratiquer »,
   « Ma connaissance », « Compagnon », « Progression ». Sous 1680 px, sept d'entre eux ne sont que des icônes. Le panneau « Aller vite » répète
   ensuite les sept autres dans la page, et le téléphone a encore un autre découpage.
2. **L'accueil ne dit pas quoi faire.** Slogan, champ de recherche, arbre, défi du jour, objectif, série, semaine, graphiques, missions et cinq
   façons d'apprendre se suivent. À 1440 × 900, le bouton principal est coupé par le bas de l'écran.
3. **Activité et maîtrise se confondent.** L'XP et la série sont visibles partout ; la page Progression aligne une dizaine de cartes de même poids.
4. **La leçon montre sa mécanique.** « Remèdes », « Changements de méthode », « Fiche d'essai fabriquée » prennent plus de place que l'explication.
   Sur téléphone, il faut passer huit blocs avant de lire la première phrase.
5. **La fiche ouvre sur des champs vides.** Un programme de 12 notions affiche « Points clés », « Notes », « Exercices » vides avant ses chapitres.
6. **Les noms changent.** Cours, sujet, matière, domaine et parcours désignent la même chose ; Pousse est aussi « Compagnon Arbor ».

## 4. Problèmes visuels

Relevés sur les captures, avec la liste de la directive : pastilles partout, surtitres au-dessus des titres, cartes dans des cartes, verre
dépoli sur chaque surface, halos verts et bandeau en dégradé, fond crème, icône en tuile verte devant chaque titre, reflet et inclinaison
des cartes sous la souris, bouton aimanté, médailles. Aucun élément ne domine ; tout brille un peu.

## 5. Problèmes techniques

- Chaque refonte a ajouté une feuille au lieu d'en retirer une : la même barre est définie quatre fois.
- Un reste de conflit Git (`=======`) est visible dans `styles.css`.
- Du code mort subsiste dans la fiche (`${false ? …}`).
- Une notification de trophée recouvre le titre pendant plusieurs secondes sur téléphone.

## 6. Simplifications retenues

| Avant | Après |
|---|---|
| 8 espaces | 3 : Aujourd'hui, Mon programme, Mes progrès |
| Accueil en cinq blocs | Une action, puis une courte liste |
| 9 états de notion affichés partout | Trois questions : comprise, appliquée, retenue |
| 6 familles de polices externes | 1 famille, hébergée avec l'application |
| Mots multiples | Programme, notion, leçon, révision, Pousse |

Rien n'est supprimé : toutes les routes et toutes les actions restent accessibles, et `?flags=-v2` rend l'ancienne interface.
