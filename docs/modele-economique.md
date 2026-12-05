# Arbor · modèle économique (état réel et hypothèses)

Ce document décrit ce que le code fait aujourd'hui et sépare clairement les faits des hypothèses. Il n'y a ni paiement, ni clé de paiement, ni transaction.

## 1. Ce qui est en place (faits vérifiés dans le code)

| Élément | Valeur | Source |
|---|---|---|
| Fournisseur d'IA par défaut | API compatible OpenAI, `https://api.groq.com/openai/v1` | `supabase/functions/tutor/index.ts` |
| Modèles | `openai/gpt-oss-120b`, puis `openai/gpt-oss-20b` en secours | idem |
| Quota de dialogue (compagnon Pousse) | 60 échanges par personne et par mois (`TUTOR_MONTHLY_LIMIT`) | `handler.ts` |
| Quota de génération (cours, PDF) | 150 par mois (`genLimit`) | `handler.ts` l. 263 |
| Quota de l'espace professionnel | 400 appels par personne et par mois (`orgLimit`) | `handler.ts` l. 288 |
| Coût enregistré | 0 $ : `PRICE = { input: 0, output: 0 }` (offre gratuite du fournisseur) | `handler.ts` |
| Jetons réels | consignés pour chaque appel dans `ai_calls` (entrée, sortie, modèle) | `ai_record_call` |
| Paiement | **aucun**. La page Tarifs l'affiche : « le paiement en ligne n'est pas encore ouvert : rien ne vous est facturé aujourd'hui ». | `site/src/tarifs.html` |
| Différence entre offres | **aucune côté serveur** : les quotas sont les mêmes pour tous | `handler.ts` |

Apprendre seul, sans compte, ne coûte rien au serveur. Les cours, les révisions et le moteur de maîtrise tournent sur l'appareil. Seuls le compagnon, la génération et Business appellent le modèle.

## 2. Coût par utilisateur : hypothèses à vérifier

Tarif public de gpt-oss-120b chez Groq, retenu comme ordre de grandeur : **0,15 $ par million de jetons en entrée et 0,60 $ par million en sortie**. Ce tarif n'a pas été vérifié pendant ce lot ; il faut le confirmer sur la page du fournisseur avant toute décision.

| Usage (au quota, pire cas) | Jetons par appel (hypothèse) | Coût par mois |
|---|---|---|
| 60 dialogues | 3 000 en entrée, 600 en sortie | ≈ 0,05 $ |
| 150 générations | 8 000 en entrée, 2 500 en sortie | ≈ 0,41 $ |
| 400 appels Business | 4 000 en entrée, 1 500 en sortie | ≈ 0,60 $ |

**Lecture**
- Un apprenant qui atteint tous ses quotas coûte moins de 0,50 $ par mois.
- Une personne Business qui atteint tous ses quotas coûte environ 1,05 $ par mois, Learning compris.
- Face à 6,99 € (Learning Plus) et 7 € par utilisateur actif (Business), la marge brute sur l'IA est large, même avec un écart de ×3 sur ces hypothèses.
- Le vrai risque est le **plafond de débit** de l'offre gratuite du fournisseur (erreurs 429 en pic). Le code le gère avec des essais répétés, puis le modèle de secours.

**À mesurer pendant le pilote**
- Requête sur `ai_calls` : jetons moyens par mode et part des personnes qui atteignent un quota.
- Avec ces chiffres, on remplace les hypothèses ci-dessus.

## 3. Incohérences à trancher avant d'ouvrir le paiement

1. **« Learning Plus » ne débloque rien** (B-02, J-01). Il faut des quotas par offre côté serveur, par exemple une colonne `plan` sur le profil, lue par `usedThisMonth` et le contrôle de limite.
2. **Learning gratuit : « Quelques générations de parcours par mois »**, alors que le serveur en accorde 150. Il faut soit baisser `genLimit` pour le gratuit, soit changer le texte.
3. **« Synchronisation entre appareils, dès sa sortie »** dans Plus : la promesse est honnête (« dès sa sortie »), mais la fonction n'existe pas encore (B-01).
4. **Business, « 7 € par utilisateur actif »** : la notion d'utilisateur actif n'est pas calculée. Proposition : une personne qui a au moins un appel ou une réponse dans le mois, à partir d'`ai_calls` et des réponses de diagnostic.

## 4. Ce qui reste exclu de ce lot (règles du propriétaire)

- Aucun prestataire de paiement intégré.
- Aucune clé créée.
- Aucune transaction.
- Aucune modification des secrets ou des quotas de production.
- Aucun faux tunnel d'achat : les boutons de la page Tarifs mènent à « Commencer gratuitement » ou au contact.
