# Synchronisation de l'espace Learning entre appareils (Arbor 5, B-01)

Statut : **implémentée et testée sur la branche de travail, pas en production.** Elle demande la migration
`016_learning_sync.sql` appliquée sur le projet Supabase (voir `docs/arbor-5-actions-proprietaire.md`). Sans elle,
l'activation échoue proprement (message d'erreur, rien n'est perdu ni modifié sur l'appareil).

Elle reprend la proposition de `docs/desktop-origines-et-synchronisation.md` avec deux écarts assumés, expliqués plus bas :
une ligne par **cours** (pas par partie) et un **chiffrement côté serveur seulement** en v1.

## Parcours utilisateur

| # | Étape | Ce que voit la personne | Où |
|---|---|---|---|
| 1 | Elle n'a rien activé | Rien ne part. Ses cours restent sur l'appareil (comportement d'avant). | — |
| 2 | Réglages → Compte (connectée) | Bloc « Synchroniser mes cours entre mes appareils » : ce qui part (cours, progression, journal de réponses, réglages), où (Supabase), chiffré sur les disques mais **pas de bout en bout**, copie gardée avant, arrêt et effacement possibles. | `js/sync.js` `panel()` |
| 3 | « Activer la synchronisation » | Copie complète de l'appareil gardée (IndexedDB `arbor-sync`), puis envoi. État : « À jour · dernière synchronisation le … » (`role="status"`). | `enable()` |
| 4 | Deuxième appareil, déjà utilisé | Même geste. Ses cours restent, ceux du compte arrivent ; rien n'est remplacé (fusion sans base : union). | `syncOnce()` |
| 5 | Usage normal | Synchro au lancement, toutes les 5 minutes, 20 s après une modification, au retour du réseau. Rien à faire. | `start()`, `touched()` |
| 6 | Hors ligne | « Hors ligne : tes changements sont gardés ici et partiront au retour du réseau. » | `sync()` |
| 7 | Même texte modifié sur deux appareils | Les deux versions sont gardées dans la note (l'autre marquée « Version d'un autre appareil »), et le panneau liste les parties concernées. | `SyncCore.mergeSubject` |
| 8 | Cours supprimé sur un autre appareil | Jamais effacé ici sans accord : « Supprimer ici aussi » (copie gardée) ou « Le garder partout » (renvoyé aux autres). | `confirmDelete()`, `keep()` |
| 9 | Arrêter / effacer | « Arrêter sur cet appareil » ; « Effacer la copie en ligne » (les cours restent sur les appareils). « Copie d'avant synchronisation » télécharge la dernière copie gardée, réimportable par « Restaurer un fichier » (Réglages). | `disable()`, `forget()` |

## Ce qui voyage, ce qui reste

- **Voyage** : chaque cours (arbre, notes, points clés, exercices, mémoire FSRS `srs`, estimation BKT `bkt`, résumé
  d'observations `ev`, mesure J+7/J+30, fiche) ; chaque observation du journal (IndexedDB `arbor-db`) ; le profil (XP,
  trophées, statistiques) ; les réglages partagés (objectif, nouvelles cartes, mode calme, mascotte…) et le profil d'accueil.
- **Reste sur l'appareil** : thème, IA locale et son modèle, position de la mascotte, session de connexion.
- Le cours de démonstration intact (« Découvrir Arbor » jamais révisé) n'est pas envoyé : sinon chaque appareil en
  ajouterait une copie.

## Modèle serveur (migration 016)

`public.learning_sync (user_id, kind, item_id, version, rev, deleted, payload, device, updated_at)` ;
`public.learning_sync_heads (user_id, rev)`.

- **RLS** : lecture de ses seules lignes ; aucune écriture directe. Écriture seulement par `sync_push` (security definer).
- **Concurrence optimiste** : chaque élément envoyé annonce la version sur laquelle il se base. Version différente côté
  serveur → refus, le serveur renvoie la sienne ; l'appareil fusionne et renvoie (3 tours au plus par synchro).
- **Révision par personne** (`rev`) : un appareil demande « tout ce qui a changé depuis N » (`sync_pull`, 500 par page).
- **Observations** : immuables ; un renvoi est sans effet (pas de doublon).
- **Suppression** : pierre tombale (`deleted`, contenu effacé du serveur).
- **Limites** : 200 éléments par envoi, 2 Mo par élément, 500 cours et 50 000 observations par personne.
- **Suppression du compte** : tout part avec lui (`on delete cascade`).
- `sync_forget()` : efface toutes ses lignes ; la révision n'est pas remise à zéro.

## Règles de fusion (`js/sync-core.js`)

Fusion à trois voies avec la **base** (dernière version commune, gardée dans IndexedDB). Sans base (première synchro),
rien n'est retiré.

| Donnée | Règle |
|---|---|
| Champ changé d'un seul côté | Ce changement gagne. |
| Notes, explication changées des deux côtés | Les deux gardées, l'autre marquée et signalée. |
| Titre changé des deux côtés | Celui de cet appareil, l'autre signalé. |
| Points clés, exercices | Union sans doublon. |
| Mémoire FSRS, BKT, leçon faite | La révision la plus récente (`last`, `at`). Le journal d'observations, lui, est réuni en entier. |
| Résumé d'observations `ev` | Compteurs additionnés depuis la base ; jours de rappel réunis. |
| Partie supprimée d'un côté, intacte de l'autre | Supprimée (listée dans le rapport, copie gardée avant). |
| Partie supprimée d'un côté, modifiée de l'autre | Gardée. |
| Cours supprimé ici, modifié ailleurs entre-temps | Revient, et c'est dit à la personne. |
| Cours supprimé ailleurs, intact ici | Décision demandée à la personne. |
| Partie déplacée | Le côté qui l'a déplacée gagne ; jamais de boucle, jamais en double. |
| XP, statistiques, compteurs | Les progrès des deux côtés s'additionnent depuis la base ; sans base, le plus grand (jamais doublé). |
| Trophées | Palier le plus haut. |
| Réglages | Clé par clé ; changée des deux côtés : cet appareil. |

## Garde-fous

- Opt-in, désactivé par défaut ; aucun appel réseau avant activation (testé : SE1).
- Copie complète avant la première synchro, avant toute synchro qui modifie un cours ici, et avant une suppression confirmée.
- Un autre compte connecté sur l'appareil : synchro refusée, rien n'est envoyé ni lu (SE24).
- Une erreur au milieu d'une synchro ne touche pas aux données locales ; la suivante reprend (SE18, SE19).

## Tests

- `node tests/sync-core.js` : 19 règles de fusion (compteurs, profil, réglages, notes en conflit, suppressions,
  déplacements croisés, première synchro, idempotence).
- `node tests/db-rls.js` : SY0 à SY13 sur PostgreSQL 16 (RLS, conflits de version, doublons, pierres tombales,
  pagination, limites, anonyme refusé, effacement, suppression du compte).
- `node tests/sync.js` : deux navigateurs, même compte, vraies fonctions SQL (SE1 à SE26) : activation, migration des
  données existantes, édition concurrente, hors ligne puis reprise automatique, coupure en pleine synchro, suppression
  avec confirmation, autre compte, effacement en ligne.

**Non testé** : le bouton « Le garder partout » de bout en bout (sa logique : renvoi du cours avec la version de la pierre
tombale) ; Safari/iOS et l'application Desktop (Tauri) ; de gros volumes (milliers de cours) ; l'API réelle de Supabase
(PostgREST) : le transport est rejoué par psql avec les mêmes fonctions.

## Écarts avec la proposition initiale et décisions ouvertes (à toi)

1. **Chiffrement de bout en bout** : pas en v1. Il empêcherait toute aide côté serveur (et toute récupération si la clé
   est perdue). Le panneau le dit en clair. Décision ouverte : E2E optionnel (clé dérivée d'une phrase secrète) en v2 ?
2. **Granularité** : une ligne par cours plutôt que par partie. Plus simple, moins de requêtes ; la fusion reste
   partie par partie côté appareil. Limite : 2 Mo par cours.
3. **Hébergement UE** : dépend de la région du projet Supabase (à vérifier dans le tableau de bord).
4. **Âge minimum** et mentions d'information (RGPD) : non tranchés ; aucune conformité n'est revendiquée.
5. **Purge des pierres tombales** : aucune pour l'instant (un appareil resté longtemps hors ligne pourrait sinon faire
   revenir un cours supprimé). À décider avec une durée (90 jours proposés).
