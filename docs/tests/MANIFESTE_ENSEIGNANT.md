# Manifeste de Tests — Parcours Enseignant

> **Périmètre** : Connexion enseignant (`/connexion`) et Espace Enseignant (`(enseignant)` : `/enseignant`, `/enseignant/cours`, `/enseignant/cours/publier`, `/enseignant/exercices`, `/enseignant/eleves`, `/enseignant/eleves/[eleveId]`, `/enseignant/forum`, `/enseignant/messages`).  
> **Compte de test par défaut** : `enseignant@terangascool.sn` / `TerangaProf2026!` (M. Mamadou Ndiaye).

---

## 1. Authentification & Tableau de bord (`/enseignant`) (`ENS-DASH`)

| ID | Priorité | Fonctionnalité | Étapes de test | Résultat attendu | Statut |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **ENS-DASH-01** | P0 | Connexion enseignant | Sur `/connexion`, saisir `enseignant@terangascool.sn` + `TerangaProf2026!`. | Redirection automatique vers `/enseignant` ; `SidebarEnseignant` et `TopBar` affichent *M. Mamadou Ndiaye* (rôle Enseignant). | [ ] |
| **ENS-DASH-02** | P0 | KPIs temps réel | Ouvrir `/enseignant`. | Les compteurs (*Questions à traiter*, *Exercices à corriger*, *Cours publiés*) correspondent aux données réelles retournées par `/api/enseignant/dashboard`. | [ ] |
| **ENS-DASH-03** | P0 | Traitement rapide depuis le dashboard | Cliquer sur une tâche prioritaire (devoir à corriger, question forum ou message privé) pour ouvrir la modale d'action. | Possibilité de noter `/20` + feedback, répondre au forum ou envoyer un message privé ; la tâche disparaît de la liste prioritaire et les KPIs se mettent à jour. | [ ] |
| **ENS-DASH-04** | P2 | Déconnexion & protection | Cliquer sur *Déconnexion* depuis `ProfileDropdown`. | Redirection vers `/connexion` ; accès direct à `/enseignant` redirige vers `/connexion?next=/enseignant`. | [ ] |

---

## 2. Gestion des cours (`/enseignant/cours` & `/enseignant/cours/publier`) (`ENS-COURS`)

| ID | Priorité | Fonctionnalité | Étapes de test | Résultat attendu | Statut |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **ENS-COURS-01** | P0 | Liste des cours publiés | Ouvrir `/enseignant/cours`. | Liste des cours de l'enseignant chargée via `GET /api/cours` avec statut (`Publié`, `Brouillon`, `Archivé`), matière, chapitre et vues. | [ ] |
| **ENS-COURS-02** | P0 | Publication d'un cours vidéo | Aller sur `/enseignant/cours/publier`, choisir matière + chapitre, type *Vidéo*, titre, description, durée, uploader une vidéo (ou URL), statut *Publié*, soumettre. | Upload vers `cours-videos` + `POST /api/cours` réussis ; le cours apparaît dans `/enseignant/cours` et dans le catalogue élève. | [ ] |
| **ENS-COURS-03** | P0 | Publication d'un document PDF | Sur `/enseignant/cours/publier`, choisir type *Document PDF*, uploader un PDF, soumettre. | Upload vers `bibliotheque-pdf` + création réussie ; document visible dans la bibliothèque élève. | [ ] |
| **ENS-COURS-04** | P1 | Modification d'un cours | Sur `/enseignant/cours`, ouvrir la modale d'édition d'un cours, modifier le titre, la description ou passer le statut de `publie` à `brouillon` / `archive`. | `PATCH /api/cours/[id]` réussi ; changement persisté après rechargement et répercuté côté élève. | [ ] |
| **ENS-COURS-05** | P1 | Suppression d'un cours | Cliquer sur *Supprimer* sur un cours de test et confirmer. | `DELETE /api/cours/[id]` supprime le cours ; toast de confirmation affiché ; élément retiré de la liste. | [ ] |
| **ENS-COURS-06** | P0 | Contrôle de propriété | Tenter via API de modifier ou supprimer un cours appartenant à un autre enseignant (si présent). | Réponse `403 Forbidden`. | [ ] |

---

## 3. Gestion & Correction des exercices (`/enseignant/exercices`) (`ENS-EXO`)

| ID | Priorité | Fonctionnalité | Étapes de test | Résultat attendu | Statut |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **ENS-EXO-01** | P0 | Création d'un exercice | Sur `/enseignant/exercices` (onglet *Mes exercices*), cliquer sur *Nouvel exercice*. Renseigner titre, matière, chapitre, type (`Devoir`/`Dissertation`/`QCM`/`Entraînement`), difficulté, date limite, consignes, pièce jointe optionnelle, statut `Publié`. | Exercice créé en base, visible dans *Mes exercices* et côté élève (`/mon-suivi/exercices`). | [ ] |
| **ENS-EXO-02** | P1 | Modification / archivage d'un exercice | Éditer un exercice existant (titre, consignes ou statut `brouillon`/`archive`). | Modifications sauvegardées et reflétées immédiatement. | [ ] |
| **ENS-EXO-03** | P0 | Correction d'une copie (onglet *À corriger*) | Ouvrir l'onglet *À corriger*, ouvrir une soumission d'élève, consulter la pièce jointe et le commentaire élève, saisir une note (`0` à `20`) + un feedback, valider. | `PATCH /api/exercices/[id]/soumissions` réussi ; la copie passe dans l'onglet *Corrigés* ; les compteurs se mettent à jour. | [ ] |
| **ENS-EXO-04** | P1 | Validation de la note | Tenter de saisir une note `< 0` ou `> 20` ou non numérique. | Validation bloquée côté formulaire/API avec message explicite. | [ ] |
| **ENS-EXO-05** | P1 | Suppression d'un exercice | Supprimer un exercice de test. | Suppression confirmée avec toast et retrait de la liste. | [ ] |

---

## 4. Suivi des élèves (`/enseignant/eleves` & `/enseignant/eleves/[eleveId]`) (`ENS-ELV`)

| ID | Priorité | Fonctionnalité | Étapes de test | Résultat attendu | Statut |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **ENS-ELV-01** | P0 | Liste & recherche d'élèves | Ouvrir `/enseignant/eleves`, rechercher *Awa Diop* par nom ou établissement. | Données chargées via `/api/enseignant/eleves` : statut des devoirs, moyenne `/20` et progression calculés en direct. | [ ] |
| **ENS-ELV-02** | P0 | Fiche détaillée d'un élève | Cliquer sur un élève pour ouvrir `/enseignant/eleves/[eleveId]`. | Chargement via `/api/enseignant/eleves/[eleveId]` : infos profil, KPIs (moyenne, progression moyenne, devoirs soumis/corrigés/en attente, temps total), historique des soumissions (avec lien copie) et progressions par cours. | [ ] |
| **ENS-ELV-03** | P1 | Gestion d'un `eleveId` inexistant | Ouvrir `/enseignant/eleves/00000000-0000-0000-0000-000000000000`. | Message d'erreur propre (aucun crash client ni erreur `500`). | [ ] |

---

## 5. Forum enseignant (`/enseignant/forum`) (`ENS-FORUM`)

| ID | Priorité | Fonctionnalité | Étapes de test | Résultat attendu | Statut |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **ENS-FORUM-01** | P0 | Filtrage *À traiter en priorité* | Ouvrir `/enseignant/forum` et basculer entre *Toutes* et *À traiter en priorité*. | Les discussions sans réponse validée / non résolues sont correctement isolées. | [ ] |
| **ENS-FORUM-02** | P0 | Réponse pédagogique & résolution | Ouvrir une question d'élève, publier une réponse pédagogique (texte et/ou vocal) et marquer la discussion *Résolue*. | Réponse enregistrée avec badge enseignant ; statut *Résolue* persisté et visible côté élève. | [ ] |

---

## 6. Messagerie enseignant (`/enseignant/messages`) (`ENS-MSG`)

| ID | Priorité | Fonctionnalité | Étapes de test | Résultat attendu | Statut |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **ENS-MSG-01** | P0 | Liste & ouverture des conversations | Ouvrir `/enseignant/messages` et sélectionner une conversation avec un élève. | Historique complet chargé ; compteur de messages non lus mis à jour (`PATCH`). | [ ] |
| **ENS-MSG-02** | P0 | Envoi & réception temps réel (SSE) | Envoyer une réponse texte (et vocale si micro disponible) ; faire répondre l'élève depuis une autre session. | Message affiché immédiatement des deux côtés via `/api/messages/stream` sans rechargement. | [ ] |
