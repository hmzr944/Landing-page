# PULS : parcours utilisateur complet

Tous les chemins, de la première visite au travail quotidien, avec leurs états d'erreur. Chaque étape renvoie à l'écran ou au fichier qui l'implémente. ✅ : en place et testé. ⚠️ : dépend d'un réglage hors du code.

## Vue d'ensemble

```mermaid
flowchart TD
  V[Visiteur : site public] -->|Demander une démonstration| F[Formulaire demo.html]
  V -->|Essayer la démo en ligne| D[Espace de démonstration app/]
  V -->|Connexion| L[connexion.html]
  F --> FC{Point de collecte branché ?}
  FC -->|oui| FOK[Confirmation : réponse sous 2 jours]
  FC -->|non, préproduction| FNO[Confirmation honnête : demande non transmise, copier]
  FOK --> D
  FNO --> D
  D -->|Créer votre espace| S[connexion.html?mode=signup]
  L -->|Créer un compte| S
  S --> E[E-mail de confirmation]
  E -->|lien| L2[connexion.html : session ouverte]
  L -->|Se connecter| L2
  L2 --> A{Membre d'une entreprise ?}
  A -->|non| O[Créer votre entreprise]
  O --> P[Premiers pas : 6 étapes calculées]
  A -->|oui| C[Configuration ou moteurs]
  P -->|catalogue, établissements, transporteurs, politiques| C
  C --> W[Travail quotidien : Concierge Desk, Thermal Guard, Proof Studio, Carrier Autopsy]
  W -->|Déconnexion| L
```

## Parcours détaillés

### 1. Prospect qui découvre
| Étape | Écran | État |
|---|---|---|
| Comprendre en 10 secondes | Hero : titre sur 2 lignes, sous-titre, deux actions, produit réel | ✅ |
| Explorer | Plateforme, Secteurs (5), Intégrations, Sécurité | ✅ |
| Demander une démonstration | `demo.html` : validation, adresse professionnelle, consentement, préremplissage `?sujet=&secteur=` | ✅ |
| Après l'envoi | Confirmation, puis invitation à essayer la démo | ✅ |
| Envoi réel au CRM | `config.js > leadEndpoint` | ⚠️ non branché, et dit comme tel |

### 2. Prospect qui essaie tout de suite
| Étape | Écran | État |
|---|---|---|
| Entrée directe | « Essayer la démo en ligne » (hero, confirmation du formulaire) ou `connexion.html#demo` | ✅ |
| Démonstration | `app/` : 7 dossiers fictifs, règles réelles des politiques de démo, rôle Collaboratrice (plafond de 60 €) | ✅ |
| Conversion | « Créer votre espace » dans la barre latérale, vers `connexion.html?mode=signup` | ✅ |

### 3. Nouvel utilisateur
| Étape | Écran | État |
|---|---|---|
| Inscription | `connexion.html?mode=signup` : 8 caractères minimum, erreurs en français | ✅ |
| Confirmation de l'adresse | Lien e-mail, retour sur `connexion.html`, ouverture automatique de l'app | ⚠️ Redirect URLs à régler dans Supabase |
| Première entreprise | « Créer votre entreprise » : l'utilisateur devient administrateur, environnement de démonstration | ✅ (API simulée en test) |
| Premiers pas | 6 étapes cochées d'après les données : catalogue, établissement qui expédie, transporteur, délégation active, solutions actives | ✅ |
| Raccourci | « Charger la démonstration » : configuration fictive complète, modifiable | ✅ |

### 4. Membre ajouté par un administrateur
| Étape | Écran | État |
|---|---|---|
| La personne crée son compte | Comme le parcours 3 | ✅ |
| L'administrateur l'ajoute | Configuration, puis Équipe, puis Ajouter un membre (e-mail et rôle) | ✅ |
| Invitation envoyée par e-mail | Non disponible : il faut prévenir la personne hors de PULS | ⚠️ à construire |

### 5. Conseiller au quotidien
| Étape | Écran | État |
|---|---|---|
| Traiter la file | Concierge Desk, raccourcis J, K, 1, 2, 3, R | ✅ en démonstration |
| Dossiers réels | Création manuelle, import et connexions | ⚠️ phases 3 et 4 : sur un compte réel, l'écran le dit et renvoie vers la configuration |

### 6. Sorties et erreurs
| Situation | Comportement | État |
|---|---|---|
| Déconnexion | Session effacée, retour à `connexion.html?out=1` avec message | ✅ |
| Session expirée ou jeton invalide | Retour à `connexion.html?expired=1` | ✅ |
| Base non installée | Message « appliquez les migrations », avec Réessayer et Se reconnecter | ✅ |
| Réseau coupé | Message clair ; application installée disponible hors connexion pour l'interface | ✅ |
| Action interdite par le rôle | Message « Action non autorisée pour votre rôle » ; la base refuse de toute façon (RLS) | ✅ |
| Mot de passe oublié | Lien e-mail, puis formulaire du nouveau mot de passe | ⚠️ même réglage de redirection |

## Écarts connus, par priorité
1. Redirect URLs Supabase : sans elles, la confirmation par e-mail n'aboutit pas (`db/README.md`, section 2).
2. Invitations par e-mail : à construire avec un service d'envoi côté serveur.
3. Changement de mot de passe depuis l'application, et suppression de compte (exigence RGPD) : à ajouter.
4. Dossiers réels : création manuelle et import CSV (phase 3).
